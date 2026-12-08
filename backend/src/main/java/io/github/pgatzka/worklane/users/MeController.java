package io.github.pgatzka.worklane.users;

import io.github.pgatzka.worklane.security.CurrentUser;
import io.github.pgatzka.worklane.security.KeycloakProperties;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/me")
@RequiredArgsConstructor
class MeController {

    private final KeycloakProperties keycloak;

    @GetMapping
    Me me(@CurrentUser User user, HttpServletRequest request) {
        boolean admin = request.isUserInRole("admin");
        return new Me(user.key(), user.username(), user.avatarIcon(), user.avatarColor(), admin,
                keycloak.accountConsole(), admin ? keycloak.adminConsole() : null);
    }

}
