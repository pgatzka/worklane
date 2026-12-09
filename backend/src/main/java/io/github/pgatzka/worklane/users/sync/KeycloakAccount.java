package io.github.pgatzka.worklane.users.sync;

import java.util.UUID;

/** What Keycloak knows of an account, as far as the app needs it. */
record KeycloakAccount(UUID id, String username, boolean enabled) {
}
