package io.github.pgatzka.worklane.users;

import io.github.pgatzka.worklane.jooq.enums.AvatarIcon;
import io.github.pgatzka.worklane.jooq.enums.Color;

import java.util.UUID;

/** The local row of an account. For use inside the backend only, because it holds the {@code id}. */
public record User(long id, UUID key, String username, AvatarIcon avatarIcon, Color avatarColor) {
}
