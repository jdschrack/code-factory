package web

import (
	"bytes"
	"context"
	"fmt"
	"github.com/jdschrack/code-factory/internal/agents"
	"html"
	"io/fs"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/alecthomas/chroma/v2"
	chromahtml "github.com/alecthomas/chroma/v2/formatters/html"
	"github.com/alecthomas/chroma/v2/lexers"
	"github.com/alecthomas/chroma/v2/styles"
)

// shortcut: larger files are named but not rendered; raise it if real source files start hitting the limit.
const maxDiffFile = 512 << 10

type changedFile struct {
	Path      string `json:"path"`
	Added     int    `json:"added"`
	Removed   int    `json:"removed"`
	Untracked bool   `json:"untracked"`
	Binary    bool   `json:"binary"`
}

type repoChanges struct {
	Repo  string        `json:"repo"`
	Files []changedFile `json:"files"`
}

var chromaCSS = sync.OnceValue(func() []byte {
	var b bytes.Buffer
	formatter := chromahtml.New(chromahtml.WithClasses(true))
	_ = formatter.WriteCSS(&b, styles.Get("github"))
	b.WriteString("[data-theme=\"dark\"] {\n")
	_ = formatter.WriteCSS(&b, styles.Get("github-dark"))
	b.WriteString("}\n")
	return b.Bytes()
})

func (s *Server) handleChromaCSS(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "text/css; charset=utf-8")
	_, _ = w.Write(chromaCSS())
}

// changeRepos names every worktree under ./worktrees as "<branch>/<slot>"; a request can only reach a name listed here.
func (s *Server) changeRepos() []string {
	var repos []string
	base := filepath.Join(s.root, "worktrees")
	_ = filepath.WalkDir(base, func(path string, entry fs.DirEntry, err error) error {
		if err != nil || !entry.IsDir() {
			return nil
		}
		rel, _ := filepath.Rel(base, path)
		if slices.Contains(agents.Slots(), entry.Name()) && rel != entry.Name() {
			if _, err := os.Lstat(filepath.Join(path, ".git")); err == nil {
				repos = append(repos, filepath.ToSlash(rel))
			}
			return filepath.SkipDir
		}
		// Branch names nest (feat/area/story), but only a few levels deep.
		if strings.Count(rel, string(filepath.Separator)) >= 4 {
			return filepath.SkipDir
		}
		return nil
	})
	return repos
}

func (s *Server) changeDir(repo string) string {
	return filepath.Join(s.root, "worktrees", filepath.FromSlash(repo))
}

func gitOut(ctx context.Context, dir string, args ...string) (string, error) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	out, err := exec.CommandContext(ctx, "git", append([]string{"-C", dir}, args...)...).Output()
	return string(out), err
}

func changedFiles(ctx context.Context, dir string) (base string, files []changedFile, err error) {
	base, err = gitOut(ctx, dir, "merge-base", "main", "HEAD")
	if base = strings.TrimSpace(base); err != nil || base == "" {
		base = "HEAD"
	}
	stat, err := gitOut(ctx, dir, "diff", "--numstat", "--no-renames", "-z", base)
	if err != nil {
		return "", nil, err
	}
	for _, record := range strings.Split(stat, "\x00") {
		parts := strings.SplitN(record, "\t", 3)
		if len(parts) != 3 {
			continue
		}
		added, binary := strconv.Atoi(parts[0])
		removed, _ := strconv.Atoi(parts[1])
		files = append(files, changedFile{Path: parts[2], Added: added, Removed: removed, Binary: binary != nil})
	}
	untracked, _ := gitOut(ctx, dir, "ls-files", "--others", "--exclude-standard", "-z")
	for _, path := range strings.Split(untracked, "\x00") {
		if path != "" {
			files = append(files, changedFile{Path: path, Untracked: true})
		}
	}
	slices.SortFunc(files, func(a, b changedFile) int { return strings.Compare(a.Path, b.Path) })
	return base, files, nil
}

func (s *Server) handleChanges(w http.ResponseWriter, r *http.Request) {
	repos := []repoChanges{}
	for _, repo := range s.changeRepos() {
		if _, files, err := changedFiles(r.Context(), s.changeDir(repo)); err == nil && len(files) > 0 {
			repos = append(repos, repoChanges{Repo: repo, Files: files})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"repos": repos})
}

// The path is only ever matched against the list git itself reports, so a request cannot name a file outside the changes.
func (s *Server) handleChangeFile(w http.ResponseWriter, r *http.Request) {
	repo, path := r.URL.Query().Get("repo"), r.URL.Query().Get("path")
	if !slices.Contains(s.changeRepos(), repo) {
		writeErr(w, http.StatusNotFound, "no repository with that name")
		return
	}
	dir := s.changeDir(repo)
	base, files, err := changedFiles(r.Context(), dir)
	i := slices.IndexFunc(files, func(f changedFile) bool { return f.Path == path })
	if err != nil || i < 0 {
		writeErr(w, http.StatusNotFound, "no changed file with that path")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"html": renderDiff(r.Context(), dir, base, files[i], r.URL.Query().Get("mode"))})
}

func diffNote(text string) string {
	return `<p class="muted diff-note">` + html.EscapeString(text) + `</p>`
}

func renderDiff(ctx context.Context, dir, base string, f changedFile, mode string) string {
	if f.Binary {
		return diffNote("Binary file.")
	}
	var before, current, patch string
	full := filepath.Join(dir, f.Path)
	if info, err := os.Lstat(full); err == nil {
		// A symlink is shown as nothing rather than followed: it may point outside the worktree.
		if !info.Mode().IsRegular() {
			return diffNote("Not a regular file.")
		}
		if info.Size() > maxDiffFile {
			return diffNote("File is too large to show.")
		}
		content, _ := os.ReadFile(full)
		current = string(content)
	}
	if f.Untracked {
		patch, _ = gitOut(ctx, dir, "diff", "--no-index", "--no-color", "--no-ext-diff", "-U3", "--", "/dev/null", f.Path)
	} else {
		before, _ = gitOut(ctx, dir, "show", base+":"+f.Path)
		patch, _ = gitOut(ctx, dir, "diff", "--no-color", "--no-ext-diff", "--no-textconv", "--no-renames", "-U3", base, "--", f.Path)
	}
	if len(before) > maxDiffFile {
		return diffNote("File is too large to show.")
	}
	if strings.Contains(current, "\x00") || strings.HasPrefix(patch, "Binary files") || strings.Contains(patch, "\nBinary files") {
		return diffNote("Binary file.")
	}
	if mode == "unified" {
		return unifiedDiff(patch, highlightLines(f.Path, before), highlightLines(f.Path, current))
	}
	return sideBySide(patch, highlightLines(f.Path, before), highlightLines(f.Path, current))
}

func unifiedDiff(patch string, oldLines, newLines []string) string {
	var b strings.Builder
	b.WriteString(`<table class="diff-table diff-table--unified chroma"><colgroup><col class="dn"><col class="dn"><col class="dm"><col></colgroup><tbody>`)
	lineAt := func(lines []string, n int) string {
		if n > 0 && n <= len(lines) {
			return lines[n-1]
		}
		return ""
	}
	start := func(field string) int {
		n, _ := strconv.Atoi(strings.SplitN(field[1:], ",", 2)[0])
		return n
	}
	oldN, newN, hunks := 0, 0, 0
	for _, line := range strings.Split(patch, "\n") {
		switch {
		case strings.HasPrefix(line, "@@"):
			fields := strings.Fields(line)
			if len(fields) < 3 {
				continue
			}
			oldN, newN = start(fields[1]), start(fields[2])
			hunks++
			fmt.Fprintf(&b, `<tr class="hunk"><td colspan="4">%s</td></tr>`, html.EscapeString(line))
		case hunks == 0:
		case strings.HasPrefix(line, "-"):
			fmt.Fprintf(&b, `<tr class="del"><td class="dn del">%d</td><td class="dn del"></td><td class="dm del">-</td><td class="del">%s</td></tr>`, oldN, lineAt(oldLines, oldN))
			oldN++
		case strings.HasPrefix(line, "+"):
			fmt.Fprintf(&b, `<tr class="add"><td class="dn add"></td><td class="dn add">%d</td><td class="dm add">+</td><td class="add">%s</td></tr>`, newN, lineAt(newLines, newN))
			newN++
		case strings.HasPrefix(line, " "):
			fmt.Fprintf(&b, `<tr><td class="dn">%d</td><td class="dn">%d</td><td class="dm"> </td><td>%s</td></tr>`, oldN, newN, lineAt(newLines, newN))
			oldN++
			newN++
		}
	}
	if hunks == 0 {
		return diffNote("No text changes (the file mode or an empty file changed).")
	}
	b.WriteString("</tbody></table>")
	return b.String()
}

func sideBySide(patch string, oldLines, newLines []string) string {
	var b strings.Builder
	b.WriteString(`<table class="diff-table chroma"><colgroup><col class="dn"><col><col class="dn"><col></colgroup><tbody>`)
	cell := func(lines []string, n int, kind string) {
		if n == 0 {
			b.WriteString(`<td class="dn"></td><td class="empty"></td>`)
			return
		}
		source := ""
		if n <= len(lines) {
			source = lines[n-1]
		}
		fmt.Fprintf(&b, `<td class="dn %s">%d</td><td class="%s">%s</td>`, kind, n, kind, source)
	}
	var removed, added []int
	flush := func() {
		for i := range max(len(removed), len(added)) {
			left, right := 0, 0
			if i < len(removed) {
				left = removed[i]
			}
			if i < len(added) {
				right = added[i]
			}
			b.WriteString("<tr>")
			cell(oldLines, left, "del")
			cell(newLines, right, "add")
			b.WriteString("</tr>")
		}
		removed, added = nil, nil
	}
	start := func(field string) int {
		n, _ := strconv.Atoi(strings.SplitN(field[1:], ",", 2)[0])
		return n
	}
	oldN, newN, hunks := 0, 0, 0
	for _, line := range strings.Split(patch, "\n") {
		switch {
		case strings.HasPrefix(line, "@@"):
			fields := strings.Fields(line)
			if len(fields) < 3 {
				continue
			}
			flush()
			oldN, newN = start(fields[1]), start(fields[2])
			hunks++
			fmt.Fprintf(&b, `<tr class="hunk"><td colspan="4">%s</td></tr>`, html.EscapeString(line))
		case hunks == 0:
		case strings.HasPrefix(line, "-"):
			removed = append(removed, oldN)
			oldN++
		case strings.HasPrefix(line, "+"):
			added = append(added, newN)
			newN++
		case strings.HasPrefix(line, " "):
			flush()
			b.WriteString("<tr>")
			cell(oldLines, oldN, "")
			cell(newLines, newN, "")
			b.WriteString("</tr>")
			oldN++
			newN++
		}
	}
	flush()
	if hunks == 0 {
		return diffNote("No text changes (the file mode or an empty file changed).")
	}
	b.WriteString("</tbody></table>")
	return b.String()
}

func tokenClass(t chroma.TokenType) string {
	for t != 0 {
		if class, ok := chroma.StandardTypes[t]; ok {
			return class
		}
		t = t.Parent()
	}
	return ""
}

func highlightLines(path, source string) []string {
	if source == "" {
		return nil
	}
	lexer := lexers.Match(path)
	if lexer == nil {
		lexer = lexers.Fallback
	}
	tokens, err := chroma.Coalesce(lexer).Tokenise(nil, source)
	if err != nil {
		return strings.Split(html.EscapeString(source), "\n")
	}
	var lines []string
	for _, line := range chroma.SplitTokensIntoLines(tokens.Tokens()) {
		var b strings.Builder
		for _, token := range line {
			text := html.EscapeString(strings.TrimSuffix(token.Value, "\n"))
			if class := tokenClass(token.Type); class != "" {
				fmt.Fprintf(&b, `<span class="%s">%s</span>`, class, text)
			} else {
				b.WriteString(text)
			}
		}
		lines = append(lines, b.String())
	}
	return lines
}

func highlightCodeBlock(lang, source string) (string, bool) {
	if source == "" || lang == "" {
		return "", false
	}
	lexer := lexers.Get(lang)
	if lexer == nil {
		return "", false
	}
	tokens, err := chroma.Coalesce(lexer).Tokenise(nil, source)
	if err != nil {
		return "", false
	}
	var b strings.Builder
	for _, token := range tokens.Tokens() {
		text := html.EscapeString(token.Value)
		if class := tokenClass(token.Type); class != "" {
			fmt.Fprintf(&b, `<span class="%s">%s</span>`, class, text)
		} else {
			b.WriteString(text)
		}
	}
	return b.String(), true
}
