package io.github.pgatzka.worklane.users.sync;

import io.github.pgatzka.worklane.IntegrationTest;
import io.github.pgatzka.worklane.jooq.tables.records.UsersRecord;
import io.github.pgatzka.worklane.security.KeycloakProperties;
import io.github.pgatzka.worklane.users.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static io.github.pgatzka.worklane.jooq.tables.UsersTable.USERS;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class AccountSyncTest extends IntegrationTest {

    private static final UUID BEN = UUID.randomUUID();

    @Autowired
    private KeycloakProperties properties;

    @Autowired
    private UserService users;

    private MockRestServiceServer keycloak;

    private AccountSync sync;

    @BeforeEach
    void startKeycloak() {
        RestClient.Builder http = RestClient.builder();
        keycloak = MockRestServiceServer.bindTo(http).build();
        keycloak.expect(requestTo("http://keycloak.test/realms/worklane/protocol/openid-connect/token"))
                .andExpect(content().string("grant_type=client_credentials&client_id=sync&client_secret=secret"))
                .andRespond(withSuccess("{\"access_token\": \"token\"}", MediaType.APPLICATION_JSON));
        sync = new AccountSync(new KeycloakAccounts(properties, http), users);
    }

    @Test
    void aNewAccountAppears() {
        answer(0, account(ANNA, "anna", true) + ", " + account(BEN, "ben", true));
        sync.run();

        UsersRecord ben = row(BEN);
        assertThat(ben.getUsername()).isEqualTo("ben");
        assertThat(ben.getActive()).isTrue();
        assertThat(ben.getCreatedBy()).isNull();
    }

    @Test
    void aDeactivatedAccountBecomesInactiveAndLosesItsSession() {
        long anna = row(ANNA).getId();
        dsl.update(USERS).set(USERS.USERNAME, "ann").set(USERS.UPDATED_BY, anna).execute();
        answer(0, account(ANNA, "anna", false));
        sync.run();

        assertThat(row(ANNA).getActive()).isFalse();
        assertThat(row(ANNA).getUsername()).isEqualTo("anna");
        assertThat(row(ANNA).getUpdatedBy()).isNull();
        assertThat(mvc.get().uri("/api/me").with(as(ANNA))).hasStatus(401);
    }

    @Test
    void aDeletedAccountBecomesInactive() {
        answer(0, account(BEN, "ben", true));
        sync.run();
        assertThat(row(ANNA).getActive()).isFalse();
    }

    @Test
    void anAccountWithoutNewsIsLeftAlone() {
        UsersRecord before = row(ANNA);
        answer(0, account(ANNA, "anna", true));
        sync.run();
        assertThat(row(ANNA)).isEqualTo(before);
    }

    @Test
    void readsEveryPage() {
        answer(0, IntStream.range(0, 100).mapToObj(number -> account(UUID.randomUUID(), "user" + number, true))
                .collect(Collectors.joining(", ")));
        answer(100, account(ANNA, "anna", true));
        sync.run();

        keycloak.verify();
        assertThat(dsl.fetchCount(USERS)).isEqualTo(101);
        assertThat(row(ANNA).getActive()).isTrue();
    }

    @Test
    void changesNothingWhenKeycloakFails() {
        keycloak.expect(requestTo(page(0)))
                .andRespond(withServerError());
        assertThatThrownBy(sync::run).isInstanceOf(RestClientException.class);
        assertThat(row(ANNA).getActive()).isTrue();
    }

    private void answer(int first, String accounts) {
        keycloak.expect(requestTo(page(first)))
                .andExpect(header("Authorization", "Bearer token"))
                .andRespond(withSuccess("[" + accounts + "]", MediaType.APPLICATION_JSON));
    }

    private static String page(int first) {
        return "http://keycloak.test/admin/realms/worklane/users?briefRepresentation=true&first=" + first + "&max=100";
    }

    private static String account(UUID id, String username, boolean enabled) {
        return "{\"id\": \"%s\", \"username\": \"%s\", \"enabled\": %s, \"totp\": false}"
                .formatted(id, username, enabled);
    }

    private UsersRecord row(UUID keycloakId) {
        return dsl.fetchSingle(USERS, USERS.KEYCLOAK_ID.eq(keycloakId));
    }

}
