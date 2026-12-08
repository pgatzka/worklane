package io.github.pgatzka.worklane.api;

import lombok.experimental.UtilityClass;

/** For the compact constructors of the requests. */
@UtilityClass
public class Text {

    /** Trims a text and takes out NUL, which PostgreSQL cannot store; {@code null} stays {@code null}. */
    public static String clean(String text) {
        return text == null ? null : text.replace("\0", "").strip();
    }

}
