package io.github.pgatzka.worklane.tasks;

import java.util.UUID;

/**
 * An object of its own, because "nobody" differs from "stays as it is".
 *
 * @param account the key of the account that gets the task, or {@code null} for nobody
 */
record AssigneeRequest(UUID account) {
}
