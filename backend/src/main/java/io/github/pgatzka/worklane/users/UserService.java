package io.github.pgatzka.worklane.users;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository users;

    /** Creates or refreshes the local row of an account that has just signed in. */
    @Transactional
    public void signedIn(UUID keycloakId, String username) {
        users.save(keycloakId, username, true, null);
    }

    public Optional<User> findActive(UUID keycloakId) {
        return users.findActive(keycloakId);
    }

}
