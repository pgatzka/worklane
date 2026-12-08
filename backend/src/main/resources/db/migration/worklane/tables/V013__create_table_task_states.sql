-- The states a task of a project can be in, such as Open or In review.
CREATE TABLE worklane.task_states
(
    id          BIGINT                   NOT NULL GENERATED ALWAYS AS IDENTITY,
    key         UUID                     NOT NULL DEFAULT uuidv7(),
    created_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    created_by  BIGINT,
    updated_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_by  BIGINT,
    project_id  BIGINT                   NOT NULL,
    name        TEXT                     NOT NULL,
    description TEXT                     NOT NULL DEFAULT '',
    type        worklane.task_state_type NOT NULL,
    CONSTRAINT pk_task_states__id PRIMARY KEY (id),
    CONSTRAINT uk_task_states__key UNIQUE (key),
    -- What the composite foreign keys of other tables point at.
    CONSTRAINT uk_task_states__project_id__id UNIQUE (project_id, id),
    CONSTRAINT fk_task_states__created_by FOREIGN KEY (created_by) REFERENCES worklane.users (id),
    CONSTRAINT fk_task_states__updated_by FOREIGN KEY (updated_by) REFERENCES worklane.users (id),
    CONSTRAINT fk_task_states__project_id FOREIGN KEY (project_id) REFERENCES worklane.projects (id) ON DELETE CASCADE,
    CONSTRAINT ck_task_states__name CHECK (CHAR_LENGTH(name) BETWEEN 1 AND 50),
    CONSTRAINT ck_task_states__description CHECK (CHAR_LENGTH(description) <= 500)
);

-- Names that differ only in upper and lower case count as the same.
CREATE UNIQUE INDEX uk_task_states__project_id__name ON worklane.task_states (project_id, LOWER(name));
