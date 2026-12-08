package io.github.pgatzka.worklane.projects;

import io.github.pgatzka.worklane.api.Limits;
import io.github.pgatzka.worklane.api.Text;
import jakarta.validation.constraints.Size;

/** What is {@code null} stays as it is. */
record ChangeProjectRequest(
        @Size(min = 1, max = Limits.PROJECT_NAME) String name,
        @Size(max = Limits.DESCRIPTION) String description) {

    ChangeProjectRequest {
        name = Text.clean(name);
        description = Text.clean(description);
    }

}
