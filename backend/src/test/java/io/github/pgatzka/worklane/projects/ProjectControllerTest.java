package io.github.pgatzka.worklane.projects;

import io.github.pgatzka.worklane.IntegrationTest;
import io.github.pgatzka.worklane.jooq.tables.records.ProjectsRecord;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.UUID;

import static io.github.pgatzka.worklane.jooq.tables.ProjectsTable.PROJECTS;
import static io.github.pgatzka.worklane.jooq.tables.UsersTable.USERS;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.HttpMethod.DELETE;
import static org.springframework.http.HttpMethod.PATCH;
import static org.springframework.http.HttpMethod.POST;
import static org.springframework.http.HttpMethod.PUT;

class ProjectControllerTest extends IntegrationTest {

    private static final UUID BEN = UUID.randomUUID();

    @Test
    void createsAProjectAndTrimsItsTexts() {
        assertThat(send(POST, "/api/projects", """
                {"code": "WEB1", "name": " Website ", "description": " The shop\\u0000 "}""")).hasStatus(201)
                .bodyJson().isLenientlyEqualTo("""
                        {"code": "WEB1", "name": "Website", "description": "The shop", "favorite": false}""");

        ProjectsRecord project = dsl.fetchSingle(PROJECTS);
        long anna = dsl.fetchSingle(USERS).getId();
        assertThat(project.getCreatedBy()).isEqualTo(anna);
        assertThat(project.getUpdatedBy()).isEqualTo(anna);
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "{\"code\": \"web\", \"name\": \"a\", \"description\": \"\"}",
            "{\"code\": \"W-1\", \"name\": \"a\", \"description\": \"\"}",
            "{\"code\": \"\", \"name\": \"a\", \"description\": \"\"}",
            "{\"code\": \"WEBSIT\", \"name\": \"a\", \"description\": \"\"}",
            "{\"code\": \"WEB\", \"name\": \"  \", \"description\": \"\"}",
            "{\"name\": \"a\", \"description\": \"\"}",
            "{}",
    })
    void refusesAnInvalidProject(String body) {
        assertThat(send(POST, "/api/projects", body)).hasStatus(400)
                .bodyJson().isLenientlyEqualTo("{\"code\": \"invalid\"}");
    }

    @Test
    void refusesTextsThatAreTooLong() {
        String key = create("WEB", "Website");
        assertThat(send(PATCH, "/api/projects/{key}", "{\"name\": \"" + "a".repeat(101) + "\"}", key)).hasStatus(400);
        assertThat(send(PATCH, "/api/projects/{key}", "{\"name\": \"" + "a".repeat(100) + "\"}", key)).hasStatusOk();
        assertThat(send(PATCH, "/api/projects/{key}", "{\"description\": \"" + "a".repeat(5001) + "\"}", key))
                .hasStatus(400);
    }

    @Test
    void refusesACodeThatIsTaken() {
        create("WEB", "Website");
        assertThat(send(POST, "/api/projects", body("WEB", "Other"))).hasStatus(409)
                .bodyJson().isLenientlyEqualTo("{\"code\": \"code_taken\"}");
    }

    @Test
    void refusesANameThatIsTakenWhateverTheCase() {
        create("WEB", "Website");
        assertThat(send(POST, "/api/projects", body("APP", "WEBSITE"))).hasStatus(409)
                .bodyJson().isLenientlyEqualTo("{\"code\": \"name_taken\"}");

        String app = create("APP", "App");
        assertThat(send(PATCH, "/api/projects/{key}", "{\"name\": \"website\"}", app)).hasStatus(409)
                .bodyJson().isLenientlyEqualTo("{\"code\": \"name_taken\"}");
    }

    @Test
    void listsTheProjectsByName() {
        create("B", "beta");
        create("C", "Gamma");
        create("A", "Alpha");
        assertThat(mvc.get().uri("/api/projects").with(as(ANNA))).hasStatusOk().bodyJson()
                .extractingPath("$[*].name").asArray().containsExactly("Alpha", "beta", "Gamma");
    }

    @Test
    void changesOnlyWhatIsSent() {
        String key = create("WEB", "Website");
        assertThat(send(PATCH, "/api/projects/{key}", "{\"description\": \"New\"}", key)).hasStatusOk()
                .bodyJson().isLenientlyEqualTo("{\"name\": \"Website\", \"description\": \"New\"}");
        assertThat(send(PATCH, "/api/projects/{key}", "{\"name\": \"Shop\", \"code\": \"NEW\"}", key)).hasStatusOk()
                .bodyJson().isLenientlyEqualTo("{\"code\": \"WEB\", \"name\": \"Shop\", \"description\": \"New\"}");
    }

    @Test
    void recordsWhoChangedAProject() {
        String key = create("WEB", "Website");
        long ben = insertUser(BEN, "ben");

        sendAs(BEN, PATCH, "/api/projects/{key}", "{\"name\": \"Website\"}", key);
        assertThat(dsl.fetchSingle(PROJECTS).getUpdatedBy()).isNotEqualTo(ben);

        sendAs(BEN, PATCH, "/api/projects/{key}", "{\"name\": \"Shop\"}", key);
        assertThat(dsl.fetchSingle(PROJECTS).getUpdatedBy()).isEqualTo(ben);
    }

    @Test
    void aFavoriteIsOneOfTheAccountOnly() {
        insertUser(BEN, "ben");
        String key = create("WEB", "Website");

        assertThat(send(PUT, "/api/projects/{key}/favorite", null, key)).hasStatus(204);
        assertThat(send(PUT, "/api/projects/{key}/favorite", null, key)).hasStatus(204);
        assertThat(favorite(ANNA)).isTrue();
        assertThat(favorite(BEN)).isFalse();

        assertThat(send(DELETE, "/api/projects/{key}/favorite", null, key)).hasStatus(204);
        assertThat(send(DELETE, "/api/projects/{key}/favorite", null, key)).hasStatus(204);
        assertThat(favorite(ANNA)).isFalse();
    }

    @Test
    void deletesAProjectWithItsFavorites() {
        String key = create("WEB", "Website");
        send(PUT, "/api/projects/{key}/favorite", null, key);

        assertThat(send(DELETE, "/api/projects/{key}", null, key)).hasStatus(204);
        assertThat(dsl.fetchCount(PROJECTS)).isZero();
    }

    @Test
    void answers404ForAProjectThatDoesNotExist() {
        UUID key = UUID.randomUUID();
        assertThat(send(PATCH, "/api/projects/{key}", "{}", key)).hasStatus(404);
        assertThat(send(DELETE, "/api/projects/{key}", null, key)).hasStatus(404);
        assertThat(send(PUT, "/api/projects/{key}/favorite", null, key)).hasStatus(404);
        assertThat(send(DELETE, "/api/projects/{key}/favorite", null, key)).hasStatus(404);
        assertThat(send(DELETE, "/api/projects/no-uuid", null)).hasStatus(400);
    }

    private static String body(String code, String name) {
        return "{\"code\": \"%s\", \"name\": \"%s\", \"description\": \"\"}".formatted(code, name);
    }

    private String create(String code, String name) {
        return read(send(POST, "/api/projects", body(code, name)), "$.key");
    }

    private boolean favorite(UUID account) {
        return read(mvc.get().uri("/api/projects").with(as(account)).exchange(), "$[0].favorite");
    }

}
