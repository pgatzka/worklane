package io.github.pgatzka.worklane.tasktypes;

import io.github.pgatzka.worklane.jooq.enums.Color;
import io.github.pgatzka.worklane.jooq.enums.TaskTypeIcon;
import io.github.pgatzka.worklane.workflows.WorkflowAnswer;

import java.util.UUID;

/**
 * A task type as the API shows it.
 *
 * @param taskCount how many tasks have the type
 */
record TaskType(UUID key, String name, String description, Color color, TaskTypeIcon icon, int taskCount,
                WorkflowAnswer workflow) {
}
