package io.github.pgatzka.worklane.tasktypes;

import io.github.pgatzka.worklane.api.ErrorCode;
import io.github.pgatzka.worklane.api.Refusal;
import io.github.pgatzka.worklane.jooq.enums.Color;
import io.github.pgatzka.worklane.jooq.enums.TaskTypeIcon;
import io.github.pgatzka.worklane.jooq.tables.records.TaskTypesRecord;
import io.github.pgatzka.worklane.projects.ProjectLock;
import io.github.pgatzka.worklane.workflows.WorkflowAnswer;
import io.github.pgatzka.worklane.workflows.WorkflowRequest;
import io.github.pgatzka.worklane.workflows.WorkflowService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** A project keeps at least one task type, because every task has one. */
@Service
@RequiredArgsConstructor
public class TaskTypeService {

    private final TaskTypeRepository types;

    private final WorkflowService workflows;

    private final ProjectLock lock;

    @Transactional
    List<TaskType> list(UUID projectKey) {
        // With the lock, the types and their workflows fit together.
        return list(lock.lock(projectKey));
    }

    @Transactional
    TaskType create(CreateTaskTypeRequest type, long userId) {
        return create(lock.lock(type.project()), type.name(), type.description(), type.color(), type.icon(), userId);
    }

    /** Gives a new project the type it starts with. Its states exist already. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void createStarter(long projectId, Long actorId) {
        create(projectId, "Task", "", Color.blue, TaskTypeIcon.square_check, actorId);
    }

    @Transactional
    TaskType change(UUID key, ChangeTaskTypeRequest change, long userId) {
        TaskTypesRecord type = lockProjectOf(key);
        types.update(type.getId(), change, userId);
        return get(type);
    }

    @Transactional
    TaskType changeWorkflow(UUID key, WorkflowRequest workflow, long userId) {
        TaskTypesRecord type = lockProjectOf(key);
        workflows.change(type.getProjectId(), type.getId(), workflow, userId);
        return get(type);
    }

    @Transactional
    void delete(UUID key) {
        TaskTypesRecord type = lockProjectOf(key);
        if (types.taskCounts(type.getProjectId()).containsKey(type.getId())) {
            throw new Refusal(ErrorCode.IN_USE);
        }
        if (types.count(type.getProjectId()) == 1) {
            throw new Refusal(ErrorCode.LAST_TYPE);
        }
        types.delete(type.getId());
    }

    private TaskType create(long projectId, String name, String description, Color color, TaskTypeIcon icon,
                            Long actorId) {
        TaskTypesRecord type = types.insert(projectId, name, description, color, icon, actorId);
        workflows.createStarter(projectId, type.getId(), actorId);
        return get(type);
    }

    /** Returns the type as it is once the project is locked. */
    private TaskTypesRecord lockProjectOf(UUID key) {
        lock.lock(find(key).getProjectId());
        return find(key);
    }

    private TaskTypesRecord find(UUID key) {
        return types.find(key).orElseThrow(() -> new Refusal(ErrorCode.NOT_FOUND));
    }

    private TaskType get(TaskTypesRecord type) {
        return list(type.getProjectId()).stream()
                .filter(each -> each.key().equals(type.getKey())).findFirst().orElseThrow();
    }

    private List<TaskType> list(long projectId) {
        Map<Long, WorkflowAnswer> workflowOfType = workflows.list(projectId);
        Map<Long, Integer> taskCounts = types.taskCounts(projectId);
        return types.list(projectId).stream()
                .map(type -> new TaskType(type.getKey(), type.getName(), type.getDescription(), type.getColor(),
                        type.getIcon(), taskCounts.getOrDefault(type.getId(), 0), workflowOfType.get(type.getId())))
                .toList();
    }

}
