package project

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgerrcode"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/rsornellas/clicksign-project-manager/api/internal/apierror"
	"github.com/rsornellas/clicksign-project-manager/api/internal/project/db"
)

type PostgresStore struct {
	queries *db.Queries
}

func NewStore(pool *pgxpool.Pool) *PostgresStore {
	return &PostgresStore{queries: db.New(pool)}
}

func (s *PostgresStore) Create(ctx context.Context, p Project) (Project, error) {
	row, err := s.queries.CreateProject(ctx, db.CreateProjectParams{
		Name:      p.Name,
		NameKey:   p.NameKey,
		Client:    p.Client,
		StartDate: p.StartDate,
		EndDate:   p.EndDate,
		CoverKey:  p.CoverKey,
	})
	if isCoverConflict(err) {
		return Project{}, ErrCoverInUse
	}
	if err != nil {
		return Project{}, err
	}
	return Project(row), nil
}

func (s *PostgresStore) List(ctx context.Context, q ListQuery) ([]Project, error) {
	if q.Term != "" {
		rows, err := s.queries.SearchProjects(ctx, db.SearchProjectsParams{
			Term:         q.Term,
			AfterNameKey: q.After.NameKey,
			AfterID:      q.After.ID,
			PageLimit:    q.Limit,
		})
		return toProjects(rows, err)
	}
	switch q.Sort {
	case SortAlphabetical:
		rows, err := s.queries.ListProjectsAlphabetical(ctx, db.ListProjectsAlphabeticalParams{
			FavoritesOnly: q.FavoritesOnly,
			AfterNameKey:  q.After.NameKey,
			AfterID:       q.After.ID,
			PageLimit:     q.Limit,
		})
		return toProjects(rows, err)
	case SortRecent:
		rows, err := s.queries.ListProjectsRecent(ctx, db.ListProjectsRecentParams{
			FavoritesOnly:  q.FavoritesOnly,
			AfterStartDate: q.After.StartDate,
			AfterNameKey:   q.After.NameKey,
			AfterID:        q.After.ID,
			PageLimit:      q.Limit,
		})
		return toProjects(rows, err)
	case SortEnding:
		rows, err := s.queries.ListProjectsEnding(ctx, db.ListProjectsEndingParams{
			FavoritesOnly: q.FavoritesOnly,
			Today:         q.Today,
			AfterEnded:    q.After.Ended,
			AfterDistance: q.After.Distance,
			AfterNameKey:  q.After.NameKey,
			AfterID:       q.After.ID,
			PageLimit:     q.Limit,
		})
		return toProjects(rows, err)
	default:
		return nil, fmt.Errorf("unknown sort %q", q.Sort)
	}
}

func toProjects[Row ~struct {
	ID        int64
	Name      string
	NameKey   string
	Client    string
	StartDate time.Time
	EndDate   time.Time
	Favorite  bool
	CoverKey  *string
}](rows []Row, err error) ([]Project, error) {
	if err != nil {
		return nil, err
	}
	projects := make([]Project, len(rows))
	for i, row := range rows {
		projects[i] = Project(row)
	}
	return projects, nil
}

func (s *PostgresStore) Count(ctx context.Context) (int64, error) {
	return s.queries.CountProjects(ctx)
}

func (s *PostgresStore) Get(ctx context.Context, id int64) (Project, error) {
	row, err := s.queries.GetProject(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return Project{}, apierror.ErrNotFound
	}
	if err != nil {
		return Project{}, err
	}
	return Project(row), nil
}

func (s *PostgresStore) Update(ctx context.Context, p Project, setCover bool) (Project, *string, error) {
	row, err := s.queries.UpdateProject(ctx, db.UpdateProjectParams{
		ID:        p.ID,
		Name:      p.Name,
		NameKey:   p.NameKey,
		Client:    p.Client,
		StartDate: p.StartDate,
		EndDate:   p.EndDate,
		Favorite:  p.Favorite,
		SetCover:  setCover,
		CoverKey:  p.CoverKey,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return Project{}, nil, apierror.ErrNotFound
	}
	if isCoverConflict(err) {
		return Project{}, nil, ErrCoverInUse
	}
	if err != nil {
		return Project{}, nil, err
	}
	return Project{
		ID:        row.ID,
		Name:      row.Name,
		NameKey:   row.NameKey,
		Client:    row.Client,
		StartDate: row.StartDate,
		EndDate:   row.EndDate,
		Favorite:  row.Favorite,
		CoverKey:  row.CoverKey,
	}, row.PreviousCoverKey, nil
}

func (s *PostgresStore) Delete(ctx context.Context, id int64) (*string, error) {
	cover, err := s.queries.DeleteProject(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, apierror.ErrNotFound
	}
	return cover, err
}

func (s *PostgresStore) CoverInUse(ctx context.Context, key string) (bool, error) {
	return s.queries.CoverInUse(ctx, &key)
}

func isCoverConflict(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) &&
		pgErr.Code == pgerrcode.UniqueViolation &&
		pgErr.ConstraintName == "projects_cover_key_key"
}
