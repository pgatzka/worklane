package io.github.pgatzka.worklane.tasks;

import io.github.pgatzka.worklane.jooq.enums.Color;
import io.github.pgatzka.worklane.jooq.enums.TaskStateType;
import io.github.pgatzka.worklane.jooq.enums.TaskTypeIcon;
import io.github.pgatzka.worklane.users.Account;
import org.jspecify.annotations.Nullable;

import java.util.List;
import java.util.UUID;

/**
 * A task as a list shows it, with everything that it refers to.
 *
 * @param code the code of the project and the number of the task, such as WEB-12
 * @param excerpt the beginning of the description
 * @param moves the states that the workflow lets the task move to
 */
record Task(UUID key, String code, String title, String excerpt, TaskProject project, TypeOfTask type,
            StateOfTask state, List<StateOfTask> moves, @Nullable Account assignee) {

    record TaskProject(UUID key, String code, String name) {
    }

    record TypeOfTask(UUID key, String name, Color color, TaskTypeIcon icon) {
    }

    record StateOfTask(UUID key, String name, String description, TaskStateType type) {
    }

}
