package io.github.pgatzka.worklane.tasks;

import io.github.pgatzka.worklane.api.Limits;
import io.github.pgatzka.worklane.api.Text;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/**
 * @param project the key of the project that gets the task
 * @param type the key of one of its types
 */
record CreateTaskRequest(
        @NotNull UUID project,
        @NotNull UUID type,
        @NotNull @Size(min = 1, max = Limits.TASK_TITLE) String title,
        @NotNull @Size(max = Limits.DESCRIPTION) String description) {

    CreateTaskRequest {
        title = Text.clean(title);
        description = Text.clean(description);
    }

}
