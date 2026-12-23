.PHONY: build test install build-studio test-studio

TAGS := -tags sqlite_fts5

build:
	go build $(TAGS) -o bin/factory ./cmd/factory

build-studio:
	cd internal/web/studio && npm run build

test-studio:
	cd internal/web/studio && npm test

test: test-studio
	gofmt -l . | (! grep .) && go vet $(TAGS) ./... && go test $(TAGS) -race ./...

install:
	go install $(TAGS) ./cmd/factory
