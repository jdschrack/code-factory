.PHONY: build test install

TAGS := -tags sqlite_fts5

build:
	go build $(TAGS) -o bin/factory ./cmd/factory

test:
	gofmt -l . | (! grep .) && go vet $(TAGS) ./... && go test $(TAGS) -race ./...

install:
	go install $(TAGS) ./cmd/factory
