package web

import (
	"encoding/base64"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
)

func TestUploads(t *testing.T) {
	f := newFixture(t)
	ch := f.want(200, "POST", "/api/channels", `{"name":"shots"}`)["channel"].(map[string]any)
	id := strconv.Itoa(int(ch["id"].(float64)))
	base := "/api/channels/" + id
	body := func(name, data string) string {
		return `{"name":"` + name + `","data":"` + base64.StdEncoding.EncodeToString([]byte(data)) + `"}`
	}

	f.want(401, "POST", base+"/uploads", body("a.png", "x"), func(r *http.Request) { r.Header.Del("X-Factory-Token") })
	f.want(400, "POST", base+"/uploads", body("a.png", ""))
	f.want(413, "POST", base+"/uploads", body("a.png", strings.Repeat("x", maxUpload+1)))
	f.want(404, "POST", "/api/channels/999/uploads", body("a.png", "x"))

	up := f.want(200, "POST", base+"/uploads", body("../../my shot@all.png", strings.Repeat("x", maxBody*2)))
	path := up["path"].(string)
	dir, _ := f.mgr.TempDir(int64(ch["id"].(float64)))
	if filepath.Dir(path) != filepath.Join(dir, "uploads") || !strings.HasSuffix(path, "-my-shot-all.png") || up["image"] != true {
		t.Fatalf("upload = %v", up)
	}

	// The message keeps the path for agents; the rendered page gets a URL.
	f.want(200, "POST", base+"/messages", `{"body":"![shot](<`+path+`>)"}`)
	msg := f.want(200, "GET", base+"/messages", "")["messages"].([]any)[0].(map[string]any)
	url := "/uploads/" + id + "/" + filepath.Base(path)
	if !strings.Contains(msg["html"].(string), `src="`+url+`"`) || !strings.Contains(msg["body"].(string), path) {
		t.Fatalf("message = %v", msg)
	}
	rec, _ := f.do("GET", url, "", func(r *http.Request) { r.Header.Del("X-Factory-Token") })
	if rec.Code != 200 || rec.Header().Get("Content-Type") != "image/png" || rec.Body.Len() != maxBody*2 {
		t.Fatalf("GET %s = %d %v", url, rec.Code, rec.Header())
	}

	for _, name := range []string{"x.svg", "x.html"} {
		p := f.want(200, "POST", base+"/uploads", body(name, "<script></script>"))["path"].(string)
		rec, _ := f.do("GET", "/uploads/"+id+"/"+filepath.Base(p), "")
		if rec.Header().Get("Content-Disposition") != "attachment" || rec.Header().Get("Content-Type") != "application/octet-stream" {
			t.Fatalf("%s served inline: %v", name, rec.Header())
		}
	}

	// A symlink planted by an agent cannot reach outside the folder.
	secret := filepath.Join(t.TempDir(), "secret")
	if err := os.WriteFile(secret, []byte("s"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(secret, filepath.Join(dir, "uploads", "leak.png")); err != nil {
		t.Fatal(err)
	}
	f.want(404, "GET", "/uploads/"+id+"/leak.png", "")

	f.want(200, "POST", base+"/messages", `{"body":"/close"}`)
	f.want(404, "GET", url, "")
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatalf("upload survived /close: %v", err)
	}
}
