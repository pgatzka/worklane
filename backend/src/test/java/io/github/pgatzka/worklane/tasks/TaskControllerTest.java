package io.github.pgatzka.worklane.tasks;

import io.github.pgatzka.worklane.Collision;
import io.github.pgatzka.worklane.ProjectTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import java.util.List;
import java.util.UUID;

import static io.github.pgatzka.worklane.jooq.tables.ProjectsTable.PROJECTS;
import static io.github.pgatzka.worklane.jooq.tables.TasksTable.TASKS;
import static io.github.pgatzka.worklane.jooq.tables.UsersTable.USERS;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.HttpMethod.DELETE;
import static org.springframework.http.HttpMethod.PATCH;
import static org.springframework.http.HttpMethod.POST;

class TaskControllerTest extends ProjectTest {

    private static final UUID BEN = UUID.randomUUID();

    @Autowired
    private Collision collision;

    @Test
    void createsATaskInTheStartStateOfItsType() {
        assertThat(create("Task", " Write it ", " All of it ")).hasStatus(201).bodyJson().isLenientlyEqualTo("""
                {"description": "All of it", "createdBy": "anna", "updatedBy": "anna",
                 "task": {"code": "WEB-1", "title": "Write it", "excerpt": "All of it",
                          "project": {"code": "WEB", "name": "WEB"},
                          "type": {"name": "Task", "color": "blue", "icon": "square_check"},
                          "state": {"name": "Open", "type": "open"},
                          "moves": [{"name": "In progress", "type": "in_progress"}, {"name": "Done"}]}}""");
    }

    @Test
    void ignoresFieldsThatANewTaskDoesNotHave() {
        assertThat(send(POST, "/api/tasks", """
                {"project": "%s", "type": "%s", "title": "a", "description": "", "state": "%s", "number": 7,
                 "assignee": {"account": "%s"}}""".formatted(project, type("Task"), state("Done"), accountKey(ANNA))))
                .hasStatus(201).bodyJson().isLenientlyEqualTo("""
                        {"task": {"code": "WEB-1", "state": {"name": "Open"}}}""")
                .doesNotHavePath("$.task.assignee");
    }

    @Test
    void refusesAnInvalidTask() {
        assertThat(create("Task", " ", "")).hasStatus(400);
        assertThat(create("Task", "a".repeat(201), "")).hasStatus(400);
        assertThat(create("Task", "a", "a".repeat(5001))).hasStatus(400);
        assertThat(send(POST, "/api/tasks", "{\"title\": \"a\", \"description\": \"\"}")).hasStatus(400);
        assertThat(dsl.fetchCount(TASKS)).isZero();
    }

    @Test
    void refusesATypeOfAnotherProject() {
        String foreign = type("Task");
        String task = createKey("Task");
        project = createProject("APP");
        assertRefused(send(POST, "/api/tasks", """
                {"project": "%s", "type": "%s", "title": "a", "description": ""}""".formatted(project, foreign)),
                400, "unknown_type");
        assertRefused(change(task, "type", type("Task")), 400, "unknown_type");
    }

    @Test
    void numbersTheTasksOfEachProjectAndNeverTwice() {
        createKey("Task");
        String second = createKey("Task");
        assertThat(send(DELETE, "/api/tasks/{key}", null, second)).hasStatus(204);
        assertThat(create("Task", "a", "")).bodyJson().extractingPath("$.task.code").isEqualTo("WEB-3");
        project = createProject("APP");
        assertThat(create("Task", "a", "")).bodyJson().extractingPath("$.task.code").isEqualTo("APP-1");
    }

    @Test
    void twoTasksCreatedAtTheSameTimeGetTwoNumbers() {
        String type = type("Task");
        String body = """
                {"project": "%s", "type": "%s", "title": "a", "description": ""}""".formatted(project, type);
        assertThat(collision.statuses(() -> send(POST, "/api/tasks", body), () -> send(POST, "/api/tasks", body)))
                .containsExactly(201, 201);
        assertThat(dsl.fetchValues(TASKS.NUMBER)).containsExactlyInAnyOrder(1, 2);
    }

    @Test
    void creatingATaskIsNoChangeOfTheProject() {
        insertUser(BEN, "ben");
        var before = dsl.fetchSingle(PROJECTS);
        sendAs(BEN, POST, "/api/tasks", """
                {"project": "%s", "type": "%s", "title": "a", "description": ""}""".formatted(project, type("Task")));
        var after = dsl.fetchSingle(PROJECTS);
        assertThat(after.getTaskCounter()).isEqualTo(1);
        assertThat(after.getUpdatedAt()).isEqualTo(before.getUpdatedAt());
        assertThat(after.getUpdatedBy()).isEqualTo(before.getUpdatedBy());
    }

    @Test
    void listsTheTasksInPartsNewestFirst() {
        for (int number = 1; number <= 5; number++) {
            createKey("Task");
        }
        var first = mvc.get().uri("/api/tasks?limit=2").with(as(ANNA)).exchange();
        assertThat(codes(first)).containsExactly("WEB-5", "WEB-4");
        // A task that goes in between moves nothing.
        dsl.deleteFrom(TASKS).where(TASKS.NUMBER.eq(5)).execute();
        var second = next(first);
        assertThat(codes(second)).containsExactly("WEB-3", "WEB-2");
        var last = next(second);
        assertThat(codes(last)).containsExactly("WEB-1");
        assertThat(last).bodyJson().doesNotHavePath("$.next");
    }

    @Test
    void listsOnlyTheTasksOfAProjectWhenOneIsAskedFor() {
        createKey("Task");
        String web = project;
        project = createProject("APP");
        createKey("Task");
        assertThat(codes(list("tasks"))).containsExactly("APP-1");
        project = web;
        assertThat(codes(list("tasks"))).containsExactly("WEB-1");
        assertThat(codes(mvc.get().uri("/api/tasks").with(as(ANNA)).exchange())).containsExactly("APP-1", "WEB-1");
    }

    @ParameterizedTest
    @ValueSource(strings = {"limit=0", "limit=101", "cursor=x", "cursor=YSBi", "cursor=YQ", "project=x"})
    void refusesAnInvalidList(String query) {
        assertRefused(mvc.get().uri("/api/tasks?" + query).with(as(ANNA)).exchange(), 400, "invalid");
    }

    @Test
    void aListHasOnlyTheBeginningOfADescription() {
        create("Task", "a", "b".repeat(400));
        String excerpt = read(list("tasks"), "$.tasks[0].excerpt");
        assertThat(excerpt).hasSize(300);
    }

    @Test
    void movesATaskAlongATransition() {
        String task = createKey("Task");
        changeWorkflow("Task", "Open,In progress,Done", "Open>In progress", "In progress>Done");

        assertThat(change(task, "state", state("In progress"))).hasStatusOk().bodyJson().isLenientlyEqualTo("""
                {"task": {"state": {"name": "In progress"}, "moves": [{"name": "Done"}]}}""");
        assertRefused(change(task, "state", state("Open")), 409, "not_allowed");
        assertRefused(change(task, "state", state("In progress")), 409, "not_allowed");
    }

    @Test
    void refusesAStateOfAnotherProject() {
        String task = createKey("Task");
        project = createProject("APP");
        assertRefused(change(task, "state", state("Done")), 400, "unknown_state");
    }

    @Test
    void aMoveWaitsForAChangeOfTheWorkflow() {
        String task = createKey("Task");
        String progress = state("In progress");
        // Either the move comes first and the state cannot go, or the state goes and the move is refused.
        assertThat(collision.statuses(
                () -> change(task, "state", progress),
                () -> send(DELETE, "/api/task-states/{key}", null, progress)))
                .isIn(List.of(200, 409), List.of(204, 400));
    }

    @Test
    void anotherTypePutsTheTaskIntoItsStartState() {
        createState("Reported", "open");
        createType("Bug");
        changeWorkflow("Bug", "Reported,Done", "Reported>Done");
        String task = createKey("Task");
        change(task, "state", state("Done"));

        assertThat(change(task, "type", type("Task"))).bodyJson().isLenientlyEqualTo("""
                {"task": {"state": {"name": "Done"}}}""");
        assertThat(change(task, "type", type("Bug"))).hasStatusOk().bodyJson().isLenientlyEqualTo("""
                {"task": {"code": "WEB-1", "type": {"name": "Bug"}, "state": {"name": "Reported"}}}""");
    }

    @Test
    void aTypeAndAStateCannotChangeTogether() {
        assertRefused(send(PATCH, "/api/tasks/{key}", "{\"type\": \"%s\", \"state\": \"%s\"}"
                .formatted(type("Task"), state("Done")), createKey("Task")), 400, "invalid");
    }

    @Test
    void changesTheTextsAndRecordsWhoDidIt() {
        insertUser(BEN, "ben");
        String task = createKey("Task");

        assertThat(sendAs(BEN, PATCH, "/api/tasks/{key}", "{\"title\": \"a\"}", task))
                .bodyJson().isLenientlyEqualTo("{\"updatedBy\": \"anna\"}");
        assertThat(sendAs(BEN, PATCH, "/api/tasks/{key}", "{\"title\": \" New \", \"description\": \" Text \"}", task))
                .hasStatusOk().bodyJson().isLenientlyEqualTo("""
                        {"task": {"title": "New"}, "description": "Text", "createdBy": "anna", "updatedBy": "ben"}""");
        assertThat(send(PATCH, "/api/tasks/{key}", "{\"title\": \" \"}", task)).hasStatus(400);
    }

    @Test
    void assignsATaskToAnActiveAccountAndToNobody() {
        insertUser(BEN, "ben");
        String ben = accountKey(BEN);
        String task = createKey("Task");

        assertThat(assign(task, "\"" + ben + "\"")).hasStatusOk().bodyJson().isLenientlyEqualTo("""
                {"task": {"assignee": {"username": "ben", "active": true}}}""");
        dsl.update(USERS).set(USERS.ACTIVE, false).where(USERS.KEYCLOAK_ID.eq(BEN)).execute();
        assertThat(assign(task, "\"" + ben + "\"")).hasStatusOk().bodyJson().isLenientlyEqualTo("""
                {"task": {"assignee": {"username": "ben", "active": false}}}""");
        assertThat(assign(task, "null")).hasStatusOk().bodyJson().doesNotHavePath("$.task.assignee");
        assertRefused(assign(task, "\"" + ben + "\""), 400, "unknown_assignee");
        assertRefused(assign(task, "\"" + UUID.randomUUID() + "\""), 400, "unknown_assignee");
    }

    @Test
    void listsEveryAccountForAssigning() {
        insertUser(BEN, "Ben");
        dsl.update(USERS).set(USERS.ACTIVE, false).where(USERS.KEYCLOAK_ID.eq(BEN)).execute();
        assertThat(mvc.get().uri("/api/assignees").with(as(ANNA))).hasStatusOk().bodyJson().isLenientlyEqualTo("""
                [{"username": "anna", "avatarIcon": "user", "avatarColor": "blue", "active": true},
                 {"username": "Ben", "active": false}]""");
    }

    @Test
    void whatTasksUseCannotBeDeleted() {
        createType("Bug");
        createState("Waiting", "in_progress");
        changeWorkflow("Bug", "Open,Waiting,Done", "Open>Waiting", "Open>Done", "Waiting>Done");
        String task = createKey("Bug");
        change(task, "state", state("Waiting"));

        assertRefused(send(DELETE, "/api/projects/{key}", null, project), 409, "has_tasks");
        assertRefused(send(DELETE, "/api/task-types/{key}", null, type("Bug")), 409, "in_use");
        assertRefused(send(DELETE, "/api/task-states/{key}", null, state("Waiting")), 409, "in_use");
        assertRefused(changeWorkflow("Bug", "Open,Done", "Open>Done"), 409, "state_in_use");
        // Another type does not use the state.
        assertThat(changeWorkflow("Task", "Open,Done", "Open>Done")).hasStatusOk();

        send(DELETE, "/api/tasks/{key}", null, task);
        assertThat(send(DELETE, "/api/projects/{key}", null, project)).hasStatus(204);
    }

    @Test
    void countsTheTasksOfStatesAndTypes() {
        createKey("Task");
        createKey("Task");
        assertThat(list("task-states")).bodyJson().extractingPath("$[*].taskCount").asArray()
                .containsExactly(2, 0, 0);
        assertThat(list("task-types")).bodyJson().extractingPath("$[0].taskCount").isEqualTo(2);
    }

    @Test
    void answers404ForATaskThatDoesNotExist() {
        UUID key = UUID.randomUUID();
        assertThat(mvc.get().uri("/api/tasks/{key}", key).with(as(ANNA))).hasStatus(404);
        assertThat(send(PATCH, "/api/tasks/{key}", "{}", key)).hasStatus(404);
        assertThat(send(DELETE, "/api/tasks/{key}", null, key)).hasStatus(404);
    }

    private MvcTestResult create(String type, String title, String description) {
        return send(POST, "/api/tasks", """
                {"project": "%s", "type": "%s", "title": "%s", "description": "%s"}"""
                .formatted(project, type(type), title, description));
    }

    private String createKey(String type) {
        return read(create(type, "a", ""), "$.task.key");
    }

    private MvcTestResult change(String task, String field, String key) {
        return send(PATCH, "/api/tasks/{key}", "{\"" + field + "\": \"" + key + "\"}", task);
    }

    private MvcTestResult assign(String task, String account) {
        return send(PATCH, "/api/tasks/{key}", "{\"assignee\": {\"account\": " + account + "}}", task);
    }

    private String accountKey(UUID keycloakId) {
        return dsl.fetchValue(USERS.KEY, USERS.KEYCLOAK_ID.eq(keycloakId)).toString();
    }

    private MvcTestResult next(MvcTestResult page) {
        String cursor = read(page, "$.next");
        return mvc.get().uri("/api/tasks?limit=2&cursor={cursor}", cursor).with(as(ANNA)).exchange();
    }

    private static List<String> codes(MvcTestResult page) {
        return read(page, "$.tasks[*].code");
    }

}
