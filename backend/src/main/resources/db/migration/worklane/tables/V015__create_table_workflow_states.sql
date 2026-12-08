-- The workflow of a task type: the states a task of the type can be in.
-- The foreign keys share the project, so that a workflow cannot hold a
-- state of another project.
CREATE TABLE worklane.workflow_states
(
    id         BIGINT                   NOT NULL GENERATED ALWAYS AS IDENTITY,
    key        UUID                     NOT NULL DEFAULT uuidv7(),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    created_by BIGINT,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_by BIGINT,
    project_id BIGINT                   NOT NULL,
    type_id    BIGINT                   NOT NULL,
    state_id   BIGINT                   NOT NULL,
    -- New tasks of the type get this state.
    is_start   BOOLEAN                  NOT NULL,
    CONSTRAINT pk_workflow_states__id PRIMARY KEY (id),
    CONSTRAINT uk_workflow_states__key UNIQUE (key),
    CONSTRAINT uk_workflow_states__type_id__state_id UNIQUE (type_id, state_id),
    CONSTRAINT fk_workflow_states__created_by FOREIGN KEY (created_by) REFERENCES worklane.users (id),
    CONSTRAINT fk_workflow_states__updated_by FOREIGN KEY (updated_by) REFERENCES worklane.users (id),
    CONSTRAINT fk_workflow_states__project_id__type_id FOREIGN KEY (project_id, type_id) REFERENCES worklane.task_types (project_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_workflow_states__project_id__state_id FOREIGN KEY (project_id, state_id) REFERENCES worklane.task_states (project_id, id) ON DELETE CASCADE
);

CREATE INDEX ix_workflow_states__project_id__state_id ON worklane.workflow_states (project_id, state_id);

-- A workflow has no more than one start state.
CREATE UNIQUE INDEX uk_workflow_states__type_id__start ON worklane.workflow_states (type_id) WHERE is_start;
