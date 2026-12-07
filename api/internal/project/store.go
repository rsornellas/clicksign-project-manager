package project

import (
	"context"
	"errors"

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

func (s *PostgresStore) ListAlphabetical(ctx context.Context, afterNameKey string, afterID int64, limit int32) ([]Project, error) {
	rows, err := s.queries.ListProjectsAlphabetical(ctx, db.ListProjectsAlphabeticalParams{
		AfterNameKey: afterNameKey,
		AfterID:      afterID,
		PageLimit:    limit,
	})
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
