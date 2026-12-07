-- name: CreateProject :one
INSERT INTO projects (name, name_key, client, start_date, end_date, cover_key)
VALUES ($1, $2, $3, $4, $5, $6)
RETURNING id, name, name_key, client, start_date, end_date, favorite, cover_key;

-- name: ListProjectsAlphabetical :many
SELECT id, name, name_key, client, start_date, end_date, favorite, cover_key
FROM projects
WHERE (NOT sqlc.arg('favorites_only')::bool OR favorite)
  AND (name_key, id) > (sqlc.arg('after_name_key')::text COLLATE "C", sqlc.arg('after_id')::bigint)
ORDER BY name_key, id
LIMIT sqlc.arg('page_limit');

-- name: ListProjectsRecent :many
SELECT id, name, name_key, client, start_date, end_date, favorite, cover_key
FROM projects
WHERE (NOT sqlc.arg('favorites_only')::bool OR favorite)
  AND (start_date < sqlc.arg('after_start_date')::date
       OR (start_date = sqlc.arg('after_start_date')::date
           AND (name_key, id) > (sqlc.arg('after_name_key')::text COLLATE "C", sqlc.arg('after_id')::bigint)))
ORDER BY start_date DESC, name_key, id
LIMIT sqlc.arg('page_limit');

-- name: CountProjects :one
SELECT count(*) FROM projects;

-- name: GetProject :one
SELECT id, name, name_key, client, start_date, end_date, favorite, cover_key
FROM projects
WHERE id = $1;

-- name: UpdateProject :one
UPDATE projects p
SET name = sqlc.arg('name'), name_key = sqlc.arg('name_key'), client = sqlc.arg('client'),
    start_date = sqlc.arg('start_date'), end_date = sqlc.arg('end_date'), favorite = sqlc.arg('favorite'),
    cover_key = CASE WHEN sqlc.arg('set_cover')::bool THEN sqlc.narg('cover_key') ELSE before.cover_key END,
    updated_at = now()
FROM (SELECT b.id, b.cover_key FROM projects b WHERE b.id = sqlc.arg('id') FOR UPDATE) before
WHERE p.id = before.id
RETURNING p.id, p.name, p.name_key, p.client, p.start_date, p.end_date, p.favorite, p.cover_key,
          before.cover_key AS previous_cover_key;

-- name: DeleteProject :one
DELETE FROM projects
WHERE id = $1
RETURNING cover_key;

-- name: ListProjectsEnding :many
SELECT id, name, name_key, client, start_date, end_date, favorite, cover_key
FROM projects
WHERE (NOT sqlc.arg('favorites_only')::bool OR favorite)
  AND (end_date < sqlc.arg('today')::date, abs(end_date - sqlc.arg('today')::date), name_key, id)
      > (sqlc.arg('after_ended')::bool, sqlc.arg('after_distance')::integer,
         sqlc.arg('after_name_key')::text COLLATE "C", sqlc.arg('after_id')::bigint)
ORDER BY end_date < sqlc.arg('today')::date, abs(end_date - sqlc.arg('today')::date), name_key, id
LIMIT sqlc.arg('page_limit');

-- name: SearchProjects :many
SELECT id, name, name_key, client, start_date, end_date, favorite, cover_key
FROM projects
WHERE strpos(name_key, sqlc.arg('term')::text) > 0
  AND (name_key, id) > (sqlc.arg('after_name_key')::text COLLATE "C", sqlc.arg('after_id')::bigint)
ORDER BY name_key, id
LIMIT sqlc.arg('page_limit');

-- name: CoverInUse :one
SELECT EXISTS (SELECT 1 FROM projects WHERE cover_key = $1);
