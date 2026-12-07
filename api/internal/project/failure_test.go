package project_test

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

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
