package io.github.pgatzka.worklane.security;

import io.github.pgatzka.worklane.users.User;
import io.github.pgatzka.worklane.users.UserService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.springframework.security.core.authority.AuthorityUtils.createAuthorityList;

/**
 * Finds the local row of the signed-in account for the request, and ends the
 * session of an account that was deactivated after it signed in.
 */
@RequiredArgsConstructor
class ActiveAccountFilter extends OncePerRequestFilter {

    static final String ATTRIBUTE = ActiveAccountFilter.class.getName() + ".user";

    private final UserService users;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof OidcUser account) {
            Optional<User> user = users.findActive(UUID.fromString(account.getSubject()));
            if (user.isPresent()) {
                request.setAttribute(ATTRIBUTE, user.get());
            } else {
                endSession(request);
            }
        }
        chain.doFilter(request, response);
    }

    private static void endSession(HttpServletRequest request) {
        var session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(new AnonymousAuthenticationToken(
                "deactivated", "anonymousUser", List.copyOf(createAuthorityList("ROLE_ANONYMOUS"))));
        SecurityContextHolder.setContext(context);
    }

}
