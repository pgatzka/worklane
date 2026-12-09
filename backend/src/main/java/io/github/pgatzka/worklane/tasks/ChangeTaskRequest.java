package io.github.pgatzka.worklane.tasks;

import io.github.pgatzka.worklane.api.Limits;
import io.github.pgatzka.worklane.api.Text;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/**
 * What is {@code null} stays as it is.
 *
 * @param type the key of the new type; it also decides the state
 * @param state the key of the state to move to
 */
record ChangeTaskRequest(
        @Size(min = 1, max = Limits.TASK_TITLE) String title,
        @Size(max = Limits.DESCRIPTION) String description,
        UUID type,
        UUID state,
        AssigneeRequest assignee) {

    ChangeTaskRequest {
        title = Text.clean(title);
        description = Text.clean(description);
    }

    @AssertTrue(message = "cannot change together with the state")
    private boolean isTypeAlone() {
        return type == null || state == null;
    }

}
