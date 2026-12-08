package io.github.pgatzka.worklane.tasktypes;

import io.github.pgatzka.worklane.Collision;
import io.github.pgatzka.worklane.ProjectTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.HttpMethod.DELETE;
import static org.springframework.http.HttpMethod.PATCH;
import static org.springframework.http.HttpMethod.POST;
import static org.springframework.http.HttpMethod.PUT;

class TaskTypeControllerTest extends ProjectTest {

    @Autowired
    private Collision collision;

    @Test
    void aNewProjectHasTheTypeTask() {
        assertThat(list("task-types")).bodyJson().isLenientlyEqualTo("""
                [{"name": "Task", "description": "", "color": "blue", "icon": "square_check", "taskCount": 0}]""");
        assertThat(list("task-types")).bodyJson().extractingPath("$.length()").isEqualTo(1);
    }

    @Test
    void createsATypeWithTheStarterWorkflow() {
        assertThat(createType(" Bug ")).hasStatus(201).bodyJson().isLenientlyEqualTo("""
                {"name": "Bug", "color": "red", "icon": "bug", "taskCount": 0}""");
        var workflow = createType("Story");
        assertThat(workflow).bodyJson().extractingPath("$.workflow.start").isEqualTo(state("Open"));
        assertThat(workflow).bodyJson().extractingPath("$.workflow.states").asArray()
                .containsExactly(state("Open"), state("In progress"), state("Done"));
        assertThat(workflow).bodyJson().extractingPath("$.workflow.transitions.length()").isEqualTo(6);
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "\"name\": \" \", \"color\": \"red\", \"icon\": \"bug\"",
            "\"name\": \"a\", \"color\": \"pink\", \"icon\": \"bug\"",
            "\"name\": \"a\", \"color\": \"red\", \"icon\": \"cat\"",
            "\"name\": \"a\", \"color\": \"red\"",
    })
    void refusesAnInvalidType(String type) {
        assertThat(send(POST, "/api/task-types",
                "{\"project\": \"" + project + "\", \"description\": \"\", " + type + "}")).hasStatus(400);
    }

    @Test
    void aNameIsTakenWithinItsProjectOnly() {
        assertThat(createType("TASK")).hasStatus(409).bodyJson().isLenientlyEqualTo("{\"code\": \"name_taken\"}");
        createType("Bug");
        assertThat(send(PATCH, "/api/task-types/{key}", "{\"name\": \"task\"}", type("Bug"))).hasStatus(409);
        assertThat(send(PATCH, "/api/task-types/{key}", "{\"name\": \"BUG\"}", type("Bug"))).hasStatusOk();
        project = createProject("APP");
        assertThat(createType("Bug")).hasStatus(201);
    }

    @Test
    void listsTheTypesByName() {
        createType("bug");
        createType("Story");
        assertThat(list("task-types")).bodyJson().extractingPath("$[*].name").asArray()
                .containsExactly("bug", "Story", "Task");
    }

    @Test
    void changesOnlyWhatIsSent() {
        assertThat(send(PATCH, "/api/task-types/{key}", "{\"icon\": \"flag\"}", type("Task"))).hasStatusOk()
                .bodyJson().isLenientlyEqualTo("{\"name\": \"Task\", \"color\": \"blue\", \"icon\": \"flag\"}");
    }

    @Test
    void deletesATypeButKeepsTheLastOne() {
        createType("Bug");
        assertThat(send(DELETE, "/api/task-types/{key}", null, type("Bug"))).hasStatus(204);
        assertThat(send(DELETE, "/api/task-types/{key}", null, type("Task"))).hasStatus(409)
                .bodyJson().isLenientlyEqualTo("{\"code\": \"last_type\"}");
    }

    @Test
    void ofTwoDeletionsOfTheLastTypesOnlyOnePasses() {
        createType("Bug");
        String bug = type("Bug");
        String task = type("Task");
        assertThat(collision.statuses(
                () -> send(DELETE, "/api/task-types/{key}", null, bug),
                () -> send(DELETE, "/api/task-types/{key}", null, task))).containsExactly(204, 409);
    }

    @Test
    void aProjectWithTypesCanBeDeleted() {
        assertThat(send(DELETE, "/api/projects/{key}", null, project)).hasStatus(204);
    }

    @Test
    void answers404ForWhatDoesNotExist() {
        UUID key = UUID.randomUUID();
        assertThat(send(PATCH, "/api/task-types/{key}", "{}", key)).hasStatus(404);
        assertThat(send(DELETE, "/api/task-types/{key}", null, key)).hasStatus(404);
        assertThat(send(PUT, "/api/task-types/{key}/workflow",
                "{\"start\": \"" + key + "\", \"states\": [], \"transitions\": []}", key)).hasStatus(404);
        assertThat(mvc.get().uri("/api/task-types?project={key}", key).with(as(ANNA))).hasStatus(404);
        assertThat(mvc.get().uri("/api/task-types").with(as(ANNA))).hasStatus(400);
    }

}
