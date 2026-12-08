package io.github.pgatzka.worklane.workflows;

import io.github.pgatzka.worklane.jooq.enums.TaskStateType;

import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/**
 * The states a task of one type can be in and the moves between them. All
 * numbers are ids of states.
 *
 * @param start the state of a new task
 * @param transitions the allowed moves, each with its description
 */
public record Workflow(long start, Set<Long> states, Map<Move, String> transitions) {

    public record Move(long from, long to) {
    }

    /** The workflow that is left when a state is deleted. */
    Workflow without(long state) {
        Set<Long> otherStates = new HashSet<>(states);
        otherStates.remove(state);
        Map<Move, String> otherTransitions = new HashMap<>(transitions);
        otherTransitions.keySet().removeIf(move -> move.from() == state || move.to() == state);
        return new Workflow(start, otherStates, otherTransitions);
    }

    boolean hasDone(Map<Long, TaskStateType> types) {
        return states.stream().anyMatch(state -> types.get(state) == TaskStateType.done);
    }

    /** Whether a new task can get to a done state along the transitions. */
    boolean canBeFinished(Map<Long, TaskStateType> types) {
        Set<Long> reached = new HashSet<>(Set.of(start));
        var open = new ArrayDeque<>(reached);
        while (!open.isEmpty()) {
            long state = open.remove();
            if (types.get(state) == TaskStateType.done) {
                return true;
            }
            transitions.keySet().stream()
                    .filter(move -> move.from() == state && reached.add(move.to()))
                    .forEach(move -> open.add(move.to()));
        }
        return false;
    }

}
