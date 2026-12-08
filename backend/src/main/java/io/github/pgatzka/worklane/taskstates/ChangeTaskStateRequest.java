package io.github.pgatzka.worklane.taskstates;

import io.github.pgatzka.worklane.api.Limits;
import io.github.pgatzka.worklane.api.Text;
import io.github.pgatzka.worklane.jooq.enums.TaskStateType;
import jakarta.validation.constraints.Size;

/** What is {@code null} stays as it is. */
record ChangeTaskStateRequest(
        @Size(min = 1, max = Limits.TASK_STATE_NAME) String name,
        @Size(max = Limits.NOTE) String description,
        TaskStateType type) {

    ChangeTaskStateRequest {
        name = Text.clean(name);
        description = Text.clean(description);
    }

}
