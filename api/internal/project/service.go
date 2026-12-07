package project

import (
	"context"
	"time"

	"github.com/rsornellas/clicksign-project-manager/api/internal/apierror"
)

type Project struct {
	ID        int64
	Name      string
	NameKey   string
	Client    string
	StartDate time.Time
	EndDate   time.Time
	Favorite  bool
}

type NewProject struct {
	Name      string
	Client    string
	StartDate string
	EndDate   string
}

type Page struct {
	Projects   []Project
	Total      int64
	NextCursor *string
}

const pageSize = 20

type Store interface {
	Create(ctx context.Context, p Project) (Project, error)
	ListAlphabetical(ctx context.Context, afterNameKey string, afterID int64, limit int32) ([]Project, error)
	Count(ctx context.Context) (int64, error)
}

type Service struct {
	store Store
}

func NewService(store Store) *Service {
	return &Service{store: store}
}

func (s *Service) Create(ctx context.Context, in NewProject) (Project, error) {
	p, err := validate(in)
	if err != nil {
		return Project{}, err
	}
	return s.store.Create(ctx, p)
}

func (s *Service) List(ctx context.Context, rawCursor string) (Page, error) {
	var after cursor
	if rawCursor != "" {
		decoded, err := decodeCursor(rawCursor)
		if err != nil {
			return Page{}, apierror.Validation{{Field: "cursor", Code: "invalid_cursor", Message: "Cursor inválido"}}
		}
		after = decoded
	}

	projects, err := s.store.ListAlphabetical(ctx, after.NameKey, after.ID, pageSize+1)
	if err != nil {
		return Page{}, err
	}
	total, err := s.store.Count(ctx)
	if err != nil {
		return Page{}, err
	}

	page := Page{Projects: projects, Total: total}
	if len(projects) > pageSize {
		page.Projects = projects[:pageSize]
		last := page.Projects[pageSize-1]
		next := encodeCursor(cursor{NameKey: last.NameKey, ID: last.ID})
		page.NextCursor = &next
	}
	return page, nil
}
