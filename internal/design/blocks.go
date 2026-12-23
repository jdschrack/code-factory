package design

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"strings"
	"time"
)

const blocksFile = "blocks.json"

// BlockDef is a reusable, editable design block shared across all studio documents in the workspace.
type BlockDef struct {
	ID          string `json:"id"`
	Group       string `json:"group"`
	Name        string `json:"name"`
	Description string `json:"description,omitempty"`
	Template    Node   `json:"template"`
}

// BlockLibrary holds the workspace's editable UI blocks saved in design/studio/blocks.json.
type BlockLibrary struct {
	SchemaVersion int        `json:"schema_version"`
	Version       int        `json:"version"`
	UpdatedAt     string     `json:"updated_at"`
	UpdatedBy     string     `json:"updated_by"`
	Blocks        []BlockDef `json:"blocks"`
}

// DefaultBlockLibrary seeds the studio with clean project-agnostic Lit/HTML starter blocks on first load.
func DefaultBlockLibrary() *BlockLibrary {
	return &BlockLibrary{
		SchemaVersion: SchemaVersion,
		Version:       1,
		UpdatedAt:     time.Now().UTC().Format(time.RFC3339),
		UpdatedBy:     "studio",
		Blocks: []BlockDef{
			{
				ID: "blk_hero", Group: "Layout", Name: "Hero panel", Description: "High-contrast lead summary card",
				Template: Node{
					ID: "nd_blk_hero", Name: "Hero panel", Kind: "hero", Tag: "section",
					Classes: []string{"ui-card", "ui-card--hero", "ui-stack"},
					Children: []Node{
						{ID: "nd_blk_hero_h", Name: "Title", Kind: "heading", Tag: "h2", Text: "Key highlight", Style: map[string]string{"margin": "0"}},
						{ID: "nd_blk_hero_p", Name: "Subtitle", Kind: "text", Tag: "p", Text: "Lead the screen with one clear summary.", Style: map[string]string{"margin": "0", "opacity": "0.9"}},
					},
				},
			},
			{
				ID: "blk_card", Group: "Layout", Name: "Card", Description: "Standard surface card",
				Template: Node{
					ID: "nd_blk_card", Name: "Card", Kind: "card", Tag: "section",
					Classes: []string{"ui-card", "ui-stack"},
					Children: []Node{
						{ID: "nd_blk_card_h", Name: "Card title", Kind: "heading", Tag: "h3", Text: "Section title", Style: map[string]string{"margin": "0"}},
						{ID: "nd_blk_card_p", Name: "Card body", Kind: "text", Tag: "p", Text: "Supporting detail goes here.", Classes: []string{"ui-muted"}, Style: map[string]string{"margin": "0"}},
					},
				},
			},
			{
				ID: "blk_stack", Group: "Layout", Name: "Stack", Description: "Vertical flex container",
				Template: Node{
					ID: "nd_blk_stack", Name: "Vertical stack", Kind: "stack", Tag: "div",
					Classes: []string{"ui-stack"},
					Style:   map[string]string{"display": "flex", "flex-direction": "column", "gap": "var(--ui-space-3)"},
				},
			},
			{
				ID: "blk_row", Group: "Layout", Name: "Row", Description: "Horizontal flex container",
				Template: Node{
					ID: "nd_blk_row", Name: "Horizontal row", Kind: "row", Tag: "div",
					Classes: []string{"ui-row"},
					Style:   map[string]string{"display": "flex", "flex-direction": "row", "gap": "var(--ui-space-3)", "align-items": "center"},
				},
			},
			{
				ID: "blk_grid", Group: "Layout", Name: "2-Col Grid", Description: "Equal two-column grid",
				Template: Node{
					ID: "nd_blk_grid", Name: "2-Column grid", Kind: "grid", Tag: "div",
					Style: map[string]string{"display": "grid", "grid-template-columns": "1fr 1fr", "gap": "var(--ui-space-3)"},
				},
			},
			{
				ID: "blk_topbar", Group: "Layout", Name: "Topbar", Description: "Screen header bar",
				Template: Node{
					ID: "nd_blk_top", Name: "Top bar", Kind: "topbar", Tag: "header",
					Classes: []string{"ui-spread"},
					Children: []Node{
						{ID: "nd_blk_top_h", Name: "Title", Kind: "heading", Tag: "h1", Text: "Workspace", Classes: []string{"ui-wordmark"}},
						{ID: "nd_blk_top_b", Name: "Action", Kind: "button", Tag: "button", Text: "Menu", Classes: []string{"ui-btn", "ui-btn--utility", "ui-btn--sm"}, Attrs: map[string]string{"type": "button"}, Style: map[string]string{"min-height": "44px"}},
					},
				},
			},
			{
				ID: "blk_divider", Group: "Layout", Name: "Divider", Description: "Subtle horizontal rule",
				Template: Node{
					ID: "nd_blk_div", Name: "Divider", Kind: "divider", Tag: "hr",
					Style: map[string]string{"border": "0", "border-top": "1px solid var(--ui-border)", "width": "100%", "margin": "0"},
				},
			},
			{
				ID: "blk_heading", Group: "Content", Name: "Heading", Description: "Section heading",
				Template: Node{ID: "nd_blk_hd", Name: "Heading", Kind: "heading", Tag: "h2", Text: "Section heading", Style: map[string]string{"margin": "0"}},
			},
			{
				ID: "blk_text", Group: "Content", Name: "Body text", Description: "Standard body copy",
				Template: Node{ID: "nd_blk_tx", Name: "Body text", Kind: "text", Tag: "p", Text: "Clear, concise body copy.", Style: map[string]string{"margin": "0"}},
			},
			{
				ID: "blk_metric", Group: "Content", Name: "Metric tile", Description: "KPI summary tile",
				Template: Node{
					ID: "nd_blk_met", Name: "Metric tile", Kind: "metric", Tag: "section",
					Classes: []string{"ui-card", "ui-stack"}, Attrs: map[string]string{"data-tone": "info"},
					Children: []Node{
						{ID: "nd_blk_met_l", Name: "Label", Kind: "text", Tag: "span", Text: "Active users", Classes: []string{"ui-metric-label"}},
						{ID: "nd_blk_met_v", Name: "Value", Kind: "heading", Tag: "strong", Text: "1,284", Classes: []string{"ui-metric-value", "ui-num"}},
					},
				},
			},
			{
				ID: "blk_badge", Group: "Content", Name: "Tag / Badge", Description: "Semantic status pill",
				Template: Node{ID: "nd_blk_tag", Name: "Status tag", Kind: "badge", Tag: "span", Text: "Ready", Classes: []string{"ui-tag"}, Attrs: map[string]string{"data-tone": "ok"}},
			},
			{
				ID: "blk_banner", Group: "Content", Name: "Banner", Description: "Inline status notice",
				Template: Node{ID: "nd_blk_ban", Name: "Notice banner", Kind: "card", Tag: "div", Text: "Status synced 2 minutes ago.", Classes: []string{"ui-banner"}},
			},
			{
				ID: "blk_btn_primary", Group: "Controls", Name: "Primary button", Description: "44px primary action button",
				Template: Node{ID: "nd_blk_bp", Name: "Primary button", Kind: "button", Tag: "button", Text: "Continue", Classes: []string{"ui-btn"}, Attrs: map[string]string{"type": "button"}, Style: map[string]string{"min-height": "44px"}},
			},
			{
				ID: "blk_btn_util", Group: "Controls", Name: "Utility button", Description: "44px secondary button",
				Template: Node{ID: "nd_blk_bu", Name: "Utility button", Kind: "button", Tag: "button", Text: "Cancel", Classes: []string{"ui-btn", "ui-btn--utility"}, Attrs: map[string]string{"type": "button"}, Style: map[string]string{"min-height": "44px"}},
			},
			{
				ID: "blk_input", Group: "Controls", Name: "Text input", Description: "44px accessible input",
				Template: Node{ID: "nd_blk_in", Name: "Text input", Kind: "input", Tag: "input", Classes: []string{"ui-input"}, Attrs: map[string]string{"type": "text", "placeholder": "Type here…", "aria-label": "Text input"}, Style: map[string]string{"min-height": "44px"}},
			},
			{
				ID: "blk_textarea", Group: "Controls", Name: "Textarea", Description: "Multi-line note input",
				Template: Node{ID: "nd_blk_ta", Name: "Note field", Kind: "textarea", Tag: "textarea", Classes: []string{"ui-input"}, Attrs: map[string]string{"rows": "3", "placeholder": "Add a note…", "aria-label": "Note"}},
			},
			{
				ID: "blk_link", Group: "Controls", Name: "Link", Description: "Accessible text link",
				Template: Node{ID: "nd_blk_lk", Name: "Link", Kind: "link", Tag: "a", Text: "View details", Classes: []string{"ui-link"}, Attrs: map[string]string{"href": "#"}, Style: map[string]string{"min-height": "44px", "display": "inline-flex", "align-items": "center"}},
			},
			{
				ID: "blk_lit", Group: "Lit Element", Name: "Custom <ui-*>", Description: "Lit custom element placeholder",
				Template: Node{
					ID: "nd_blk_lit", Name: "Custom Lit component", Kind: "lit-component", Tag: "ui-widget-card",
					Text: "<ui-widget-card>", Classes: []string{"ui-card"},
					Attrs: map[string]string{"data-tone": "info", "range": "24h"},
					Style: map[string]string{"border": "1px dashed var(--ui-accent)", "padding": "var(--ui-space-4)"},
				},
			},
		},
	}
}

// NormalizeAndValidate sanitizes every block in the library.
func (lib *BlockLibrary) NormalizeAndValidate() error {
	lib.SchemaVersion = SchemaVersion
	if lib.Blocks == nil {
		lib.Blocks = []BlockDef{}
	}
	total := 0
	for i := range lib.Blocks {
		b := &lib.Blocks[i]
		if strings.TrimSpace(b.ID) == "" {
			b.ID = NewID("blk")
		}
		b.Group = strings.TrimSpace(b.Group)
		if b.Group == "" {
			b.Group = "Custom"
		}
		b.Name = strings.TrimSpace(b.Name)
		if b.Name == "" {
			b.Name = fmt.Sprintf("Block %d", i+1)
		}
		if err := normalizeNode(&b.Template, 1, &total); err != nil {
			return err
		}
	}
	return nil
}

// GetBlocks loads design/studio/blocks.json, seeding defaults if it does not exist yet.
func (s *Store) GetBlocks() (*BlockLibrary, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	root, err := s.openStudioRoot(false)
	if errors.Is(err, fs.ErrNotExist) {
		lib := DefaultBlockLibrary()
		_ = lib.NormalizeAndValidate()
		return lib, nil
	}
	if err != nil {
		return nil, err
	}
	defer root.Close()
	raw, err := root.ReadFile(blocksFile)
	if errors.Is(err, fs.ErrNotExist) {
		lib := DefaultBlockLibrary()
		_ = lib.NormalizeAndValidate()
		return lib, nil
	}
	if err != nil {
		return nil, err
	}
	var lib BlockLibrary
	if err := json.Unmarshal(raw, &lib); err != nil {
		return nil, fmt.Errorf("parse %s: %w", blocksFile, err)
	}
	if err := lib.NormalizeAndValidate(); err != nil {
		return nil, err
	}
	return &lib, nil
}

// SaveBlocks atomically persists the workspace block library.
func (s *Store) SaveBlocks(lib *BlockLibrary, actor string) (*BlockLibrary, error) {
	if lib == nil {
		return nil, fmt.Errorf("%w: empty block library", ErrValidation)
	}
	if err := lib.NormalizeAndValidate(); err != nil {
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

	prev := 0
	if raw, err := root.ReadFile(blocksFile); err == nil {
		var cur BlockLibrary
		if json.Unmarshal(raw, &cur) == nil {
			prev = cur.Version
		}
	}
	lib.Version = prev + 1
	lib.UpdatedAt = time.Now().UTC().Format(time.RFC3339)
	lib.UpdatedBy = actor

	raw, err := json.MarshalIndent(lib, "", "  ")
	if err != nil {
		return nil, err
	}
	raw = append(raw, '\n')
	tmp := "." + NewID("blk") + ".tmp"
	f, err := root.OpenFile(tmp, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o644)
	if err != nil {
		return nil, err
	}
	if _, err := f.Write(raw); err != nil {
		f.Close()
		_ = root.Remove(tmp)
		return nil, err
	}
	if err := f.Close(); err != nil {
		_ = root.Remove(tmp)
		return nil, err
	}
	if err := root.Rename(tmp, blocksFile); err != nil {
		_ = root.Remove(tmp)
		return nil, err
	}
	return lib, nil
}
