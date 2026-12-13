.PHONY: build test install

build:
	go build -o bin/factory ./cmd/factory

test:
	gofmt -l . | (! grep .) && go vet ./... && go test -race ./...

install:
	go install ./cmd/factory
