package io.github.pgatzka.worklane;

import com.jayway.jsonpath.JsonPath;
import jakarta.servlet.http.Cookie;
import org.jooq.DSLContext;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.OidcLoginRequestPostProcessor;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

import static io.github.pgatzka.worklane.jooq.tables.UsersTable.USERS;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.oidcLogin;

/**
 * Base of every test that needs the application. All of them share one
 * application and one database, which is emptied before each test.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestDatabase.class, Collision.class})
public abstract class IntegrationTest {

    protected static final UUID ANNA = UUID.fromString("00000000-0000-0000-0000-00000000000a");

    @Autowired
    protected DSLContext dsl;

    @Autowired
    protected MockMvcTester mvc;

    @BeforeEach
    void startWithAnnaOnly() {
        // Every table refers to users through its audit columns.
        dsl.execute("TRUNCATE worklane.users CASCADE");
        insertUser(ANNA, "anna");
    }

    protected long insertUser(UUID keycloakId, String username) {
        return dsl.insertInto(USERS).set(USERS.KEYCLOAK_ID, keycloakId).set(USERS.USERNAME, username)
                .returningResult(USERS.ID).fetchSingle().value1();
    }

    protected static OidcLoginRequestPostProcessor as(UUID keycloakId, String... roles) {
        return oidcLogin()
                .idToken(token -> token.subject(keycloakId.toString()))
                .authorities(AuthorityUtils.createAuthorityList(roles));
    }

    /** Creates a project that is named like its code, and returns its key. */
    protected String createProject(String code) {
        return read(send(HttpMethod.POST, "/api/projects",
                "{\"code\": \"%s\", \"name\": \"%s\", \"description\": \"\"}".formatted(code, code)), "$.key");
    }

    /** Sends a write to the API as Anna; {@code body} can be {@code null}. */
    protected MvcTestResult send(HttpMethod method, String uri, String body, Object... variables) {
        return sendAs(ANNA, method, uri, body, variables);
    }

    /** Reads a value from the body of an answer, such as {@code $.key}. */
    protected static <T> T read(MvcTestResult result, String path) {
        return JsonPath.read(new String(result.getResponse().getContentAsByteArray(), StandardCharsets.UTF_8), path);
    }

    protected MvcTestResult sendAs(UUID keycloakId, HttpMethod method, String uri, String body, Object... variables) {
        var request = mvc.method(method).uri(uri, variables).with(as(keycloakId))
                .cookie(new Cookie("XSRF-TOKEN", "t")).header("X-XSRF-TOKEN", "t");
        return body == null ? request.exchange()
                : request.contentType(MediaType.APPLICATION_JSON).content(body).exchange();
    }

}
