package store

import (
	"encoding/binary"
	"hash/fnv"
	"math"
	"strings"
	"unicode"
)

const (
	LocalVectorModel = "local-semantic-v1"
	LocalVectorDims  = 128
)

// conceptGroups maps domain-equivalent software engineering terms onto shared canonical concept tags
// so local cosine similarity connects semantically related queries even without exact keyword overlap.
var conceptGroups = map[string][]string{
	"concept:auth":     {"auth", "oauth", "jwt", "dpop", "jwks", "token", "bearer", "session", "cookie", "passkey", "login", "signin", "pkce", "credential", "oidc", "eddsa", "ed25519"},
	"concept:crypto":   {"hmac", "signature", "sign", "verify", "validat", "checksum", "digest", "hash", "sha256", "tls", "cert", "encrypt", "decrypt", "key", "nonce", "jti"},
	"concept:privacy":  {"log", "logging", "trace", "span", "metric", "telemetry", "observ", "redact", "pii", "phi", "hipaa", "secret", "opaque", "patient", "consent", "erasure", "audit"},
	"concept:cache":    {"cache", "cached", "ttl", "reset", "evict", "stale", "fresh", "compact", "prompt", "quota", "subscrip", "budget", "uncached"},
	"concept:storage":  {"db", "database", "sql", "sqlite", "postgres", "clickhouse", "migrat", "schema", "table", "index", "fts", "wal", "query", "vector", "embed", "project"},
	"concept:testing":  {"test", "spec", "gate", "lint", "clippy", "biome", "e2e", "playwright", "assert", "mock", "fixture", "bench", "flaky", "race"},
	"concept:frontend": {"ui", "web", "lit", "component", "css", "style", "theme", "dark", "light", "contrast", "layout", "modal", "drawer", "router", "topbar", "header", "design", "studio"},
	"concept:sre":      {"error", "panic", "timeout", "retry", "rollback", "failover", "sre", "alert", "slo", "runbook", "incident", "health", "liveness", "readiness", "k8s", "kustomize"},
	"concept:http":     {"api", "http", "rest", "route", "endpoint", "handler", "middleware", "webhook", "sse", "stream", "cors", "csp", "header", "proxy", "openapi"},
	"concept:memory":   {"memory", "context", "brief", "state", "artifact", "provenance", "evidence", "supersede", "compress", "decay", "quarantine", "grant", "policy", "scope"},
	"concept:git":      {"git", "branch", "worktree", "commit", "diff", "merge", "rebase", "pr", "pull", "repo", "checkout"},
}

var termToConcepts = func() map[string][]string {
	m := map[string][]string{}
	for concept, terms := range conceptGroups {
		for _, t := range terms {
			m[t] = append(m[t], concept)
		}
	}
	return m
}()

var stopWords = map[string]bool{
	"the": true, "and": true, "for": true, "with": true, "that": true, "this": true,
	"from": true, "into": true, "over": true, "only": true, "when": true, "then": true,
	"than": true, "not": true, "are": true, "was": true, "were": true, "have": true,
	"has": true, "had": true, "use": true, "using": true, "used": true,
}

// EmbedLocal builds a deterministic, L2-normalized local semantic vector combining
// identifier-split stemmed tokens, software-engineering concept tags, and character 3-grams.
func EmbedLocal(parts ...string) []float32 {
	vec := make([]float32, LocalVectorDims)
	text := strings.Join(parts, " ")
	tokens := tokenizeSemantic(text)
	for _, tok := range tokens {
		if stopWords[tok] || len(tok) < 2 {
			continue
		}
		stem := stemSimple(tok)
		addFeature(vec, "t:"+tok, 1.5)
		if stem != tok && len(stem) >= 2 {
			addFeature(vec, "s:"+stem, 2.0)
		}
		// Concept expansion (exact token, stem, or prefix match on curated stems).
		seenConcept := map[string]bool{}
		for _, candidate := range []string{tok, stem} {
			for _, c := range termToConcepts[candidate] {
				if !seenConcept[c] {
					seenConcept[c] = true
					addFeature(vec, c, 2.5)
				}
			}
			for key, concepts := range termToConcepts {
				if len(key) >= 4 && strings.HasPrefix(candidate, key) {
					for _, c := range concepts {
						if !seenConcept[c] {
							seenConcept[c] = true
							addFeature(vec, c, 2.2)
						}
					}
				}
			}
		}
		// Character 3-grams for fuzzy/morphological matching.
		if len(tok) >= 3 {
			padded := "^" + tok + "$"
			for i := 0; i+3 <= len(padded); i++ {
				addFeature(vec, "g:"+padded[i:i+3], 0.55)
			}
		}
	}
	normalizeVec(vec)
	return vec
}

// tokenizeSemantic splits camelCase, snake_case, kebab-case, and paths into lowercase tokens.
func tokenizeSemantic(s string) []string {
	var out []string
	var cur []rune
	flush := func() {
		if len(cur) > 0 {
			out = append(out, strings.ToLower(string(cur)))
			cur = cur[:0]
		}
	}
	var prev rune
	for _, r := range s {
		if !unicode.IsLetter(r) && !unicode.IsDigit(r) {
			flush()
			prev = 0
			continue
		}
		// Split camelCase boundary (e.g. VerifyHMAC -> verify, hmac).
		if prev != 0 && unicode.IsLower(prev) && unicode.IsUpper(r) {
			flush()
		}
		cur = append(cur, r)
		prev = r
	}
	flush()
	return out
}

func stemSimple(w string) string {
	for _, suf := range []string{"ation", "ition", "ment", "ness", "ing", "ied", "ies", "ier", "ive", "ize", "ise", "ed", "er", "or", "ly", "es", "s"} {
		if len(w) > len(suf)+2 && strings.HasSuffix(w, suf) {
			return w[:len(w)-len(suf)]
		}
	}
	return w
}

func addFeature(vec []float32, feat string, weight float32) {
	h := fnv.New64a()
	_, _ = h.Write([]byte(feat))
	sum := h.Sum64()
	idx := int(sum % uint64(len(vec)))
	sign := float32(1)
	if (sum>>63)&1 == 1 {
		sign = -1
	}
	vec[idx] += sign * weight
}

func normalizeVec(vec []float32) {
	var sum float64
	for _, v := range vec {
		sum += float64(v) * float64(v)
	}
	if sum == 0 {
		return
	}
	inv := float32(1.0 / math.Sqrt(sum))
	for i := range vec {
		vec[i] *= inv
	}
}

// EncodeVector serializes a float32 slice as compact little-endian bytes for SQLite BLOB storage.
func EncodeVector(vec []float32) []byte {
	buf := make([]byte, len(vec)*4)
	for i, v := range vec {
		binary.LittleEndian.PutUint32(buf[i*4:], math.Float32bits(v))
	}
	return buf
}

// DecodeVector deserializes a float32 slice from SQLite BLOB storage.
func DecodeVector(blob []byte) []float32 {
	n := len(blob) / 4
	out := make([]float32, n)
	for i := 0; i < n; i++ {
		out[i] = math.Float32frombits(binary.LittleEndian.Uint32(blob[i*4:]))
	}
	return out
}

// CosineSimilarity computes dot product of two L2-normalized vectors.
func CosineSimilarity(a, b []float32) float64 {
	if len(a) == 0 || len(a) != len(b) {
		return 0
	}
	var dot float64
	for i := range a {
		dot += float64(a[i]) * float64(b[i])
	}
	return dot
}
