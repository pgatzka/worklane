package io.github.pgatzka.worklane.security;

import io.github.pgatzka.worklane.IntegrationTest;
import io.github.pgatzka.worklane.jooq.tables.records.UsersRecord;
import io.github.pgatzka.worklane.users.UserService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserRequest;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.core.OAuth2AccessToken;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static io.github.pgatzka.worklane.jooq.tables.UsersTable.USERS;
import static org.assertj.core.api.Assertions.assertThat;

class AccountLoaderTest extends IntegrationTest {

    private static final UUID BEN = UUID.randomUUID();

    @Autowired
    private UserService users;

    @Autowired
    private ClientRegistrationRepository registrations;

    @Test
    void theFirstSignInCreatesTheRow() {
        signIn("ben", List.of("user"));

        UsersRecord ben = row();
        assertThat(ben.getUsername()).isEqualTo("ben");
        assertThat(ben.getActive()).isTrue();
        assertThat(ben.getCreatedBy()).isNull();
    }

    @Test
    void theNextSignInRefreshesTheRow() {
        signIn("ben", List.of());
        UsersRecord before = row();
        dsl.update(USERS).set(USERS.ACTIVE, false).execute();

        signIn("benjamin", List.of());

        UsersRecord after = row();
        assertThat(after.getId()).isEqualTo(before.getId());
        assertThat(after.getUsername()).isEqualTo("benjamin");
        assertThat(after.getActive()).isTrue();
    }

    @Test
    void aSignInWithoutNewsLeavesNoTrace() {
        signIn("ben", List.of());
        UsersRecord before = row();

        signIn("ben", List.of());

        assertThat(row().getUpdatedAt()).isEqualTo(before.getUpdatedAt());
    }

    @Test
    void theRolesOfTheTokenBecomeAuthorities() {
        assertThat(signIn("ben", List.of("admin", "user")).getAuthorities())
                .extracting(GrantedAuthority::getAuthority).containsExactlyInAnyOrder("ROLE_admin", "ROLE_user");
        assertThat(signIn("ben", null).getAuthorities()).isEmpty();
    }

    private UsersRecord row() {
        return dsl.fetchSingle(USERS, USERS.KEYCLOAK_ID.eq(BEN));
    }

    private OidcUser signIn(String username, List<String> roles) {
        Instant now = Instant.now();
        var token = OidcIdToken.withTokenValue("id").subject(BEN.toString()).issuedAt(now).expiresAt(now.plusSeconds(60))
                .claim("preferred_username", username);
        if (roles != null) {
            token.claim("roles", roles);
        }
        var access = new OAuth2AccessToken(OAuth2AccessToken.TokenType.BEARER, "access", now, now.plusSeconds(60));
        return new AccountLoader(users).loadUser(
                new OidcUserRequest(registrations.findByRegistrationId("keycloak"), access, token.build()));
    }

}
