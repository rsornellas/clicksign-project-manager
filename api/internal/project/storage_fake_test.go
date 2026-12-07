package project_test

import (
	"context"
	"errors"
	"sync"
	"time"

	"github.com/rsornellas/clicksign-project-manager/api/internal/storage"
)

type presignedUpload struct {
	key         string
	contentType string
	maxBytes    int64
	expires     time.Duration
}

type fakeStorage struct {
	mu         sync.Mutex
	uploads    []presignedUpload
	objects    map[string][]byte
	failDelete bool
	onCopy     func(to string)
}

func newFakeStorage() *fakeStorage {
	return &fakeStorage{objects: map[string][]byte{}}
}

func (f *fakeStorage) put(key string, content []byte) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.objects[key] = content
}

func (f *fakeStorage) has(key string) bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	_, ok := f.objects[key]
	return ok
}

func (f *fakeStorage) Head(_ context.Context, key string, n int64) (storage.Object, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	content, ok := f.objects[key]
	if !ok {
		return storage.Object{}, storage.ErrNotFound
	}
	return storage.Object{Size: int64(len(content)), Head: content[:min(n, int64(len(content)))]}, nil
}

func (f *fakeStorage) Copy(_ context.Context, from, to string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	content, ok := f.objects[from]
	if !ok {
		return storage.ErrNotFound
	}
	f.objects[to] = content
	if f.onCopy != nil {
		f.onCopy(to)
	}
	return nil
}

func (f *fakeStorage) Delete(_ context.Context, key string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.failDelete {
		return errors.New("storage unavailable")
	}
	delete(f.objects, key)
	return nil
}

func (f *fakeStorage) PresignGet(_ context.Context, key string, expires time.Duration) (string, error) {
	return "http://s3.test/covers-bucket/" + key + "?expires=" + expires.String(), nil
}

func (f *fakeStorage) PresignUpload(_ context.Context, key, contentType string, maxBytes int64, expires time.Duration) (storage.Upload, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.uploads = append(f.uploads, presignedUpload{key, contentType, maxBytes, expires})
	return storage.Upload{
		URL:    "http://s3.test/covers-bucket",
		Fields: map[string]string{"key": key, "Content-Type": contentType},
	}, nil
}
