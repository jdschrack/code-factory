package design

import (
	"fmt"
	"html"
	"sort"
	"strings"
)

// ExportResult holds generated Lit component, standalone HTML, and CSS for a frame or node.
type ExportResult struct {
	TargetID   string `json:"target_id"`
	TargetName string `json:"target_name"`
	TagName    string `json:"tag_name"`
	ClassName  string `json:"class_name"`
	Lit        string `json:"lit"`
	HTML       string `json:"html"`
	CSS        string `json:"css"`
}

var voidHTMLTags = map[string]bool{
	"hr": true, "img": true, "input": true, "br": true,
}

// ExportCode generates Lit 3 component source and standalone HTML + CSS for a frame, node, or component ID.
// If targetID is empty, the first frame of the first page is exported.
func ExportCode(doc *Document, targetID string) (ExportResult, error) {
	if doc == nil {
		return ExportResult{}, ErrNotFound
	}
	if targetID == "" {
		if len(doc.Pages) > 0 && len(doc.Pages[0].Frames) > 0 {
			targetID = doc.Pages[0].Frames[0].ID
		} else {
			return ExportResult{}, ErrNotFound
		}
	}

	for i := range doc.Components {
		if doc.Components[i].ID == targetID || doc.Components[i].Tag == targetID {
			return exportComponent(&doc.Components[i]), nil
		}
	}
	if _, frame, _ := doc.FindFrame(targetID); frame != nil {
		return exportFrame(frame), nil
	}
	if _, _, _, node, _ := doc.FindNode(targetID); node != nil {
		return exportNode(node), nil
	}
	return ExportResult{}, ErrNotFound
}

func exportComponent(c *ComponentDef) ExportResult {
	tag := c.Tag
	if !customTagRe.MatchString(tag) {
		tag = "ui-" + Slugify(c.Name)
		if !customTagRe.MatchString(tag) {
			tag = "ui-component"
		}
	}
	cls := toPascalCase(tag)

	var htmlRules []string
	var htmlBuf strings.Builder
	renderNodeTree(&c.Template, &htmlBuf, &htmlRules, map[string]int{}, false, "", false)

	litRules := []string{":host {\n  display: block;\n}"}
	var litBuf strings.Builder
	renderNodeTree(&c.Template, &litBuf, &litRules, map[string]int{}, true, "      ", true)

	return ExportResult{
		TargetID:   c.ID,
		TargetName: c.Name,
		TagName:    tag,
		ClassName:  cls,
		HTML:       strings.TrimRight(htmlBuf.String(), "\n"),
		CSS:        strings.Join(litRules, "\n\n"),
		Lit:        buildLitComponentWithProps(cls, tag, strings.Join(litRules, "\n\n"), strings.TrimRight(litBuf.String(), "\n"), hasInteractions(&c.Template), c.Props),
	}
}

func exportFrame(f *Frame) ExportResult {
	slug := Slugify(f.Name)
	tag := "ui-" + slug
	if !customTagRe.MatchString(tag) {
		tag = "ui-screen"
	}
	cls := toPascalCase(tag)

	var cssRules []string
	var htmlBuf, litBuf strings.Builder

	// Frame root styling for CSS and Lit :host.
	frameProps := mergeFrameStyle(f)
	cssRules = append(cssRules, formatRule(".ui-screen", frameProps))

	classNames := map[string]int{}
	renderChildren := func(buf *strings.Builder, isLit bool, indent string) {
		for i := range f.Children {
			renderNodeTree(&f.Children[i], buf, &cssRules, classNames, isLit, indent, isLit)
		}
	}

	fmt.Fprintf(&htmlBuf, "<div class=\"ui-screen\" data-theme=\"%s\">\n", html.EscapeString(f.Theme))
	renderChildren(&htmlBuf, false, "  ")
	htmlBuf.WriteString("</div>\n")

	// Reset CSS rules for Lit pass so selectors are not duplicated.
	cssRules = []string{formatHostRule(f, frameProps)}
	classNames = map[string]int{}
	renderChildren(&litBuf, true, "      ")

	var litCSS strings.Builder
	litCSS.WriteString(strings.Join(cssRules, "\n\n"))

	// Rebuild standalone HTML CSS cleanly.
	standaloneRules := []string{formatRule(".ui-screen", frameProps)}
	standaloneSeen := map[string]int{}
	var throwaway strings.Builder
	for i := range f.Children {
		renderNodeTree(&f.Children[i], &throwaway, &standaloneRules, standaloneSeen, false, "  ", false)
	}

	return ExportResult{
		TargetID:   f.ID,
		TargetName: f.Name,
		TagName:    tag,
		ClassName:  cls,
		HTML:       strings.TrimRight(htmlBuf.String(), "\n"),
		CSS:        strings.Join(standaloneRules, "\n\n"),
		Lit:        buildLitComponent(cls, tag, litCSS.String(), strings.TrimRight(litBuf.String(), "\n"), hasInteractionsInSlice(f.Children)),
	}
}

func exportNode(n *Node) ExportResult {
	slug := Slugify(n.Name)
	tag := n.Tag
	if !customTagRe.MatchString(tag) {
		tag = "ui-" + slug
		if !customTagRe.MatchString(tag) {
			tag = "ui-part"
		}
	}
	cls := toPascalCase(tag)

	var htmlRules []string
	var htmlBuf strings.Builder
	renderNodeTree(n, &htmlBuf, &htmlRules, map[string]int{}, false, "", false)

	litRules := []string{":host {\n  display: block;\n}"}
	var litBuf strings.Builder
	renderNodeTree(n, &litBuf, &litRules, map[string]int{}, true, "      ", true)

	return ExportResult{
		TargetID:   n.ID,
		TargetName: n.Name,
		TagName:    tag,
		ClassName:  cls,
		HTML:       strings.TrimRight(htmlBuf.String(), "\n"),
		CSS:        strings.Join(htmlRules, "\n\n"),
		Lit:        buildLitComponent(cls, tag, strings.Join(litRules, "\n\n"), strings.TrimRight(litBuf.String(), "\n"), hasInteractions(n)),
	}
}

func mergeFrameStyle(f *Frame) map[string]string {
	out := map[string]string{
		"box-sizing":  "border-box",
		"max-width":   fmt.Sprintf("%.0fpx", f.Width),
		"min-height":  fmt.Sprintf("%.0fpx", f.Height),
		"background":  "var(--ui-surface-ground)",
		"color":       "var(--ui-ink)",
		"font-family": "var(--ui-font-sans, system-ui, sans-serif)",
	}
	if f.Background != "" {
		out["background"] = f.Background
	}
	for k, v := range f.Style {
		out[k] = v
	}
	return out
}

func formatHostRule(f *Frame, props map[string]string) string {
	hostProps := map[string]string{"display": "block"}
	switch f.Theme {
	case "dark":
		hostProps["color-scheme"] = "dark"
	default:
		hostProps["color-scheme"] = "light"
	}
	for k, v := range props {
		hostProps[k] = v
	}
	return formatRule(":host", hostProps)
}

func renderNodeTree(n *Node, buf *strings.Builder, cssRules *[]string, seen map[string]int, isLit bool, indent string, collectLitEvents bool) {
	tag := SafeTag(n.Tag, n.Kind)
	classes := append([]string(nil), n.Classes...)

	if len(n.Style) > 0 {
		base := "part-" + Slugify(n.Name)
		seen[base]++
		clsName := base
		if seen[base] > 1 {
			clsName = fmt.Sprintf("%s-%d", base, seen[base])
		}
		classes = append(classes, clsName)
		*cssRules = append(*cssRules, formatRule("."+clsName, n.Style))
	}

	buf.WriteString(indent)
	buf.WriteByte('<')
	buf.WriteString(tag)

	if len(classes) > 0 {
		fmt.Fprintf(buf, ` class="%s"`, html.EscapeString(strings.Join(classes, " ")))
	}

	if len(n.Attrs) > 0 {
		keys := make([]string, 0, len(n.Attrs))
		for k := range n.Attrs {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		for _, k := range keys {
			v := n.Attrs[k]
			if v == "" {
				fmt.Fprintf(buf, " %s", k)
			} else {
				fmt.Fprintf(buf, ` %s="%s"`, k, escapeTemplateAttr(v, isLit))
			}
		}
	}

	if n.Interaction != nil {
		target := n.Interaction.TargetFrameID
		if n.Interaction.Action == "back" {
			target = "back"
		}
		if collectLitEvents && target != "" {
			fmt.Fprintf(buf, ` @click=${() => this._navigate('%s')}`, escapeJSString(target))
		} else if target != "" {
			fmt.Fprintf(buf, ` data-navigate="%s"`, html.EscapeString(target))
		}
	}

	if voidHTMLTags[tag] {
		buf.WriteString(">\n")
		return
	}

	if len(n.Children) == 0 {
		buf.WriteByte('>')
		if n.Text != "" {
			buf.WriteString(escapeTemplateText(n.Text, isLit))
		}
		fmt.Fprintf(buf, "</%s>\n", tag)
		return
	}

	buf.WriteString(">\n")
	if n.Text != "" {
		buf.WriteString(indent + "  ")
		buf.WriteString(escapeTemplateText(n.Text, isLit))
		buf.WriteByte('\n')
	}
	for i := range n.Children {
		renderNodeTree(&n.Children[i], buf, cssRules, seen, isLit, indent+"  ", collectLitEvents)
	}
	fmt.Fprintf(buf, "%s</%s>\n", indent, tag)
}

func formatRule(selector string, props map[string]string) string {
	keys := make([]string, 0, len(props))
	for k := range props {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	var b strings.Builder
	fmt.Fprintf(&b, "%s {\n", selector)
	for _, k := range keys {
		fmt.Fprintf(&b, "  %s: %s;\n", k, props[k])
	}
	b.WriteByte('}')
	return b.String()
}

func buildLitComponent(className, tagName, cssBody, templateBody string, withNav bool) string {
	return buildLitComponentWithProps(className, tagName, cssBody, templateBody, withNav, nil)
}

func buildLitComponentWithProps(className, tagName, cssBody, templateBody string, withNav bool, props map[string]string) string {
	var b strings.Builder
	b.WriteString("import { LitElement, html, css } from 'lit';\n\n")
	fmt.Fprintf(&b, "export class %s extends LitElement {\n", className)
	if len(props) > 0 {
		keys := make([]string, 0, len(props))
		for k := range props {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		b.WriteString("  static properties = {\n")
		for _, k := range keys {
			fmt.Fprintf(&b, "    %s: { type: String },\n", k)
		}
		b.WriteString("  };\n\n")
	}
	b.WriteString("  static styles = css`\n")
	for _, line := range strings.Split(strings.TrimRight(cssBody, "\n"), "\n") {
		if line == "" {
			b.WriteByte('\n')
		} else {
			b.WriteString("    " + escapeLitCSS(line) + "\n")
		}
	}
	b.WriteString("  `;\n")
	if len(props) > 0 {
		keys := make([]string, 0, len(props))
		for k := range props {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		b.WriteString("\n  constructor() {\n    super();\n")
		for _, k := range keys {
			fmt.Fprintf(&b, "    this.%s = '%s';\n", k, escapeJSString(props[k]))
		}
		b.WriteString("  }\n")
	}
	if withNav {
		b.WriteString("\n  _navigate(target) {\n")
		b.WriteString("    this.dispatchEvent(new CustomEvent('ui-navigate', {\n")
		b.WriteString("      detail: { target },\n")
		b.WriteString("      bubbles: true,\n")
		b.WriteString("      composed: true,\n")
		b.WriteString("    }));\n")
		b.WriteString("  }\n")
	}
	b.WriteString("\n  render() {\n")
	b.WriteString("    return html`\n")
	b.WriteString(templateBody)
	b.WriteString("\n    `;\n")
	b.WriteString("  }\n")
	b.WriteString("}\n\n")
	fmt.Fprintf(&b, "customElements.define('%s', %s);\n", tagName, className)
	return b.String()
}

func hasInteractionsInSlice(nodes []Node) bool {
	for i := range nodes {
		if hasInteractions(&nodes[i]) {
			return true
		}
	}
	return false
}

func hasInteractions(n *Node) bool {
	if n.Interaction != nil {
		return true
	}
	return hasInteractionsInSlice(n.Children)
}

func escapeTemplateText(s string, isLit bool) string {
	out := html.EscapeString(s)
	if isLit {
		out = strings.ReplaceAll(out, "\\", "\\\\")
		out = strings.ReplaceAll(out, "`", "\\`")
		out = strings.ReplaceAll(out, "${", "\\${")
	}
	return out
}

func escapeTemplateAttr(s string, isLit bool) string {
	return escapeTemplateText(s, isLit)
}

func escapeLitCSS(s string) string {
	s = strings.ReplaceAll(s, "\\", "\\\\")
	s = strings.ReplaceAll(s, "`", "\\`")
	s = strings.ReplaceAll(s, "${", "\\${")
	return s
}

func escapeJSString(s string) string {
	s = strings.ReplaceAll(s, "\\", "\\\\")
	s = strings.ReplaceAll(s, "'", "\\'")
	return s
}

func toPascalCase(slug string) string {
	parts := strings.FieldsFunc(slug, func(r rune) bool { return r == '-' || r == '_' || r == ' ' })
	var b strings.Builder
	for _, p := range parts {
		if p == "" {
			continue
		}
		b.WriteString(strings.ToUpper(p[:1]) + p[1:])
	}
	out := b.String()
	if out == "" {
		return "UiScreen"
	}
	if out[0] >= '0' && out[0] <= '9' {
		return "Ui" + out
	}
	return out
}
