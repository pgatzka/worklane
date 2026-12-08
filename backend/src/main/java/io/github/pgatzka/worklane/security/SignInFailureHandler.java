package io.github.pgatzka.worklane.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;

import java.io.IOException;

/**
 * Shows a page instead of starting over, because a sign-in that keeps failing
 * would send the browser back and forth for good.
 */
@Slf4j
class SignInFailureHandler implements AuthenticationFailureHandler {

    static final String PAGE = "/sign-in-failed.html";

    private final SecurityContextRepository sessions = new HttpSessionSecurityContextRepository();

    @Override
    public void onAuthenticationFailure(HttpServletRequest request, HttpServletResponse response,
                                        AuthenticationException exception) throws IOException {
        log.warn("A sign-in failed", exception);
        // Another tab has finished the sign-in in the meantime.
        boolean signedIn = sessions.containsContext(request);
        response.sendRedirect(signedIn ? "/" : PAGE);
    }

}
