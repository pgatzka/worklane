package io.github.pgatzka.worklane.workflows;

import io.github.pgatzka.worklane.api.ErrorCode;
import io.github.pgatzka.worklane.api.Refusal;
import io.github.pgatzka.worklane.jooq.enums.TaskStateType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Keeps the rules of every workflow: it starts in an open state, and a done
 * state can be reached from there. Whoever calls a method that writes holds
 * the lock of the project.
 */
@Service
@RequiredArgsConstructor
public class WorkflowService {

    private final WorkflowRepository workflows;

    /** The workflows of a project by the id of their task type. */
    public Map<Long, WorkflowAnswer> list(long projectId) {
        List<WorkflowState> states = workflows.states(projectId);
        Map<Long, WorkflowAnswer> answers = new HashMap<>();
        workflows.workflows(projectId).forEach((type, workflow) -> answers.put(type, answer(workflow, states)));
        return answers;
    }

    /** Gives a new task type every state of the project and every move between them. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void createStarter(long projectId, long typeId, Long actorId) {
        List<WorkflowState> states = workflows.states(projectId);
        // The first one is open, because a project keeps an open state.
        long start = states.getFirst().id();
        Map<Workflow.Move, String> transitions = new HashMap<>();
        for (WorkflowState from : states) {
            for (WorkflowState to : states) {
                if (from != to) {
                    transitions.put(new Workflow.Move(from.id(), to.id()), "");
                }
            }
        }
        var ids = states.stream().map(WorkflowState::id).collect(Collectors.toSet());
        workflows.save(projectId, typeId, new Workflow(start, ids, transitions), actorId);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void change(long projectId, long typeId, WorkflowRequest request, Long actorId) {
        List<WorkflowState> states = workflows.states(projectId);
        Workflow workflow = read(request, states);
        Map<Long, TaskStateType> types = types(states);
        if (!workflow.states().contains(workflow.start()) || types.get(workflow.start()) != TaskStateType.open) {
            throw new Refusal(ErrorCode.INVALID_START);
        }
        if (!workflow.hasDone(types)) {
            throw new Refusal(ErrorCode.NO_DONE);
        }
        if (!workflow.canBeFinished(types)) {
            throw new Refusal(ErrorCode.UNREACHABLE_DONE);
        }
        if (workflows.hasTasksOutside(typeId, workflow.states())) {
            throw new Refusal(ErrorCode.STATE_IN_USE);
        }
        workflows.save(projectId, typeId, workflow, actorId);
    }

    /**
     * Refuses when a workflow would break without a state, or with another
     * type of it.
     *
     * @param type the new type, or {@code null} when the state is deleted
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void checkCanChange(long projectId, long stateId, TaskStateType type) {
        Map<Long, TaskStateType> types = types(workflows.states(projectId));
        types.put(stateId, type);
        Collection<Workflow> affected = workflows.workflows(projectId).values().stream()
                .filter(workflow -> workflow.states().contains(stateId)).toList();
        if (type != TaskStateType.open && affected.stream().anyMatch(workflow -> workflow.start() == stateId)) {
            throw new Refusal(ErrorCode.IS_START);
        }
        if (!affected.stream()
                .map(workflow -> type == null ? workflow.without(stateId) : workflow)
                .allMatch(workflow -> workflow.canBeFinished(types))) {
            throw new Refusal(ErrorCode.NEEDED_BY_WORKFLOW);
        }
    }

    private static Workflow read(WorkflowRequest request, List<WorkflowState> states) {
        Map<UUID, Long> ids = states.stream().collect(Collectors.toMap(WorkflowState::key, WorkflowState::id));
        if (!ids.keySet().containsAll(request.states())) {
            throw new Refusal(ErrorCode.UNKNOWN_STATE);
        }
        if (!request.states().contains(request.start())) {
            throw new Refusal(ErrorCode.INVALID_START);
        }
        Map<Workflow.Move, String> transitions = new HashMap<>();
        for (TransitionRequest transition : request.transitions()) {
            boolean valid = !transition.from().equals(transition.to())
                    && request.states().contains(transition.from()) && request.states().contains(transition.to());
            if (!valid || transitions.put(new Workflow.Move(ids.get(transition.from()), ids.get(transition.to())),
                    transition.description()) != null) {
                throw new Refusal(ErrorCode.INVALID_TRANSITION);
            }
        }
        return new Workflow(ids.get(request.start()),
                new HashSet<>(request.states().stream().map(ids::get).toList()), transitions);
    }

    private static WorkflowAnswer answer(Workflow workflow, List<WorkflowState> states) {
        // Keeps the order of the states, which the transitions follow.
        Map<Long, UUID> keys = new LinkedHashMap<>();
        states.stream().filter(state -> workflow.states().contains(state.id()))
                .forEach(state -> keys.put(state.id(), state.key()));
        List<WorkflowAnswer.Transition> transitions = keys.keySet().stream()
                .flatMap(from -> keys.keySet().stream().map(to -> new Workflow.Move(from, to)))
                .filter(workflow.transitions()::containsKey)
                .map(move -> new WorkflowAnswer.Transition(keys.get(move.from()), keys.get(move.to()),
                        workflow.transitions().get(move)))
                .toList();
        return new WorkflowAnswer(keys.get(workflow.start()), List.copyOf(keys.values()), transitions);
    }

    private static Map<Long, TaskStateType> types(List<WorkflowState> states) {
        Map<Long, TaskStateType> types = new HashMap<>();
        states.forEach(state -> types.put(state.id(), state.type()));
        return types;
    }

}
