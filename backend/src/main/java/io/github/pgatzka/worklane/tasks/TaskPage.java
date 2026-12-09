package io.github.pgatzka.worklane.tasks;

import org.jspecify.annotations.Nullable;

import java.util.List;

/**
 * A part of a list of tasks.
 *
 * @param next the cursor of the next part; missing when this is the last one
 */
record TaskPage(List<Task> tasks, @Nullable String next) {
}
