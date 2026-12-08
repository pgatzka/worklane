package io.github.pgatzka.worklane.taskstates;

import io.github.pgatzka.worklane.Collision;
import io.github.pgatzka.worklane.ProjectTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import java.util.UUID;

import static io.github.pgatzka.worklane.jooq.tables.TaskStatesTable.TASK_STATES;
import static io.github.pgatzka.worklane.jooq.tables.UsersTable.USERS;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.HttpMethod.DELETE;
import static org.springframework.http.HttpMethod.PATCH;
import static org.springframework.http.HttpMethod.POST;

class TaskStateControllerTest extends ProjectTest {

    @Autowired
    private Collision collision;

    @Test
    void aNewProjectHasThreeStates() {
        assertThat(list("task-states")).bodyJson().isLenientlyEqualTo("""
                [{"name": "Open", "type": "open", "description": "", "taskCount": 0},
                 {"name": "In progress", "type": "in_progress"},
                 {"name": "Done", "type": "done"}]""");
    }

    @Test
    void createsAStateAndTrimsItsTexts() {
        assertThat(createState(" In review ", "in_progress")).hasStatus(201).bodyJson().isLenientlyEqualTo("""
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
        assertThat(createState("a".repeat(51), "open")).hasStatus(400);
        assertThat(send(PATCH, "/api/task-states/{key}", "{\"description\": \"" + "a".repeat(501) + "\"}",
                state("Open"))).hasStatus(400);
    }

    @Test
    void aNameIsTakenWithinItsProjectOnly() {
        assertThat(createState("OPEN", "open")).hasStatus(409)
                .bodyJson().isLenientlyEqualTo("{\"code\": \"name_taken\"}");
        assertThat(send(PATCH, "/api/task-states/{key}", "{\"name\": \"done\"}", state("Open"))).hasStatus(409);

        createState("Review", "open");
        project = createProject("APP");
        assertThat(createState("Review", "open")).hasStatus(201);
    }

    @Test
    void listsFromOpenToDoneThenByName() {
        createState("backlog", "open");
        createState("Cancelled", "done");
        assertThat(list("task-states")).bodyJson().extractingPath("$[*].name").asArray()
                .containsExactly("backlog", "Open", "In progress", "Cancelled", "Done");
    }

    @Test
    void theListNeedsAProject() {
        assertThat(mvc.get().uri("/api/task-states").with(as(ANNA))).hasStatus(400);
    }

    @Test
    void changesOnlyWhatIsSent() {
        assertThat(send(PATCH, "/api/task-states/{key}", "{\"description\": \" Now \"}", state("In progress")))
                .hasStatusOk().bodyJson().isLenientlyEqualTo("""
                        {"name": "In progress", "description": "Now", "type": "in_progress"}""");
        assertThat(send(PATCH, "/api/task-states/{key}", "{\"type\": \"done\"}", state("In progress")))
                .hasStatusOk().bodyJson().isLenientlyEqualTo("""
                        {"name": "In progress", "description": "Now", "type": "done"}""");
    }

    @Test
    void renamesTheLastDoneState() {
        assertThat(send(PATCH, "/api/task-states/{key}", "{\"name\": \"Finished\", \"type\": \"done\"}", state("Done")))
                .hasStatusOk();
    }

    @Test
    void keepsTheLastDoneState() {
        assertThat(delete("Done")).hasStatus(409).bodyJson().isLenientlyEqualTo("{\"code\": \"last_done\"}");
        assertThat(send(PATCH, "/api/task-states/{key}", "{\"type\": \"open\"}", state("Done"))).hasStatus(409)
                .bodyJson().isLenientlyEqualTo("{\"code\": \"last_done\"}");
    }

    @Test
    void keepsTheLastOpenState() {
        assertThat(delete("Open")).hasStatus(409).bodyJson().isLenientlyEqualTo("{\"code\": \"last_open\"}");
        assertThat(send(PATCH, "/api/task-states/{key}", "{\"type\": \"done\"}", state("Open"))).hasStatus(409)
                .bodyJson().isLenientlyEqualTo("{\"code\": \"last_open\"}");
    }

    @Test
    void deletesAState() {
        assertThat(delete("In progress")).hasStatus(204);
        assertThat(list("task-states")).bodyJson().extractingPath("$[*].name").asArray().containsExactly("Open", "Done");
    }

    @Test
    void ofTwoDeletionsOfTheLastDoneStatesOnlyOnePasses() {
        createState("Cancelled", "done");
        String done = state("Done");
        String cancelled = state("Cancelled");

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
        assertThat(createState("a", "open")).hasStatus(404);
    }

    private MvcTestResult delete(String name) {
        return send(DELETE, "/api/task-states/{key}", null, state(name));
    }

}
