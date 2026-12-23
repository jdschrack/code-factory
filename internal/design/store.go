package design

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

const (
	docSuffix   = ".design.json"
	sessionFile = ".session.json"
)

// Store persists native Lit design documents inside <factoryRoot>/design/studio/.
type Store struct {
	factoryRoot string
	mu          sync.Mutex
}

// NewStore returns a file-backed design studio store rooted at factoryRoot.
func NewStore(factoryRoot string) *Store {
	return &Store{factoryRoot: factoryRoot}
}

func (s *Store) openStudioRoot(create bool) (*os.Root, error) {
	factory, err := os.OpenRoot(s.factoryRoot)
	if err != nil {
		return nil, err
	}
	defer factory.Close()
	if create {
		if err := factory.Mkdir("design", 0o755); err != nil && !errors.Is(err, fs.ErrExist) {
			return nil, err
		}
		designRoot, err := factory.OpenRoot("design")
		if err != nil {
			return nil, err
		}
		defer designRoot.Close()
		if err := designRoot.Mkdir("studio", 0o755); err != nil && !errors.Is(err, fs.ErrExist) {
			return nil, err
		}
		return designRoot.OpenRoot("studio")
	}
	return factory.OpenRoot(filepath.Join("design", "studio"))
}

// List returns summaries for every valid .design.json file in design/studio/.
func (s *Store) List() ([]DocSummary, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	root, err := s.openStudioRoot(false)
	if errors.Is(err, fs.ErrNotExist) {
		return []DocSummary{}, nil
	}
	if err != nil {
		return nil, err
	}
	defer root.Close()
	entries, err := fs.ReadDir(root.FS(), ".")
	if err != nil {
		return nil, err
	}
	out := make([]DocSummary, 0, len(entries))
	for _, e := range entries {
		if e.IsDir() || !strings.HasSuffix(e.Name(), docSuffix) {
			continue
		}
		id := strings.TrimSuffix(e.Name(), docSuffix)
		if ValidateSlug(id) != nil {
			continue
		}
		doc, err := readDocFromRoot(root, id)
		if err != nil {
			continue
		}
		out = append(out, doc.Summary())
	}
	sort.Slice(out, func(i, j int) bool { return out[i].ID < out[j].ID })
	return out, nil
}

// Get reads one document by slug.
func (s *Store) Get(id string) (*Document, error) {
	if err := ValidateSlug(id); err != nil {
		return nil, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	root, err := s.openStudioRoot(false)
	if errors.Is(err, fs.ErrNotExist) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	defer root.Close()
	return readDocFromRoot(root, id)
}

func readDocFromRoot(root *os.Root, id string) (*Document, error) {
	raw, err := root.ReadFile(id + docSuffix)
	if errors.Is(err, fs.ErrNotExist) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	var doc Document
	if err := json.Unmarshal(raw, &doc); err != nil {
		return nil, fmt.Errorf("parse %s: %w", id, err)
	}
	doc.ID = id
	return &doc, nil
}

// Create creates a brand-new design document (either starter template or blank page).
func (s *Store) Create(id, name string, starter bool, actor string) (*Document, error) {
	if id == "" {
		id = Slugify(name)
	}
	if err := ValidateSlug(id); err != nil {
		return nil, err
	}
	if strings.TrimSpace(name) == "" {
		name = id
	}
	if actor == "" {
		actor = "human"
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	root, err := s.openStudioRoot(true)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	if _, err := root.Stat(id + docSuffix); err == nil {
		return nil, ErrAlreadyExists
	}

	var doc *Document
	if starter {
		doc = NewStarterDocument(id, name)
	} else {
		doc = &Document{
			SchemaVersion: SchemaVersion,
			ID:            id,
			Name:          name,
			Version:       1,
			Pages: []Page{
				{
					ID:   NewID("pg"),
					Name: "Page 1",
					Frames: []Frame{
						{
							ID:         NewID("fr"),
							Name:       "Screen · 390 · Light",
							X:          40,
							Y:          40,
							Width:      390,
							Height:     780,
							Theme:      "light",
							Background: "var(--ui-surface-ground)",
							Style: map[string]string{
								"display":        "flex",
								"flex-direction": "column",
								"gap":            "var(--ui-space-4)",
								"padding":        "var(--ui-space-4)",
							},
							Children: []Node{},
						},
					},
				},
			},
		}
	}
	doc.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	doc.UpdatedBy = actor
	if err := doc.NormalizeAndValidate(); err != nil {
		return nil, err
	}
	if err := writeDocAtomic(root, doc); err != nil {
		return nil, err
	}
	return doc, nil
}

// Save validates and persists doc with optimistic version checking (pass expectedVersion <= 0 to overwrite unconditionally).
func (s *Store) Save(doc *Document, expectedVersion int, actor string) (*Document, error) {
	if doc == nil {
		return nil, fmt.Errorf("%w: empty document", ErrValidation)
	}
	if err := doc.NormalizeAndValidate(); err != nil {
		return nil, err
	}
	if actor == "" {
		actor = "human"
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	root, err := s.openStudioRoot(true)
	if err != nil {
		return nil, err
	}
	defer root.Close()

	prevVersion := 0
	if existing, err := readDocFromRoot(root, doc.ID); err == nil {
		prevVersion = existing.Version
		if expectedVersion > 0 && existing.Version != expectedVersion {
			return nil, ErrVersionConflict
		}
	} else if !errors.Is(err, ErrNotFound) {
		return nil, err
	}

	doc.Version = prevVersion + 1
	doc.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	doc.UpdatedBy = actor
	if err := writeDocAtomic(root, doc); err != nil {
		return nil, err
	}
	return doc, nil
}

// Mutate loads doc, runs fn, validates, and atomically saves the updated version.
func (s *Store) Mutate(id, actor string, fn func(*Document) error) (*Document, error) {
	if err := ValidateSlug(id); err != nil {
		return nil, err
	}
	if actor == "" {
		actor = "mcp"
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	root, err := s.openStudioRoot(false)
	if errors.Is(err, fs.ErrNotExist) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	defer root.Close()

	doc, err := readDocFromRoot(root, id)
	if err != nil {
		return nil, err
	}
	if err := fn(doc); err != nil {
		return nil, err
	}
	if err := doc.NormalizeAndValidate(); err != nil {
		return nil, err
	}
	doc.Version++
	doc.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	doc.UpdatedBy = actor
	if err := writeDocAtomic(root, doc); err != nil {
		return nil, err
	}
	return doc, nil
}

// Delete removes a design document by slug.
func (s *Store) Delete(id string) error {
	if err := ValidateSlug(id); err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	root, err := s.openStudioRoot(false)
	if errors.Is(err, fs.ErrNotExist) {
		return ErrNotFound
	}
	if err != nil {
		return err
	}
	defer root.Close()
	if err := root.Remove(id + docSuffix); errors.Is(err, fs.ErrNotExist) {
		return ErrNotFound
	} else {
		return err
	}
}

func writeDocAtomic(root *os.Root, doc *Document) error {
	raw, err := json.MarshalIndent(doc, "", "  ")
	if err != nil {
		return err
	}
	raw = append(raw, '\n')
	tmp := fmt.Sprintf(".%s.%s.tmp", doc.ID, NewID("w"))
	f, err := root.OpenFile(tmp, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o644)
	if err != nil {
		return err
	}
	if _, err := f.Write(raw); err != nil {
		f.Close()
		_ = root.Remove(tmp)
		return err
	}
	if err := f.Close(); err != nil {
		_ = root.Remove(tmp)
		return err
	}
	if err := root.Rename(tmp, doc.ID+docSuffix); err != nil {
		_ = root.Remove(tmp)
		return err
	}
	return nil
}

// ReadContext loads the human's latest browser selection/viewport state.
func (s *Store) ReadContext() (StudioContext, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	root, err := s.openStudioRoot(false)
	if errors.Is(err, fs.ErrNotExist) {
		return StudioContext{}, nil
	}
	if err != nil {
		return StudioContext{}, err
	}
	defer root.Close()
	raw, err := root.ReadFile(sessionFile)
	if errors.Is(err, fs.ErrNotExist) {
		return StudioContext{}, nil
	}
	if err != nil {
		return StudioContext{}, err
	}
	var ctx StudioContext
	if err := json.Unmarshal(raw, &ctx); err != nil {
		return StudioContext{}, nil
	}
	return ctx, nil
}

// WriteContext records the human's active studio selection so MCP agents know what is selected.
func (s *Store) WriteContext(ctx StudioContext) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	root, err := s.openStudioRoot(true)
	if err != nil {
		return err
	}
	defer root.Close()
	ctx.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	raw, err := json.MarshalIndent(ctx, "", "  ")
	if err != nil {
		return err
	}
	tmp := "." + NewID("ctx") + ".tmp"
	f, err := root.OpenFile(tmp, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o644)
	if err != nil {
		return err
	}
	if _, err := f.Write(raw); err != nil {
		f.Close()
		_ = root.Remove(tmp)
		return err
	}
	if err := f.Close(); err != nil {
		_ = root.Remove(tmp)
		return err
	}
	if err := root.Rename(tmp, sessionFile); err != nil {
		_ = root.Remove(tmp)
		return err
	}
	return nil
}

// Fingerprint computes a fast hash over design/studio/*.design.json and blocks.json names, sizes, and modtimes
// so the SSE stream detects external MCP edits without parsing every JSON file on each tick.
func (s *Store) Fingerprint() string {
	root, err := s.openStudioRoot(false)
	if err != nil {
		return ""
	}
	defer root.Close()
	entries, err := fs.ReadDir(root.FS(), ".")
	if err != nil {
		return ""
	}
	h := sha256.New()
	for _, e := range entries {
		if e.IsDir() || (!strings.HasSuffix(e.Name(), docSuffix) && e.Name() != blocksFile) {
			continue
		}
		info, err := e.Info()
		if err != nil {
			continue
		}
		fmt.Fprintf(h, "%s:%d:%d\n", e.Name(), info.Size(), info.ModTime().UnixNano())
	}
	return hex.EncodeToString(h.Sum(nil))
}

// DefaultTokens returns the built-in neutral studio design tokens when a project has no design/system/tokens.json.
func DefaultTokens() map[string]any {
	return map[string]any{
		"color": map[string]any{
			"tokens": []map[string]any{
				{"name": "ui-surface-ground", "value": map[string]string{"light": "#f1f0ec", "dark": "#0e0f11", "hc": "#ffffff"}},
				{"name": "ui-surface-card", "value": map[string]string{"light": "#faf9f6", "dark": "#16181b", "hc": "#ffffff"}},
				{"name": "ui-surface-sunken", "value": map[string]string{"light": "#e6e5df", "dark": "#08090a", "hc": "#ececec"}},
				{"name": "ui-surface-hero", "value": map[string]string{"light": "#14161a", "dark": "#23272f", "hc": "#000000"}},
				{"name": "ui-ink", "value": map[string]string{"light": "#14161a", "dark": "#ecedee", "hc": "#000000"}},
				{"name": "ui-ink-muted", "value": map[string]string{"light": "#555b63", "dark": "#9aa1a9", "hc": "#2b2b2b"}},
				{"name": "ui-on-hero", "value": map[string]string{"light": "#faf9f6", "dark": "#ecedee", "hc": "#ffffff"}},
				{"name": "ui-border", "value": map[string]string{"light": "#d3d2cb", "dark": "#2a2d31", "hc": "#000000"}},
				{"name": "ui-border-strong", "value": map[string]string{"light": "#8f8e88", "dark": "#5b6168", "hc": "#000000"}},
				{"name": "ui-accent", "value": map[string]string{"light": "#f0500f", "dark": "#ff6224", "hc": "#c93a00"}},
				{"name": "ui-action", "value": map[string]string{"light": "#14161a", "dark": "#ecedee", "hc": "#000000"}},
				{"name": "ui-on-action", "value": map[string]string{"light": "#faf9f6", "dark": "#0e0f11", "hc": "#ffffff"}},
				{"name": "ui-ok", "value": map[string]string{"light": "#17693f", "dark": "#57c98f", "hc": "#10502e"}},
				{"name": "ui-warn", "value": map[string]string{"light": "#8a5a00", "dark": "#e3b341", "hc": "#6b4400"}},
				{"name": "ui-bad", "value": map[string]string{"light": "#b3261e", "dark": "#ff7b6e", "hc": "#8c1812"}},
				{"name": "ui-info", "value": map[string]string{"light": "#2456c9", "dark": "#86a8ff", "hc": "#183e99"}},
			},
		},
		"space": map[string]any{
			"tokens": []map[string]any{
				{"name": "ui-space-1", "value": "0.25rem"},
				{"name": "ui-space-2", "value": "0.5rem"},
				{"name": "ui-space-3", "value": "0.75rem"},
				{"name": "ui-space-4", "value": "1rem"},
				{"name": "ui-space-5", "value": "1.25rem"},
				{"name": "ui-space-6", "value": "1.5rem"},
			},
		},
		"radius": map[string]any{
			"tokens": []map[string]any{
				{"name": "ui-radius-sm", "value": "4px"},
				{"name": "ui-radius-md", "value": "8px"},
				{"name": "ui-radius-lg", "value": "12px"},
			},
		},
	}
}

// LoadTokens reads design/system/tokens.json from factoryRoot if present, falling back to built-in default tokens.
func (s *Store) LoadTokens() (map[string]any, error) {
	factory, err := os.OpenRoot(s.factoryRoot)
	if err != nil {
		return DefaultTokens(), nil
	}
	defer factory.Close()
	raw, err := factory.ReadFile(filepath.Join("design", "system", "tokens.json"))
	if errors.Is(err, fs.ErrNotExist) {
		return DefaultTokens(), nil
	}
	if err != nil {
		return nil, err
	}
	var out map[string]any
	if err := json.Unmarshal(raw, &out); err != nil {
		return nil, err
	}
	return out, nil
}
