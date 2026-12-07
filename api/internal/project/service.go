package project

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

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
	CoverKey  *string
}

type NewProject struct {
	Name      string
	Client    string
	StartDate string
	EndDate   string
	CoverKey  string
}

type Patch struct {
	Name      Optional[string]
	Client    Optional[string]
	StartDate Optional[string]
	EndDate   Optional[string]
	Favorite  Optional[bool]
	CoverKey  Optional[string]
}

type Page struct {
	Projects   []Project
	Total      int64
	NextCursor *string
}

const pageSize = 20

const minTermLength = 3

var tooShortMessage = fmt.Sprintf("Digite ao menos %d caracteres", minTermLength)

type ListParams struct {
	Sort          Sort
	FavoritesOnly bool
	Term          string
	Cursor        string
}

type ListQuery struct {
	Sort          Sort
	FavoritesOnly bool
	Term          string
	Today         time.Time
	After         ListKey
	Limit         int32
}

type ListKey struct {
	NameKey   string
	ID        int64
	StartDate time.Time
	Ended     bool
	Distance  int32
}

var lastDate = time.Date(9999, 12, 31, 0, 0, 0, 0, time.UTC)

func firstKey() ListKey {
	return ListKey{StartDate: lastDate, Distance: -1}
}

func keyAfter(c cursor, today time.Time) ListKey {
	distance := c.EndDate.Sub(today).Hours() / 24
	if distance < 0 {
		distance = -distance
	}
	return ListKey{
		NameKey:   c.NameKey,
		ID:        c.ID,
		StartDate: c.StartDate,
		Ended:     c.EndDate.Before(today),
		Distance:  int32(distance),
	}
}

type Store interface {
	Create(ctx context.Context, p Project) (Project, error)
	Get(ctx context.Context, id int64) (Project, error)
	Update(ctx context.Context, p Project, setCover bool) (Project, *string, error)
	Delete(ctx context.Context, id int64) (*string, error)
	List(ctx context.Context, q ListQuery) ([]Project, error)
	Count(ctx context.Context) (int64, error)
	CoverInUse(ctx context.Context, key string) (bool, error)
}

type Service struct {
	store   Store
	storage Storage
	now     func() time.Time
}

func NewService(store Store, storage Storage, now func() time.Time) *Service {
	return &Service{store: store, storage: storage, now: now}
}

func (s *Service) Create(ctx context.Context, in NewProject) (Project, error) {
	p, errs := validate(in)
	if len(errs) > 0 {
		return Project{}, errs
	}
	if in.CoverKey != "" {
		cover, err := s.moveCover(ctx, in.CoverKey)
		if err != nil {
			return Project{}, err
		}
		p.CoverKey = &cover
	}
	created, err := s.store.Create(ctx, p)
	if errors.Is(err, ErrCoverInUse) {
		return Project{}, coverError("cover_in_use", coverAgainMessage)
	}
	if err != nil && p.CoverKey != nil {
		s.deleteCover(ctx, *p.CoverKey)
	}
	return created, err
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

	if patch.CoverKey.Set && !patch.CoverKey.Null {
		cover, err := s.moveCover(ctx, patch.CoverKey.Value)
		if err != nil {
			return Project{}, err
		}
		p.CoverKey = &cover
	}
	updated, previousCover, err := s.store.Update(ctx, p, patch.CoverKey.Set)
	if errors.Is(err, ErrCoverInUse) {
		return Project{}, coverError("cover_in_use", coverAgainMessage)
	}
	if err != nil {
		if p.CoverKey != nil {
			s.deleteCover(ctx, *p.CoverKey)
		}
		return Project{}, err
	}
	if patch.CoverKey.Set && previousCover != nil {
		s.deleteOldCover(ctx, id, *previousCover)
	}
	return updated, nil
}

func apply[T any](field *T, change Optional[T]) {
	if change.Set {
		*field = change.Value
	}
}

func (s *Service) List(ctx context.Context, params ListParams) (Page, error) {
	sort, favoritesOnly := params.Sort, params.FavoritesOnly
	term := NameKey(strings.TrimSpace(params.Term))
	if term != "" {
		if utf8.RuneCountInString(term) < minTermLength {
			return Page{}, apierror.Validation{{Field: "q", Code: "too_short", Message: tooShortMessage}}
		}
		sort, favoritesOnly = SortAlphabetical, false
	}
	if sort == "" {
		sort = SortAlphabetical
	}
	if !sorts[sort] {
		return Page{}, apierror.Validation{{Field: "sort", Code: "invalid_sort", Message: "Ordenação inválida"}}
	}

	now := s.now().UTC()
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
	after := firstKey()
	if params.Cursor != "" {
		decoded, err := decodeCursor(params.Cursor, sort, term)
		if err != nil {
			return Page{}, apierror.Validation{{Field: "cursor", Code: "invalid_cursor", Message: "Cursor inválido"}}
		}
		after = keyAfter(decoded, today)
	}

	projects, err := s.store.List(ctx, ListQuery{
		Sort:          sort,
		FavoritesOnly: favoritesOnly,
		Term:          term,
		Today:         today,
		After:         after,
		Limit:         pageSize + 1,
	})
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
		next := encodeCursor(cursorAfter(sort, term, page.Projects[pageSize-1]))
		page.NextCursor = &next
	}
	return page, nil
}

func (s *Service) Delete(ctx context.Context, id int64) error {
	cover, err := s.store.Delete(ctx, id)
	if err != nil {
		return err
	}
	if cover != nil {
		s.deleteOldCover(ctx, id, *cover)
	}
	return nil
}
