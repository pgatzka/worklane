package io.github.pgatzka.worklane;

import org.jooq.DSLContext;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.OidcLoginRequestPostProcessor;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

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
@Import(TestDatabase.class)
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

}
