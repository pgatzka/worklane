package io.github.pgatzka.worklane.projects;

import io.github.pgatzka.worklane.jooq.tables.records.ProjectsRecord;
import lombok.RequiredArgsConstructor;
import org.jooq.DSLContext;
import org.jooq.Record5;
import org.jooq.Records;
import org.jooq.SelectOnConditionStep;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static io.github.pgatzka.worklane.jooq.tables.ProjectFavoritesTable.PROJECT_FAVORITES;
import static io.github.pgatzka.worklane.jooq.tables.ProjectsTable.PROJECTS;
import static io.github.pgatzka.worklane.jooq.tables.TasksTable.TASKS;
import static org.jooq.impl.DSL.field;
import static org.jooq.impl.DSL.lower;

@Repository
@RequiredArgsConstructor
class ProjectRepository {

    private final DSLContext dsl;

    List<Project> list(long userId) {
        return select(userId).orderBy(lower(PROJECTS.NAME)).fetch(Records.mapping(Project::new));
    }

    Project get(long id, long userId) {
        return select(userId).where(PROJECTS.ID.eq(id)).fetchSingle(Records.mapping(Project::new));
    }

    Optional<Long> lock(UUID key) {
        return dsl.select(PROJECTS.ID).from(PROJECTS).where(PROJECTS.KEY.eq(key)).forUpdate()
                .fetchOptional(PROJECTS.ID);
    }

    boolean lock(long id) {
        return dsl.selectOne().from(PROJECTS).where(PROJECTS.ID.eq(id)).forUpdate().fetchOptional().isPresent();
    }

    long insert(CreateProjectRequest project, Long actorId) {
        return dsl.insertInto(PROJECTS)
                .set(PROJECTS.CODE, project.code())
                .set(PROJECTS.NAME, project.name())
                .set(PROJECTS.DESCRIPTION, project.description())
                .set(PROJECTS.CREATED_BY, actorId)
                .set(PROJECTS.UPDATED_BY, actorId)
                .returningResult(PROJECTS.ID)
                .fetchSingle()
                .value1();
    }

    void update(long id, ChangeProjectRequest change, Long actorId) {
        var project = new ProjectsRecord().setUpdatedBy(actorId);
        if (change.name() != null) {
            project.setName(change.name());
        }
        if (change.description() != null) {
            project.setDescription(change.description());
        }
        dsl.update(PROJECTS).set(project).where(PROJECTS.ID.eq(id)).execute();
    }

    boolean hasTasks(long id) {
        return dsl.fetchExists(TASKS, TASKS.PROJECT_ID.eq(id));
    }

    void delete(long id) {
        dsl.deleteFrom(PROJECTS).where(PROJECTS.ID.eq(id)).execute();
    }

    void addFavorite(long id, long userId, Long actorId) {
        dsl.insertInto(PROJECT_FAVORITES)
                .set(PROJECT_FAVORITES.PROJECT_ID, id)
                .set(PROJECT_FAVORITES.USER_ID, userId)
                .set(PROJECT_FAVORITES.CREATED_BY, actorId)
                .set(PROJECT_FAVORITES.UPDATED_BY, actorId)
                .onConflictDoNothing()
                .execute();
    }

    void removeFavorite(long id, long userId) {
        dsl.deleteFrom(PROJECT_FAVORITES)
                .where(PROJECT_FAVORITES.PROJECT_ID.eq(id), PROJECT_FAVORITES.USER_ID.eq(userId))
                .execute();
    }

    private SelectOnConditionStep<Record5<UUID, String, String, String, Boolean>> select(long userId) {
        return dsl.select(PROJECTS.KEY, PROJECTS.CODE, PROJECTS.NAME, PROJECTS.DESCRIPTION,
                        field(PROJECT_FAVORITES.ID.isNotNull()))
                .from(PROJECTS)
                .leftJoin(PROJECT_FAVORITES)
                .on(PROJECT_FAVORITES.PROJECT_ID.eq(PROJECTS.ID), PROJECT_FAVORITES.USER_ID.eq(userId));
    }

}
