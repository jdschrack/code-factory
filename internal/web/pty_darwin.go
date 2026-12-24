//go:build darwin

package web

import (
	"bytes"
	"fmt"
	"os"
	"syscall"
	"unsafe"
)

const (
	tiocptygrant = 0x20007454
	tiocptyunlk  = 0x20007452
	tiocptygname = 0x40807453
)

func openPTY(cols, rows uint16) (ptmx, tty *os.File, err error) {
	fd, err := syscall.Open("/dev/ptmx", syscall.O_RDWR|syscall.O_NOCTTY|syscall.O_CLOEXEC, 0)
	if err != nil {
		return nil, nil, err
	}
	if _, _, errno := syscall.Syscall(syscall.SYS_IOCTL, uintptr(fd), tiocptygrant, 0); errno != 0 {
		_ = syscall.Close(fd)
		return nil, nil, fmt.Errorf("TIOCPTYGRANT: %w", errno)
	}
	if _, _, errno := syscall.Syscall(syscall.SYS_IOCTL, uintptr(fd), tiocptyunlk, 0); errno != 0 {
		_ = syscall.Close(fd)
		return nil, nil, fmt.Errorf("TIOCPTYUNLK: %w", errno)
	}
	var rawName [128]byte
	if _, _, errno := syscall.Syscall(syscall.SYS_IOCTL, uintptr(fd), tiocptygname, uintptr(unsafe.Pointer(&rawName[0]))); errno != 0 {
		_ = syscall.Close(fd)
		return nil, nil, fmt.Errorf("TIOCPTYGNAME: %w", errno)
	}
	n := bytes.IndexByte(rawName[:], 0)
	if n <= 0 {
		_ = syscall.Close(fd)
		return nil, nil, fmt.Errorf("empty pty slave name")
	}
	ptmx = os.NewFile(uintptr(fd), "/dev/ptmx")
	tty, err = os.OpenFile(string(rawName[:n]), os.O_RDWR|syscall.O_NOCTTY|syscall.O_CLOEXEC, 0)
	if err != nil {
		ptmx.Close()
		return nil, nil, err
	}
	_ = setPTYSize(ptmx, cols, rows)
	return ptmx, tty, nil
}

func setPTYSize(ptmx *os.File, cols, rows uint16) error {
	ws := struct {
		Row, Col, Xpixel, Ypixel uint16
	}{Row: rows, Col: cols}
	if _, _, errno := syscall.Syscall(syscall.SYS_IOCTL, ptmx.Fd(), syscall.TIOCSWINSZ, uintptr(unsafe.Pointer(&ws))); errno != 0 {
		return errno
	}
	return nil
}
