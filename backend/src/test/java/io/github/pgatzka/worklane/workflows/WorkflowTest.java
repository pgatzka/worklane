package io.github.pgatzka.worklane.workflows;

import io.github.pgatzka.worklane.Collision;
import io.github.pgatzka.worklane.ProjectTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import static io.github.pgatzka.worklane.jooq.tables.WorkflowStatesTable.WORKFLOW_STATES;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.HttpMethod.DELETE;
import static org.springframework.http.HttpMethod.PATCH;
import static org.springframework.http.HttpMethod.PUT;

class WorkflowTest extends ProjectTest {

    @Autowired
    private Collision collision;

    @Test
    void replacesTheWorkflowOfAType() {
        createState("Backlog", "open");
        var answer = changeWorkflow("Task", "Backlog,In progress,Done", "Backlog>In progress", "In progress>Done");

        assertThat(answer).hasStatusOk();
        assertThat(answer).bodyJson().extractingPath("$.workflow.start").isEqualTo(state("Backlog"));
        assertThat(answer).bodyJson().extractingPath("$.workflow.states").asArray()
                .containsExactly(state("Backlog"), state("In progress"), state("Done"));
        assertThat(answer).bodyJson().extractingPath("$.workflow.transitions[*].description").asArray()
                .containsExactly("when Backlog>In progress", "when In progress>Done");
    }

    @Test
    void leavesTheWorkflowsOfOtherTypesAlone() {
        createType("Bug");
        changeWorkflow("Task", "Open,Done", "Open>Done");
        assertThat(list("task-types")).bodyJson().extractingPath("$[0].workflow.transitions.length()").isEqualTo(6);
    }

    @Test
    void whatStaysInAWorkflowKeepsItsRow() {
        var before = dsl.selectFrom(WORKFLOW_STATES).orderBy(WORKFLOW_STATES.ID).fetch();
        changeWorkflow("Task", "Open,In progress,Done", "Open>Done");
        assertThat(dsl.selectFrom(WORKFLOW_STATES).orderBy(WORKFLOW_STATES.ID).fetch()).isEqualTo(before);
    }

    @Test
    void theStartStateIsOpen() {
        assertRefused(changeWorkflow("Task", "In progress,Done", "In progress>Done"), 400, "invalid_start");
    }

    @Test
    void theStartStateIsOneOfTheStates() {
        assertRefused(send(PUT, "/api/task-types/{key}/workflow", """
                {"start": "%s", "states": ["%s"], "transitions": []}""".formatted(state("Open"), state("Done")),
                type("Task")), 400, "invalid_start");
    }

    @Test
    void aWorkflowHasADoneState() {
        assertRefused(changeWorkflow("Task", "Open,In progress", "Open>In progress"), 400, "no_done");
    }

    @Test
    void theDoneStateCanBeReached() {
        assertRefused(changeWorkflow("Task", "Open,Done"), 400, "unreachable_done");
        assertRefused(changeWorkflow("Task", "Open,In progress,Done", "Open>In progress", "In progress>Open",
                "Done>Open"), 400, "unreachable_done");
    }

    @Test
    void aTransitionJoinsTwoDifferentStatesOfTheWorkflowOnce() {
        assertRefused(changeWorkflow("Task", "Open,Done", "Open>Done", "Open>Open"), 400, "invalid_transition");
        assertRefused(changeWorkflow("Task", "Open,Done", "Open>Done", "Open>Done"), 400, "invalid_transition");
        assertRefused(changeWorkflow("Task", "Open,Done", "Open>Done", "Open>In progress"), 400,
                "invalid_transition");
    }

    @Test
    void aWorkflowHasNoStateOfAnotherProject() {
        String web = project;
        String open = state("Open");
        project = createProject("APP");
        String foreign = state("Done");
        project = web;
        assertRefused(send(PUT, "/api/task-types/{key}/workflow", """
                {"start": "%s", "states": ["%s", "%s"], "transitions": []}""".formatted(open, open, foreign),
                type("Task")), 400, "unknown_state");
    }

    @Test
    void aNewStateIsInNoWorkflow() {
        createState("Blocked", "in_progress");
        assertThat(list("task-types")).bodyJson().extractingPath("$[0].workflow.states.length()").isEqualTo(3);
    }

    @Test
    void aDeletedStateLeavesTheWorkflows() {
        assertThat(send(DELETE, "/api/task-states/{key}", null, state("In progress"))).hasStatus(204);
        assertThat(list("task-types")).bodyJson().extractingPath("$[0].workflow.states").asArray()
                .containsExactly(state("Open"), state("Done"));
        assertThat(list("task-types")).bodyJson().extractingPath("$[0].workflow.transitions.length()").isEqualTo(2);
    }

    @Test
    void keepsTheStartStateOfAWorkflow() {
        createState("Backlog", "open");
        assertRefused(send(DELETE, "/api/task-states/{key}", null, state("Open")), 409, "is_start");
        assertRefused(retype("Open", "done"), 409, "is_start");
        assertThat(send(PATCH, "/api/task-states/{key}", "{\"name\": \"New\", \"type\": \"open\"}", state("Open")))
                .hasStatusOk();
    }

    @Test
    void keepsTheOnlyDoneStateOfAWorkflow() {
        createState("Cancelled", "done");
        assertRefused(send(DELETE, "/api/task-states/{key}", null, state("Done")), 409, "needed_by_workflow");
        assertRefused(retype("Done", "open"), 409, "needed_by_workflow");

        changeWorkflow("Task", "Open,Done,Cancelled", "Open>Done", "Open>Cancelled");
        assertThat(retype("Done", "in_progress")).hasStatusOk();
        assertThat(send(DELETE, "/api/task-states/{key}", null, state("Done"))).hasStatus(204);
    }

    @Test
    void keepsAStateThatLeadsToTheDoneState() {
        changeWorkflow("Task", "Open,In progress,Done", "Open>In progress", "In progress>Done");
        assertRefused(send(DELETE, "/api/task-states/{key}", null, state("In progress")), 409, "needed_by_workflow");
    }

    @Test
    void aWorkflowCannotTakeAStateThatChangesAtTheSameTime() {
        createState("Backlog", "open");
        String backlog = state("Backlog");
        String done = state("Done");
        String task = type("Task");
        assertThat(collision.statuses(
                () -> send(PATCH, "/api/task-states/{key}", "{\"type\": \"done\"}", backlog),
                () -> send(PUT, "/api/task-types/{key}/workflow", """
                        {"start": "%s", "states": ["%s", "%s"],
                         "transitions": [{"from": "%s", "to": "%s", "description": ""}]}"""
                        .formatted(backlog, backlog, done, backlog, done), task)))
                .first().isEqualTo(200);
        // Whoever came second was refused, so the start state is still open.
        assertThat(dsl.fetchValue("""
                SELECT s.type::TEXT FROM worklane.workflow_states w JOIN worklane.task_states s ON s.id = w.state_id
                WHERE w.is_start""")).isEqualTo("open");
    }

    private MvcTestResult retype(String state, String type) {
        return send(PATCH, "/api/task-states/{key}", "{\"type\": \"" + type + "\"}", state(state));
    }

    private static void assertRefused(MvcTestResult answer, int status, String code) {
        assertThat(answer).hasStatus(status).bodyJson().isLenientlyEqualTo("{\"code\": \"" + code + "\"}");
    }

}
