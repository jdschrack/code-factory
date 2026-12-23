package design

import (
	"fmt"
	"regexp"
	"strconv"
	"strings"
)

// AuditFinding reports a design token, accessibility, or prototype issue.
type AuditFinding struct {
	Severity   string `json:"severity"` // "error", "warning", "info"
	Rule       string `json:"rule"`
	TargetID   string `json:"target_id"`
	TargetName string `json:"target_name"`
	Message    string `json:"message"`
	Fix        string `json:"fix"`
}

// AuditReport summarizes findings across a document or single frame.
type AuditReport struct {
	DocID    string         `json:"doc_id"`
	Errors   int            `json:"errors"`
	Warnings int            `json:"warnings"`
	Infos    int            `json:"infos"`
	Findings []AuditFinding `json:"findings"`
}

var (
	hexColorRe = regexp.MustCompile(`#[0-9a-fA-F]{3,8}\b`)
	pxNumberRe = regexp.MustCompile(`^([0-9]+(?:\.[0-9]+)?)px$`)
)

// Audit inspects a document (or one frame if frameID != "") against accessibility, token, and prototype rules.
func Audit(doc *Document, frameID string) AuditReport {
	report := AuditReport{DocID: doc.ID, Findings: []AuditFinding{}}
	frameIDs := map[string]bool{}
	for _, p := range doc.Pages {
		for _, f := range p.Frames {
			frameIDs[f.ID] = true
		}
	}

	add := func(f AuditFinding) {
		switch f.Severity {
		case "error":
			report.Errors++
		case "warning":
			report.Warnings++
		default:
			report.Infos++
		}
		report.Findings = append(report.Findings, f)
	}

	for _, p := range doc.Pages {
		for _, f := range p.Frames {
			if frameID != "" && f.ID != frameID {
				continue
			}
			if hexColorRe.MatchString(f.Background) {
				add(AuditFinding{
					Severity:   "warning",
					Rule:       "design-tokens",
					TargetID:   f.ID,
					TargetName: f.Name,
					Message:    fmt.Sprintf("Frame background %q uses a raw hex color instead of a design token.", f.Background),
					Fix:        "Use a token such as var(--ui-surface-ground) so Light, Dark, and High Contrast themes switch cleanly.",
				})
			}
			for i := range f.Children {
				auditNode(&f.Children[i], frameIDs, add)
			}
		}
	}

	for _, c := range doc.Comments {
		if c.Resolved {
			continue
		}
		if frameID != "" && c.FrameID != frameID {
			continue
		}
		add(AuditFinding{
			Severity:   "info",
			Rule:       "open-comment",
			TargetID:   c.ID,
			TargetName: c.Author,
			Message:    fmt.Sprintf("Unresolved design pin: %s", c.Body),
			Fix:        "Reply to or resolve the pin once addressed.",
		})
	}
	return report
}

func auditNode(n *Node, frameIDs map[string]bool, add func(AuditFinding)) {
	tag := SafeTag(n.Tag, n.Kind)
	interactive := tag == "button" || tag == "a" || tag == "input" || tag == "select" || n.Kind == "button" || n.Kind == "toggle"

	if interactive {
		if (tag == "button" || tag == "a") && strings.TrimSpace(n.Text) == "" && len(n.Children) == 0 && strings.TrimSpace(n.Attrs["aria-label"]) == "" {
			add(AuditFinding{
				Severity:   "error",
				Rule:       "a11y-label",
				TargetID:   n.ID,
				TargetName: n.Name,
				Message:    fmt.Sprintf("Interactive <%s> has no visible text or aria-label.", tag),
				Fix:        "Add button text or set attrs.aria-label.",
			})
		}
		for _, dim := range []string{"height", "min-height"} {
			if px, ok := parsePx(n.Style[dim]); ok && px < 44 {
				add(AuditFinding{
					Severity:   "warning",
					Rule:       "touch-target",
					TargetID:   n.ID,
					TargetName: n.Name,
					Message:    fmt.Sprintf("Interactive control has %s: %.0fpx (below 44px minimum touch target).", dim, px),
					Fix:        "Raise min-height to at least 44px for touch accessibility.",
				})
			}
		}
	}

	for prop, val := range n.Style {
		if hexColorRe.MatchString(val) {
			add(AuditFinding{
				Severity:   "warning",
				Rule:       "design-tokens",
				TargetID:   n.ID,
				TargetName: n.Name,
				Message:    fmt.Sprintf("Style %s: %q uses a raw hex value instead of a design token.", prop, val),
				Fix:        "Replace the hex value with a CSS token (call design_list_tokens).",
			})
		}
	}

	if n.Interaction != nil && n.Interaction.Action != "back" {
		if n.Interaction.TargetFrameID == "" || !frameIDs[n.Interaction.TargetFrameID] {
			add(AuditFinding{
				Severity:   "error",
				Rule:       "prototype-link",
				TargetID:   n.ID,
				TargetName: n.Name,
				Message:    fmt.Sprintf("Prototype link points to unknown frame %q.", n.Interaction.TargetFrameID),
				Fix:        "Point interaction.target_frame_id to an existing frame ID or remove the interaction.",
			})
		}
	}

	for i := range n.Children {
		auditNode(&n.Children[i], frameIDs, add)
	}
}

func parsePx(v string) (float64, bool) {
	m := pxNumberRe.FindStringSubmatch(strings.TrimSpace(v))
	if len(m) != 2 {
		return 0, false
	}
	f, err := strconv.ParseFloat(m[1], 64)
	return f, err == nil
}
