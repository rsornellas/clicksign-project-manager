package project_test

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"strings"
	"testing"
	"time"

	"github.com/rsornellas/clicksign-project-manager/api/internal/logging"
	"github.com/rsornellas/clicksign-project-manager/api/internal/project"
)

type failingStore struct {
	project.Store
}

func (failingStore) CoverInUse(context.Context, string) (bool, error) {
	return false, nil
}

func (failingStore) Create(context.Context, project.Project) (project.Project, error) {
	return project.Project{}, errors.New("database unavailable")
}

func TestCreateDeletesTheCoverWhenTheDatabaseFails(t *testing.T) {
	storage := newFakeStorage()
	service := project.NewService(failingStore{}, storage, time.Now)
	key := "uploads/1783e8da-f08e-4d04-a44e-ed9432e1857a"
	storage.put(key, pngHeader)

	_, err := service.Create(context.Background(), project.NewProject{
		Name:      "Projeto Iridium",
		Client:    "Clicksign",
		StartDate: "2026-01-10",
		EndDate:   "2026-03-20",
		CoverKey:  key,
	})

	if err == nil {
		t.Fatal("err = nil, want the database error")
	}
	if storage.has("covers/" + strings.TrimPrefix(key, "uploads/")) {
		t.Errorf("objects = %v, want the moved cover deleted", storage.objects)
	}
}

type storeWithCover struct {
	project.Store
	current project.Project
}

func (storeWithCover) CoverInUse(context.Context, string) (bool, error) {
	return false, nil
}

func (s storeWithCover) Get(context.Context, int64) (project.Project, error) {
	return s.current, nil
}

func (s storeWithCover) Update(_ context.Context, p project.Project, _ bool) (project.Project, *string, error) {
	return p, s.current.CoverKey, nil
}

func (s storeWithCover) Delete(context.Context, int64) (*string, error) {
	return s.current.CoverKey, nil
}

func capturedLogs(ctx context.Context) (context.Context, *bytes.Buffer) {
	var buf bytes.Buffer
	logger := slog.New(slog.NewJSONHandler(&buf, nil))
	return logging.WithLogger(ctx, logger), &buf
}

func errorEntries(t *testing.T, logs *bytes.Buffer) []map[string]any {
	t.Helper()
	var entries []map[string]any
	for _, line := range bytes.Split(bytes.TrimSpace(logs.Bytes()), []byte("\n")) {
		var entry map[string]any
		if err := json.Unmarshal(line, &entry); err != nil {
			t.Fatalf("log = %q, want JSON lines", logs.String())
		}
		if entry["level"] == "ERROR" {
			entries = append(entries, entry)
		}
	}
	return entries
}

func TestOldCoverThatCannotBeDeletedGoesToTheLog(t *testing.T) {
	old := "covers/1783e8da-f08e-4d04-a44e-ed9432e1857a"
	current := project.Project{
		ID:        42,
		Name:      "Projeto Iridium",
		Client:    "Clicksign",
		StartDate: time.Date(2026, 1, 10, 0, 0, 0, 0, time.UTC),
		EndDate:   time.Date(2026, 3, 20, 0, 0, 0, 0, time.UTC),
		CoverKey:  &old,
	}
	upload := "uploads/5b2c0a4e-8f1d-4c3a-9e7b-2d6f0a1c3e5b"
	cases := map[string]func(*project.Service, context.Context) error{
		"update with new cover": func(s *project.Service, ctx context.Context) error {
			_, err := s.Update(ctx, 42, project.Patch{CoverKey: project.Optional[string]{Set: true, Value: upload}})
			return err
		},
		"update without cover": func(s *project.Service, ctx context.Context) error {
			_, err := s.Update(ctx, 42, project.Patch{CoverKey: project.Optional[string]{Set: true, Null: true}})
			return err
		},
		"delete": func(s *project.Service, ctx context.Context) error {
			return s.Delete(ctx, 42)
		},
	}

	for name, run := range cases {
		storage := newFakeStorage()
		storage.put(old, pngHeader)
		storage.put(upload, pngHeader)
		storage.failDelete = true
		service := project.NewService(storeWithCover{current: current}, storage, time.Now)
		ctx, logs := capturedLogs(context.Background())

		if err := run(service, ctx); err != nil {
			t.Errorf("%s: err = %v, want the Project saved", name, err)
		}
		logged := errorEntries(t, logs)
		if len(logged) != 1 || logged[0]["key"] != old || logged[0]["project_id"] != float64(42) {
			t.Errorf("%s: errors logged = %v, want one with key %q and project_id 42", name, logged, old)
		}
	}
}

type failingUpdateStore struct {
	storeWithCover
}

func (failingUpdateStore) Update(context.Context, project.Project, bool) (project.Project, *string, error) {
	return project.Project{}, nil, errors.New("database unavailable")
}

func TestUpdateDeletesTheNewCoverWhenTheDatabaseFails(t *testing.T) {
	old := "covers/1783e8da-f08e-4d04-a44e-ed9432e1857a"
	key := "uploads/5b2c0a4e-8f1d-4c3a-9e7b-2d6f0a1c3e5b"
	storage := newFakeStorage()
	storage.put(old, pngHeader)
	storage.put(key, pngHeader)
	current := project.Project{
		ID:        42,
		Name:      "Projeto Iridium",
		Client:    "Clicksign",
		StartDate: time.Date(2026, 1, 10, 0, 0, 0, 0, time.UTC),
		EndDate:   time.Date(2026, 3, 20, 0, 0, 0, 0, time.UTC),
		CoverKey:  &old,
	}
	service := project.NewService(failingUpdateStore{storeWithCover{current: current}}, storage, time.Now)

	_, err := service.Update(context.Background(), 42, project.Patch{CoverKey: project.Optional[string]{Set: true, Value: key}})

	if err == nil {
		t.Fatal("err = nil, want the database error")
	}
	if storage.has("covers/" + strings.TrimPrefix(key, "uploads/")) {
		t.Errorf("objects = %v, want the moved cover deleted", storage.objects)
	}
	if !storage.has(old) {
		t.Errorf("objects = %v, want the current cover %q kept", storage.objects, old)
	}
}
