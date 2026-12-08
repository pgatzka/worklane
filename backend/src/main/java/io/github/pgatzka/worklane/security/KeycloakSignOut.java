package io.github.pgatzka.worklane.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.web.authentication.logout.LogoutSuccessHandler;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.IOException;

/**
 * Sends the browser to Keycloak to end the session there as well. Without a
 * live session here there is no token to prove who asks, and Keycloak asks
 * the user to confirm.
 */
@RequiredArgsConstructor
class KeycloakSignOut implements LogoutSuccessHandler {

    private final KeycloakProperties keycloak;

    @Override
    public void onLogoutSuccess(HttpServletRequest request, HttpServletResponse response,
                                Authentication authentication) throws IOException {
        String home = ServletUriComponentsBuilder.fromContextPath(request).path("/").toUriString();
        var uri = UriComponentsBuilder.fromUriString(keycloak.endpoint("logout"))
                .queryParam("client_id", "{client}")
                .queryParam("post_logout_redirect_uri", "{home}");
        if (authentication != null && authentication.getPrincipal() instanceof OidcUser account) {
            uri.queryParam("id_token_hint", account.getIdToken().getTokenValue());
        }
        response.sendRedirect(uri.encode().buildAndExpand(keycloak.clientId(), home).toUriString());
    }

}
