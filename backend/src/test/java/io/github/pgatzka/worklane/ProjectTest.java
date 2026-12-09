package io.github.pgatzka.worklane;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.HttpMethod.POST;
import static org.springframework.http.HttpMethod.PUT;

/**
 * Base of every test that works in a project. It starts with the project WEB;
 * what the helpers name is looked up in {@link #project}.
 */
public abstract class ProjectTest extends IntegrationTest {

    /** The key of the project. */
    protected String project;

    @BeforeEach
    void startWithAProject() {
        project = createProject("WEB");
    }

    /** Lists something of the project, such as {@code task-states}. */
    protected MvcTestResult list(String resource) {
        return mvc.get().uri("/api/" + resource + "?project={project}", project).with(as(ANNA)).exchange();
    }

    /** The key of the state with a name. */
    protected String state(String name) {
        return keyOf("task-states", name);
    }

    /** The key of the type with a name. */
    protected String type(String name) {
        return keyOf("task-types", name);
    }

    protected static void assertRefused(MvcTestResult answer, int status, String code) {
        assertThat(answer).hasStatus(status).bodyJson().isLenientlyEqualTo("{\"code\": \"" + code + "\"}");
    }

    protected MvcTestResult createState(String name, String type) {
        return send(POST, "/api/task-states", """
                {"project": "%s", "name": "%s", "description": "", "type": "%s"}""".formatted(project, name, type));
    }

    protected MvcTestResult createType(String name) {
        return send(POST, "/api/task-types", """
                {"project": "%s", "name": "%s", "description": "", "color": "red", "icon": "bug"}"""
                .formatted(project, name));
    }

    /**
     * Changes the workflow of a type.
     *
     * @param states the names of its states, with a comma between them; the first one is the start
     * @param transitions such as {@code Open>Done}
     */
    protected MvcTestResult changeWorkflow(String type, String states, String... transitions) {
        List<String> keys = Arrays.stream(states.split(",")).map(this::state).toList();
        return send(PUT, "/api/task-types/{key}/workflow", """
                {"start": "%s", "states": ["%s"], "transitions": [%s]}""".formatted(
                keys.getFirst(), String.join("\", \"", keys),
                Arrays.stream(transitions).map(this::transition).collect(Collectors.joining(", "))), type(type));
    }

    private String transition(String names) {
        String[] parts = names.split(">");
        return "{\"from\": \"%s\", \"to\": \"%s\", \"description\": \" when %s \"}"
                .formatted(state(parts[0]), state(parts[1]), names);
    }

    private String keyOf(String resource, String name) {
        List<String> keys = read(list(resource), "$[?(@.name == '" + name + "')].key");
        return keys.getFirst();
    }

}
