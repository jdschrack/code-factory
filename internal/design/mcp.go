package design

import (
	"bufio"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"strings"
	"time"
)

const (
	mcpProtocolVersion = "2024-11-05"
	mcpServerName      = "factory-design"
	mcpServerVersion   = "1.0.0"
)

type rpcRequest struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params,omitempty"`
}

type rpcResponse struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id,omitempty"`
	Result  any             `json:"result,omitempty"`
	Error   *rpcError       `json:"error,omitempty"`
}

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type mcpTool struct {
	Name        string         `json:"name"`
	Description string         `json:"description"`
	InputSchema map[string]any `json:"inputSchema"`
}

// ServeMCP runs a newline-delimited JSON-RPC 2.0 MCP server over r/w backed by st.
func ServeMCP(ctx context.Context, st *Store, r io.Reader, w io.Writer) error {
	sc := bufio.NewScanner(r)
	sc.Buffer(make([]byte, 64<<10), 4<<20)
	enc := json.NewEncoder(w)
	enc.SetEscapeHTML(false)

	for sc.Scan() {
		select {
		case <-ctx.Done():
			return ctx.Err()
		default:
		}
		line := strings.TrimSpace(sc.Text())
		if line == "" {
			continue
		}
		var req rpcRequest
		if err := json.Unmarshal([]byte(line), &req); err != nil {
			_ = enc.Encode(rpcResponse{
				JSONRPC: "2.0",
				Error:   &rpcError{Code: -32700, Message: "parse error: " + err.Error()},
			})
			continue
		}
		// Notifications have no ID and receive no response.
		if len(req.ID) == 0 || string(req.ID) == "null" {
			continue
		}
		resp := handleMCPRequest(st, req)
		if err := enc.Encode(resp); err != nil {
			return err
		}
	}
	return sc.Err()
}

func handleMCPRequest(st *Store, req rpcRequest) rpcResponse {
	ok := func(res any) rpcResponse { return rpcResponse{JSONRPC: "2.0", ID: req.ID, Result: res} }
	fail := func(code int, msg string) rpcResponse {
		return rpcResponse{JSONRPC: "2.0", ID: req.ID, Error: &rpcError{Code: code, Message: msg}}
	}

	switch req.Method {
	case "initialize":
		return ok(map[string]any{
			"protocolVersion": mcpProtocolVersion,
			"capabilities":    map[string]any{"tools": map[string]any{}},
			"serverInfo":      map[string]any{"name": mcpServerName, "version": mcpServerVersion},
		})
	case "ping":
		return ok(map[string]any{})
	case "tools/list":
		return ok(map[string]any{"tools": mcpTools()})
	case "tools/call":
		var call struct {
			Name      string          `json:"name"`
			Arguments json.RawMessage `json:"arguments"`
		}
		if err := json.Unmarshal(req.Params, &call); err != nil {
			return fail(-32602, "invalid tools/call params: "+err.Error())
		}
		out, err := dispatchMCPTool(st, call.Name, call.Arguments)
		if err != nil {
			return ok(map[string]any{
				"isError": true,
				"content": []map[string]string{{"type": "text", "text": err.Error()}},
			})
		}
		raw, _ := json.MarshalIndent(out, "", "  ")
		return ok(map[string]any{
			"content": []map[string]string{{"type": "text", "text": string(raw)}},
		})
	default:
		return fail(-32601, "method not found: "+req.Method)
	}
}

// ToolSchemas is the tools/list payload, for the context audit.
func ToolSchemas() []byte {
	raw, _ := json.Marshal(mcpTools())
	return raw
}

func mcpTools() []mcpTool {
	obj := func(props map[string]any, req ...string) map[string]any {
		m := map[string]any{"type": "object", "properties": props}
		if len(req) > 0 {
			m["required"] = req
		}
		return m
	}
	str := func(desc string) map[string]any { return map[string]any{"type": "string", "description": desc} }
	num := func(desc string) map[string]any { return map[string]any{"type": "number", "description": desc} }
	boolean := func(desc string) map[string]any { return map[string]any{"type": "boolean", "description": desc} }

	return []mcpTool{
		{
			Name:        "design_list_documents",
			Description: "List all design studio documents in design/studio/.",
			InputSchema: obj(map[string]any{}),
		},
		{
			Name:        "design_get_context",
			Description: "Return the human designer's currently active document, page, frame, and selected node in the browser studio.",
			InputSchema: obj(map[string]any{}),
		},
		{
			Name:        "design_create_document",
			Description: "Create a new Lit-first design document in design/studio/.",
			InputSchema: obj(map[string]any{
				"id":      str("Lowercase slug (e.g. 'onboarding'); derived from name if omitted."),
				"name":    str("Human title for the design document."),
				"starter": boolean("If true, seed with a 2-frame prototype-linked starter flow."),
				"actor":   str("Agent name recorded in updated_by (e.g. 'designer')."),
			}, "name"),
		},
		{
			Name:        "design_get_document",
			Description: "Read a design document. Set summary=true to return pages/frames/comments without deep node details.",
			InputSchema: obj(map[string]any{
				"doc_id":  str("Document slug."),
				"summary": boolean("If true, return a compact outline."),
			}, "doc_id"),
		},
		{
			Name:        "design_add_page",
			Description: "Add a new page to a design document.",
			InputSchema: obj(map[string]any{
				"doc_id": str("Document slug."),
				"name":   str("Page name."),
				"actor":  str("Agent name."),
			}, "doc_id", "name"),
		},
		{
			Name:        "design_add_frame",
			Description: "Add a responsive artboard frame (e.g., 390, 412, 768, 1024, 1280, 1440) to a page.",
			InputSchema: obj(map[string]any{
				"doc_id":     str("Document slug."),
				"page_id":    str("Target page ID (defaults to first page)."),
				"name":       str("Frame name (e.g. 'Overview · 390 · Dark')."),
				"width":      num("Width in px (default 390)."),
				"height":     num("Height in px (default 780)."),
				"x":          num("Canvas X position."),
				"y":          num("Canvas Y position."),
				"theme":      str("Theme: light, dark, or hc."),
				"background": str("CSS token or color (default var(--ui-surface-ground))."),
				"style":      map[string]any{"type": "object", "description": "CSS properties for the frame container."},
				"actor":      str("Agent name."),
			}, "doc_id", "name"),
		},
		{
			Name:        "design_update_frame",
			Description: "Update an existing frame's title, dimensions, position, theme, background, or container styles.",
			InputSchema: obj(map[string]any{
				"doc_id":     str("Document slug."),
				"frame_id":   str("Frame ID."),
				"name":       str("New frame name."),
				"width":      num("New width in px."),
				"height":     num("New height in px."),
				"x":          num("New canvas X."),
				"y":          num("New canvas Y."),
				"theme":      str("New theme: light, dark, or hc."),
				"background": str("New background token/color."),
				"style":      map[string]any{"type": "object", "description": "CSS properties to merge into frame style."},
				"actor":      str("Agent name."),
			}, "doc_id", "frame_id"),
		},
		{
			Name:        "design_delete_frame",
			Description: "Delete a frame by ID.",
			InputSchema: obj(map[string]any{
				"doc_id":   str("Document slug."),
				"frame_id": str("Frame ID to remove."),
				"actor":    str("Agent name."),
			}, "doc_id", "frame_id"),
		},
		{
			Name:        "design_add_node",
			Description: "Insert a Lit/HTML UI node (with optional nested children) into a frame or parent node.",
			InputSchema: obj(map[string]any{
				"doc_id":    str("Document slug."),
				"parent_id": str("Frame ID or parent Node ID."),
				"index":     num("Optional 0-based insertion index (appends if omitted)."),
				"node":      map[string]any{"type": "object", "description": "Node JSON: {name, kind, tag?, text?, classes?, attrs?, style?, interaction?, children?}."},
				"actor":     str("Agent name."),
			}, "doc_id", "parent_id", "node"),
		},
		{
			Name:        "design_update_node",
			Description: "Update an existing node's name, kind, tag, text, classes, attrs, style, or interaction.",
			InputSchema: obj(map[string]any{
				"doc_id":        str("Document slug."),
				"node_id":       str("Target node ID."),
				"name":          str("New layer name."),
				"kind":          str("New node kind."),
				"tag":           str("New HTML or Lit custom-element tag."),
				"text":          str("New text content."),
				"classes":       map[string]any{"type": "array", "items": map[string]any{"type": "string"}, "description": "Replace CSS classes."},
				"attrs":         map[string]any{"type": "object", "description": "Attributes to merge (set value to '' to keep boolean attr)."},
				"style":         map[string]any{"type": "object", "description": "CSS styles to merge (empty string removes a property)."},
				"replace_style": boolean("If true, replace style map instead of merging."),
				"actor":         str("Agent name."),
			}, "doc_id", "node_id"),
		},
		{
			Name:        "design_move_node",
			Description: "Move or reorder a node into another frame or parent container.",
			InputSchema: obj(map[string]any{
				"doc_id":        str("Document slug."),
				"node_id":       str("Node ID to move."),
				"new_parent_id": str("Destination frame ID or container node ID."),
				"index":         num("Optional 0-based destination index."),
				"actor":         str("Agent name."),
			}, "doc_id", "node_id", "new_parent_id"),
		},
		{
			Name:        "design_delete_node",
			Description: "Remove a node and its descendants from a design document.",
			InputSchema: obj(map[string]any{
				"doc_id":  str("Document slug."),
				"node_id": str("Node ID to delete."),
				"actor":   str("Agent name."),
			}, "doc_id", "node_id"),
		},
		{
			Name:        "design_set_interaction",
			Description: "Wire or clear a prototype interaction (click -> navigate/overlay/back) on a node.",
			InputSchema: obj(map[string]any{
				"doc_id":          str("Document slug."),
				"node_id":         str("Source node ID."),
				"action":          str("navigate, overlay, back, or empty to clear."),
				"target_frame_id": str("Destination frame ID (required for navigate/overlay)."),
				"transition":      str("instant, fade, or slide-left."),
				"actor":           str("Agent name."),
			}, "doc_id", "node_id"),
		},
		{
			Name:        "design_list_tokens",
			Description: "List design tokens from design/system/tokens.json (or built-in defaults), optionally filtered by query.",
			InputSchema: obj(map[string]any{
				"query": str("Optional case-insensitive substring filter."),
			}),
		},
		{
			Name:        "design_comment",
			Description: "Collaborate on canvas comment pins: add a pin, reply to a pin, or toggle resolved state.",
			InputSchema: obj(map[string]any{
				"doc_id":     str("Document slug."),
				"action":     str("add, reply, or resolve."),
				"comment_id": str("Pin ID (required for reply/resolve)."),
				"page_id":    str("Page ID (for add)."),
				"frame_id":   str("Optional frame ID (for add)."),
				"node_id":    str("Optional node ID (for add)."),
				"x":          num("Canvas X coordinate (for add)."),
				"y":          num("Canvas Y coordinate (for add)."),
				"body":       str("Comment or reply text."),
				"resolved":   boolean("Resolved state (for resolve)."),
				"actor":      str("Author name (e.g. 'designer')."),
			}, "doc_id", "action"),
		},
		{
			Name:        "design_audit",
			Description: "Run design audit (44px touch targets, a11y labels, token usage, broken prototype links, open pins).",
			InputSchema: obj(map[string]any{
				"doc_id":   str("Document slug."),
				"frame_id": str("Optional frame ID to scope audit."),
			}, "doc_id"),
		},
		{
			Name:        "design_export_code",
			Description: "Export a frame, node, or component as a Lit 3 Web Component (LitElement + html + css) and standalone HTML/CSS.",
			InputSchema: obj(map[string]any{
				"doc_id":    str("Document slug."),
				"target_id": str("Frame ID, Node ID, or Component ID (defaults to first frame)."),
				"format":    str("all (default), lit, or html-css."),
			}, "doc_id"),
		},
		{
			Name:        "design_upsert_component",
			Description: "Define or update a reusable Lit component blueprint in the document.",
			InputSchema: obj(map[string]any{
				"doc_id":      str("Document slug."),
				"name":        str("Component display name."),
				"tag":         str("Custom element tag (kebab-case, e.g. 'ui-status-card')."),
				"description": str("Short usage note."),
				"props":       map[string]any{"type": "object", "description": "Default property values."},
				"template":    map[string]any{"type": "object", "description": "Root Node tree for the component."},
				"actor":       str("Agent name."),
			}, "doc_id", "name", "tag", "template"),
		},
		{
			Name:        "design_list_blocks",
			Description: "List all editable shared workspace blocks in design/studio/blocks.json.",
			InputSchema: obj(map[string]any{}),
		},
		{
			Name:        "design_upsert_block",
			Description: "Create or update a shared workspace block in design/studio/blocks.json.",
			InputSchema: obj(map[string]any{
				"id":          str("Optional existing block ID to update."),
				"group":       str("Category group (e.g. 'Layout', 'Content', 'Controls', 'Lit Element')."),
				"name":        str("Block display name."),
				"description": str("Short description."),
				"template":    map[string]any{"type": "object", "description": "Root Node tree for the block."},
				"actor":       str("Agent name."),
			}, "name", "template"),
		},
		{
			Name:        "design_delete_block",
			Description: "Delete a shared workspace block by ID from design/studio/blocks.json.",
			InputSchema: obj(map[string]any{
				"id":    str("Block ID to delete."),
				"actor": str("Agent name."),
			}, "id"),
		},
	}
}

func dispatchMCPTool(st *Store, name string, rawArgs json.RawMessage) (any, error) {
	if len(rawArgs) == 0 {
		rawArgs = []byte("{}")
	}
	switch name {
	case "design_list_documents":
		docs, err := st.List()
		if err != nil {
			return nil, err
		}
		return map[string]any{"documents": docs}, nil

	case "design_get_context":
		ctx, err := st.ReadContext()
		if err != nil {
			return nil, err
		}
		return ctx, nil

	case "design_create_document":
		var in struct {
			ID      string `json:"id"`
			Name    string `json:"name"`
			Starter bool   `json:"starter"`
			Actor   string `json:"actor"`
		}
		if err := json.Unmarshal(rawArgs, &in); err != nil {
			return nil, err
		}
		return st.Create(in.ID, in.Name, in.Starter, defaultActor(in.Actor))

	case "design_get_document":
		var in struct {
			DocID   string `json:"doc_id"`
			Summary bool   `json:"summary"`
		}
		if err := json.Unmarshal(rawArgs, &in); err != nil {
			return nil, err
		}
		doc, err := st.Get(in.DocID)
		if err != nil {
			return nil, err
		}
		if !in.Summary {
			return doc, nil
		}
		type frameOutline struct {
			ID     string  `json:"id"`
			Name   string  `json:"name"`
			Width  float64 `json:"width"`
			Height float64 `json:"height"`
			Theme  string  `json:"theme"`
			Nodes  int     `json:"nodes"`
		}
		type pageOutline struct {
			ID     string         `json:"id"`
			Name   string         `json:"name"`
			Frames []frameOutline `json:"frames"`
		}
		pages := make([]pageOutline, len(doc.Pages))
		for i, p := range doc.Pages {
			fr := make([]frameOutline, len(p.Frames))
			for j, f := range p.Frames {
				fr[j] = frameOutline{ID: f.ID, Name: f.Name, Width: f.Width, Height: f.Height, Theme: f.Theme, Nodes: countNodes(f.Children)}
			}
			pages[i] = pageOutline{ID: p.ID, Name: p.Name, Frames: fr}
		}
		return map[string]any{
			"id":         doc.ID,
			"name":       doc.Name,
			"version":    doc.Version,
			"updated_at": doc.UpdatedAt,
			"updated_by": doc.UpdatedBy,
			"pages":      pages,
			"comments":   doc.Comments,
		}, nil

	case "design_add_page":
		var in struct {
			DocID string `json:"doc_id"`
			Name  string `json:"name"`
			Actor string `json:"actor"`
		}
		if err := json.Unmarshal(rawArgs, &in); err != nil {
			return nil, err
		}
		var pageID string
		doc, err := st.Mutate(in.DocID, defaultActor(in.Actor), func(d *Document) error {
			pageID = NewID("pg")
			d.Pages = append(d.Pages, Page{ID: pageID, Name: in.Name, Frames: []Frame{}})
			return nil
		})
		if err != nil {
			return nil, err
		}
		return map[string]any{"page_id": pageID, "version": doc.Version}, nil

	case "design_add_frame":
		var in struct {
			DocID      string            `json:"doc_id"`
			PageID     string            `json:"page_id"`
			Name       string            `json:"name"`
			Width      float64           `json:"width"`
			Height     float64           `json:"height"`
			X          *float64          `json:"x"`
			Y          *float64          `json:"y"`
			Theme      string            `json:"theme"`
			Background string            `json:"background"`
			Style      map[string]string `json:"style"`
			Actor      string            `json:"actor"`
		}
		if err := json.Unmarshal(rawArgs, &in); err != nil {
			return nil, err
		}
		var created Frame
		doc, err := st.Mutate(in.DocID, defaultActor(in.Actor), func(d *Document) error {
			var p *Page
			if in.PageID == "" && len(d.Pages) > 0 {
				p = &d.Pages[0]
			} else {
				p, _ = d.FindPage(in.PageID)
			}
			if p == nil {
				return fmt.Errorf("%w: page %q", ErrNotFound, in.PageID)
			}
			x, y := 40.0, 40.0
			for _, f := range p.Frames {
				if right := f.X + f.Width + 60; right > x {
					x = right
				}
			}
			if in.X != nil {
				x = *in.X
			}
			if in.Y != nil {
				y = *in.Y
			}
			style := map[string]string{
				"display":        "flex",
				"flex-direction": "column",
				"gap":            "var(--ui-space-4)",
				"padding":        "var(--ui-space-4)",
			}
			for k, v := range in.Style {
				style[k] = v
			}
			bg := in.Background
			if bg == "" {
				bg = "var(--ui-surface-ground)"
			}
			created = Frame{
				ID:         NewID("fr"),
				Name:       in.Name,
				X:          x,
				Y:          y,
				Width:      in.Width,
				Height:     in.Height,
				Theme:      in.Theme,
				Background: bg,
				Style:      style,
				Children:   []Node{},
			}
			p.Frames = append(p.Frames, created)
			return nil
		})
		if err != nil {
			return nil, err
		}
		return map[string]any{"frame_id": created.ID, "version": doc.Version}, nil

	case "design_update_frame":
		var in struct {
			DocID      string            `json:"doc_id"`
			FrameID    string            `json:"frame_id"`
			Name       *string           `json:"name"`
			Width      *float64          `json:"width"`
			Height     *float64          `json:"height"`
			X          *float64          `json:"x"`
			Y          *float64          `json:"y"`
			Theme      *string           `json:"theme"`
			Background *string           `json:"background"`
			Style      map[string]string `json:"style"`
			Actor      string            `json:"actor"`
		}
		if err := json.Unmarshal(rawArgs, &in); err != nil {
			return nil, err
		}
		doc, err := st.Mutate(in.DocID, defaultActor(in.Actor), func(d *Document) error {
			_, f, _ := d.FindFrame(in.FrameID)
			if f == nil {
				return fmt.Errorf("%w: frame %q", ErrNotFound, in.FrameID)
			}
			if in.Name != nil {
				f.Name = *in.Name
			}
			if in.Width != nil {
				f.Width = *in.Width
			}
			if in.Height != nil {
				f.Height = *in.Height
			}
			if in.X != nil {
				f.X = *in.X
			}
			if in.Y != nil {
				f.Y = *in.Y
			}
			if in.Theme != nil {
				f.Theme = *in.Theme
			}
			if in.Background != nil {
				f.Background = *in.Background
			}
			if len(in.Style) > 0 {
				if f.Style == nil {
					f.Style = map[string]string{}
				}
				for k, v := range in.Style {
					if strings.TrimSpace(v) == "" {
						delete(f.Style, normalizeCSSProp(k))
					} else {
						f.Style[k] = v
					}
				}
			}
			return nil
		})
		if err != nil {
			return nil, err
		}
		return map[string]any{"frame_id": in.FrameID, "version": doc.Version}, nil

	case "design_delete_frame":
		var in struct {
			DocID   string `json:"doc_id"`
			FrameID string `json:"frame_id"`
			Actor   string `json:"actor"`
		}
		if err := json.Unmarshal(rawArgs, &in); err != nil {
			return nil, err
		}
		doc, err := st.Mutate(in.DocID, defaultActor(in.Actor), func(d *Document) error {
			p, _, idx := d.FindFrame(in.FrameID)
			if p == nil {
				return fmt.Errorf("%w: frame %q", ErrNotFound, in.FrameID)
			}
			p.Frames = append(p.Frames[:idx], p.Frames[idx+1:]...)
			return nil
		})
		if err != nil {
			return nil, err
		}
		return map[string]any{"deleted": in.FrameID, "version": doc.Version}, nil

	case "design_add_node":
		var in struct {
			DocID    string `json:"doc_id"`
			ParentID string `json:"parent_id"`
			Index    *int   `json:"index"`
			Node     Node   `json:"node"`
			Actor    string `json:"actor"`
		}
		if err := json.Unmarshal(rawArgs, &in); err != nil {
			return nil, err
		}
		if strings.TrimSpace(in.Node.ID) == "" {
			in.Node.ID = NewID("nd")
		}
		doc, err := st.Mutate(in.DocID, defaultActor(in.Actor), func(d *Document) error {
			if _, f, _ := d.FindFrame(in.ParentID); f != nil {
				f.Children = insertNode(f.Children, in.Node, in.Index)
				return nil
			}
			if _, _, _, parent, _ := d.FindNode(in.ParentID); parent != nil {
				parent.Children = insertNode(parent.Children, in.Node, in.Index)
				return nil
			}
			return fmt.Errorf("%w: parent %q", ErrNotFound, in.ParentID)
		})
		if err != nil {
			return nil, err
		}
		return map[string]any{"node_id": in.Node.ID, "version": doc.Version}, nil

	case "design_update_node":
		var in struct {
			DocID        string            `json:"doc_id"`
			NodeID       string            `json:"node_id"`
			Name         *string           `json:"name"`
			Kind         *string           `json:"kind"`
			Tag          *string           `json:"tag"`
			Text         *string           `json:"text"`
			Classes      *[]string         `json:"classes"`
			Attrs        map[string]string `json:"attrs"`
			Style        map[string]string `json:"style"`
			ReplaceStyle bool              `json:"replace_style"`
			Actor        string            `json:"actor"`
		}
		if err := json.Unmarshal(rawArgs, &in); err != nil {
			return nil, err
		}
		doc, err := st.Mutate(in.DocID, defaultActor(in.Actor), func(d *Document) error {
			_, _, _, n, _ := d.FindNode(in.NodeID)
			if n == nil {
				return fmt.Errorf("%w: node %q", ErrNotFound, in.NodeID)
			}
			if in.Name != nil {
				n.Name = *in.Name
			}
			if in.Kind != nil {
				n.Kind = *in.Kind
			}
			if in.Tag != nil {
				n.Tag = *in.Tag
			}
			if in.Text != nil {
				n.Text = *in.Text
			}
			if in.Classes != nil {
				n.Classes = *in.Classes
			}
			if in.Attrs != nil {
				if n.Attrs == nil {
					n.Attrs = map[string]string{}
				}
				for k, v := range in.Attrs {
					n.Attrs[k] = v
				}
			}
			if in.Style != nil {
				if in.ReplaceStyle || n.Style == nil {
					n.Style = map[string]string{}
				}
				for k, v := range in.Style {
					if strings.TrimSpace(v) == "" {
						delete(n.Style, normalizeCSSProp(k))
					} else {
						n.Style[k] = v
					}
				}
			}
			return nil
		})
		if err != nil {
			return nil, err
		}
		return map[string]any{"node_id": in.NodeID, "version": doc.Version}, nil

	case "design_move_node":
		var in struct {
			DocID       string `json:"doc_id"`
			NodeID      string `json:"node_id"`
			NewParentID string `json:"new_parent_id"`
			Index       *int   `json:"index"`
			Actor       string `json:"actor"`
		}
		if err := json.Unmarshal(rawArgs, &in); err != nil {
			return nil, err
		}
		doc, err := st.Mutate(in.DocID, defaultActor(in.Actor), func(d *Document) error {
			if in.NodeID == in.NewParentID {
				return fmt.Errorf("%w: cannot move node into itself", ErrValidation)
			}
			_, srcFrame, srcParent, node, srcIdx := d.FindNode(in.NodeID)
			if node == nil {
				return fmt.Errorf("%w: node %q", ErrNotFound, in.NodeID)
			}
			if containsNodeID(node.Children, in.NewParentID) {
				return fmt.Errorf("%w: cannot move node into its own descendant", ErrValidation)
			}
			moving := *node
			if srcParent == nil {
				srcFrame.Children = append(srcFrame.Children[:srcIdx], srcFrame.Children[srcIdx+1:]...)
			} else {
				srcParent.Children = append(srcParent.Children[:srcIdx], srcParent.Children[srcIdx+1:]...)
			}
			if _, dstFrame, _ := d.FindFrame(in.NewParentID); dstFrame != nil {
				dstFrame.Children = insertNode(dstFrame.Children, moving, in.Index)
				return nil
			}
			if _, _, _, dstParent, _ := d.FindNode(in.NewParentID); dstParent != nil {
				dstParent.Children = insertNode(dstParent.Children, moving, in.Index)
				return nil
			}
			return fmt.Errorf("%w: destination %q", ErrNotFound, in.NewParentID)
		})
		if err != nil {
			return nil, err
		}
		return map[string]any{"moved": in.NodeID, "parent_id": in.NewParentID, "version": doc.Version}, nil

	case "design_delete_node":
		var in struct {
			DocID  string `json:"doc_id"`
			NodeID string `json:"node_id"`
			Actor  string `json:"actor"`
		}
		if err := json.Unmarshal(rawArgs, &in); err != nil {
			return nil, err
		}
		doc, err := st.Mutate(in.DocID, defaultActor(in.Actor), func(d *Document) error {
			_, f, parent, node, idx := d.FindNode(in.NodeID)
			if node == nil {
				return fmt.Errorf("%w: node %q", ErrNotFound, in.NodeID)
			}
			if parent == nil {
				f.Children = append(f.Children[:idx], f.Children[idx+1:]...)
			} else {
				parent.Children = append(parent.Children[:idx], parent.Children[idx+1:]...)
			}
			return nil
		})
		if err != nil {
			return nil, err
		}
		return map[string]any{"deleted": in.NodeID, "version": doc.Version}, nil

	case "design_set_interaction":
		var in struct {
			DocID         string `json:"doc_id"`
			NodeID        string `json:"node_id"`
			Action        string `json:"action"`
			TargetFrameID string `json:"target_frame_id"`
			Transition    string `json:"transition"`
			Actor         string `json:"actor"`
		}
		if err := json.Unmarshal(rawArgs, &in); err != nil {
			return nil, err
		}
		doc, err := st.Mutate(in.DocID, defaultActor(in.Actor), func(d *Document) error {
			_, _, _, n, _ := d.FindNode(in.NodeID)
			if n == nil {
				return fmt.Errorf("%w: node %q", ErrNotFound, in.NodeID)
			}
			if strings.TrimSpace(in.Action) == "" {
				n.Interaction = nil
				return nil
			}
			n.Interaction = &Interaction{
				Trigger:       "click",
				Action:        in.Action,
				TargetFrameID: in.TargetFrameID,
				Transition:    in.Transition,
			}
			return nil
		})
		if err != nil {
			return nil, err
		}
		return map[string]any{"node_id": in.NodeID, "version": doc.Version}, nil

	case "design_list_tokens":
		var in struct {
			Query string `json:"query"`
		}
		if err := json.Unmarshal(rawArgs, &in); err != nil {
			return nil, err
		}
		raw, err := st.LoadTokens()
		if err != nil {
			return nil, err
		}
		q := strings.ToLower(strings.TrimSpace(in.Query))
		if q == "" {
			return raw, nil
		}
		// Flatten matching token records across top-level categories.
		var matches []any
		for cat, section := range raw {
			m, ok := section.(map[string]any)
			if !ok {
				continue
			}
			rawList := m["tokens"]
			bList, err := json.Marshal(rawList)
			if err != nil {
				continue
			}
			var list []any
			if json.Unmarshal(bList, &list) != nil {
				continue
			}
			for _, item := range list {
				b, _ := json.Marshal(item)
				if strings.Contains(strings.ToLower(string(b)), q) || strings.Contains(strings.ToLower(cat), q) {
					matches = append(matches, item)
				}
			}
		}
		return map[string]any{"query": in.Query, "count": len(matches), "tokens": matches}, nil

	case "design_comment":
		var in struct {
			DocID     string  `json:"doc_id"`
			Action    string  `json:"action"`
			CommentID string  `json:"comment_id"`
			PageID    string  `json:"page_id"`
			FrameID   string  `json:"frame_id"`
			NodeID    string  `json:"node_id"`
			X         float64 `json:"x"`
			Y         float64 `json:"y"`
			Body      string  `json:"body"`
			Resolved  bool    `json:"resolved"`
			Actor     string  `json:"actor"`
		}
		if err := json.Unmarshal(rawArgs, &in); err != nil {
			return nil, err
		}
		actor := defaultActor(in.Actor)
		var outID string
		doc, err := st.Mutate(in.DocID, actor, func(d *Document) error {
			switch in.Action {
			case "add":
				if strings.TrimSpace(in.Body) == "" {
					return fmt.Errorf("%w: comment body is empty", ErrValidation)
				}
				pageID := in.PageID
				if pageID == "" && len(d.Pages) > 0 {
					pageID = d.Pages[0].ID
				}
				outID = NewID("pin")
				d.Comments = append(d.Comments, Comment{
					ID:        outID,
					PageID:    pageID,
					FrameID:   in.FrameID,
					NodeID:    in.NodeID,
					X:         in.X,
					Y:         in.Y,
					Author:    actor,
					Body:      strings.TrimSpace(in.Body),
					CreatedAt: time.Now().UTC().Format(time.RFC3339),
				})
				return nil
			case "reply":
				if strings.TrimSpace(in.Body) == "" {
					return fmt.Errorf("%w: reply body is empty", ErrValidation)
				}
				for i := range d.Comments {
					if d.Comments[i].ID == in.CommentID {
						outID = NewID("rep")
						d.Comments[i].Replies = append(d.Comments[i].Replies, CommentReply{
							ID:        outID,
							Author:    actor,
							Body:      strings.TrimSpace(in.Body),
							CreatedAt: time.Now().UTC().Format(time.RFC3339),
						})
						return nil
					}
				}
				return fmt.Errorf("%w: comment %q", ErrNotFound, in.CommentID)
			case "resolve":
				for i := range d.Comments {
					if d.Comments[i].ID == in.CommentID {
						outID = in.CommentID
						d.Comments[i].Resolved = in.Resolved
						return nil
					}
				}
				return fmt.Errorf("%w: comment %q", ErrNotFound, in.CommentID)
			default:
				return fmt.Errorf("%w: unknown comment action %q", ErrValidation, in.Action)
			}
		})
		if err != nil {
			return nil, err
		}
		return map[string]any{"id": outID, "version": doc.Version}, nil

	case "design_audit":
		var in struct {
			DocID   string `json:"doc_id"`
			FrameID string `json:"frame_id"`
		}
		if err := json.Unmarshal(rawArgs, &in); err != nil {
			return nil, err
		}
		doc, err := st.Get(in.DocID)
		if err != nil {
			return nil, err
		}
		return Audit(doc, in.FrameID), nil

	case "design_export_code":
		var in struct {
			DocID    string `json:"doc_id"`
			TargetID string `json:"target_id"`
			Format   string `json:"format"`
		}
		if err := json.Unmarshal(rawArgs, &in); err != nil {
			return nil, err
		}
		doc, err := st.Get(in.DocID)
		if err != nil {
			return nil, err
		}
		res, err := ExportCode(doc, in.TargetID)
		if err != nil {
			return nil, err
		}
		switch in.Format {
		case "lit":
			return map[string]any{"target_id": res.TargetID, "tag_name": res.TagName, "class_name": res.ClassName, "lit": res.Lit}, nil
		case "html-css":
			return map[string]any{"target_id": res.TargetID, "html": res.HTML, "css": res.CSS}, nil
		default:
			return res, nil
		}

	case "design_upsert_component":
		var in struct {
			DocID       string            `json:"doc_id"`
			Name        string            `json:"name"`
			Tag         string            `json:"tag"`
			Description string            `json:"description"`
			Props       map[string]string `json:"props"`
			Template    Node              `json:"template"`
			Actor       string            `json:"actor"`
		}
		if err := json.Unmarshal(rawArgs, &in); err != nil {
			return nil, err
		}
		var cmpID string
		doc, err := st.Mutate(in.DocID, defaultActor(in.Actor), func(d *Document) error {
			for i := range d.Components {
				if d.Components[i].Tag == strings.ToLower(strings.TrimSpace(in.Tag)) {
					cmpID = d.Components[i].ID
					d.Components[i].Name = in.Name
					d.Components[i].Description = in.Description
					d.Components[i].Props = in.Props
					d.Components[i].Template = in.Template
					return nil
				}
			}
			cmpID = NewID("cmp")
			d.Components = append(d.Components, ComponentDef{
				ID:          cmpID,
				Name:        in.Name,
				Tag:         in.Tag,
				Description: in.Description,
				Props:       in.Props,
				Template:    in.Template,
			})
			return nil
		})
		if err != nil {
			return nil, err
		}
		return map[string]any{"component_id": cmpID, "version": doc.Version}, nil

	case "design_list_blocks":
		return st.GetBlocks()

	case "design_upsert_block":
		var in struct {
			ID          string `json:"id"`
			Group       string `json:"group"`
			Name        string `json:"name"`
			Description string `json:"description"`
			Template    Node   `json:"template"`
			Actor       string `json:"actor"`
		}
		if err := json.Unmarshal(rawArgs, &in); err != nil {
			return nil, err
		}
		lib, err := st.GetBlocks()
		if err != nil {
			return nil, err
		}
		blockID := strings.TrimSpace(in.ID)
		updated := false
		if blockID != "" {
			for i := range lib.Blocks {
				if lib.Blocks[i].ID == blockID {
					lib.Blocks[i].Group = in.Group
					lib.Blocks[i].Name = in.Name
					lib.Blocks[i].Description = in.Description
					lib.Blocks[i].Template = in.Template
					updated = true
					break
				}
			}
		}
		if !updated {
			if blockID == "" {
				blockID = NewID("blk")
			}
			lib.Blocks = append(lib.Blocks, BlockDef{
				ID:          blockID,
				Group:       in.Group,
				Name:        in.Name,
				Description: in.Description,
				Template:    in.Template,
			})
		}
		saved, err := st.SaveBlocks(lib, defaultActor(in.Actor))
		if err != nil {
			return nil, err
		}
		return map[string]any{"block_id": blockID, "version": saved.Version}, nil

	case "design_delete_block":
		var in struct {
			ID    string `json:"id"`
			Actor string `json:"actor"`
		}
		if err := json.Unmarshal(rawArgs, &in); err != nil {
			return nil, err
		}
		lib, err := st.GetBlocks()
		if err != nil {
			return nil, err
		}
		next := make([]BlockDef, 0, len(lib.Blocks))
		found := false
		for _, b := range lib.Blocks {
			if b.ID == in.ID {
				found = true
				continue
			}
			next = append(next, b)
		}
		if !found {
			return nil, fmt.Errorf("%w: block %q", ErrNotFound, in.ID)
		}
		lib.Blocks = next
		saved, err := st.SaveBlocks(lib, defaultActor(in.Actor))
		if err != nil {
			return nil, err
		}
		return map[string]any{"deleted": in.ID, "version": saved.Version}, nil

	default:
		return nil, fmt.Errorf("unknown tool: %s", name)
	}
}

func defaultActor(actor string) string {
	actor = strings.TrimSpace(actor)
	if actor == "" {
		return "mcp"
	}
	return actor
}

func insertNode(list []Node, n Node, index *int) []Node {
	if index == nil || *index < 0 || *index >= len(list) {
		return append(list, n)
	}
	i := *index
	out := make([]Node, 0, len(list)+1)
	out = append(out, list[:i]...)
	out = append(out, n)
	out = append(out, list[i:]...)
	return out
}

func countNodes(nodes []Node) int {
	n := len(nodes)
	for i := range nodes {
		n += countNodes(nodes[i].Children)
	}
	return n
}

func containsNodeID(nodes []Node, target string) bool {
	for i := range nodes {
		if nodes[i].ID == target || containsNodeID(nodes[i].Children, target) {
			return true
		}
	}
	return false
}
