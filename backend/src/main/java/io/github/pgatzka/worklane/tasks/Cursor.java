package io.github.pgatzka.worklane.tasks;

import io.github.pgatzka.worklane.api.ErrorCode;
import io.github.pgatzka.worklane.api.Refusal;

import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.Base64;
import java.util.UUID;

/**
 * Where a part of a list ended. It holds the place and not a page number, so
 * that a task that comes or goes in between moves nothing.
 */
record Cursor(OffsetDateTime createdAt, UUID key) {

    static Cursor parse(String text) {
        try {
            String[] parts = new String(Base64.getUrlDecoder().decode(text), StandardCharsets.UTF_8).split(" ");
            if (parts.length == 2) {
                return new Cursor(OffsetDateTime.parse(parts[0]), UUID.fromString(parts[1]));
            }
        } catch (IllegalArgumentException | DateTimeParseException exception) {
            // Refused below.
        }
        throw new Refusal(ErrorCode.INVALID);
    }

    @Override
    public String toString() {
        return Base64.getUrlEncoder().withoutPadding()
                .encodeToString((createdAt + " " + key).getBytes(StandardCharsets.UTF_8));
    }

}
