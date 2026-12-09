package io.github.pgatzka.worklane.users;

import io.github.pgatzka.worklane.jooq.enums.AvatarIcon;
import io.github.pgatzka.worklane.jooq.enums.Color;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository users;

    /** Creates or refreshes the local row of an account that has just signed in. */
    @Transactional
    public void signedIn(UUID keycloakId, String username) {
        refresh(keycloakId, username, true);
    }

    /** Brings the local row of an account in line with Keycloak. */
    @Transactional
    public void refresh(UUID keycloakId, String username, boolean active) {
        if (!users.isCurrent(keycloakId, username, active)) {
            users.save(keycloakId, username, active, null);
        }
    }

    /** For an account that Keycloak does not have any more; its tasks keep the row. */
    @Transactional
    public void deactivate(UUID keycloakId) {
        users.deactivate(keycloakId, null);
    }

    public Set<UUID> activeKeycloakIds() {
        return users.activeKeycloakIds();
    }

    public Optional<User> findActive(UUID keycloakId) {
        return users.findActive(keycloakId);
    }

    List<Account> list() {
        return users.list();
    }

    @Transactional
    public User changeAvatar(User user, AvatarIcon icon, Color color) {
        users.changeAvatar(user.id(), icon, color, user.id());
        return new User(user.id(), user.key(), user.username(), icon, color);
    }

}
