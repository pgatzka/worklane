package io.github.pgatzka.worklane.workflows;

import io.github.pgatzka.worklane.api.Limits;
import io.github.pgatzka.worklane.api.Text;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/** @param description when to make the move */
record TransitionRequest(
        @NotNull UUID from,
        @NotNull UUID to,
        @NotNull @Size(max = Limits.NOTE) String description) {

    TransitionRequest {
        description = Text.clean(description);
    }

}
