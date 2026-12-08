package io.github.pgatzka.worklane.taskstates;

import io.github.pgatzka.worklane.Collision;
import io.github.pgatzka.worklane.IntegrationTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import java.util.List;
import java.util.UUID;

import static io.github.pgatzka.worklane.jooq.tables.TaskStatesTable.TASK_STATES;
import static io.github.pgatzka.worklane.jooq.tables.UsersTable.USERS;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.HttpMethod.DELETE;
import static org.springframework.http.HttpMethod.PATCH;
import static org.springframework.http.HttpMethod.POST;

class TaskStateControllerTest extends IntegrationTest {

    @Autowired
    private Collision collision;

    private String project;

    @BeforeEach
    void createProject() {
        project = createProject("WEB");
    }

    @Test
    void aNewProjectHasThreeStates() {
        assertThat(list()).bodyJson().isLenientlyEqualTo("""
                [{"name": "Open", "type": "open", "description": "", "taskCount": 0},
                 {"name": "In progress", "type": "in_progress"},
                 {"name": "Done", "type": "done"}]""");
    }

    @Test
    void createsAStateAndTrimsItsTexts() {
        assertThat(create(" In review ", "in_progress")).hasStatus(201).bodyJson().isLenientlyEqualTo("""
                {"name": "In review", "type": "in_progress", "taskCount": 0}""");
        var state = dsl.fetchSingle(TASK_STATES, TASK_STATES.NAME.eq("In review"));
        assertThat(state.getCreatedBy()).isEqualTo(dsl.fetchSingle(USERS).getId());
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "{\"name\": \" \", \"description\": \"\", \"type\": \"open\"}",
            "{\"name\": \"a\", \"description\": \"\", \"type\": \"closed\"}",
            "{\"name\": \"a\", \"description\": \"\"}",
    })
    void refusesAnInvalidState(String state) {
        assertThat(send(POST, "/api/task-states", state.replace("{", "{\"project\": \"" + project + "\", ")))
                .hasStatus(400);
    }

    @Test
    void refusesTextsThatAreTooLong() {
        assertThat(create("a".repeat(51), "open")).hasStatus(400);
        assertThat(send(PATCH, "/api/task-states/{key}", "{\"description\": \"" + "a".repeat(501) + "\"}",
                key("Open"))).hasStatus(400);
    }

    @Test
    void aNameIsTakenWithinItsProjectOnly() {
        assertThat(create("OPEN", "open")).hasStatus(409)
                .bodyJson().isLenientlyEqualTo("{\"code\": \"name_taken\"}");
        assertThat(send(PATCH, "/api/task-states/{key}", "{\"name\": \"done\"}", key("Open"))).hasStatus(409);

        create("Review", "open");
        project = createProject("APP");
        assertThat(create("Review", "open")).hasStatus(201);
    }

    @Test
    void listsFromOpenToDoneThenByName() {
        create("backlog", "open");
        create("Cancelled", "done");
        assertThat(list()).bodyJson().extractingPath("$[*].name").asArray()
                .containsExactly("backlog", "Open", "In progress", "Cancelled", "Done");
    }

    @Test
    void theListNeedsAProject() {
        assertThat(mvc.get().uri("/api/task-states").with(as(ANNA))).hasStatus(400);
    }

    @Test
    void changesOnlyWhatIsSent() {
        assertThat(send(PATCH, "/api/task-states/{key}", "{\"description\": \" Now \"}", key("In progress")))
                .hasStatusOk().bodyJson().isLenientlyEqualTo("""
                        {"name": "In progress", "description": "Now", "type": "in_progress"}""");
        assertThat(send(PATCH, "/api/task-states/{key}", "{\"type\": \"done\"}", key("In progress")))
                .hasStatusOk().bodyJson().isLenientlyEqualTo("""
                        {"name": "In progress", "description": "Now", "type": "done"}""");
    }

    @Test
    void renamesTheLastDoneState() {
        assertThat(send(PATCH, "/api/task-states/{key}", "{\"name\": \"Finished\", \"type\": \"done\"}", key("Done")))
                .hasStatusOk();
    }

    @Test
    void keepsTheLastDoneState() {
        assertThat(delete("Done")).hasStatus(409).bodyJson().isLenientlyEqualTo("{\"code\": \"last_done\"}");
        assertThat(send(PATCH, "/api/task-states/{key}", "{\"type\": \"open\"}", key("Done"))).hasStatus(409)
                .bodyJson().isLenientlyEqualTo("{\"code\": \"last_done\"}");
    }

    @Test
    void keepsTheLastOpenState() {
        assertThat(delete("Open")).hasStatus(409).bodyJson().isLenientlyEqualTo("{\"code\": \"last_open\"}");
        assertThat(send(PATCH, "/api/task-states/{key}", "{\"type\": \"done\"}", key("Open"))).hasStatus(409)
                .bodyJson().isLenientlyEqualTo("{\"code\": \"last_open\"}");
    }

    @Test
    void deletesAState() {
        assertThat(delete("In progress")).hasStatus(204);
        assertThat(list()).bodyJson().extractingPath("$[*].name").asArray().containsExactly("Open", "Done");
    }

    @Test
    void ofTwoDeletionsOfTheLastDoneStatesOnlyOnePasses() {
        create("Cancelled", "done");
        String done = key("Done");
        String cancelled = key("Cancelled");

        assertThat(collision.statuses(
                () -> send(DELETE, "/api/task-states/{key}", null, done),
                () -> send(DELETE, "/api/task-states/{key}", null, cancelled))).containsExactly(204, 409);
    }

    @Test
    void answers404ForWhatDoesNotExist() {
        UUID key = UUID.randomUUID();
        assertThat(send(PATCH, "/api/task-states/{key}", "{}", key)).hasStatus(404);
        assertThat(send(DELETE, "/api/task-states/{key}", null, key)).hasStatus(404);
        project = key.toString();
        assertThat(create("a", "open")).hasStatus(404);
    }

    private MvcTestResult list() {
        return mvc.get().uri("/api/task-states?project={project}", project).with(as(ANNA)).exchange();
    }

    private MvcTestResult create(String name, String type) {
        return send(POST, "/api/task-states", """
                {"project": "%s", "name": "%s", "description": "", "type": "%s"}""".formatted(project, name, type));
    }

    private MvcTestResult delete(String name) {
        return send(DELETE, "/api/task-states/{key}", null, key(name));
    }

    private String key(String name) {
        List<String> keys = read(list(), "$[?(@.name == '" + name + "')].key");
        return keys.getFirst();
    }

}
