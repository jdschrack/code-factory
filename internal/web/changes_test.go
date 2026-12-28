package web

import (
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

func TestChangesListAndSideBySideDiff(t *testing.T) {
	f := newFixture(t)
	root := f.srv.root
	git := func(args ...string) {
		t.Helper()
		cmd := exec.Command("git", append([]string{"-C", root, "-c", "user.email=t@example.invalid", "-c", "user.name=t"}, args...)...)
		if out, err := cmd.CombinedOutput(); err != nil {
			t.Fatalf("git %v: %v\n%s", args, err, out)
		}
	}
	write := func(name, content string) {
		t.Helper()
		if err := os.WriteFile(filepath.Join(root, name), []byte(content), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	worktree := filepath.Join(root, "worktrees", "feat", "story", "api")
	if err := os.MkdirAll(worktree, 0o755); err != nil {
		t.Fatal(err)
	}
	root = worktree
	write(".gitignore", "target/\n")
	write("lib.rs", "fn old() {}\n")
	write("main.go", "package main\n\nfunc main() {\n\tprintln(\"old\")\n}\n")
	git("init", "-q", "-b", "main")
	git("add", "-A")
	git("commit", "-qm", "init")
	write("main.go", "package main\n\nfunc main() {\n\tprintln(\"<new>\")\n\tprintln(\"more\")\n}\n")
	write("fresh.txt", "one\ntwo\n")
	if err := os.Symlink("/etc/hostname", filepath.Join(root, "link")); err != nil {
		t.Fatal(err)
	}

	write("lib.rs", "fn new() {}\n")

	list := f.want(200, "GET", "/api/changes", "")
	repos := list["repos"].([]any)
	if len(repos) != 1 || repos[0].(map[string]any)["repo"] != "feat/story/api" {
		t.Fatalf("repos = %v, want only the story worktree", repos)
	}
	var paths []string
	for _, file := range repos[0].(map[string]any)["files"].([]any) {
		paths = append(paths, file.(map[string]any)["path"].(string))
	}
	if strings.Join(paths, ",") != "fresh.txt,lib.rs,link,main.go" {
		t.Fatalf("changed paths = %v", paths)
	}

	diff := func(status int, repo, path string) string {
		t.Helper()
		html, _ := f.want(status, "GET", "/api/changes/file?repo="+url.QueryEscape(repo)+"&path="+url.QueryEscape(path), "")["html"].(string)
		return html
	}
	changed := diff(200, "feat/story/api", "main.go")
	for _, want := range []string{
		`<td class="dn del">4</td>`, `<td class="dn add">4</td>`, `<td class="dn add">5</td><td class="add">`,
		`<td class="dn"></td><td class="empty"></td>`, `<span class="kd">func</span>`, "&lt;new&gt;", `<tr class="hunk">`,
	} {
		if !strings.Contains(changed, want) {
			t.Errorf("diff of main.go lacks %s\n%s", want, changed)
		}
	}
	if strings.Contains(changed, "<new>") {
		t.Error("source text reached the page unescaped")
	}
	if added := diff(200, "feat/story/api", "fresh.txt"); !strings.Contains(added, `<td class="dn add">2</td><td class="add">two</td>`) {
		t.Errorf("untracked file is not shown as added:\n%s", added)
	}
	if link := diff(200, "feat/story/api", "link"); !strings.Contains(link, "Not a regular file") {
		t.Errorf("symlink was followed: %s", link)
	}
	diff(404, "feat/story/api", "../outside")
	diff(404, "feat/story/api", ".gitignore")
	if rust := diff(200, "feat/story/api", "lib.rs"); !strings.Contains(rust, `<span class="nf">new</span>`) {
		t.Errorf("worktree diff is not highlighted as Rust:\n%s", rust)
	}
	unified, _ := f.want(200, "GET", "/api/changes/file?mode=unified&repo="+url.QueryEscape("feat/story/api")+"&path=main.go", "")["html"].(string)
	for _, want := range []string{`diff-table--unified`, `<td class="dm del">-</td>`, `<td class="dm add">+</td>`, "&lt;new&gt;"} {
		if !strings.Contains(unified, want) {
			t.Errorf("unified diff lacks %s\n%s", want, unified)
		}
	}
	diff(404, "factory", "main.go")
	diff(404, "feat/story/api/..", "lib.rs")
	diff(404, "../..", "main.go")

	if rec, _ := f.do("GET", "/chroma.css", ""); rec.Code != 200 || !strings.Contains(rec.Body.String(), `[data-theme="dark"]`) {
		t.Fatalf("chroma.css = %d", rec.Code)
	}
}
