package io.github.pgatzka.worklane.projects;

import io.github.pgatzka.worklane.api.Limits;
import io.github.pgatzka.worklane.api.Text;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

record CreateProjectRequest(
        @NotNull @Size(min = 1, max = Limits.PROJECT_CODE) @Pattern(regexp = "[A-Z0-9]*") String code,
        @NotNull @Size(min = 1, max = Limits.PROJECT_NAME) String name,
        @NotNull @Size(max = Limits.DESCRIPTION) String description) {

    CreateProjectRequest {
        name = Text.clean(name);
        description = Text.clean(description);
    }

}
