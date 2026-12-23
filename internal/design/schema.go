// Package design provides the native Lit-first UI design, mocking, and prototyping model,
// file-backed store, Lit/HTML/CSS code generator, design audit, and stdio MCP server.
package design

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"
)

const (
	SchemaVersion = 1
	MaxTreeDepth  = 32
	MaxNodes      = 5000
)

var (
	ErrInvalidSlug     = errors.New("invalid document id: use 1-64 lowercase letters, digits, or hyphens")
	ErrNotFound        = errors.New("design resource not found")
	ErrAlreadyExists   = errors.New("design document already exists")
	ErrVersionConflict = errors.New("design document changed on disk; reload and retry")
	ErrValidation      = errors.New("design validation failed")
)

var (
	slugRe       = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,63}$`)
	customTagRe  = regexp.MustCompile(`^[a-z][a-z0-9]*-[a-z0-9-]+$`)
	cssPropRe    = regexp.MustCompile(`^(--[a-zA-Z0-9_-]+|[a-zA-Z][a-zA-Z0-9-]{0,63})$`)
	attrNameRe   = regexp.MustCompile(`^[a-zA-Z][a-zA-Z0-9_:-]{0,63}$`)
	classTokenRe = regexp.MustCompile(`^[a-zA-Z_-][a-zA-Z0-9_-]{0,63}$`)
)

// allowedHTMLTags restricts node tags to safe semantic HTML elements (custom elements matching customTagRe are also allowed).
var allowedHTMLTags = map[string]bool{
	"div": true, "section": true, "article": true, "main": true, "header": true, "footer": true,
	"nav": true, "aside": true, "h1": true, "h2": true, "h3": true, "h4": true, "h5": true, "h6": true,
	"p": true, "span": true, "strong": true, "em": true, "small": true, "label": true, "a": true,
	"button": true, "input": true, "textarea": true, "select": true, "option": true, "ul": true,
	"ol": true, "li": true, "dl": true, "dt": true, "dd": true, "hr": true, "img": true,
	"figure": true, "figcaption": true, "table": true, "thead": true, "tbody": true, "tr": true,
	"th": true, "td": true, "form": true, "fieldset": true, "legend": true, "progress": true,
	"time": true, "code": true, "pre": true, "blockquote": true,
}

// Document is the top-level design file saved in design/studio/<id>.design.json.
type Document struct {
	SchemaVersion int            `json:"schema_version"`
	ID            string         `json:"id"`
	Name          string         `json:"name"`
	Version       int            `json:"version"`
	UpdatedAt     string         `json:"updated_at"`
	UpdatedBy     string         `json:"updated_by"`
	Pages         []Page         `json:"pages"`
	Components    []ComponentDef `json:"components,omitempty"`
	Comments      []Comment      `json:"comments,omitempty"`
}

// DocSummary is returned by listing endpoints without sending full node trees.
type DocSummary struct {
	ID         string `json:"id"`
	Name       string `json:"name"`
	Version    int    `json:"version"`
	UpdatedAt  string `json:"updated_at"`
	UpdatedBy  string `json:"updated_by"`
	PageCount  int    `json:"page_count"`
	FrameCount int    `json:"frame_count"`
	OpenPins   int    `json:"open_pins"`
}

// Page groups artboard frames on a shared canvas.
type Page struct {
	ID     string  `json:"id"`
	Name   string  `json:"name"`
	Frames []Frame `json:"frames"`
}

// Frame is a responsive artboard placed on the canvas.
type Frame struct {
	ID         string            `json:"id"`
	Name       string            `json:"name"`
	X          float64           `json:"x"`
	Y          float64           `json:"y"`
	Width      float64           `json:"width"`
	Height     float64           `json:"height"`
	Theme      string            `json:"theme"` // "light", "dark", "hc"
	Background string            `json:"background,omitempty"`
	Style      map[string]string `json:"style,omitempty"`
	Children   []Node            `json:"children"`
}

// Node is a Lit-first semantic UI element inside a Frame.
type Node struct {
	ID          string            `json:"id"`
	Name        string            `json:"name"`
	Kind        string            `json:"kind"` // container, stack, row, grid, card, hero, topbar, tabbar, divider, heading, text, badge, metric, button, input, textarea, select, toggle, link, lit-component, rect, ellipse, icon, image
	Tag         string            `json:"tag,omitempty"`
	Text        string            `json:"text,omitempty"`
	Classes     []string          `json:"classes,omitempty"`
	Attrs       map[string]string `json:"attrs,omitempty"`
	Style       map[string]string `json:"style,omitempty"`
	Interaction *Interaction      `json:"interaction,omitempty"`
	Children    []Node            `json:"children,omitempty"`
}

// Interaction connects an element to a prototype destination.
type Interaction struct {
	Trigger       string `json:"trigger"` // "click"
	Action        string `json:"action"`  // "navigate", "overlay", "back"
	TargetFrameID string `json:"target_frame_id,omitempty"`
	Transition    string `json:"transition,omitempty"` // "instant", "fade", "slide-left"
}

// ComponentDef stores a reusable Lit component blueprint inside a document.
type ComponentDef struct {
	ID          string            `json:"id"`
	Name        string            `json:"name"`
	Tag         string            `json:"tag"` // e.g. "ui-status-card"
	Description string            `json:"description,omitempty"`
	Props       map[string]string `json:"props,omitempty"` // propName -> default value
	Template    Node              `json:"template"`
}

// Comment is a collaborative pin on the canvas shared between humans and agents.
type Comment struct {
	ID        string         `json:"id"`
	PageID    string         `json:"page_id"`
	FrameID   string         `json:"frame_id,omitempty"`
	NodeID    string         `json:"node_id,omitempty"`
	X         float64        `json:"x"`
	Y         float64        `json:"y"`
	Author    string         `json:"author"`
	Body      string         `json:"body"`
	CreatedAt string         `json:"created_at"`
	Resolved  bool           `json:"resolved"`
	Replies   []CommentReply `json:"replies,omitempty"`
	ChannelID int64          `json:"channel_id,omitempty"`
	MessageID int64          `json:"message_id,omitempty"`
}

// CommentReply is a follow-up message on a canvas pin.
type CommentReply struct {
	ID        string `json:"id"`
	Author    string `json:"author"`
	Body      string `json:"body"`
	CreatedAt string `json:"created_at"`
}

// StudioContext records what the human currently has open/selected in the browser so agents can collaborate directly on it.
type StudioContext struct {
	DocID     string  `json:"doc_id"`
	PageID    string  `json:"page_id"`
	FrameID   string  `json:"frame_id"`
	NodeID    string  `json:"node_id"`
	Mode      string  `json:"mode"` // "design", "prototype", "preview"
	Zoom      float64 `json:"zoom"`
	UpdatedAt string  `json:"updated_at"`
}

// NewID generates a short collision-resistant ID with a readable prefix.
func NewID(prefix string) string {
	b := make([]byte, 5)
	_, _ = rand.Read(b)
	return prefix + "_" + hex.EncodeToString(b)
}

// ValidateSlug checks that a document ID is a safe lowercase filename stem.
func ValidateSlug(id string) error {
	if !slugRe.MatchString(id) {
		return ErrInvalidSlug
	}
	return nil
}

// Slugify turns a human title into a valid document slug.
func Slugify(name string) string {
	var b strings.Builder
	prevDash := false
	for _, r := range strings.ToLower(strings.TrimSpace(name)) {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') {
			b.WriteRune(r)
			prevDash = false
		} else if !prevDash && b.Len() > 0 {
			b.WriteByte('-')
			prevDash = true
		}
		if b.Len() >= 64 {
			break
		}
	}
	out := strings.Trim(b.String(), "-")
	if out == "" {
		return "untitled"
	}
	return out
}

// DefaultTagForKind maps a semantic node kind to its default HTML/Lit element tag.
func DefaultTagForKind(kind string) string {
	switch kind {
	case "heading":
		return "h2"
	case "text":
		return "p"
	case "badge":
		return "span"
	case "button":
		return "button"
	case "link":
		return "a"
	case "input":
		return "input"
	case "textarea":
		return "textarea"
	case "select":
		return "select"
	case "toggle":
		return "button"
	case "divider":
		return "hr"
	case "topbar":
		return "header"
	case "tabbar":
		return "nav"
	case "card", "hero", "metric":
		return "section"
	case "image":
		return "img"
	default:
		return "div"
	}
}

// SafeTag returns a validated HTML or custom-element tag name.
func SafeTag(tag, kind string) string {
	t := strings.ToLower(strings.TrimSpace(tag))
	if t != "" && (allowedHTMLTags[t] || customTagRe.MatchString(t)) {
		return t
	}
	return DefaultTagForKind(kind)
}

// SanitizeClasses filters class tokens to safe CSS identifiers.
func SanitizeClasses(in []string) []string {
	if len(in) == 0 {
		return nil
	}
	out := make([]string, 0, len(in))
	seen := make(map[string]bool, len(in))
	for _, raw := range in {
		for _, tok := range strings.Fields(raw) {
			if classTokenRe.MatchString(tok) && !seen[tok] {
				seen[tok] = true
				out = append(out, tok)
			}
		}
	}
	return out
}

// SanitizeAttrs strips unsafe event handlers, script URLs, and invalid attribute names.
func SanitizeAttrs(in map[string]string) map[string]string {
	if len(in) == 0 {
		return nil
	}
	out := make(map[string]string, len(in))
	for k, v := range in {
		name := strings.ToLower(strings.TrimSpace(k))
		if !attrNameRe.MatchString(name) {
			continue
		}
		if strings.HasPrefix(name, "on") || name == "srcdoc" || name == "style" || name == "class" {
			continue
		}
		lv := strings.ToLower(strings.TrimSpace(v))
		if (name == "href" || name == "src" || name == "action" || name == "formaction") &&
			(strings.HasPrefix(lv, "javascript:") || strings.HasPrefix(lv, "vbscript:") || strings.HasPrefix(lv, "data:text/html")) {
			continue
		}
		out[name] = v
	}
	if len(out) == 0 {
		return nil
	}
	return out
}

// SanitizeStyle strips unsafe CSS values and normalizes camelCase property keys to kebab-case.
func SanitizeStyle(in map[string]string) map[string]string {
	if len(in) == 0 {
		return nil
	}
	out := make(map[string]string, len(in))
	for k, v := range in {
		prop := normalizeCSSProp(k)
		if !cssPropRe.MatchString(prop) {
			continue
		}
		val := strings.TrimSpace(v)
		if val == "" || len(val) > 256 {
			continue
		}
		lv := strings.ToLower(val)
		if strings.ContainsAny(val, ";{}<>") ||
			strings.Contains(lv, "expression(") ||
			strings.Contains(lv, "javascript:") ||
			strings.Contains(lv, "vbscript:") ||
			strings.Contains(lv, "@import") ||
			strings.Contains(lv, "url(") {
			continue
		}
		out[prop] = val
	}
	if len(out) == 0 {
		return nil
	}
	return out
}

func normalizeCSSProp(k string) string {
	k = strings.TrimSpace(k)
	if strings.HasPrefix(k, "--") {
		return k
	}
	var b strings.Builder
	for i, r := range k {
		if r >= 'A' && r <= 'Z' {
			if i > 0 {
				b.WriteByte('-')
			}
			b.WriteRune(r + ('a' - 'A'))
		} else {
			b.WriteRune(r)
		}
	}
	return b.String()
}

// NormalizeAndValidate cleans a document in place and enforces structural and security invariants.
func (d *Document) NormalizeAndValidate() error {
	if err := ValidateSlug(d.ID); err != nil {
		return err
	}
	d.SchemaVersion = SchemaVersion
	d.Name = strings.TrimSpace(d.Name)
	if d.Name == "" {
		d.Name = d.ID
	}
	if len(d.Pages) == 0 {
		d.Pages = []Page{{ID: NewID("pg"), Name: "Page 1", Frames: []Frame{}}}
	}
	totalNodes := 0
	for pi := range d.Pages {
		p := &d.Pages[pi]
		if strings.TrimSpace(p.ID) == "" {
			p.ID = NewID("pg")
		}
		p.Name = strings.TrimSpace(p.Name)
		if p.Name == "" {
			p.Name = fmt.Sprintf("Page %d", pi+1)
		}
		if p.Frames == nil {
			p.Frames = []Frame{}
		}
		for fi := range p.Frames {
			f := &p.Frames[fi]
			if strings.TrimSpace(f.ID) == "" {
				f.ID = NewID("fr")
			}
			f.Name = strings.TrimSpace(f.Name)
			if f.Name == "" {
				f.Name = fmt.Sprintf("Frame %d", fi+1)
			}
			if f.Width < 160 {
				f.Width = 390
			}
			if f.Height < 120 {
				f.Height = 844
			}
			switch f.Theme {
			case "light", "dark", "hc":
			default:
				f.Theme = "light"
			}
			if f.Background != "" {
				bg := SanitizeStyle(map[string]string{"background": f.Background})["background"]
				f.Background = bg
			}
			f.Style = SanitizeStyle(f.Style)
			if f.Children == nil {
				f.Children = []Node{}
			}
			for ni := range f.Children {
				if err := normalizeNode(&f.Children[ni], 1, &totalNodes); err != nil {
					return err
				}
			}
		}
	}
	for ci := range d.Components {
		c := &d.Components[ci]
		if strings.TrimSpace(c.ID) == "" {
			c.ID = NewID("cmp")
		}
		c.Tag = strings.ToLower(strings.TrimSpace(c.Tag))
		if !customTagRe.MatchString(c.Tag) {
			c.Tag = "ui-" + Slugify(c.Name)
			if !customTagRe.MatchString(c.Tag) {
				c.Tag = "ui-component"
			}
		}
		if err := normalizeNode(&c.Template, 1, &totalNodes); err != nil {
			return err
		}
	}
	for i := range d.Comments {
		cm := &d.Comments[i]
		if strings.TrimSpace(cm.ID) == "" {
			cm.ID = NewID("pin")
		}
		if cm.CreatedAt == "" {
			cm.CreatedAt = time.Now().UTC().Format(time.RFC3339)
		}
		if cm.Author == "" {
			cm.Author = "human"
		}
		for ri := range cm.Replies {
			if cm.Replies[ri].ID == "" {
				cm.Replies[ri].ID = NewID("rep")
			}
			if cm.Replies[ri].CreatedAt == "" {
				cm.Replies[ri].CreatedAt = time.Now().UTC().Format(time.RFC3339)
			}
		}
	}
	return nil
}

func normalizeNode(n *Node, depth int, count *int) error {
	if depth > MaxTreeDepth {
		return fmt.Errorf("%w: node nesting exceeds %d levels", ErrValidation, MaxTreeDepth)
	}
	*count++
	if *count > MaxNodes {
		return fmt.Errorf("%w: document exceeds %d nodes", ErrValidation, MaxNodes)
	}
	if strings.TrimSpace(n.ID) == "" {
		n.ID = NewID("nd")
	}
	if strings.TrimSpace(n.Kind) == "" {
		n.Kind = "container"
	}
	n.Tag = SafeTag(n.Tag, n.Kind)
	n.Name = strings.TrimSpace(n.Name)
	if n.Name == "" {
		n.Name = n.Kind
	}
	n.Classes = SanitizeClasses(n.Classes)
	n.Attrs = SanitizeAttrs(n.Attrs)
	n.Style = SanitizeStyle(n.Style)
	if n.Interaction != nil {
		if n.Interaction.Trigger == "" {
			n.Interaction.Trigger = "click"
		}
		switch n.Interaction.Action {
		case "navigate", "overlay", "back":
		default:
			n.Interaction.Action = "navigate"
		}
		switch n.Interaction.Transition {
		case "instant", "fade", "slide-left":
		default:
			n.Interaction.Transition = "fade"
		}
	}
	for i := range n.Children {
		if err := normalizeNode(&n.Children[i], depth+1, count); err != nil {
			return err
		}
	}
	return nil
}

// Summary produces lightweight listing metadata for a Document.
func (d *Document) Summary() DocSummary {
	frames := 0
	for _, p := range d.Pages {
		frames += len(p.Frames)
	}
	openPins := 0
	for _, c := range d.Comments {
		if !c.Resolved {
			openPins++
		}
	}
	return DocSummary{
		ID:         d.ID,
		Name:       d.Name,
		Version:    d.Version,
		UpdatedAt:  d.UpdatedAt,
		UpdatedBy:  d.UpdatedBy,
		PageCount:  len(d.Pages),
		FrameCount: frames,
		OpenPins:   openPins,
	}
}

// FindPage locates a page by ID.
func (d *Document) FindPage(pageID string) (*Page, int) {
	for i := range d.Pages {
		if d.Pages[i].ID == pageID {
			return &d.Pages[i], i
		}
	}
	return nil, -1
}

// FindFrame locates a frame anywhere in the document.
func (d *Document) FindFrame(frameID string) (*Page, *Frame, int) {
	for pi := range d.Pages {
		for fi := range d.Pages[pi].Frames {
			if d.Pages[pi].Frames[fi].ID == frameID {
				return &d.Pages[pi], &d.Pages[pi].Frames[fi], fi
			}
		}
	}
	return nil, nil, -1
}

// FindNode locates a node anywhere in the document, returning its page, frame, parent node (nil if direct child of frame), node, and sibling index.
func (d *Document) FindNode(nodeID string) (*Page, *Frame, *Node, *Node, int) {
	for pi := range d.Pages {
		p := &d.Pages[pi]
		for fi := range p.Frames {
			f := &p.Frames[fi]
			if parent, node, idx := findNodeInSlice(nil, f.Children, nodeID); node != nil {
				return p, f, parent, node, idx
			}
		}
	}
	return nil, nil, nil, nil, -1
}

func findNodeInSlice(parent *Node, list []Node, id string) (*Node, *Node, int) {
	for i := range list {
		if list[i].ID == id {
			return parent, &list[i], i
		}
		if p, n, idx := findNodeInSlice(&list[i], list[i].Children, id); n != nil {
			return p, n, idx
		}
	}
	return nil, nil, -1
}

// NewStarterDocument builds a clean project-agnostic Lit-first starter document with two prototype-linked mobile frames.
func NewStarterDocument(id, name string) *Document {
	homeID := "fr_home_390_light"
	formID := "fr_create_390_light"
	title := strings.TrimSpace(name)
	if title == "" {
		title = "App"
	}
	return &Document{
		SchemaVersion: SchemaVersion,
		ID:            id,
		Name:          title,
		Version:       1,
		UpdatedAt:     time.Now().UTC().Format(time.RFC3339),
		UpdatedBy:     "studio",
		Pages: []Page{
			{
				ID:   "pg_main",
				Name: "Main flow",
				Frames: []Frame{
					{
						ID:         homeID,
						Name:       "Overview · 390 · Light",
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
						Children: []Node{
							{
								ID:      "nd_topbar",
								Name:    "Top bar",
								Kind:    "topbar",
								Tag:     "header",
								Classes: []string{"ui-spread"},
								Children: []Node{
									{ID: "nd_brand", Name: "Wordmark", Kind: "heading", Tag: "h1", Text: title, Classes: []string{"ui-wordmark"}},
									{ID: "nd_status", Name: "Status tag", Kind: "badge", Tag: "span", Text: "Active", Classes: []string{"ui-tag"}, Attrs: map[string]string{"data-tone": "ok"}},
								},
							},
							{
								ID:      "nd_hero",
								Name:    "Summary hero",
								Kind:    "hero",
								Tag:     "section",
								Classes: []string{"ui-card", "ui-card--hero", "ui-stack"},
								Children: []Node{
									{ID: "nd_hero_eyebrow", Name: "Eyebrow", Kind: "text", Tag: "small", Text: "Current status", Style: map[string]string{"opacity": "0.85"}},
									{ID: "nd_hero_title", Name: "Headline", Kind: "heading", Tag: "h2", Text: "All systems on track", Style: map[string]string{"margin": "0", "font-size": "1.375rem"}},
									{ID: "nd_hero_sub", Name: "Summary", Kind: "text", Tag: "p", Text: "Use this starter canvas to sketch screens, link flows, and export Lit components.", Style: map[string]string{"margin": "0", "opacity": "0.92"}},
								},
							},
							{
								ID:   "nd_metrics_row",
								Name: "Metrics row",
								Kind: "grid",
								Tag:  "div",
								Style: map[string]string{
									"display":               "grid",
									"grid-template-columns": "1fr 1fr",
									"gap":                   "var(--ui-space-3)",
								},
								Children: []Node{
									{
										ID:      "nd_m_primary",
										Name:    "Primary KPI card",
										Kind:    "metric",
										Tag:     "section",
										Classes: []string{"ui-card", "ui-stack"},
										Attrs:   map[string]string{"data-tone": "info"},
										Children: []Node{
											{ID: "nd_m_p_lbl", Name: "Label", Kind: "text", Tag: "span", Text: "Completed", Classes: []string{"ui-metric-label"}},
											{ID: "nd_m_p_val", Name: "Value", Kind: "heading", Tag: "strong", Text: "24", Classes: []string{"ui-metric-value", "ui-num"}},
										},
									},
									{
										ID:      "nd_m_secondary",
										Name:    "Secondary KPI card",
										Kind:    "metric",
										Tag:     "section",
										Classes: []string{"ui-card", "ui-stack"},
										Attrs:   map[string]string{"data-tone": "ok"},
										Children: []Node{
											{ID: "nd_m_s_lbl", Name: "Label", Kind: "text", Tag: "span", Text: "Success rate", Classes: []string{"ui-metric-label"}},
											{ID: "nd_m_s_val", Name: "Value", Kind: "heading", Tag: "strong", Text: "98%", Classes: []string{"ui-metric-value", "ui-num"}},
										},
									},
								},
							},
							{
								ID:      "nd_cta_card",
								Name:    "Quick action card",
								Kind:    "card",
								Tag:     "section",
								Classes: []string{"ui-card", "ui-stack"},
								Children: []Node{
									{ID: "nd_cta_heading", Name: "Card title", Kind: "heading", Tag: "h3", Text: "Quick action", Style: map[string]string{"margin": "0"}},
									{ID: "nd_cta_copy", Name: "Card copy", Kind: "text", Tag: "p", Text: "Click the button below in Prototype Preview to test frame navigation.", Classes: []string{"ui-muted"}, Style: map[string]string{"margin": "0"}},
									{
										ID:      "nd_cta_btn",
										Name:    "Create item button",
										Kind:    "button",
										Tag:     "button",
										Text:    "New item",
										Classes: []string{"ui-btn"},
										Attrs:   map[string]string{"type": "button"},
										Style:   map[string]string{"min-height": "44px"},
										Interaction: &Interaction{
											Trigger:       "click",
											Action:        "navigate",
											TargetFrameID: formID,
											Transition:    "slide-left",
										},
									},
								},
							},
						},
					},
					{
						ID:         formID,
						Name:       "New Item · 390 · Light",
						X:          490,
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
						Children: []Node{
							{
								ID:      "nd_form_top",
								Name:    "Header",
								Kind:    "row",
								Tag:     "header",
								Classes: []string{"ui-row"},
								Style:   map[string]string{"align-items": "center", "gap": "var(--ui-space-3)"},
								Children: []Node{
									{
										ID:      "nd_form_back",
										Name:    "Back button",
										Kind:    "button",
										Tag:     "button",
										Text:    "Back",
										Classes: []string{"ui-btn", "ui-btn--utility", "ui-btn--sm"},
										Attrs:   map[string]string{"type": "button"},
										Style:   map[string]string{"min-height": "44px", "min-width": "44px"},
										Interaction: &Interaction{
											Trigger:       "click",
											Action:        "navigate",
											TargetFrameID: homeID,
											Transition:    "fade",
										},
									},
									{ID: "nd_form_title", Name: "Page title", Kind: "heading", Tag: "h1", Text: "New item", Style: map[string]string{"margin": "0", "font-size": "1.25rem"}},
								},
							},
							{
								ID:      "nd_form_card",
								Name:    "Form card",
								Kind:    "card",
								Tag:     "section",
								Classes: []string{"ui-card", "ui-stack"},
								Children: []Node{
									{ID: "nd_form_lbl", Name: "Title label", Kind: "text", Tag: "label", Text: "Name", Style: map[string]string{"font-weight": "600"}},
									{ID: "nd_form_input", Name: "Title input", Kind: "input", Tag: "input", Classes: []string{"ui-input"}, Attrs: map[string]string{"type": "text", "placeholder": "Enter a name…", "aria-label": "Name"}, Style: map[string]string{"min-height": "44px"}},
									{
										ID:      "nd_form_save",
										Name:    "Save button",
										Kind:    "button",
										Tag:     "button",
										Text:    "Save item",
										Classes: []string{"ui-btn"},
										Attrs:   map[string]string{"type": "button"},
										Style:   map[string]string{"min-height": "44px"},
										Interaction: &Interaction{
											Trigger:       "click",
											Action:        "navigate",
											TargetFrameID: homeID,
											Transition:    "fade",
										},
									},
								},
							},
						},
					},
				},
			},
		},
	}
}
