package api

import (
	"bytes"
	"compress/gzip"
	"io"
	"io/fs"
	"net/http"
	"path"
	"strings"
	"time"
)

// staticHandler serves the built client: hashed /assets/* are immutable, everything else revalidates, and
// unknown extension-less paths fall back to index.html for client-side routing.
func (s *Server) staticHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			writeError(w, http.StatusMethodNotAllowed, "Method not allowed")
			return
		}
		name := strings.TrimPrefix(path.Clean("/"+r.URL.Path), "/")
		if name == "" {
			name = "index.html"
		}
		data, packed, err := s.asset(name)
		if err != nil {
			if path.Ext(name) != "" {
				http.NotFound(w, r)
				return
			}
			name = "index.html"
			if data, packed, err = s.asset(name); err != nil {
				w.Header().Set("Cache-Control", "no-cache")
				http.Error(w, "Client not built yet: run `bun run build` in web/.", http.StatusServiceUnavailable)
				return
			}
		}
		if strings.HasPrefix(name, "assets/") {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		} else {
			w.Header().Set("Cache-Control", "no-cache")
		}
		if packed {
			w.Header().Set("Vary", "Accept-Encoding")
			if strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") {
				w.Header().Set("Content-Encoding", "gzip")
			} else if data, err = unzip(data); err != nil {
				fail(w, r, err)
				return
			}
		}
		http.ServeContent(w, r, name, time.Time{}, bytes.NewReader(data))
	})
}

// asset reads a client file. The build stores compressible files gzipped (name.gz) to keep the binary and downloads small.
func (s *Server) asset(name string) (data []byte, packed bool, err error) {
	if data, err = fs.ReadFile(s.static, name+".gz"); err == nil {
		return data, true, nil
	}
	data, err = fs.ReadFile(s.static, name)
	return data, false, err
}

func unzip(data []byte) ([]byte, error) {
	r, err := gzip.NewReader(bytes.NewReader(data))
	if err != nil {
		return nil, err
	}
	return io.ReadAll(r)
}
