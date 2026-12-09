package io.github.pgatzka.worklane.taskstates;

import io.github.pgatzka.worklane.jooq.enums.TaskStateType;
import io.github.pgatzka.worklane.jooq.tables.records.TaskStatesRecord;
import lombok.RequiredArgsConstructor;
import org.jooq.DSLContext;
import org.jooq.Record5;
import org.jooq.Records;
import org.jooq.SelectJoinStep;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static io.github.pgatzka.worklane.jooq.tables.ProjectsTable.PROJECTS;
import static io.github.pgatzka.worklane.jooq.tables.TaskStatesTable.TASK_STATES;
import static io.github.pgatzka.worklane.jooq.tables.TasksTable.TASKS;
import static org.jooq.impl.DSL.field;
import static org.jooq.impl.DSL.lower;
import static org.jooq.impl.DSL.select;
import static org.jooq.impl.DSL.selectCount;

@Repository
@RequiredArgsConstructor
class TaskStateRepository {

    private final DSLContext dsl;

    /** By type, from open to done, then by name. */
    List<TaskState> list(UUID projectKey) {
        return selectStates()
                .where(TASK_STATES.PROJECT_ID.eq(select(PROJECTS.ID).from(PROJECTS).where(PROJECTS.KEY.eq(projectKey))))
                .orderBy(TASK_STATES.TYPE, lower(TASK_STATES.NAME))
                .fetch(Records.mapping(TaskState::new));
    }

    TaskState get(long id) {
        return selectStates().where(TASK_STATES.ID.eq(id)).fetchSingle(Records.mapping(TaskState::new));
    }

    Optional<TaskStatesRecord> find(UUID key) {
        return dsl.fetchOptional(TASK_STATES, TASK_STATES.KEY.eq(key));
    }

    boolean hasTasks(long id) {
        return dsl.fetchExists(TASKS, TASKS.STATE_ID.eq(id));
    }

    int count(long projectId, TaskStateType type) {
        return dsl.fetchCount(TASK_STATES, TASK_STATES.PROJECT_ID.eq(projectId), TASK_STATES.TYPE.eq(type));
    }

    long insert(long projectId, String name, String description, TaskStateType type, Long actorId) {
        return dsl.insertInto(TASK_STATES)
                .set(TASK_STATES.PROJECT_ID, projectId)
                .set(TASK_STATES.NAME, name)
                .set(TASK_STATES.DESCRIPTION, description)
                .set(TASK_STATES.TYPE, type)
                .set(TASK_STATES.CREATED_BY, actorId)
                .set(TASK_STATES.UPDATED_BY, actorId)
                .returningResult(TASK_STATES.ID)
                .fetchSingle()
                .value1();
    }

    void update(long id, ChangeTaskStateRequest change, Long actorId) {
        var state = new TaskStatesRecord().setUpdatedBy(actorId);
        if (change.name() != null) {
            state.setName(change.name());
        }
        if (change.description() != null) {
            state.setDescription(change.description());
        }
        if (change.type() != null) {
            state.setType(change.type());
        }
        dsl.update(TASK_STATES).set(state).where(TASK_STATES.ID.eq(id)).execute();
    }

    void delete(long id) {
        dsl.deleteFrom(TASK_STATES).where(TASK_STATES.ID.eq(id)).execute();
    }

    private SelectJoinStep<Record5<UUID, String, String, TaskStateType, Integer>> selectStates() {
        return dsl.select(TASK_STATES.KEY, TASK_STATES.NAME, TASK_STATES.DESCRIPTION, TASK_STATES.TYPE,
                        field(selectCount().from(TASKS).where(TASKS.STATE_ID.eq(TASK_STATES.ID))))
                .from(TASK_STATES);
    }

}
