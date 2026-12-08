package io.github.pgatzka.worklane.users;

import io.github.pgatzka.worklane.jooq.enums.AvatarIcon;
import io.github.pgatzka.worklane.jooq.enums.Color;

import org.jspecify.annotations.Nullable;

import java.util.UUID;

/**
 * The signed-in account.
 *
 * @param adminConsole missing for an account that is not an admin
 */
record Me(UUID key, String username, AvatarIcon avatarIcon, Color avatarColor, boolean admin,
          String accountConsole, @Nullable String adminConsole) {
}
