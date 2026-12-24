package agents

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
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

// CLIModel describes a model reported directly by a coding-agent CLI binary.
type CLIModel struct {
	ID    string `json:"id"`
	Label string `json:"label,omitempty"`
}

// CLISubagent describes a built-in or local agent/subagent reported by a coding-agent CLI.
type CLISubagent struct {
	ID          string `json:"id"`
	Label       string `json:"label,omitempty"`
	Description string `json:"description,omitempty"`
	Source      string `json:"source,omitempty"`
}

// DetectedBinary describes a coding-agent binary discovered on the host or configured in factory.json.
type DetectedBinary struct {
	ID             string        `json:"id"`
	Label          string        `json:"label"`
	Binary         string        `json:"binary"`
	Path           string        `json:"path"`
	Found          bool          `json:"found"`
	Version        string        `json:"version"`
	Error          string        `json:"error,omitempty"`
	Builtin        bool          `json:"builtin"`
	Configured     bool          `json:"configured"`
	Protocol       string        `json:"protocol"`
	Args           []string      `json:"args,omitempty"`
	PromptVia      string        `json:"prompt_via,omitempty"`
	Models         []string      `json:"models,omitempty"`
	DetectedModels []CLIModel    `json:"detected_models,omitempty"`
	DetectedAgents []CLISubagent `json:"detected_agents,omitempty"`
	ModelError     string        `json:"model_error,omitempty"`
	AgentError     string        `json:"agent_error,omitempty"`
	Source         string        `json:"source"` // "builtin", "custom", "detected"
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
	},
	{
		ID:       "codex",
		Label:    "OpenAI Codex CLI",
		Binary:   "codex",
		Protocol: "codex",
	},
	{
		ID:       "agy",
		Label:    "Antigravity CLI",
		Binary:   "agy",
		Protocol: "agy",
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

// ProbeBinary resolves a binary name or path and queries version, models, and CLI subagents.
func ProbeBinary(ctx context.Context, bin string) DetectedBinary {
	return ProbeBinaryWithOptions(ctx, bin, "", "", "")
}

// ProbeBinaryWithOptions resolves a binary and queries `<bin> --version` plus live models and CLI subagents
// for supported coding-agent binaries. All queries are non-interactive and spend zero model tokens.
func ProbeBinaryWithOptions(ctx context.Context, bin, id, protocol, root string) DetectedBinary {
	res := DetectedBinary{Binary: strings.TrimSpace(bin)}
	path, ok := lookupBinary(res.Binary)
	if !ok {
		res.Error = "binary not found on PATH or not executable"
		return res
	}
	res.Found = true
	res.Path = path

	kind := inferDiscoveryKind(id, protocol, path)

	var wg sync.WaitGroup
	wg.Add(1)
	go func() {
		defer wg.Done()
		pctx, cancel := context.WithTimeout(ctx, 2*time.Second)
		defer cancel()
		cmd := exec.CommandContext(pctx, path, "--version")
		cmd.WaitDelay = 500 * time.Millisecond
		out, _ := cmd.CombinedOutput()
		if firstLine := firstNonEmptyLine(string(out)); firstLine != "" {
			res.Version = firstLine
		}
	}()

	if kind != "" {
		wg.Add(2)
		go func() {
			defer wg.Done()
			models, err := discoverCLIModels(ctx, kind, path)
			res.DetectedModels = models
			if err != nil {
				res.ModelError = err.Error()
			}
		}()
		go func() {
			defer wg.Done()
			agentsList, err := discoverCLISubagents(ctx, kind, path, root)
			res.DetectedAgents = agentsList
			if err != nil {
				res.AgentError = err.Error()
			}
		}()
	}

	wg.Wait()
	return res
}

var ansiEscapeRe = regexp.MustCompile(`\x1b\[[0-9;?]*[A-Za-z]`)
var multiSpaceRe = regexp.MustCompile(`\s{2,}`)

func inferDiscoveryKind(id, protocol, binPath string) string {
	switch strings.ToLower(strings.TrimSpace(protocol)) {
	case "claude", "codex", "agy":
		return strings.ToLower(strings.TrimSpace(protocol))
	}
	for _, cand := range []string{id, filepath.Base(binPath)} {
		name := strings.ToLower(strings.TrimSpace(cand))
		name = strings.TrimSuffix(name, ".exe")
		switch name {
		case "claude", "codex", "agy", "opencode", "copilot":
			return name
		}
	}
	return ""
}

func runBinaryOutput(ctx context.Context, timeout time.Duration, bin string, args ...string) ([]byte, error) {
	pctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	cmd := exec.CommandContext(pctx, bin, args...)
	cmd.Stdin = nil
	cmd.WaitDelay = 500 * time.Millisecond
	var stdout, stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr
	err := cmd.Run()
	if err != nil {
		if pctx.Err() != nil {
			return nil, fmt.Errorf("timed out querying %s", filepath.Base(bin))
		}
		if detail := firstNonEmptyLine(stderr.String()); detail != "" {
			return stdout.Bytes(), errors.New(detail)
		}
		if detail := firstNonEmptyLine(stdout.String()); detail != "" {
			return stdout.Bytes(), errors.New(detail)
		}
		return stdout.Bytes(), err
	}
	return stdout.Bytes(), nil
}

func discoverCLIModels(ctx context.Context, kind, path string) ([]CLIModel, error) {
	switch kind {
	case "agy":
		out, err := runBinaryOutput(ctx, 5*time.Second, path, "models")
		models := parseAgyModels(out)
		if len(models) > 0 {
			return models, nil
		}
		return nil, err
	case "codex":
		out, err := runBinaryOutput(ctx, 5*time.Second, path, "debug", "models")
		if err != nil && len(bytes.TrimSpace(out)) == 0 {
			return nil, err
		}
		return parseCodexModels(out)
	case "claude":
		out, err := runBinaryOutput(ctx, 5*time.Second, path, "-p", "--no-session-persistence", "--output-format", "json", "/model")
		if err != nil && len(bytes.TrimSpace(out)) == 0 {
			return nil, err
		}
		return parseClaudeModels(out)
	case "opencode":
		out, err := runBinaryOutput(ctx, 5*time.Second, path, "models")
		models := parseOpenCodeModels(out)
		if len(models) > 0 {
			return models, nil
		}
		return nil, err
	default:
		return nil, nil
	}
}

func discoverCLISubagents(ctx context.Context, kind, path, root string) ([]CLISubagent, error) {
	switch kind {
	case "agy":
		out, err := runBinaryOutput(ctx, 5*time.Second, path, "agents")
		list := parseAgyAgents(out)
		if len(list) > 0 {
			return list, nil
		}
		return nil, err
	case "opencode":
		out, err := runBinaryOutput(ctx, 5*time.Second, path, "debug", "agents")
		if err != nil && len(bytes.TrimSpace(out)) == 0 {
			return nil, err
		}
		return parseOpenCodeAgents(out)
	case "claude":
		var dirs []agentDirSpec
		if root != "" {
			dirs = append(dirs, agentDirSpec{dir: filepath.Join(root, ".claude", "agents"), source: "project"})
		}
		if home, err := os.UserHomeDir(); err == nil {
			dirs = append(dirs, agentDirSpec{dir: filepath.Join(home, ".claude", "agents"), source: "user"})
		}
		return discoverAgentFiles(dirs), nil
	case "copilot":
		var dirs []agentDirSpec
		if root != "" {
			dirs = append(dirs,
				agentDirSpec{dir: filepath.Join(root, ".github", "agents"), source: "project"},
				agentDirSpec{dir: filepath.Join(root, ".claude", "agents"), source: "project"},
			)
		}
		if ch := strings.TrimSpace(os.Getenv("COPILOT_HOME")); ch != "" {
			dirs = append(dirs, agentDirSpec{dir: filepath.Join(ch, "agents"), source: "user"})
		} else if home, err := os.UserHomeDir(); err == nil {
			dirs = append(dirs, agentDirSpec{dir: filepath.Join(home, ".copilot", "agents"), source: "user"})
		}
		return discoverAgentFiles(dirs), nil
	case "codex":
		var dirs []agentDirSpec
		if root != "" {
			dirs = append(dirs, agentDirSpec{dir: filepath.Join(root, ".codex", "agents"), source: "project"})
		}
		if ch := strings.TrimSpace(os.Getenv("CODEX_HOME")); ch != "" {
			dirs = append(dirs, agentDirSpec{dir: filepath.Join(ch, "agents"), source: "user"})
		} else if home, err := os.UserHomeDir(); err == nil {
			dirs = append(dirs, agentDirSpec{dir: filepath.Join(home, ".codex", "agents"), source: "user"})
		}
		return discoverAgentFiles(dirs), nil
	default:
		return nil, nil
	}
}

func cleanTerminalLine(line string) string {
	if i := strings.LastIndexByte(line, '\r'); i >= 0 {
		line = line[i+1:]
	}
	line = ansiEscapeRe.ReplaceAllString(line, "")
	return strings.TrimSpace(line)
}

func splitTableColumns(line string) (string, string) {
	if id, rest, ok := strings.Cut(line, "\t"); ok {
		return strings.TrimSpace(id), strings.TrimSpace(rest)
	}
	if parts := multiSpaceRe.Split(line, 2); len(parts) == 2 {
		return strings.TrimSpace(parts[0]), strings.TrimSpace(parts[1])
	}
	fields := strings.Fields(line)
	if len(fields) == 0 {
		return "", ""
	}
	if len(fields) == 1 {
		return fields[0], ""
	}
	return fields[0], strings.TrimSpace(strings.TrimPrefix(line, fields[0]))
}

func parseAgyModels(out []byte) []CLIModel {
	seen := map[string]bool{}
	var models []CLIModel
	for _, raw := range strings.Split(string(out), "\n") {
		line := cleanTerminalLine(raw)
		if line == "" || strings.HasPrefix(line, "Usage:") || strings.HasPrefix(line, "Fetching ") {
			continue
		}
		id, label := splitTableColumns(line)
		if id == "" || seen[id] {
			continue
		}
		seen[id] = true
		models = append(models, CLIModel{ID: id, Label: label})
	}
	return models
}

func parseAgyAgents(out []byte) []CLISubagent {
	seen := map[string]bool{}
	var list []CLISubagent
	for _, raw := range strings.Split(string(out), "\n") {
		line := cleanTerminalLine(raw)
		if line == "" || strings.HasPrefix(line, "Usage:") || strings.HasPrefix(line, "Fetching ") || strings.HasPrefix(strings.ToLower(line), "no agents") {
			continue
		}
		id, rest := splitTableColumns(line)
		if id == "" || seen[id] {
			continue
		}
		seen[id] = true
		var label, desc string
		if l, d, ok := strings.Cut(rest, "\t"); ok {
			label, desc = strings.TrimSpace(l), strings.TrimSpace(d)
		} else {
			desc = rest
		}
		list = append(list, CLISubagent{ID: id, Label: label, Description: desc, Source: "cli"})
	}
	return list
}

func parseCodexModels(out []byte) ([]CLIModel, error) {
	idx := bytes.IndexByte(out, '{')
	if idx < 0 {
		return nil, errors.New("codex debug models returned no JSON")
	}
	var payload struct {
		Models []struct {
			Slug        string `json:"slug"`
			DisplayName string `json:"display_name"`
			Visibility  string `json:"visibility"`
			Priority    int    `json:"priority"`
		} `json:"models"`
	}
	if err := json.Unmarshal(out[idx:], &payload); err != nil {
		return nil, fmt.Errorf("parse codex models: %w", err)
	}
	type entry struct {
		model    CLIModel
		priority int
	}
	var visible []entry
	seen := map[string]bool{}
	for _, m := range payload.Models {
		slug := strings.TrimSpace(m.Slug)
		if slug == "" || seen[slug] || strings.EqualFold(strings.TrimSpace(m.Visibility), "hide") {
			continue
		}
		seen[slug] = true
		visible = append(visible, entry{
			model:    CLIModel{ID: slug, Label: strings.TrimSpace(m.DisplayName)},
			priority: m.Priority,
		})
	}
	slices.SortStableFunc(visible, func(a, b entry) int {
		if a.priority < b.priority {
			return -1
		}
		if a.priority > b.priority {
			return 1
		}
		return 0
	})
	models := make([]CLIModel, len(visible))
	for i, v := range visible {
		models[i] = v.model
	}
	return models, nil
}

func parseClaudeModels(out []byte) ([]CLIModel, error) {
	text := string(out)
	if idx := bytes.IndexByte(out, '{'); idx >= 0 {
		var res struct {
			IsError bool   `json:"is_error"`
			Result  string `json:"result"`
		}
		if err := json.Unmarshal(out[idx:], &res); err == nil && res.Result != "" {
			if res.IsError {
				return nil, errors.New(firstNonEmptyLine(res.Result))
			}
			text = res.Result
		}
	}
	lower := strings.ToLower(text)
	pos := strings.Index(lower, "available:")
	if pos < 0 {
		return nil, errors.New("could not parse model list from claude /model")
	}
	clause := text[pos+len("available:"):]
	if nl := strings.IndexByte(clause, '\n'); nl >= 0 {
		clause = clause[:nl]
	}
	seen := map[string]bool{}
	var models []CLIModel
	for _, part := range strings.Split(clause, ",") {
		item := strings.TrimSpace(part)
		item = strings.TrimRight(item, ".")
		item = strings.Trim(item, "`'\"")
		if item == "" || strings.HasPrefix(strings.ToLower(item), "or ") || strings.ContainsAny(item, " \t") {
			continue
		}
		if seen[item] {
			continue
		}
		seen[item] = true
		models = append(models, CLIModel{ID: item})
	}
	if len(models) == 0 {
		return nil, errors.New("claude /model reported no model aliases")
	}
	return models, nil
}

func parseOpenCodeModels(out []byte) []CLIModel {
	seen := map[string]bool{}
	var models []CLIModel
	for _, raw := range strings.Split(string(out), "\n") {
		line := cleanTerminalLine(raw)
		if line == "" || strings.ContainsAny(line, " \t") || seen[line] {
			continue
		}
		seen[line] = true
		models = append(models, CLIModel{ID: line})
	}
	return models
}

func parseOpenCodeAgents(out []byte) ([]CLISubagent, error) {
	idx := bytes.IndexByte(out, '[')
	if idx < 0 {
		return nil, errors.New("opencode debug agents returned no JSON array")
	}
	var payload []struct {
		ID          string `json:"id"`
		Name        string `json:"name"`
		Description string `json:"description"`
		Mode        string `json:"mode"`
		Hidden      bool   `json:"hidden"`
	}
	if err := json.Unmarshal(out[idx:], &payload); err != nil {
		return nil, fmt.Errorf("parse opencode agents: %w", err)
	}
	seen := map[string]bool{}
	var list []CLISubagent
	for _, a := range payload {
		id := strings.TrimSpace(a.ID)
		if id == "" || a.Hidden || seen[id] {
			continue
		}
		seen[id] = true
		list = append(list, CLISubagent{
			ID:          id,
			Label:       strings.TrimSpace(a.Name),
			Description: strings.TrimSpace(a.Description),
			Source:      strings.TrimSpace(a.Mode),
		})
	}
	return list, nil
}

type agentDirSpec struct {
	dir    string
	source string
}

func discoverAgentFiles(dirs []agentDirSpec) []CLISubagent {
	seen := map[string]bool{}
	var list []CLISubagent
	for _, d := range dirs {
		entries, err := os.ReadDir(d.dir)
		if err != nil {
			continue
		}
		for _, e := range entries {
			if e.IsDir() {
				continue
			}
			name := e.Name()
			var id string
			switch {
			case strings.HasSuffix(name, ".agent.md"):
				id = strings.TrimSuffix(name, ".agent.md")
			case strings.HasSuffix(name, ".md"):
				id = strings.TrimSuffix(name, ".md")
			case strings.HasSuffix(name, ".toml"):
				id = strings.TrimSuffix(name, ".toml")
			default:
				continue
			}
			id = strings.TrimSpace(id)
			if id == "" || seen[id] {
				continue
			}
			seen[id] = true
			label, desc := readAgentFileMeta(filepath.Join(d.dir, name))
			list = append(list, CLISubagent{
				ID:          id,
				Label:       label,
				Description: desc,
				Source:      d.source,
			})
		}
	}
	slices.SortFunc(list, func(a, b CLISubagent) int {
		return strings.Compare(a.ID, b.ID)
	})
	return list
}

func readAgentFileMeta(path string) (label, desc string) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return "", ""
	}
	text := string(raw)
	if strings.HasPrefix(text, "---\n") || strings.HasPrefix(text, "---\r\n") {
		rest := text[4:]
		if end := strings.Index(rest, "\n---"); end >= 0 {
			for _, line := range strings.Split(rest[:end], "\n") {
				k, v, ok := strings.Cut(line, ":")
				if !ok {
					continue
				}
				v = strings.Trim(strings.TrimSpace(v), `"'`)
				switch strings.ToLower(strings.TrimSpace(k)) {
				case "name":
					label = v
				case "description":
					desc = v
				}
			}
		}
	}
	return label, desc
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
	return DetectBinariesInRoot(ctx, "", configured)
}

// DetectBinariesInRoot probes all configured and known coding agent CLIs, including project-local subagent files under root.
func DetectBinariesInRoot(ctx context.Context, root string, configured []CLISpec) []DetectedBinary {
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
			probe := ProbeBinaryWithOptions(ctx, it.spec.Binary, it.spec.ID, it.spec.Protocol, root)
			src := "detected"
			if isBuiltinCLI(it.spec.ID) {
				src = "builtin"
			} else if isCustom[it.spec.ID] {
				src = "custom"
			}
			results[idx] = DetectedBinary{
				ID:             it.spec.ID,
				Label:          it.spec.Label,
				Binary:         it.spec.Binary,
				Path:           probe.Path,
				Found:          probe.Found,
				Version:        probe.Version,
				Error:          probe.Error,
				Builtin:        isBuiltinCLI(it.spec.ID),
				Configured:     it.configured,
				Protocol:       it.spec.Protocol,
				Args:           slices.Clone(it.spec.Args),
				PromptVia:      it.spec.PromptVia,
				Models:         slices.Clone(it.spec.Models),
				DetectedModels: probe.DetectedModels,
				DetectedAgents: probe.DetectedAgents,
				ModelError:     probe.ModelError,
				AgentError:     probe.AgentError,
				Source:         src,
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
