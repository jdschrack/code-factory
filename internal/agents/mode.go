package agents

import (
	"fmt"
	"os"
	"strings"
)

// Memory modes are the benchmark arms: off is the control, full is the hydrated memory layer, lean is progressive disclosure.
const (
	ModeOff  = "off"
	ModeFull = "full"
	ModeLean = "lean"
)

// ModeEnv overrides memory.mode, so one factory.json can run every arm.
const ModeEnv = "FACTORY_MEMORY_MODE"

// MemoryMode is the active mode; agents' child processes inherit it through ModeEnv.
func MemoryMode() string {
	if v := strings.TrimSpace(os.Getenv(ModeEnv)); v != "" {
		return v
	}
	if Memory.Mode != "" {
		return Memory.Mode
	}
	return ModeFull
}

// ArmName labels a mode in exported metrics.
func ArmName(mode string) string {
	switch mode {
	case ModeOff:
		return "control"
	case ModeLean:
		return "lean-memory"
	}
	return "memory"
}

func checkMode(source, mode string) error {
	switch strings.TrimSpace(mode) {
	case "", ModeOff, ModeFull, ModeLean:
		return nil
	}
	return fmt.Errorf("%s must be %q, %q or %q, not %q", source, ModeOff, ModeFull, ModeLean, mode)
}
