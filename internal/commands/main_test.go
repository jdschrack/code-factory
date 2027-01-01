package commands

import (
	"os"
	"testing"
)

// Mock agent turns make per-channel temp dirs; keep them out of the real user cache.
func TestMain(m *testing.M) {
	dir, err := os.MkdirTemp("", "factory-test-cache-*")
	if err != nil {
		panic(err)
	}
	os.Setenv("XDG_CACHE_HOME", dir)
	code := m.Run()
	os.RemoveAll(dir)
	os.Exit(code)
}
