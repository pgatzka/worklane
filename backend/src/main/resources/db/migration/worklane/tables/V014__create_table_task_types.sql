-- The kinds of task a project has, such as Task or Bug.
CREATE TABLE worklane.task_types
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
    color       worklane.color           NOT NULL,
    icon        worklane.task_type_icon  NOT NULL,
    CONSTRAINT pk_task_types__id PRIMARY KEY (id),
    CONSTRAINT uk_task_types__key UNIQUE (key),
    -- What the composite foreign keys of other tables point at.
    CONSTRAINT uk_task_types__project_id__id UNIQUE (project_id, id),
    CONSTRAINT fk_task_types__created_by FOREIGN KEY (created_by) REFERENCES worklane.users (id),
    CONSTRAINT fk_task_types__updated_by FOREIGN KEY (updated_by) REFERENCES worklane.users (id),
    CONSTRAINT fk_task_types__project_id FOREIGN KEY (project_id) REFERENCES worklane.projects (id) ON DELETE CASCADE,
    CONSTRAINT ck_task_types__name CHECK (CHAR_LENGTH(name) BETWEEN 1 AND 50),
    CONSTRAINT ck_task_types__description CHECK (CHAR_LENGTH(description) <= 500)
);

-- Names that differ only in upper and lower case count as the same.
CREATE UNIQUE INDEX uk_task_types__project_id__name ON worklane.task_types (project_id, LOWER(name));
