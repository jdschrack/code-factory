package store

import (
	"bytes"
	"database/sql"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"strings"
	"unicode"

	"github.com/james-bowman/nlp"
	"github.com/kljensen/snowball/english"
	"gonum.org/v1/gonum/mat"
)

const (
	VectorModelTFIDF    = "snowball-tfidf-v1"
	VectorModelLSA      = "snowball-tfidf-lsa-v1"
	LSAMaxDims          = 64
	VectorRefitDocLimit = 250
	VectorRefitDelta    = 25
	VectorMinCosine     = 0.15
)

// codeTokeniser splits code identifiers (camelCase, PascalCase, snake_case, paths),
// removes English stop words, stems terms using the Snowball English stemmer, and
// emits both unigrams and adjacent word bigrams for phrase specificity.
type codeTokeniser struct{}

func (codeTokeniser) Tokenise(text string) []string {
	raw := splitCodeTokens(text)
	stems := make([]string, 0, len(raw))
	for _, tok := range raw {
		if len(tok) < 2 || english.IsStopWord(tok) {
			continue
		}
		st := english.Stem(tok, false)
		if len(st) < 2 {
			continue
		}
		stems = append(stems, st)
	}
	if len(stems) == 0 {
		return nil
	}
	out := make([]string, 0, len(stems)*2)
	for i, st := range stems {
		out = append(out, st)
		if i > 0 {
			out = append(out, stems[i-1]+"_"+st)
		}
	}
	return out
}

func (t codeTokeniser) ForEachIn(text string, f func(token string)) {
	for _, tok := range t.Tokenise(text) {
		f(tok)
	}
}

// splitCodeTokens splits text into lowercase alphanumeric words, breaking on
// punctuation, underscores, hyphens, and camelCase/PascalCase/acronym transitions.
func splitCodeTokens(s string) []string {
	runes := []rune(s)
	var out []string
	var cur []rune
	flush := func() {
		if len(cur) > 0 {
			out = append(out, strings.ToLower(string(cur)))
			cur = cur[:0]
		}
	}
	for i, r := range runes {
		if !unicode.IsLetter(r) && !unicode.IsDigit(r) {
			flush()
			continue
		}
		if len(cur) > 0 {
			prev := cur[len(cur)-1]
			if unicode.IsLower(prev) && unicode.IsUpper(r) {
				flush()
			} else if unicode.IsUpper(prev) && unicode.IsUpper(r) && i+1 < len(runes) && unicode.IsLower(runes[i+1]) {
				flush()
			}
		}
		cur = append(cur, r)
	}
	flush()
	return out
}

// normalizeForFTS preserves original identifiers while appending camelCase/snake_case
// split parts so SQLite FTS5 (with porter unicode61) matches both exact symbols and
// natural stemmed words.
func normalizeForFTS(s string) string {
	s = strings.TrimSpace(s)
	if s == "" {
		return ""
	}
	parts := splitCodeTokens(s)
	if len(parts) == 0 {
		return s
	}
	lower := strings.ToLower(s)
	var extra []string
	seen := map[string]bool{}
	for _, p := range parts {
		if len(p) < 2 || seen[p] {
			continue
		}
		seen[p] = true
		if !strings.Contains(" "+lower+" ", " "+p+" ") {
			extra = append(extra, p)
		}
	}
	if len(extra) == 0 {
		return s
	}
	return s + " " + strings.Join(extra, " ")
}

// BuildVectorDocument builds a field-weighted document string for TF-IDF / LSA vectorization
// so titles (3x) and summaries (2x) outweigh verbose body text.
func BuildVectorDocument(obj MemoryObject) string {
	var b strings.Builder
	for i := 0; i < 3; i++ {
		b.WriteString(obj.Title)
		b.WriteByte(' ')
	}
	for i := 0; i < 2; i++ {
		b.WriteString(obj.Summary)
		b.WriteByte(' ')
	}
	b.WriteString(obj.Scope)
	b.WriteByte(' ')
	b.WriteString(obj.Kind)
	b.WriteByte(' ')
	b.WriteString(obj.PathPrefix)
	b.WriteByte(' ')
	b.WriteString(obj.Body)
	return b.String()
}

// VectorModel holds a fitted corpus TF-IDF + optional Truncated SVD (LSA) pipeline.
type VectorModel struct {
	Model     string
	Dims      int
	DocCount  int
	EventID   int64
	UpdatedAt int64

	cv    *nlp.CountVectoriser
	tfidf *nlp.TfidfTransformer
	svd   *nlp.TruncatedSVD
}

// FitVectorModel fits a Snowball + TF-IDF (+ Truncated SVD / LSA when corpus >= 3 docs)
// model over the provided active memories and returns normalized document vectors.
func FitVectorModel(objs []MemoryObject, eventID int64) (*VectorModel, map[string][]float32, error) {
	if len(objs) == 0 {
		return nil, map[string][]float32{}, nil
	}
	docs := make([]string, len(objs))
	for i, o := range objs {
		docs[i] = BuildVectorDocument(o)
	}
	cv := nlp.NewCountVectoriser()
	cv.Tokeniser = codeTokeniser{}
	counts, err := cv.FitTransform(docs...)
	if err != nil {
		return nil, nil, fmt.Errorf("count vectorise: %w", err)
	}
	if len(cv.Vocabulary) == 0 {
		return nil, map[string][]float32{}, nil
	}

	tfidf := nlp.NewTfidfTransformer()
	weighted, err := tfidf.FitTransform(counts)
	if err != nil {
		return nil, nil, fmt.Errorf("tfidf fit: %w", err)
	}

	terms, ndocs := weighted.Dims()
	outMat := weighted
	modelName := VectorModelTFIDF
	dims := terms
	var svd *nlp.TruncatedSVD

	if ndocs >= 3 && terms >= 3 {
		k := int(math.Round(float64(ndocs) * 0.6))
		if k < 2 {
			k = 2
		}
		maxK := min(LSAMaxDims, min(terms-1, ndocs-1))
		if k > maxK {
			k = maxK
		}
		if k >= 2 {
			candidate := nlp.NewTruncatedSVD(k)
			if reduced, err := candidate.FitTransform(weighted); err == nil {
				outMat = reduced
				svd = candidate
				modelName = VectorModelLSA
				dims, _ = reduced.Dims()
			}
		}
	}

	vecs := make(map[string][]float32, ndocs)
	for j, obj := range objs {
		v := extractNormalizedCol(outMat, j, dims)
		if len(v) > 0 {
			vecs[obj.ID] = v
		}
	}

	return &VectorModel{
		Model:     modelName,
		Dims:      dims,
		DocCount:  ndocs,
		EventID:   eventID,
		UpdatedAt: 0,
		cv:        cv,
		tfidf:     tfidf,
		svd:       svd,
	}, vecs, nil
}

// TransformText projects a single query or document string into the fitted TF-IDF / LSA vector space.
func (m *VectorModel) TransformText(text string) ([]float32, bool) {
	if m == nil || m.cv == nil || m.tfidf == nil || len(m.cv.Vocabulary) == 0 {
		return nil, false
	}
	toks := codeTokeniser{}.Tokenise(text)
	matched := false
	for _, tok := range toks {
		if _, ok := m.cv.Vocabulary[tok]; ok {
			matched = true
			break
		}
	}
	if !matched {
		return nil, false
	}
	counts, err := m.cv.Transform(text)
	if err != nil {
		return nil, false
	}
	weighted, err := m.tfidf.Transform(counts)
	if err != nil {
		return nil, false
	}
	outMat := weighted
	if m.svd != nil {
		reduced, err := m.svd.Transform(weighted)
		if err != nil {
			return nil, false
		}
		outMat = reduced
	}
	v := extractNormalizedCol(outMat, 0, m.Dims)
	if len(v) == 0 {
		return nil, false
	}
	return v, true
}

func extractNormalizedCol(m mat.Matrix, col, dims int) []float32 {
	r, c := m.Dims()
	if col < 0 || col >= c || r == 0 {
		return nil
	}
	if dims <= 0 || dims > r {
		dims = r
	}
	vec := make([]float32, dims)
	var sum float64
	for i := 0; i < dims; i++ {
		val := m.At(i, col)
		if math.IsNaN(val) || math.IsInf(val, 0) {
			val = 0
		}
		vec[i] = float32(val)
		sum += val * val
	}
	if sum <= 1e-12 {
		return nil
	}
	inv := float32(1.0 / math.Sqrt(sum))
	for i := range vec {
		vec[i] *= inv
	}
	return vec
}

func saveVectorModelTx(tx *sql.Tx, m *VectorModel, updatedUnix int64) error {
	if m == nil {
		_, err := tx.Exec(`DELETE FROM memory_vector_models WHERE name = 'active'`)
		return err
	}
	vocabJSON, err := json.Marshal(m.cv.Vocabulary)
	if err != nil {
		return fmt.Errorf("marshal vector vocabulary: %w", err)
	}
	var tfidfBuf bytes.Buffer
	if err := m.tfidf.Save(&tfidfBuf); err != nil {
		return fmt.Errorf("save tfidf model: %w", err)
	}
	var svdBuf bytes.Buffer
	if m.svd != nil {
		if err := m.svd.Save(&svdBuf); err != nil {
			return fmt.Errorf("save svd model: %w", err)
		}
	}
	svdBytes := svdBuf.Bytes()
	if svdBytes == nil {
		svdBytes = []byte{}
	}
	m.UpdatedAt = updatedUnix
	_, err = tx.Exec(`
		INSERT INTO memory_vector_models (name, model, dims, doc_count, vocab_json, tfidf_blob, svd_blob, event_id, updated_unix)
		VALUES ('active', ?, ?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT(name) DO UPDATE SET
			model = excluded.model,
			dims = excluded.dims,
			doc_count = excluded.doc_count,
			vocab_json = excluded.vocab_json,
			tfidf_blob = excluded.tfidf_blob,
			svd_blob = excluded.svd_blob,
			event_id = excluded.event_id,
			updated_unix = excluded.updated_unix`,
		m.Model, m.Dims, m.DocCount, vocabJSON, tfidfBuf.Bytes(), svdBytes, m.EventID, updatedUnix,
	)
	return err
}

func loadVectorModel(q queryer) (*VectorModel, error) {
	var m VectorModel
	var vocabJSON, tfidfBlob, svdBlob []byte
	err := q.QueryRow(`
		SELECT model, dims, doc_count, vocab_json, tfidf_blob, svd_blob, event_id, updated_unix
		FROM memory_vector_models
		WHERE name = 'active'`).Scan(
		&m.Model, &m.Dims, &m.DocCount, &vocabJSON, &tfidfBlob, &svdBlob, &m.EventID, &m.UpdatedAt,
	)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	vocab := map[string]int{}
	if err := json.Unmarshal(vocabJSON, &vocab); err != nil {
		return nil, fmt.Errorf("unmarshal vector vocabulary: %w", err)
	}
	cv := &nlp.CountVectoriser{
		Vocabulary: vocab,
		Tokeniser:  codeTokeniser{},
	}
	tfidf := nlp.NewTfidfTransformer()
	if err := tfidf.Load(bytes.NewReader(tfidfBlob)); err != nil {
		return nil, fmt.Errorf("load tfidf model: %w", err)
	}
	var svd *nlp.TruncatedSVD
	if len(svdBlob) > 0 {
		svd = nlp.NewTruncatedSVD(m.Dims)
		if err := svd.Load(bytes.NewReader(svdBlob)); err != nil {
			return nil, fmt.Errorf("load svd model: %w", err)
		}
	}
	m.cv = cv
	m.tfidf = tfidf
	m.svd = svd
	return &m, nil
}

func EncodeVector(vec []float32) []byte {
	buf := make([]byte, len(vec)*4)
	for i, v := range vec {
		binary.LittleEndian.PutUint32(buf[i*4:], math.Float32bits(v))
	}
	return buf
}

func DecodeVector(blob []byte) []float32 {
	n := len(blob) / 4
	out := make([]float32, n)
	for i := 0; i < n; i++ {
		out[i] = math.Float32frombits(binary.LittleEndian.Uint32(blob[i*4:]))
	}
	return out
}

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
