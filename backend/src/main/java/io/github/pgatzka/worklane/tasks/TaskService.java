package io.github.pgatzka.worklane.tasks;

import io.github.pgatzka.worklane.api.ErrorCode;
import io.github.pgatzka.worklane.api.Refusal;
import io.github.pgatzka.worklane.jooq.tables.records.TasksRecord;
import io.github.pgatzka.worklane.projects.ProjectLock;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;
import java.util.UUID;

/**
 * A task starts in the start state of the workflow of its type and moves
 * along the transitions of that workflow only.
 */
@Service
@RequiredArgsConstructor
class TaskService {

    private final TaskRepository tasks;

    private final ProjectLock lock;

    /**
     * @param projectKey {@code null} for the tasks of every project
     * @param cursor where the part before ended, or {@code null} for the first one
     */
    @Transactional(readOnly = true)
    TaskPage list(UUID projectKey, String cursor, int limit) {
        // One more than asked for shows whether there is a next part.
        List<Task> found = tasks.list(projectKey, cursor == null ? null : Cursor.parse(cursor), limit + 1);
        if (found.size() <= limit) {
            return new TaskPage(found, null);
        }
        List<Task> page = found.subList(0, limit);
        return new TaskPage(page, tasks.cursorOf(page.getLast().key()).toString());
    }

    TaskDetails get(UUID key) {
        return tasks.details(key).orElseThrow(() -> new Refusal(ErrorCode.NOT_FOUND));
    }

    @Transactional
    TaskDetails create(CreateTaskRequest request, long userId) {
        long projectId = lock.lock(request.project());
        long typeId = typeId(projectId, request.type());
        var task = new TasksRecord()
                .setProjectId(projectId)
                .setNumber(tasks.nextNumber(projectId))
                .setTypeId(typeId)
                .setStateId(tasks.startStateId(typeId))
                .setTitle(request.title())
                .setDescription(request.description());
        return get(tasks.insert(task, userId));
    }

    @Transactional
    TaskDetails change(UUID key, ChangeTaskRequest request, long userId) {
        TasksRecord task = lockProjectOf(key);
        var changes = new TasksRecord();
        if (request.title() != null) {
            changes.setTitle(request.title());
        }
        if (request.description() != null) {
            changes.setDescription(request.description());
        }
        if (request.type() != null) {
            changeType(task, request.type(), changes);
        }
        if (request.state() != null) {
            move(task, request.state(), changes);
        }
        if (request.assignee() != null) {
            assign(task, request.assignee().account(), changes);
        }
        tasks.update(task.getId(), changes, userId);
        return get(key);
    }

    @Transactional
    void delete(UUID key) {
        tasks.delete(lockProjectOf(key).getId());
    }

    private void changeType(TasksRecord task, UUID typeKey, TasksRecord changes) {
        long typeId = typeId(task.getProjectId(), typeKey);
        if (typeId != task.getTypeId()) {
            changes.setTypeId(typeId).setStateId(tasks.startStateId(typeId));
        }
    }

    private void move(TasksRecord task, UUID stateKey, TasksRecord changes) {
        long stateId = tasks.stateId(task.getProjectId(), stateKey)
                .orElseThrow(() -> new Refusal(ErrorCode.UNKNOWN_STATE));
        if (!tasks.hasTransition(task.getTypeId(), task.getStateId(), stateId)) {
            throw new Refusal(ErrorCode.NOT_ALLOWED);
        }
        changes.setStateId(stateId);
    }

    /** An account that was deactivated keeps its tasks but gets no new ones. */
    private void assign(TasksRecord task, UUID accountKey, TasksRecord changes) {
        if (accountKey == null) {
            changes.setAssigneeId(null);
            return;
        }
        if (!Objects.equals(tasks.assigneeKey(task.getId()), accountKey)) {
            changes.setAssigneeId(tasks.activeAccountId(accountKey)
                    .orElseThrow(() -> new Refusal(ErrorCode.UNKNOWN_ASSIGNEE)));
        }
    }

    private long typeId(long projectId, UUID typeKey) {
        return tasks.typeId(projectId, typeKey).orElseThrow(() -> new Refusal(ErrorCode.UNKNOWN_TYPE));
    }

    /** Returns the task as it is once the project is locked. */
    private TasksRecord lockProjectOf(UUID key) {
        lock.lock(find(key).getProjectId());
        return find(key);
    }

    private TasksRecord find(UUID key) {
        return tasks.find(key).orElseThrow(() -> new Refusal(ErrorCode.NOT_FOUND));
    }

}
