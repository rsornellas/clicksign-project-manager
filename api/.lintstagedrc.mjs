export default {
  '*.go': ['gofmt -w', () => 'go vet ./...'],
}
