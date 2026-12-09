package io.github.pgatzka.worklane.workflows;

import lombok.RequiredArgsConstructor;
import org.jooq.DSLContext;
import org.jooq.Records;
import org.springframework.stereotype.Repository;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static io.github.pgatzka.worklane.jooq.tables.TaskStatesTable.TASK_STATES;
import static io.github.pgatzka.worklane.jooq.tables.TasksTable.TASKS;
import static io.github.pgatzka.worklane.jooq.tables.WorkflowStatesTable.WORKFLOW_STATES;
import static io.github.pgatzka.worklane.jooq.tables.WorkflowTransitionsTable.WORKFLOW_TRANSITIONS;
import static org.jooq.impl.DSL.excluded;
import static org.jooq.impl.DSL.lower;
import static org.jooq.impl.DSL.row;

@Repository
@RequiredArgsConstructor
class WorkflowRepository {

    private final DSLContext dsl;

    /** The states of a project by type, from open to done, then by name. */
    List<WorkflowState> states(long projectId) {
        return dsl.select(TASK_STATES.ID, TASK_STATES.KEY, TASK_STATES.TYPE)
                .from(TASK_STATES)
                .where(TASK_STATES.PROJECT_ID.eq(projectId))
                .orderBy(TASK_STATES.TYPE, lower(TASK_STATES.NAME))
                .fetch(Records.mapping(WorkflowState::new));
    }

    /** The workflows of a project by the id of their task type. */
    Map<Long, Workflow> workflows(long projectId) {
        Map<Long, Long> starts = new HashMap<>();
        Map<Long, Set<Long>> states = new HashMap<>();
        dsl.selectFrom(WORKFLOW_STATES).where(WORKFLOW_STATES.PROJECT_ID.eq(projectId)).forEach(state -> {
            states.computeIfAbsent(state.getTypeId(), type -> new HashSet<>()).add(state.getStateId());
            if (state.getIsStart()) {
                starts.put(state.getTypeId(), state.getStateId());
            }
        });
        Map<Long, Map<Workflow.Move, String>> transitions = new HashMap<>();
        dsl.selectFrom(WORKFLOW_TRANSITIONS).where(WORKFLOW_TRANSITIONS.TYPE_ID.in(states.keySet()))
                .forEach(transition -> transitions.computeIfAbsent(transition.getTypeId(), type -> new HashMap<>())
                        .put(new Workflow.Move(transition.getFromStateId(), transition.getToStateId()),
                                transition.getDescription()));
        Map<Long, Workflow> workflows = new HashMap<>();
        starts.forEach((type, start) -> workflows.put(type,
                new Workflow(start, states.get(type), transitions.getOrDefault(type, Map.of()))));
        return workflows;
    }

    /** Whether a task of the type is in a state that is not one of these. */
    boolean hasTasksOutside(long typeId, Set<Long> states) {
        return dsl.fetchExists(TASKS, TASKS.TYPE_ID.eq(typeId), TASKS.STATE_ID.notIn(states));
    }

    /** Writes only what differs, so that the rest keeps its audit columns. */
    void save(long projectId, long typeId, Workflow workflow, Long actorId) {
        dsl.deleteFrom(WORKFLOW_STATES)
                .where(WORKFLOW_STATES.TYPE_ID.eq(typeId), WORKFLOW_STATES.STATE_ID.notIn(workflow.states()))
                .execute();
        // The old start state goes first, because there can be only one.
        dsl.update(WORKFLOW_STATES)
                .set(WORKFLOW_STATES.IS_START, false)
                .set(WORKFLOW_STATES.UPDATED_BY, actorId)
                .where(WORKFLOW_STATES.TYPE_ID.eq(typeId), WORKFLOW_STATES.STATE_ID.ne(workflow.start()))
                .execute();
        dsl.batch(workflow.states().stream().map(state -> dsl.insertInto(WORKFLOW_STATES)
                .set(WORKFLOW_STATES.PROJECT_ID, projectId)
                .set(WORKFLOW_STATES.TYPE_ID, typeId)
                .set(WORKFLOW_STATES.STATE_ID, state)
                .set(WORKFLOW_STATES.IS_START, state == workflow.start())
                .set(WORKFLOW_STATES.CREATED_BY, actorId)
                .set(WORKFLOW_STATES.UPDATED_BY, actorId)
                .onConflict(WORKFLOW_STATES.TYPE_ID, WORKFLOW_STATES.STATE_ID)
                .doUpdate()
                .set(WORKFLOW_STATES.IS_START, excluded(WORKFLOW_STATES.IS_START))
                .set(WORKFLOW_STATES.UPDATED_BY, actorId)).toList()).execute();

        dsl.deleteFrom(WORKFLOW_TRANSITIONS)
                .where(WORKFLOW_TRANSITIONS.TYPE_ID.eq(typeId))
                .and(row(WORKFLOW_TRANSITIONS.FROM_STATE_ID, WORKFLOW_TRANSITIONS.TO_STATE_ID)
                        .notIn(workflow.transitions().keySet().stream()
                                .map(move -> row(move.from(), move.to())).toList()))
                .execute();
        dsl.batch(workflow.transitions().entrySet().stream().map(transition -> dsl.insertInto(WORKFLOW_TRANSITIONS)
                .set(WORKFLOW_TRANSITIONS.TYPE_ID, typeId)
                .set(WORKFLOW_TRANSITIONS.FROM_STATE_ID, transition.getKey().from())
                .set(WORKFLOW_TRANSITIONS.TO_STATE_ID, transition.getKey().to())
                .set(WORKFLOW_TRANSITIONS.DESCRIPTION, transition.getValue())
                .set(WORKFLOW_TRANSITIONS.CREATED_BY, actorId)
                .set(WORKFLOW_TRANSITIONS.UPDATED_BY, actorId)
                .onConflict(WORKFLOW_TRANSITIONS.TYPE_ID, WORKFLOW_TRANSITIONS.FROM_STATE_ID,
                        WORKFLOW_TRANSITIONS.TO_STATE_ID)
                .doUpdate()
                .set(WORKFLOW_TRANSITIONS.DESCRIPTION, excluded(WORKFLOW_TRANSITIONS.DESCRIPTION))
                .set(WORKFLOW_TRANSITIONS.UPDATED_BY, actorId)).toList()).execute();
    }

}
