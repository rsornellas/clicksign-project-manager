package project

import (
	"context"
	"errors"
	"math"
	"time"

	"github.com/jackc/pgx/v5"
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
	})
	if err != nil {
		return Project{}, err
	}
	return Project(row), nil
}

var lastDate = time.Date(9999, 12, 31, 0, 0, 0, 0, time.UTC)

func (s *PostgresStore) List(ctx context.Context, q ListQuery) ([]Project, error) {
	switch q.Sort {
	case SortRecent:
		after := lastDate
		if q.After.StartDate != "" {
			after, _ = time.Parse(time.DateOnly, q.After.StartDate)
		}
		rows, err := s.queries.ListProjectsRecent(ctx, db.ListProjectsRecentParams{
			FavoritesOnly:  q.FavoritesOnly,
			AfterStartDate: after,
			AfterNameKey:   q.After.NameKey,
			AfterID:        q.After.ID,
			PageLimit:      q.Limit,
		})
		return toProjects(rows, err)
	case SortEnding:
		params := db.ListProjectsEndingParams{
			FavoritesOnly: q.FavoritesOnly,
			Today:         q.Today,
			AfterDistance: -1,
			AfterNameKey:  q.After.NameKey,
			AfterID:       q.After.ID,
			PageLimit:     q.Limit,
		}
		if q.After.EndDate != "" {
			end, _ := time.Parse(time.DateOnly, q.After.EndDate)
			params.AfterEnded = end.Before(q.Today)
			params.AfterDistance = int32(math.Abs(end.Sub(q.Today).Hours() / 24))
		}
		rows, err := s.queries.ListProjectsEnding(ctx, params)
		return toProjects(rows, err)
	default:
		rows, err := s.queries.ListProjectsAlphabetical(ctx, db.ListProjectsAlphabeticalParams{
			FavoritesOnly: q.FavoritesOnly,
			AfterNameKey:  q.After.NameKey,
			AfterID:       q.After.ID,
			PageLimit:     q.Limit,
		})
		return toProjects(rows, err)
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

func (s *PostgresStore) Update(ctx context.Context, p Project) (Project, error) {
	row, err := s.queries.UpdateProject(ctx, db.UpdateProjectParams(p))
	if errors.Is(err, pgx.ErrNoRows) {
		return Project{}, apierror.ErrNotFound
	}
	if err != nil {
		return Project{}, err
	}
	return Project(row), nil
}

func (s *PostgresStore) Delete(ctx context.Context, id int64) error {
	_, err := s.queries.DeleteProject(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return apierror.ErrNotFound
	}
	return err
}
