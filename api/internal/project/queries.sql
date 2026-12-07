-- name: CreateProject :one
INSERT INTO projects (name, name_key, client, start_date, end_date)
VALUES ($1, $2, $3, $4, $5)
RETURNING id, name, name_key, client, start_date, end_date, favorite;

-- name: ListProjectsAlphabetical :many
SELECT id, name, name_key, client, start_date, end_date, favorite
FROM projects
WHERE (name_key, id) > (sqlc.arg('after_name_key')::text COLLATE "C", sqlc.arg('after_id')::bigint)
ORDER BY name_key, id
LIMIT sqlc.arg('page_limit');

-- name: CountProjects :one
SELECT count(*) FROM projects;

-- name: GetProject :one
SELECT id, name, name_key, client, start_date, end_date, favorite
FROM projects
WHERE id = $1;

-- name: UpdateProject :one
UPDATE projects
SET name = $2, name_key = $3, client = $4, start_date = $5, end_date = $6, favorite = $7, updated_at = now()
WHERE id = $1
RETURNING id, name, name_key, client, start_date, end_date, favorite;

-- name: DeleteProject :one
DELETE FROM projects
WHERE id = $1
RETURNING id;
