package io.github.pgatzka.worklane.workflows;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.UUID;

/** @param start the key of the state that new tasks get */
public record WorkflowRequest(
        @NotNull UUID start,
        @NotNull List<@NotNull UUID> states,
        @NotNull List<@NotNull @Valid TransitionRequest> transitions) {
}
