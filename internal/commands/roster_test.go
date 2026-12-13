package commands

import "github.com/jdschrack/code-factory/internal/agents"

func init() {
	if err := agents.Use(agents.TestConfig()); err != nil {
		panic(err)
	}
}
