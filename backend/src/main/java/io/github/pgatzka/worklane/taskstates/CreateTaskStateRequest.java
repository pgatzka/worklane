package io.github.pgatzka.worklane.taskstates;

import io.github.pgatzka.worklane.api.Limits;
import io.github.pgatzka.worklane.api.Text;
import io.github.pgatzka.worklane.jooq.enums.TaskStateType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/** @param project the key of the project that gets the state */
record CreateTaskStateRequest(
        @NotNull UUID project,
        @NotNull @Size(min = 1, max = Limits.TASK_STATE_NAME) String name,
        @NotNull @Size(max = Limits.NOTE) String description,
        @NotNull TaskStateType type) {

    CreateTaskStateRequest {
        name = Text.clean(name);
        description = Text.clean(description);
    }

}
