package agents

// TestConfig is the roster the package tests run against.
func TestConfig() Config {
	agent := func(id, cli, role string, models ...string) AgentSpec {
		return AgentSpec{ID: id, CLI: cli, Role: role, Models: models, HandOff: "End with the teammate who acts next.", Can: []string{"move:In Progress"}}
	}
	planner := agent("agy", "agy", "Planning", "plan-small", "plan-large")
	planner.Aliases, planner.Can = []string{"antigravity"}, []string{"*"}
	reviewer := agent("reviewer", "codex", "Review", "review-small")
	reviewer.SeesChanges = true
	return Config{
		Project: "Example", Sponsor: "Sam", IssueKey: "EX",
		Repos: []Repo{{Slot: "api", Path: "../example-api", Gates: "true"}, {Slot: "ui", Path: "../example-ui"}},
		Agents: []AgentSpec{planner, agent("claude", "claude", "Engineering", "sonnet", "opus"), agent("codex", "codex", "Testing", "test-small"),
			agent("designer", "claude", "Design", "sonnet"), reviewer, agent("ops", "claude", "Reliability", "sonnet")},
	}
}
