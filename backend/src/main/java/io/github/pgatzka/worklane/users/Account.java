package io.github.pgatzka.worklane.users;

import io.github.pgatzka.worklane.jooq.enums.AvatarIcon;
import io.github.pgatzka.worklane.jooq.enums.Color;

import java.util.UUID;

/**
 * An account as the others see it.
 *
 * @param active whether it can sign in and get tasks
 */
public record Account(UUID key, String username, AvatarIcon avatarIcon, Color avatarColor, boolean active) {
}
