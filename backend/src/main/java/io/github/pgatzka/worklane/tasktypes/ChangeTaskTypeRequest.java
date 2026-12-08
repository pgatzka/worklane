package io.github.pgatzka.worklane.tasktypes;

import io.github.pgatzka.worklane.api.Limits;
import io.github.pgatzka.worklane.api.Text;
import io.github.pgatzka.worklane.jooq.enums.Color;
import io.github.pgatzka.worklane.jooq.enums.TaskTypeIcon;
import jakarta.validation.constraints.Size;

/** What is {@code null} stays as it is. */
record ChangeTaskTypeRequest(
        @Size(min = 1, max = Limits.TASK_TYPE_NAME) String name,
        @Size(max = Limits.NOTE) String description,
        Color color,
        TaskTypeIcon icon) {

    ChangeTaskTypeRequest {
        name = Text.clean(name);
        description = Text.clean(description);
    }

}
