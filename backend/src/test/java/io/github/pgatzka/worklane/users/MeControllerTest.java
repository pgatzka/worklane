package io.github.pgatzka.worklane.users;

import io.github.pgatzka.worklane.IntegrationTest;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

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

}
