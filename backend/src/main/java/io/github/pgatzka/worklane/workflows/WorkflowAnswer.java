package io.github.pgatzka.worklane.workflows;

import java.util.List;
import java.util.UUID;

/**
 * A workflow as the API shows it, with the keys of the states.
 *
 * @param states in the order of the states of the project
 */
public record WorkflowAnswer(UUID start, List<UUID> states, List<Transition> transitions) {

    public record Transition(UUID from, UUID to, String description) {
    }

}
