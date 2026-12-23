package agents

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"
)

// CLISpec defines a coding-agent CLI binary and how the factory invokes it.
type CLISpec struct {
	ID        string   `json:"id"`
	Label     string   `json:"label,omitempty"`
	Binary    string   `json:"binary"`
	Protocol  string   `json:"protocol,omitempty"` // "claude", "codex", "agy", or "generic"
	Args      []string `json:"args,omitempty"`
	PromptVia string   `json:"prompt_via,omitempty"` // "arg" (default) or "stdin" (generic protocol)
	Models    []string `json:"models,omitempty"`
}

// DetectedBinary describes a coding-agent binary discovered on the host or configured in factory.json.
type DetectedBinary struct {
	ID         string   `json:"id"`
	Label      string   `json:"label"`
	Binary     string   `json:"binary"`
	Path       string   `json:"path"`
	Found      bool     `json:"found"`
	Version    string   `json:"version"`
	Error      string   `json:"error,omitempty"`
	Builtin    bool     `json:"builtin"`
	Configured bool     `json:"configured"`
	Protocol   string   `json:"protocol"`
	Args       []string `json:"args,omitempty"`
	PromptVia  string   `json:"prompt_via,omitempty"`
	Models     []string `json:"models,omitempty"`
	Source     string   `json:"source"` // "builtin", "custom", "detected"
}

// RepoStatus reports whether a configured repository path exists and is a git checkout.
type RepoStatus struct {
	Slot   string `json:"slot"`
	Path   string `json:"path"`
	Abs    string `json:"abs"`
	Exists bool   `json:"exists"`
	IsGit  bool   `json:"is_git"`
}

var builtinCLIs = []CLISpec{
	{
		ID:       "claude",
		Label:    "Claude Code",
		Binary:   "claude",
		Protocol: "claude",
		Models:   []string{"sonnet", "opus", "haiku"},
	},
	{
		ID:       "codex",
		Label:    "OpenAI Codex CLI",
		Binary:   "codex",
		Protocol: "codex",
		Models:   []string{"gpt-5.4", "gpt-5.3-codex", "o3"},
	},
	{
		ID:       "agy",
		Label:    "Antigravity CLI",
		Binary:   "agy",
		Protocol: "agy",
		Models:   []string{"pro", "flash"},
	},
}

// knownExtraCLIs are probed on the host so users can add installed coding agents with one click.
var knownExtraCLIs = []CLISpec{
	{ID: "gemini", Label: "Gemini CLI", Binary: "gemini", Protocol: "generic", Args: []string{"-p", "{{prompt}}"}, PromptVia: "arg"},
	{ID: "opencode", Label: "OpenCode", Binary: "opencode", Protocol: "generic", Args: []string{"run", "{{prompt}}"}, PromptVia: "arg"},
	{ID: "aider", Label: "Aider", Binary: "aider", Protocol: "generic", Args: []string{"--yes", "--message", "{{prompt}}"}, PromptVia: "arg"},
	{ID: "goose", Label: "Goose", Binary: "goose", Protocol: "generic", Args: []string{"run", "-t", "{{prompt}}"}, PromptVia: "arg"},
	{ID: "cline", Label: "Cline CLI", Binary: "cline", Protocol: "generic", Args: []string{"{{prompt}}"}, PromptVia: "arg"},
	{ID: "amp", Label: "Amp", Binary: "amp", Protocol: "generic", Args: []string{"-x", "{{prompt}}"}, PromptVia: "arg"},
	{ID: "kiro", Label: "Kiro CLI", Binary: "kiro-cli", Protocol: "generic", Args: []string{"chat", "--no-interactive", "{{prompt}}"}, PromptVia: "arg"},
	{ID: "copilot", Label: "GitHub Copilot CLI", Binary: "copilot", Protocol: "generic", Args: []string{"-p", "{{prompt}}"}, PromptVia: "arg"},
	{ID: "cursor-agent", Label: "Cursor Agent", Binary: "cursor-agent", Protocol: "generic", Args: []string{"-p", "{{prompt}}"}, PromptVia: "arg"},
}

var validProtocols = []string{"claude", "codex", "agy", "generic"}

// BuiltinCLIs returns a copy of the built-in CLI definitions.
func BuiltinCLIs() []CLISpec {
	out := make([]CLISpec, len(builtinCLIs))
	for i, c := range builtinCLIs {
		c.Args = slices.Clone(c.Args)
		c.Models = slices.Clone(c.Models)
		out[i] = c
	}
	return out
}

func isBuiltinCLI(id string) bool {
	for _, b := range builtinCLIs {
		if b.ID == id {
			return true
		}
	}
	return false
}

func defaultProtocolFor(id string) string {
	switch id {
	case "claude", "codex", "agy":
		return id
	default:
		return "generic"
	}
}

func resolveCLIRegistry(custom []CLISpec) (map[string]CLISpec, []error) {
	reg := make(map[string]CLISpec, len(builtinCLIs)+len(custom))
	for _, b := range builtinCLIs {
		b.Args = slices.Clone(b.Args)
		b.Models = slices.Clone(b.Models)
		reg[b.ID] = b
	}
	var problems []error
	seenCustom := map[string]bool{}
	for _, c := range custom {
		id := strings.ToLower(strings.TrimSpace(c.ID))
		if !cliIDRe.MatchString(id) {
			problems = append(problems, fmt.Errorf("cli id %q must be lowercase letters, digits, or hyphens starting with a letter", c.ID))
			continue
		}
		if seenCustom[id] {
			problems = append(problems, fmt.Errorf("cli id %q is duplicated", id))
			continue
		}
		seenCustom[id] = true

		spec := CLISpec{
			ID:        id,
			Label:     strings.TrimSpace(c.Label),
			Binary:    strings.TrimSpace(c.Binary),
			Protocol:  strings.ToLower(strings.TrimSpace(c.Protocol)),
			Args:      slices.Clone(c.Args),
			PromptVia: strings.ToLower(strings.TrimSpace(c.PromptVia)),
			Models:    cleanStrings(c.Models),
		}
		if base, ok := reg[id]; ok {
			if spec.Label == "" {
				spec.Label = base.Label
			}
			if spec.Binary == "" {
				spec.Binary = base.Binary
			}
			if spec.Protocol == "" {
				spec.Protocol = base.Protocol
			}
			if len(spec.Models) == 0 {
				spec.Models = base.Models
			}
		}
		if spec.Label == "" {
			spec.Label = id
		}
		if spec.Binary == "" {
			problems = append(problems, fmt.Errorf("cli %s: binary path or command name is required", id))
			continue
		}
		if spec.Protocol == "" {
			spec.Protocol = defaultProtocolFor(id)
		}
		if !slices.Contains(validProtocols, spec.Protocol) {
			problems = append(problems, fmt.Errorf("cli %s: protocol %q must be one of %s", id, spec.Protocol, strings.Join(validProtocols, ", ")))
			continue
		}
		if spec.PromptVia != "" && spec.PromptVia != "arg" && spec.PromptVia != "stdin" {
			problems = append(problems, fmt.Errorf("cli %s: prompt_via %q must be \"arg\" or \"stdin\"", id, spec.PromptVia))
			continue
		}
		reg[id] = spec
	}
	return reg, problems
}

func cleanStrings(in []string) []string {
	var out []string
	for _, s := range in {
		if s = strings.TrimSpace(s); s != "" {
			out = append(out, s)
		}
	}
	return out
}

// lookupBinary resolves bin on PATH or common user install locations.
func lookupBinary(bin string) (string, bool) {
	bin = strings.TrimSpace(bin)
	if bin == "" {
		return "", false
	}
	if strings.HasPrefix(bin, "~/") {
		if home, err := os.UserHomeDir(); err == nil {
			bin = filepath.Join(home, bin[2:])
		}
	}
	if strings.ContainsRune(bin, os.PathSeparator) {
		info, err := os.Stat(bin)
		if err == nil && !info.IsDir() && info.Mode()&0o111 != 0 {
			if abs, err := filepath.Abs(bin); err == nil {
				return abs, true
			}
			return bin, true
		}
		return "", false
	}
	if p, err := exec.LookPath(bin); err == nil {
		return p, true
	}
	var extraDirs []string
	if home, err := os.UserHomeDir(); err == nil {
		extraDirs = append(extraDirs,
			filepath.Join(home, ".local", "bin"),
			filepath.Join(home, ".npm-global", "bin"),
			filepath.Join(home, ".cargo", "bin"),
			filepath.Join(home, "go", "bin"),
		)
	}
	extraDirs = append(extraDirs, "/usr/local/bin", "/opt/homebrew/bin")
	for _, dir := range extraDirs {
		cand := filepath.Join(dir, bin)
		if info, err := os.Stat(cand); err == nil && !info.IsDir() && info.Mode()&0o111 != 0 {
			return cand, true
		}
	}
	return "", false
}

// ProbeBinary resolves a binary name or path and queries `<bin> --version` with a short timeout.
func ProbeBinary(ctx context.Context, bin string) DetectedBinary {
	res := DetectedBinary{Binary: strings.TrimSpace(bin)}
	path, ok := lookupBinary(res.Binary)
	if !ok {
		res.Error = "binary not found on PATH or not executable"
		return res
	}
	res.Found = true
	res.Path = path
	pctx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	out, err := exec.CommandContext(pctx, path, "--version").CombinedOutput()
	firstLine := firstNonEmptyLine(string(out))
	if err == nil && firstLine != "" {
		res.Version = firstLine
		return res
	}
	// Some CLIs print version with -v or exit non-zero on --version; still report found binary.
	if firstLine != "" {
		res.Version = firstLine
	}
	return res
}

func firstNonEmptyLine(s string) string {
	for _, line := range strings.Split(s, "\n") {
		if line = strings.TrimSpace(line); line != "" {
			if len(line) > 120 {
				return line[:120]
			}
			return line
		}
	}
	return ""
}

// DetectBinaries probes all built-in CLIs, custom configured CLIs, and well-known coding agent CLIs on the host.
func DetectBinaries(ctx context.Context, configured []CLISpec) []DetectedBinary {
	reg, _ := resolveCLIRegistry(configured)
	var specs []CLISpec
	seen := map[string]bool{}
	isCustom := map[string]bool{}
	for _, c := range configured {
		isCustom[strings.ToLower(strings.TrimSpace(c.ID))] = true
	}

	// Preserve deterministic order: built-ins, then custom CLIs, then extra detected CLIs.
	for _, b := range builtinCLIs {
		specs = append(specs, reg[b.ID])
		seen[b.ID] = true
	}
	for _, c := range configured {
		id := strings.ToLower(strings.TrimSpace(c.ID))
		if seen[id] {
			continue
		}
		if s, ok := reg[id]; ok {
			specs = append(specs, s)
			seen[id] = true
		}
	}
	var extras []CLISpec
	for _, ex := range knownExtraCLIs {
		if !seen[ex.ID] {
			extras = append(extras, ex)
		}
	}

	type item struct {
		spec       CLISpec
		configured bool
	}
	all := make([]item, 0, len(specs)+len(extras))
	for _, s := range specs {
		all = append(all, item{spec: s, configured: true})
	}
	for _, s := range extras {
		all = append(all, item{spec: s, configured: false})
	}

	results := make([]DetectedBinary, len(all))
	var wg sync.WaitGroup
	for i, it := range all {
		wg.Add(1)
		go func(idx int, it item) {
			defer wg.Done()
			probe := ProbeBinary(ctx, it.spec.Binary)
			src := "detected"
			if isBuiltinCLI(it.spec.ID) {
				src = "builtin"
			} else if isCustom[it.spec.ID] {
				src = "custom"
			}
			results[idx] = DetectedBinary{
				ID:         it.spec.ID,
				Label:      it.spec.Label,
				Binary:     it.spec.Binary,
				Path:       probe.Path,
				Found:      probe.Found,
				Version:    probe.Version,
				Error:      probe.Error,
				Builtin:    isBuiltinCLI(it.spec.ID),
				Configured: it.configured,
				Protocol:   it.spec.Protocol,
				Args:       slices.Clone(it.spec.Args),
				PromptVia:  it.spec.PromptVia,
				Models:     slices.Clone(it.spec.Models),
				Source:     src,
			}
		}(i, it)
	}
	wg.Wait()

	out := make([]DetectedBinary, 0, len(results))
	for _, r := range results {
		// Always return configured CLIs (built-ins + custom), plus any extra CLIs found on this machine.
		if r.Configured || r.Found {
			out = append(out, r)
		}
	}
	return out
}

// CheckRepos inspects each configured repo path relative to root.
func CheckRepos(root string, repos []Repo) []RepoStatus {
	out := make([]RepoStatus, len(repos))
	for i, r := range repos {
		abs := RepoDir(root, r)
		if resolved, err := filepath.Abs(abs); err == nil {
			abs = resolved
		}
		info, err := os.Stat(abs)
		exists := err == nil && info.IsDir()
		isGit := false
		if exists {
			if _, gerr := os.Stat(filepath.Join(abs, ".git")); gerr == nil {
				isGit = true
			}
		}
		out[i] = RepoStatus{
			Slot:   r.Slot,
			Path:   r.Path,
			Abs:    abs,
			Exists: exists,
			IsGit:  isGit,
		}
	}
	return out
}

// SaveConfig validates cfg and atomically writes <root>/factory.json.
func SaveConfig(root string, cfg Config) error {
	if err := ValidateConfig(cfg); err != nil {
		return err
	}
	raw, err := json.MarshalIndent(cfg, "", "  ")
	if err != nil {
		return err
	}
	raw = append(raw, '\n')
	dir, err := os.OpenRoot(root)
	if err != nil {
		return err
	}
	defer dir.Close()
	tmp := fmt.Sprintf(".factory.json.%d.tmp", time.Now().UnixNano())
	f, err := dir.OpenFile(tmp, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o644)
	if err != nil {
		return err
	}
	if _, err := f.Write(raw); err != nil {
		f.Close()
		_ = dir.Remove(tmp)
		return err
	}
	if err := f.Close(); err != nil {
		_ = dir.Remove(tmp)
		return err
	}
	if err := dir.Rename(tmp, ConfigFile); err != nil {
		_ = dir.Remove(tmp)
		return err
	}
	return nil
}

// ValidateLocalPath ensures a guide/instruction path stays safely inside the factory root.
func ValidateLocalPath(rel string) (string, error) {
	rel = strings.TrimSpace(rel)
	if rel == "" {
		return "", errors.New("path must not be empty")
	}
	clean := filepath.Clean(filepath.FromSlash(rel))
	if !filepath.IsLocal(clean) || clean == "." || strings.HasPrefix(clean, ".git"+string(os.PathSeparator)) || clean == ".git" {
		return "", fmt.Errorf("path %q must stay inside the factory directory", rel)
	}
	return filepath.ToSlash(clean), nil
}

// ReadInstructionFile reads a local markdown instruction file inside root; missing files return "".
func ReadInstructionFile(root, relPath string) (string, error) {
	clean, err := ValidateLocalPath(relPath)
	if err != nil {
		return "", err
	}
	dir, err := os.OpenRoot(root)
	if err != nil {
		return "", err
	}
	defer dir.Close()
	raw, err := dir.ReadFile(filepath.FromSlash(clean))
	if errors.Is(err, fs.ErrNotExist) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	return string(raw), nil
}

// WriteInstructionFile writes a local markdown instruction file inside root, creating parent dirs as needed.
func WriteInstructionFile(root, relPath, content string) error {
	clean, err := ValidateLocalPath(relPath)
	if err != nil {
		return err
	}
	dir, err := os.OpenRoot(root)
	if err != nil {
		return err
	}
	defer dir.Close()

	parts := strings.Split(clean, "/")
	if len(parts) > 1 {
		cur := ""
		for _, part := range parts[:len(parts)-1] {
			if cur == "" {
				cur = part
			} else {
				cur = filepath.Join(cur, part)
			}
			if err := dir.Mkdir(cur, 0o755); err != nil && !errors.Is(err, fs.ErrExist) {
				return err
			}
		}
	}
	target := filepath.FromSlash(clean)
	tmp := target + fmt.Sprintf(".%d.tmp", time.Now().UnixNano())
	f, err := dir.OpenFile(tmp, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o644)
	if err != nil {
		return err
	}
	if _, err := f.WriteString(content); err != nil {
		f.Close()
		_ = dir.Remove(tmp)
		return err
	}
	if err := f.Close(); err != nil {
		_ = dir.Remove(tmp)
		return err
	}
	if err := dir.Rename(tmp, target); err != nil {
		_ = dir.Remove(tmp)
		return err
	}
	return nil
}
