package io.github.pgatzka.worklane.users;

import io.github.pgatzka.worklane.jooq.enums.AvatarIcon;
import io.github.pgatzka.worklane.jooq.enums.Color;
import jakarta.validation.constraints.NotNull;

record AvatarRequest(@NotNull AvatarIcon icon, @NotNull Color color) {
}
