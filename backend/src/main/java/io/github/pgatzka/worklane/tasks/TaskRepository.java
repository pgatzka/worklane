package io.github.pgatzka.worklane.tasks;

import io.github.pgatzka.worklane.jooq.enums.AvatarIcon;
import io.github.pgatzka.worklane.jooq.enums.Color;
import io.github.pgatzka.worklane.jooq.tables.TaskStatesTable;
import io.github.pgatzka.worklane.jooq.tables.UsersTable;
import io.github.pgatzka.worklane.jooq.tables.records.TasksRecord;
import io.github.pgatzka.worklane.users.Account;
import lombok.RequiredArgsConstructor;
import org.jooq.DSLContext;
import org.jooq.Record;
import org.jooq.Record1;
import org.jooq.Records;
import org.jooq.SelectField;
import org.jooq.TableOnConditionStep;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static io.github.pgatzka.worklane.jooq.tables.ProjectsTable.PROJECTS;
import static io.github.pgatzka.worklane.jooq.tables.TaskStatesTable.TASK_STATES;
import static io.github.pgatzka.worklane.jooq.tables.TaskTypesTable.TASK_TYPES;
import static io.github.pgatzka.worklane.jooq.tables.TasksTable.TASKS;
import static io.github.pgatzka.worklane.jooq.tables.UsersTable.USERS;
import static io.github.pgatzka.worklane.jooq.tables.WorkflowStatesTable.WORKFLOW_STATES;
import static io.github.pgatzka.worklane.jooq.tables.WorkflowTransitionsTable.WORKFLOW_TRANSITIONS;
import static org.jooq.impl.DSL.concat;
import static org.jooq.impl.DSL.left;
import static org.jooq.impl.DSL.lower;
import static org.jooq.impl.DSL.multiset;
import static org.jooq.impl.DSL.noCondition;
import static org.jooq.impl.DSL.row;
import static org.jooq.impl.DSL.select;
import static org.jooq.impl.DSL.val;

@Repository
@RequiredArgsConstructor
class TaskRepository {

    private static final int EXCERPT = 300;

    private static final UsersTable ASSIGNEE = USERS.as("assignee");

    private static final UsersTable CREATOR = USERS.as("creator");

    private static final UsersTable CHANGER = USERS.as("changer");

    private static final TaskStatesTable NEXT_STATES = TASK_STATES.as("next_states");

    private static final SelectField<Task> TASK = row(
            TASKS.KEY,
            concat(PROJECTS.CODE, val("-"), TASKS.NUMBER),
            TASKS.TITLE,
            left(TASKS.DESCRIPTION, EXCERPT),
            row(PROJECTS.KEY, PROJECTS.CODE, PROJECTS.NAME).mapping(Task.TaskProject::new),
            row(TASK_TYPES.KEY, TASK_TYPES.NAME, TASK_TYPES.COLOR, TASK_TYPES.ICON).mapping(Task.TypeOfTask::new),
            row(TASK_STATES.KEY, TASK_STATES.NAME, TASK_STATES.DESCRIPTION, TASK_STATES.TYPE)
                    .mapping(Task.StateOfTask::new),
            multiset(select(NEXT_STATES.KEY, NEXT_STATES.NAME, NEXT_STATES.DESCRIPTION, NEXT_STATES.TYPE)
                    .from(WORKFLOW_TRANSITIONS)
                    .join(NEXT_STATES).on(NEXT_STATES.ID.eq(WORKFLOW_TRANSITIONS.TO_STATE_ID))
                    .where(WORKFLOW_TRANSITIONS.TYPE_ID.eq(TASKS.TYPE_ID),
                            WORKFLOW_TRANSITIONS.FROM_STATE_ID.eq(TASKS.STATE_ID))
                    .orderBy(NEXT_STATES.TYPE, lower(NEXT_STATES.NAME)))
                    .convertFrom(states -> states.map(Records.mapping(Task.StateOfTask::new))),
            row(ASSIGNEE.KEY, ASSIGNEE.USERNAME, ASSIGNEE.AVATAR_ICON, ASSIGNEE.AVATAR_COLOR, ASSIGNEE.ACTIVE)
                    .mapping(TaskRepository::assignee))
            .mapping(Task::new);

    private final DSLContext dsl;

    /** Newest first. */
    List<Task> list(UUID projectKey, Cursor after, int limit) {
        return dsl.select(TASK)
                .from(tasks())
                .where(projectKey == null ? noCondition() : PROJECTS.KEY.eq(projectKey))
                .and(after == null ? noCondition()
                        : row(TASKS.CREATED_AT, TASKS.KEY).lt(after.createdAt(), after.key()))
                .orderBy(TASKS.CREATED_AT.desc(), TASKS.KEY.desc())
                .limit(limit)
                .fetch(Record1::value1);
    }

    Cursor cursorOf(UUID key) {
        return dsl.select(TASKS.CREATED_AT, TASKS.KEY).from(TASKS).where(TASKS.KEY.eq(key))
                .fetchSingle(Records.mapping(Cursor::new));
    }

    Optional<TaskDetails> details(UUID key) {
        return dsl.select(TASK, TASKS.DESCRIPTION, TASKS.CREATED_AT, CREATOR.USERNAME, TASKS.UPDATED_AT,
                        CHANGER.USERNAME)
                .from(tasks())
                .leftJoin(CREATOR).on(CREATOR.ID.eq(TASKS.CREATED_BY))
                .leftJoin(CHANGER).on(CHANGER.ID.eq(TASKS.UPDATED_BY))
                .where(TASKS.KEY.eq(key))
                .fetchOptional(Records.mapping(TaskDetails::new));
    }

    Optional<TasksRecord> find(UUID key) {
        return dsl.fetchOptional(TASKS, TASKS.KEY.eq(key));
    }

    /** Raises the counter of the project, so that a number is never given twice. */
    int nextNumber(long projectId) {
        return dsl.update(PROJECTS)
                .set(PROJECTS.TASK_COUNTER, PROJECTS.TASK_COUNTER.plus(1))
                .where(PROJECTS.ID.eq(projectId))
                .returningResult(PROJECTS.TASK_COUNTER)
                .fetchSingle()
                .value1();
    }

    Optional<Long> typeId(long projectId, UUID typeKey) {
        return dsl.select(TASK_TYPES.ID).from(TASK_TYPES)
                .where(TASK_TYPES.PROJECT_ID.eq(projectId), TASK_TYPES.KEY.eq(typeKey))
                .fetchOptional(TASK_TYPES.ID);
    }

    Optional<Long> stateId(long projectId, UUID stateKey) {
        return dsl.select(TASK_STATES.ID).from(TASK_STATES)
                .where(TASK_STATES.PROJECT_ID.eq(projectId), TASK_STATES.KEY.eq(stateKey))
                .fetchOptional(TASK_STATES.ID);
    }

    long startStateId(long typeId) {
        return dsl.select(WORKFLOW_STATES.STATE_ID).from(WORKFLOW_STATES)
                .where(WORKFLOW_STATES.TYPE_ID.eq(typeId), WORKFLOW_STATES.IS_START.isTrue())
                .fetchSingle(WORKFLOW_STATES.STATE_ID);
    }

    boolean hasTransition(long typeId, long fromStateId, long toStateId) {
        return dsl.fetchExists(WORKFLOW_TRANSITIONS, WORKFLOW_TRANSITIONS.TYPE_ID.eq(typeId),
                WORKFLOW_TRANSITIONS.FROM_STATE_ID.eq(fromStateId), WORKFLOW_TRANSITIONS.TO_STATE_ID.eq(toStateId));
    }

    /** The account that has a task, or {@code null} for nobody. */
    UUID assigneeKey(long taskId) {
        return dsl.select(USERS.KEY).from(TASKS).join(USERS).on(USERS.ID.eq(TASKS.ASSIGNEE_ID))
                .where(TASKS.ID.eq(taskId)).fetchOne(USERS.KEY);
    }

    Optional<Long> activeAccountId(UUID accountKey) {
        return dsl.select(USERS.ID).from(USERS).where(USERS.KEY.eq(accountKey), USERS.ACTIVE.isTrue())
                .fetchOptional(USERS.ID);
    }

    UUID insert(TasksRecord task, Long actorId) {
        task.setCreatedBy(actorId).setUpdatedBy(actorId);
        return dsl.insertInto(TASKS).set(task).returningResult(TASKS.KEY).fetchSingle().value1();
    }

    /** Writes the fields that are set in {@code changes}. */
    void update(long id, TasksRecord changes, Long actorId) {
        dsl.update(TASKS).set(changes.setUpdatedBy(actorId)).where(TASKS.ID.eq(id)).execute();
    }

    void delete(long id) {
        dsl.deleteFrom(TASKS).where(TASKS.ID.eq(id)).execute();
    }

    private static TableOnConditionStep<Record> tasks() {
        return TASKS
                .join(PROJECTS).on(PROJECTS.ID.eq(TASKS.PROJECT_ID))
                .join(TASK_TYPES).on(TASK_TYPES.ID.eq(TASKS.TYPE_ID))
                .join(TASK_STATES).on(TASK_STATES.ID.eq(TASKS.STATE_ID))
                .leftJoin(ASSIGNEE).on(ASSIGNEE.ID.eq(TASKS.ASSIGNEE_ID));
    }

    private static Account assignee(UUID key, String username, AvatarIcon icon, Color color, Boolean active) {
        return key == null ? null : new Account(key, username, icon, color, active);
    }

}
