-- The moves a workflow allows: a task of the type can go from one state
-- straight to the other. A transition goes when one of its states leaves
-- the workflow.
CREATE TABLE worklane.workflow_transitions
(
    id            BIGINT                   NOT NULL GENERATED ALWAYS AS IDENTITY,
    key           UUID                     NOT NULL DEFAULT uuidv7(),
    created_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    created_by    BIGINT,
    updated_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_by    BIGINT,
    type_id       BIGINT                   NOT NULL,
    from_state_id BIGINT                   NOT NULL,
    to_state_id   BIGINT                   NOT NULL,
    -- When to make the move.
    description   TEXT                     NOT NULL DEFAULT '',
    CONSTRAINT pk_workflow_transitions__id PRIMARY KEY (id),
    CONSTRAINT uk_workflow_transitions__key UNIQUE (key),
    CONSTRAINT uk_workflow_transitions__type_id__from_state_id__to_state_id UNIQUE (type_id, from_state_id, to_state_id),
    CONSTRAINT fk_workflow_transitions__created_by FOREIGN KEY (created_by) REFERENCES worklane.users (id),
    CONSTRAINT fk_workflow_transitions__updated_by FOREIGN KEY (updated_by) REFERENCES worklane.users (id),
    CONSTRAINT fk_workflow_transitions__type_id__from_state_id FOREIGN KEY (type_id, from_state_id) REFERENCES worklane.workflow_states (type_id, state_id) ON DELETE CASCADE,
    CONSTRAINT fk_workflow_transitions__type_id__to_state_id FOREIGN KEY (type_id, to_state_id) REFERENCES worklane.workflow_states (type_id, state_id) ON DELETE CASCADE,
    CONSTRAINT ck_workflow_transitions__two_states CHECK (from_state_id <> to_state_id),
    CONSTRAINT ck_workflow_transitions__description CHECK (CHAR_LENGTH(description) <= 500)
);

CREATE INDEX ix_workflow_transitions__type_id__to_state_id ON worklane.workflow_transitions (type_id, to_state_id);
