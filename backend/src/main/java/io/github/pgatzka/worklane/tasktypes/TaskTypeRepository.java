package io.github.pgatzka.worklane.tasktypes;

import io.github.pgatzka.worklane.jooq.enums.Color;
import io.github.pgatzka.worklane.jooq.enums.TaskTypeIcon;
import io.github.pgatzka.worklane.jooq.tables.records.TaskTypesRecord;
import lombok.RequiredArgsConstructor;
import org.jooq.DSLContext;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static io.github.pgatzka.worklane.jooq.tables.TaskTypesTable.TASK_TYPES;
import static org.jooq.impl.DSL.lower;

@Repository
@RequiredArgsConstructor
class TaskTypeRepository {

    private final DSLContext dsl;

    List<TaskTypesRecord> list(long projectId) {
        return dsl.selectFrom(TASK_TYPES).where(TASK_TYPES.PROJECT_ID.eq(projectId))
                .orderBy(lower(TASK_TYPES.NAME)).fetch();
    }

    Optional<TaskTypesRecord> find(UUID key) {
        return dsl.fetchOptional(TASK_TYPES, TASK_TYPES.KEY.eq(key));
    }

    int count(long projectId) {
        return dsl.fetchCount(TASK_TYPES, TASK_TYPES.PROJECT_ID.eq(projectId));
    }

    TaskTypesRecord insert(long projectId, String name, String description, Color color, TaskTypeIcon icon,
                           Long actorId) {
        return dsl.insertInto(TASK_TYPES)
                .set(TASK_TYPES.PROJECT_ID, projectId)
                .set(TASK_TYPES.NAME, name)
                .set(TASK_TYPES.DESCRIPTION, description)
                .set(TASK_TYPES.COLOR, color)
                .set(TASK_TYPES.ICON, icon)
                .set(TASK_TYPES.CREATED_BY, actorId)
                .set(TASK_TYPES.UPDATED_BY, actorId)
                .returning()
                .fetchSingle();
    }

    void update(long id, ChangeTaskTypeRequest change, Long actorId) {
        var type = new TaskTypesRecord().setUpdatedBy(actorId);
        if (change.name() != null) {
            type.setName(change.name());
        }
        if (change.description() != null) {
            type.setDescription(change.description());
        }
        if (change.color() != null) {
            type.setColor(change.color());
        }
        if (change.icon() != null) {
            type.setIcon(change.icon());
        }
        dsl.update(TASK_TYPES).set(type).where(TASK_TYPES.ID.eq(id)).execute();
    }

    void delete(long id) {
        dsl.deleteFrom(TASK_TYPES).where(TASK_TYPES.ID.eq(id)).execute();
    }

}
