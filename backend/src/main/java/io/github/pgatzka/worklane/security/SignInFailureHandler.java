package io.github.pgatzka.worklane.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;

import java.io.IOException;

/**
 * Shows a page instead of starting over, because a sign-in that keeps failing
 * would send the browser back and forth for good.
 */
@Slf4j
class SignInFailureHandler implements AuthenticationFailureHandler {

    static final String PAGE = "/sign-in-failed.html";

    @Override
    public void onAuthenticationFailure(HttpServletRequest request, HttpServletResponse response,
                                        AuthenticationException exception) throws IOException {
        log.warn("A sign-in failed", exception);
        response.sendRedirect(overtakenByAnotherTab(request, exception) ? "/" : PAGE);
    }

    /**
     * The session remembers one sign-in at a time, so one that was started
     * later in another tab replaces it. Starting over succeeds then. Without
     * a session the browser refuses cookies, and it would fail again.
     */
    private static boolean overtakenByAnotherTab(HttpServletRequest request, AuthenticationException exception) {
        return request.isRequestedSessionIdValid()
                && exception instanceof OAuth2AuthenticationException oauth2
                && oauth2.getError().getErrorCode().equals("authorization_request_not_found");
    }

}
