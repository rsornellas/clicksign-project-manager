package project

import (
	"bytes"
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"

	"github.com/rsornellas/clicksign-project-manager/api/internal/apierror"
	"github.com/rsornellas/clicksign-project-manager/api/internal/logging"
	"github.com/rsornellas/clicksign-project-manager/api/internal/storage"
)

const (
	maxCoverBytes  = 5 << 20
	uploadExpires  = 5 * time.Minute
	coverExpires   = time.Hour
	signatureBytes = 8
)

var (
	pngSignature  = []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n'}
	jpegSignature = []byte{0xff, 0xd8, 0xff}
)

func isPngOrJpeg(head []byte) bool {
	return bytes.HasPrefix(head, pngSignature) || bytes.HasPrefix(head, jpegSignature)
}

var uploadKeyPattern = regexp.MustCompile(`^uploads/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)

var coverTypes = map[string]bool{"image/png": true, "image/jpeg": true}

var ErrCoverInUse = errors.New("cover in use")

type Storage interface {
	PresignUpload(ctx context.Context, key, contentType string, maxBytes int64, expires time.Duration) (storage.Upload, error)
	Head(ctx context.Context, key string, n int64) (storage.Object, error)
	Copy(ctx context.Context, from, to string) error
	Delete(ctx context.Context, key string) error
	PresignGet(ctx context.Context, key string, expires time.Duration) (string, error)
}

func (s *Service) PresignUpload(ctx context.Context, contentType string) (storage.Upload, error) {
	if !coverTypes[contentType] {
		return storage.Upload{}, apierror.Validation{{Field: "content_type", Code: "cover_invalid_type", Message: coverFileMessage}}
	}
	key := "uploads/" + newUUID()
	upload, err := s.storage.PresignUpload(ctx, key, contentType, maxCoverBytes, uploadExpires)
	if err != nil {
		return storage.Upload{}, err
	}
	upload.Key = key
	return upload, nil
}

func coverError(code, message string) apierror.Validation {
	return apierror.Validation{{Field: "cover_key", Code: code, Message: message}}
}

func (s *Service) moveCover(ctx context.Context, key string) (string, error) {
	if !uploadKeyPattern.MatchString(key) {
		return "", coverError("cover_not_found", coverAgainMessage)
	}
	object, err := s.storage.Head(ctx, key, signatureBytes)
	if errors.Is(err, storage.ErrNotFound) {
		return "", coverError("cover_not_found", coverAgainMessage)
	}
	if err != nil {
		return "", err
	}
	if object.Size > maxCoverBytes {
		return "", coverError("cover_too_large", coverFileMessage)
	}
	if !isPngOrJpeg(object.Head) {
		return "", coverError("cover_invalid_type", coverFileMessage)
	}
	cover := coverKeyFor(key)
	inUse, err := s.store.CoverInUse(ctx, cover)
	if err != nil {
		return "", err
	}
	if inUse {
		return "", coverError("cover_in_use", coverAgainMessage)
	}
	if err := s.storage.Copy(ctx, key, cover); err != nil {
		return "", err
	}
	if err := s.storage.Delete(ctx, key); err != nil {
		logging.FromContext(ctx).Warn("upload not deleted after copy", "key", key, "error", err)
	}
	return cover, nil
}

func coverKeyFor(uploadKey string) string {
	return "covers/" + strings.TrimPrefix(uploadKey, "uploads/")
}

func (s *Service) deleteCover(ctx context.Context, key string) {
	if err := s.storage.Delete(ctx, key); err != nil {
		logging.FromContext(ctx).Error("cover not deleted", "key", key, "error", err)
	}
}

func (s *Service) deleteOldCover(ctx context.Context, projectID int64, key string) {
	if err := s.storage.Delete(ctx, key); err != nil {
		logging.FromContext(ctx).Error("old cover not deleted", "project_id", projectID, "key", key, "error", err)
	}
}

func (s *Service) CoverURL(ctx context.Context, p Project) (*string, error) {
	if p.CoverKey == nil {
		return nil, nil
	}
	url, err := s.storage.PresignGet(ctx, *p.CoverKey, coverExpires)
	if err != nil {
		return nil, err
	}
	return &url, nil
}

func newUUID() string {
	b := make([]byte, 16)
	rand.Read(b)
	b[6] = b[6]&0x0f | 0x40
	b[8] = b[8]&0x3f | 0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[0:4], b[4:6], b[6:8], b[8:10], b[10:16])
}
