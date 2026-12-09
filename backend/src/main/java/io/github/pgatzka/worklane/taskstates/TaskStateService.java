package io.github.pgatzka.worklane.taskstates;

import io.github.pgatzka.worklane.api.ErrorCode;
import io.github.pgatzka.worklane.api.Refusal;
import io.github.pgatzka.worklane.jooq.enums.TaskStateType;
import io.github.pgatzka.worklane.jooq.tables.records.TaskStatesRecord;
import io.github.pgatzka.worklane.projects.ProjectLock;
import io.github.pgatzka.worklane.workflows.WorkflowService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/**
 * A project keeps at least one open and one done state, so that every task
 * type can have a workflow.
 */
@Service
@RequiredArgsConstructor
public class TaskStateService {

    private final TaskStateRepository states;

    private final WorkflowService workflows;

    private final ProjectLock lock;

    List<TaskState> list(UUID projectKey) {
        return states.list(projectKey);
    }

    @Transactional
    TaskState create(CreateTaskStateRequest state, long userId) {
        long projectId = lock.lock(state.project());
        return states.get(states.insert(projectId, state.name(), state.description(), state.type(), userId));
    }

    /** Gives a new project the states it starts with. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void createStarters(long projectId, Long actorId) {
        states.insert(projectId, "Open", "", TaskStateType.open, actorId);
        states.insert(projectId, "In progress", "", TaskStateType.in_progress, actorId);
        states.insert(projectId, "Done", "", TaskStateType.done, actorId);
    }

    @Transactional
    TaskState change(UUID key, ChangeTaskStateRequest change, long userId) {
        TaskStatesRecord state = lockProjectOf(key);
        if (change.type() != null && change.type() != state.getType()) {
            checkCanChange(state, change.type());
        }
        states.update(state.getId(), change, userId);
        return states.get(state.getId());
    }

    @Transactional
    void delete(UUID key) {
        TaskStatesRecord state = lockProjectOf(key);
        if (states.hasTasks(state.getId())) {
            throw new Refusal(ErrorCode.IN_USE);
        }
        checkCanChange(state, null);
        states.delete(state.getId());
    }

    /** Returns the state as it is once the project is locked. */
    private TaskStatesRecord lockProjectOf(UUID key) {
        lock.lock(find(key).getProjectId());
        return find(key);
    }

    private TaskStatesRecord find(UUID key) {
        return states.find(key).orElseThrow(() -> new Refusal(ErrorCode.NOT_FOUND));
    }

    /**
     * Refuses when the project or a workflow needs the state as it is.
     *
     * @param type the new type, or {@code null} when the state is deleted
     */
    private void checkCanChange(TaskStatesRecord state, TaskStateType type) {
        if (state.getType() != TaskStateType.in_progress && states.count(state.getProjectId(), state.getType()) == 1) {
            throw new Refusal(state.getType() == TaskStateType.open ? ErrorCode.LAST_OPEN : ErrorCode.LAST_DONE);
        }
        workflows.checkCanChange(state.getProjectId(), state.getId(), type);
    }

}
