package io.github.pgatzka.worklane.tasktypes;

import io.github.pgatzka.worklane.api.Limits;
import io.github.pgatzka.worklane.api.Text;
import io.github.pgatzka.worklane.jooq.enums.Color;
import io.github.pgatzka.worklane.jooq.enums.TaskTypeIcon;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/** @param project the key of the project that gets the type */
record CreateTaskTypeRequest(
        @NotNull UUID project,
        @NotNull @Size(min = 1, max = Limits.TASK_TYPE_NAME) String name,
        @NotNull @Size(max = Limits.NOTE) String description,
        @NotNull Color color,
        @NotNull TaskTypeIcon icon) {

    CreateTaskTypeRequest {
        name = Text.clean(name);
        description = Text.clean(description);
    }

}
