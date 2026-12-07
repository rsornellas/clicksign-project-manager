CREATE TABLE projects (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL,
    name_key text COLLATE "C" NOT NULL,
    client text NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    favorite boolean NOT NULL DEFAULT false,
    cover_key text UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT projects_end_date_not_before_start CHECK (end_date >= start_date)
);

CREATE INDEX projects_name_key_id_idx ON projects (name_key, id);
