package web

import (
	"crypto/rand"
	"errors"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"syscall"

	"github.com/yuin/goldmark/util"
)

const (
	maxUpload     = 10 << 20
	maxUploadBody = maxUpload/3*4 + 4<<10 // base64 plus the JSON around it
)

var unsafeName = regexp.MustCompile(`[^A-Za-z0-9._-]+`)

// Only these are shown in the page; anything else (SVG and HTML included) downloads, so it cannot run script here.
var inlineTypes = map[string]string{".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp"}

// openUploads opens a channel's uploads folder. Agents can write in the temp dir, so it is reached
// through a Root: a planted symlink cannot lead reads or writes outside it.
func (s *Server) openUploads(channelID int64, create bool) (*os.Root, string, error) {
	dir, err := s.mgr.TempDir(channelID)
	if err != nil {
		return nil, "", err
	}
	if create {
		if err := os.MkdirAll(dir, 0o700); err != nil {
			return nil, "", err
		}
	}
	root, err := os.OpenRoot(dir)
	if err != nil {
		return nil, "", err
	}
	defer root.Close()
	if create {
		if err := root.Mkdir("uploads", 0o700); err != nil && !errors.Is(err, fs.ErrExist) {
			return nil, "", err
		}
	}
	up, err := root.OpenRoot("uploads")
	return up, filepath.Join(dir, "uploads"), err
}

func (s *Server) handleUpload(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Name string
		Data []byte // base64 in the JSON
	}
	if !decode(w, r, &in) {
		return
	}
	ch, ok := s.channel(w, r)
	if !ok {
		return
	}
	if len(in.Data) == 0 {
		writeErr(w, http.StatusBadRequest, "the file is empty")
		return
	}
	if len(in.Data) > maxUpload {
		writeErr(w, http.StatusRequestEntityTooLarge, "files are limited to 10 MB")
		return
	}
	name := strings.TrimLeft(unsafeName.ReplaceAllString(in.Name, "-"), ".-")
	if len(name) > 80 {
		name = name[len(name)-80:] // keep the extension
	}
	if name == "" {
		name = "file"
	}
	name = strings.ToLower(rand.Text()) + "-" + name

	root, dir, err := s.openUploads(ch.ID, true)
	if err == nil {
		defer root.Close()
		err = root.WriteFile(name, in.Data, 0o600)
	}
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "could not save the file: "+err.Error())
		return
	}
	_, image := inlineTypes[strings.ToLower(filepath.Ext(name))]
	writeJSON(w, http.StatusOK, map[string]any{"path": filepath.Join(dir, name), "image": image})
}

// handleGetUpload needs no token (an <img> cannot send one): the random name is the capability.
func (s *Server) handleGetUpload(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	root, _, err := s.openUploads(id, false)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer root.Close()
	name := r.PathValue("name")
	f, err := root.OpenFile(name, os.O_RDONLY|syscall.O_NONBLOCK, 0) // never block on a planted FIFO
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil || !info.Mode().IsRegular() {
		http.NotFound(w, r)
		return
	}
	ct := inlineTypes[strings.ToLower(filepath.Ext(name))]
	if ct == "" {
		ct = "application/octet-stream"
		w.Header().Set("Content-Disposition", "attachment")
	}
	w.Header().Set("Content-Type", ct)
	http.ServeContent(w, r, "", info.ModTime(), f)
}

// uploadLinks points rendered links to uploaded files (absolute paths, so agents can open them) at handleGetUpload.
func (s *Server) uploadLinks() func(string) string {
	dir, err := s.mgr.TempDir(0)
	if err != nil {
		return func(h string) string { return h }
	}
	base := string(util.EscapeHTML(util.URLEscape([]byte(filepath.Dir(dir)+"/"), true)))
	re := regexp.MustCompile(`(src|href)="` + regexp.QuoteMeta(base) + `(\d+)/uploads/`)
	return func(h string) string { return re.ReplaceAllString(h, `${1}="/uploads/${2}/`) }
}
