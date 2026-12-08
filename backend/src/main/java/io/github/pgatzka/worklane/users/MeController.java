package io.github.pgatzka.worklane.users;

import io.github.pgatzka.worklane.security.CurrentUser;
import io.github.pgatzka.worklane.security.KeycloakProperties;
import io.swagger.v3.oas.annotations.Parameter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/me")
@RequiredArgsConstructor
class MeController {

    private final UserService users;

    private final KeycloakProperties keycloak;

    @GetMapping
    Me me(@CurrentUser User user, @Parameter(hidden = true) HttpServletRequest request) {
        return answer(user, request);
    }

    @PutMapping("/avatar")
    Me changeAvatar(@CurrentUser User user, @Valid @RequestBody AvatarRequest avatar,
                    @Parameter(hidden = true) HttpServletRequest request) {
        return answer(users.changeAvatar(user, avatar.icon(), avatar.color()), request);
    }

    private Me answer(User user, HttpServletRequest request) {
        boolean admin = request.isUserInRole("admin");
        return new Me(user.key(), user.username(), user.avatarIcon(), user.avatarColor(), admin,
                keycloak.accountConsole(), admin ? keycloak.adminConsole() : null);
    }

}
