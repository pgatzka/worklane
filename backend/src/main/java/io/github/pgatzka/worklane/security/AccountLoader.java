package io.github.pgatzka.worklane.security;

import io.github.pgatzka.worklane.users.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserRequest;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserService;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.security.oauth2.core.oidc.user.DefaultOidcUser;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;

import java.util.List;
import java.util.UUID;

/** Turns the ID token of a sign-in into the account and keeps its local row up to date. */
@RequiredArgsConstructor
class AccountLoader implements OAuth2UserService<OidcUserRequest, OidcUser> {

    private final UserService users;

    @Override
    public OidcUser loadUser(OidcUserRequest request) {
        OidcIdToken token = request.getIdToken();
        users.signedIn(UUID.fromString(token.getSubject()), token.getPreferredUsername());
        return new DefaultOidcUser(authorities(token), token);
    }

    private static List<GrantedAuthority> authorities(OidcIdToken token) {
        List<String> roles = token.getClaimAsStringList("roles");
        return roles == null ? List.of() : roles.stream()
                .<GrantedAuthority>map(role -> new SimpleGrantedAuthority("ROLE_" + role))
                .toList();
    }

}
