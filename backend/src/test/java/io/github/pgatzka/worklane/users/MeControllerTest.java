package io.github.pgatzka.worklane.users;

import io.github.pgatzka.worklane.IntegrationTest;
import io.github.pgatzka.worklane.jooq.enums.AvatarIcon;
import io.github.pgatzka.worklane.jooq.tables.records.UsersRecord;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static io.github.pgatzka.worklane.jooq.tables.UsersTable.USERS;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.HttpMethod.PUT;

class MeControllerTest extends IntegrationTest {

    @Test
    void namesTheAccountAndItsConsole() {
        assertThat(mvc.get().uri("/api/me").with(as(ANNA, "ROLE_user"))).hasStatusOk().bodyJson().isLenientlyEqualTo("""
                {"username": "anna", "avatarIcon": "user", "avatarColor": "blue", "admin": false,
                 "accountConsole": "http://keycloak.test/realms/worklane/account/"}""")
                .doesNotHavePath("adminConsole");
    }

    @Test
    void namesTheAdminConsoleForAnAdmin() {
        assertThat(mvc.get().uri("/api/me").with(as(ANNA, "ROLE_admin"))).hasStatusOk().bodyJson().isLenientlyEqualTo("""
                {"admin": true, "adminConsole": "http://keycloak.test/admin/worklane/console/"}""");
    }

    @Test
    void changesTheAvatar() {
        assertThat(send(PUT, "/api/me/avatar", "{\"icon\": \"dog\", \"color\": \"red\"}")).hasStatusOk()
                .bodyJson().isLenientlyEqualTo("{\"avatarIcon\": \"dog\", \"avatarColor\": \"red\"}");

        UsersRecord anna = dsl.fetchSingle(USERS);
        assertThat(anna.getAvatarIcon()).isEqualTo(AvatarIcon.dog);
        assertThat(anna.getUpdatedBy()).isEqualTo(anna.getId());
    }

    @ParameterizedTest
    @ValueSource(strings = {"{\"icon\": \"dragon\", \"color\": \"red\"}", "{\"icon\": \"dog\"}", "{\"icon\": 3, \"color\": \"red\"}"})
    void refusesAnAvatarThatDoesNotExist(String body) {
        assertThat(send(PUT, "/api/me/avatar", body)).hasStatus(400)
                .bodyJson().isLenientlyEqualTo("{\"code\": \"invalid\"}");
    }

}
