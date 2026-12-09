-- The number is the next one of the project when the task is created. With
-- the code of the project it is the name of the task, such as WEB-12.
CREATE TABLE worklane.tasks
(
    id          BIGINT                   NOT NULL GENERATED ALWAYS AS IDENTITY,
    key         UUID                     NOT NULL DEFAULT uuidv7(),
    created_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    created_by  BIGINT,
    updated_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_by  BIGINT,
    project_id  BIGINT                   NOT NULL,
    number      INTEGER                  NOT NULL,
    type_id     BIGINT                   NOT NULL,
    state_id    BIGINT                   NOT NULL,
    assignee_id BIGINT,
    title       TEXT                     NOT NULL,
    description TEXT                     NOT NULL DEFAULT '',
    CONSTRAINT pk_tasks__id PRIMARY KEY (id),
    CONSTRAINT uk_tasks__key UNIQUE (key),
    CONSTRAINT uk_tasks__project_id__number UNIQUE (project_id, number),
    CONSTRAINT fk_tasks__created_by FOREIGN KEY (created_by) REFERENCES worklane.users (id),
    CONSTRAINT fk_tasks__updated_by FOREIGN KEY (updated_by) REFERENCES worklane.users (id),
    CONSTRAINT fk_tasks__project_id FOREIGN KEY (project_id) REFERENCES worklane.projects (id),
    -- The type is one of the project, and the state one of its workflow.
    CONSTRAINT fk_tasks__project_id__type_id FOREIGN KEY (project_id, type_id) REFERENCES worklane.task_types (project_id, id),
    CONSTRAINT fk_tasks__type_id__state_id FOREIGN KEY (type_id, state_id) REFERENCES worklane.workflow_states (type_id, state_id),
    CONSTRAINT fk_tasks__assignee_id FOREIGN KEY (assignee_id) REFERENCES worklane.users (id),
    CONSTRAINT ck_tasks__title CHECK (CHAR_LENGTH(title) BETWEEN 1 AND 200),
    CONSTRAINT ck_tasks__description CHECK (CHAR_LENGTH(description) <= 5000)
);

-- For the list of all tasks and the list of a project, newest first.
CREATE INDEX ix_tasks__created_at__key ON worklane.tasks (created_at, key);
CREATE INDEX ix_tasks__project_id__created_at__key ON worklane.tasks (project_id, created_at, key);
CREATE INDEX ix_tasks__type_id__state_id ON worklane.tasks (type_id, state_id);
CREATE INDEX ix_tasks__state_id ON worklane.tasks (state_id);
CREATE INDEX ix_tasks__assignee_id ON worklane.tasks (assignee_id);
