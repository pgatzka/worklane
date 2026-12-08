package io.github.pgatzka.worklane.security;

import io.github.pgatzka.worklane.IntegrationTest;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.mock.web.MockHttpSession;

import static io.github.pgatzka.worklane.jooq.tables.UsersTable.USERS;
import static org.assertj.core.api.Assertions.assertThat;

class SecurityTest extends IntegrationTest {

    @Test
    void theApiAnswers401WithoutASession() {
        assertThat(mvc.get().uri("/api/me")).hasStatus(401).doesNotContainHeader("Location");
    }

    @Test
    void aPageSendsTheBrowserToKeycloak() {
        assertThat(mvc.get().uri("/sign-in")).hasStatus(302)
                .headers().hasValue("Location", "/oauth2/authorization/keycloak");
        assertThat(mvc.get().uri("/oauth2/authorization/keycloak").exchange().getResponse().getRedirectedUrl())
                .startsWith("http://keycloak.test/realms/worklane/protocol/openid-connect/auth?")
                .contains("code_challenge_method=S256", "redirect_uri=http://localhost/login/oauth2/code/keycloak");
    }

    @Test
    void theApiIsNotRememberedAsThePageToReturnTo() {
        var session = new MockHttpSession();
        mvc.get().uri("/api/me").session(session).exchange();
        assertThat(session.getAttribute("SPRING_SECURITY_SAVED_REQUEST")).isNull();

        mvc.get().uri("/sign-in?to=/projects").session(session).exchange();
        assertThat(session.getAttribute("SPRING_SECURITY_SAVED_REQUEST")).isNotNull();
    }

    @Test
    void theSignInReturnsToAPageOfTheApp() {
        assertThat(mvc.get().uri("/sign-in").queryParam("to", "/projects/1?a=b").with(as(ANNA)))
                .hasRedirectedUrl("/projects/1?a=b");
        assertThat(mvc.get().uri("/sign-in").with(as(ANNA))).hasRedirectedUrl("/");
    }

    @ParameterizedTest
    @ValueSource(strings = {"https://evil.test", "//evil.test", "/\\evil.test", "/a\\b", "/\t/evil.test", "javascript:1"})
    void theSignInNeverLeadsToAnotherSite(String to) {
        assertThat(mvc.get().uri("/sign-in").queryParam("to", to).with(as(ANNA))).hasRedirectedUrl("/");
    }

    @Test
    void aFailedSignInShowsAPage() {
        assertThat(mvc.get().uri("/login/oauth2/code/keycloak?code=1&state=unknown"))
                .hasRedirectedUrl("/sign-in-failed.html");
        assertThat(mvc.get().uri("/sign-in-failed.html")).hasStatusOk();
    }

    @Test
    void aSignInThatAnotherTabHasOvertakenStartsAgain() {
        assertThat(mvc.get().uri("/login/oauth2/code/keycloak?code=1&state=unknown").with(request -> {
            request.setRequestedSessionIdValid(true);
            return request;
        }))
                .hasRedirectedUrl("/");
    }

    @Test
    void aWriteNeedsTheCsrfTokenOfTheCookie() {
        assertThat(mvc.put().uri("/api/me").with(as(ANNA))).hasStatus(403);
        assertThat(mvc.post().uri("/sign-out")).hasRedirectedUrl("/");
        assertThat(mvc.get().uri("/api/me")).cookies().containsCookie("XSRF-TOKEN").isHttpOnly("XSRF-TOKEN", false);
    }

    @Test
    void theCsrfCookieIsSecureOverHttps() {
        assertThat(mvc.get().uri("https://localhost/api/me")).cookies().isSecure("XSRF-TOKEN", true);
        assertThat(mvc.get().uri("/api/me")).cookies().isSecure("XSRF-TOKEN", false);
    }

    @Test
    void signOutEndsBothSessions() {
        var session = new MockHttpSession();
        assertThat(mvc.get().uri("/api/me").session(session).with(as(ANNA))).hasStatusOk();

        var response = mvc.post().uri("/sign-out").session(session).with(as(ANNA))
                .cookie(new Cookie("XSRF-TOKEN", "t")).param("_csrf", "t").exchange();

        assertThat(response.getResponse().getRedirectedUrl())
                .startsWith("http://keycloak.test/realms/worklane/protocol/openid-connect/logout?")
                .contains("post_logout_redirect_uri=http%3A%2F%2Flocalhost%2F", "id_token_hint=");
        assertThat(session.isInvalid()).isTrue();
    }

    @Test
    void signOutWorksWithoutASession() {
        assertThat(mvc.post().uri("/sign-out").cookie(new Cookie("XSRF-TOKEN", "t")).param("_csrf", "t")
                .exchange().getResponse().getRedirectedUrl())
                .startsWith("http://keycloak.test/realms/worklane/protocol/openid-connect/logout?client_id=worklane")
                .doesNotContain("id_token_hint");
    }

    @Test
    void aDeactivatedAccountLosesItsSession() {
        var session = new MockHttpSession();
        dsl.update(USERS).set(USERS.ACTIVE, false).execute();

        assertThat(mvc.get().uri("/api/me").session(session).with(as(ANNA))).hasStatus(401);
        assertThat(session.isInvalid()).isTrue();
    }

}
