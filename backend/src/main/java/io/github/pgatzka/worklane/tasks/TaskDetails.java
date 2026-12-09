package io.github.pgatzka.worklane.tasks;

import org.jspecify.annotations.Nullable;

import java.time.OffsetDateTime;

/**
 * A task with what only its own page shows.
 *
 * @param createdBy the username; missing for the system
 * @param updatedBy the username; missing for the system
 */
record TaskDetails(Task task, String description, OffsetDateTime createdAt, @Nullable String createdBy,
                   OffsetDateTime updatedAt, @Nullable String updatedBy) {
}
