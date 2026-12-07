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

type Patch struct {
	Name      Optional[string]
	Client    Optional[string]
	StartDate Optional[string]
	EndDate   Optional[string]
	Favorite  Optional[bool]
}

type Page struct {
	Projects   []Project
	Total      int64
	NextCursor *string
}

const pageSize = 20

type Store interface {
	Create(ctx context.Context, p Project) (Project, error)
	Get(ctx context.Context, id int64) (Project, error)
	Update(ctx context.Context, p Project) (Project, error)
	Delete(ctx context.Context, id int64) error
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
	p, errs := validate(in)
	if len(errs) > 0 {
		return Project{}, errs
	}
	return s.store.Create(ctx, p)
}

func (s *Service) Get(ctx context.Context, id int64) (Project, error) {
	return s.store.Get(ctx, id)
}

func (s *Service) Update(ctx context.Context, id int64, patch Patch) (Project, error) {
	current, err := s.store.Get(ctx, id)
	if err != nil || patch == (Patch{}) {
		return current, err
	}

	in := NewProject{
		Name:      current.Name,
		Client:    current.Client,
		StartDate: current.StartDate.Format(time.DateOnly),
		EndDate:   current.EndDate.Format(time.DateOnly),
	}
	apply(&in.Name, patch.Name)
	apply(&in.Client, patch.Client)
	apply(&in.StartDate, patch.StartDate)
	apply(&in.EndDate, patch.EndDate)

	p, all := validate(in)
	dates := patch.StartDate.Set || patch.EndDate.Set
	sent := map[string]bool{
		"name":       patch.Name.Set,
		"client":     patch.Client.Set,
		"start_date": dates,
		"end_date":   dates,
	}
	var errs apierror.Validation
	for _, e := range all {
		if sent[e.Field] {
			errs = append(errs, e)
		}
	}
	if patch.Favorite.Null {
		errs = append(errs, apierror.FieldError{Field: "favorite", Code: "required", Message: favoriteMessage})
	}
	if len(errs) > 0 {
		return Project{}, errs
	}
	p.ID = id
	p.Favorite = current.Favorite
	apply(&p.Favorite, patch.Favorite)
	return s.store.Update(ctx, p)
}

func apply[T any](field *T, change Optional[T]) {
	if change.Set {
		*field = change.Value
	}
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

func (s *Service) Delete(ctx context.Context, id int64) error {
	return s.store.Delete(ctx, id)
}
