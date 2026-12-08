package io.github.pgatzka.worklane.taskstates;

import io.github.pgatzka.worklane.jooq.enums.TaskStateType;

import java.util.UUID;

/**
 * A state as the API shows it.
 *
 * @param taskCount how many tasks are in the state
 */
record TaskState(UUID key, String name, String description, TaskStateType type, int taskCount) {
}
