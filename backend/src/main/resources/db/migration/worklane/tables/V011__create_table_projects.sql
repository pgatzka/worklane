-- The code stands for the project and never changes. The task counter is
-- the number of the task that was created last; it only goes up, so the
-- number of a deleted task is never given again.
CREATE TABLE worklane.projects
(
    id           BIGINT                   NOT NULL GENERATED ALWAYS AS IDENTITY,
    key          UUID                     NOT NULL DEFAULT uuidv7(),
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    created_by   BIGINT,
    updated_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_by   BIGINT,
    code         TEXT                     NOT NULL,
    name         TEXT                     NOT NULL,
    description  TEXT                     NOT NULL DEFAULT '',
    task_counter INTEGER                  NOT NULL DEFAULT 0,
    CONSTRAINT pk_projects__id PRIMARY KEY (id),
    CONSTRAINT uk_projects__key UNIQUE (key),
    CONSTRAINT uk_projects__code UNIQUE (code),
    CONSTRAINT fk_projects__created_by FOREIGN KEY (created_by) REFERENCES worklane.users (id),
    CONSTRAINT fk_projects__updated_by FOREIGN KEY (updated_by) REFERENCES worklane.users (id),
    CONSTRAINT ck_projects__code CHECK (code ~ '^[A-Z0-9]{1,5}$'),
    CONSTRAINT ck_projects__name CHECK (CHAR_LENGTH(name) BETWEEN 1 AND 100),
    CONSTRAINT ck_projects__description CHECK (CHAR_LENGTH(description) <= 5000)
);

-- Names that differ only in upper and lower case count as the same.
CREATE UNIQUE INDEX uk_projects__name ON worklane.projects (LOWER(name));
