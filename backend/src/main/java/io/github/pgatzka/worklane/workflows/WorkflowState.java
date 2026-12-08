package io.github.pgatzka.worklane.workflows;

import io.github.pgatzka.worklane.jooq.enums.TaskStateType;

import java.util.UUID;

/** What a workflow needs to know of a task state. */
record WorkflowState(long id, UUID key, TaskStateType type) {
}
