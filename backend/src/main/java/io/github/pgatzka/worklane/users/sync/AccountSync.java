package io.github.pgatzka.worklane.users.sync;

import io.github.pgatzka.worklane.users.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Brings the local rows in line with the accounts in Keycloak. A new account
 * can get tasks before it has signed in, and one that was deactivated or
 * deleted loses its session and gets no new tasks.
 */
@Service
@RequiredArgsConstructor
class AccountSync {

    private final KeycloakAccounts keycloak;

    private final UserService users;

    void run() {
        // Read first: whoever signs in for the first time from now on can be
        // missing in the list without being deleted.
        Set<UUID> missing = users.activeKeycloakIds();
        List<KeycloakAccount> accounts = keycloak.list();
        accounts.forEach(account -> users.refresh(account.id(), account.username(), account.enabled()));
        missing.removeAll(accounts.stream().map(KeycloakAccount::id).collect(Collectors.toSet()));
        missing.forEach(users::deactivate);
    }

}
