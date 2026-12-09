package io.github.pgatzka.worklane.projects;

import io.github.pgatzka.worklane.api.ErrorCode;
import io.github.pgatzka.worklane.api.Refusal;
import io.github.pgatzka.worklane.taskstates.TaskStateService;
import io.github.pgatzka.worklane.tasktypes.TaskTypeService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/** The unique indexes of the table refuse a code or a name that is taken. */
@Service
@RequiredArgsConstructor
class ProjectService {

    private final ProjectRepository projects;

    private final ProjectLock lock;

    private final TaskStateService states;

    private final TaskTypeService types;

    List<Project> list(long userId) {
        return projects.list(userId);
    }

    @Transactional
    Project create(CreateProjectRequest project, long userId) {
        long id = projects.insert(project, userId);
        states.createStarters(id, userId);
        types.createStarter(id, userId);
        return projects.get(id, userId);
    }

    @Transactional
    Project change(UUID key, ChangeProjectRequest change, long userId) {
        long id = lock.lock(key);
        projects.update(id, change, userId);
        return projects.get(id, userId);
    }

    @Transactional
    void delete(UUID key) {
        long id = lock.lock(key);
        if (projects.hasTasks(id)) {
            throw new Refusal(ErrorCode.HAS_TASKS);
        }
        projects.delete(id);
    }

    @Transactional
    void setFavorite(UUID key, boolean favorite, long userId) {
        long id = lock.lock(key);
        if (favorite) {
            projects.addFavorite(id, userId, userId);
        } else {
            projects.removeFavorite(id, userId);
        }
    }

}
