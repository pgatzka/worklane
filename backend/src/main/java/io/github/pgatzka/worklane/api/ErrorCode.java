package io.github.pgatzka.worklane.api;

import com.fasterxml.jackson.annotation.JsonValue;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

import java.util.Locale;

/** Every reason the API gives for not doing what it was asked to. */
@Getter
@RequiredArgsConstructor
public enum ErrorCode {

    INVALID(HttpStatus.BAD_REQUEST, "The request is not valid."),
    NOT_SIGNED_IN(HttpStatus.UNAUTHORIZED, "Sign in first."),
    FORBIDDEN(HttpStatus.FORBIDDEN, "This is not allowed."),
    NOT_FOUND(HttpStatus.NOT_FOUND, "There is nothing here."),
    CODE_TAKEN(HttpStatus.CONFLICT, "Another project has this code."),
    NAME_TAKEN(HttpStatus.CONFLICT, "This name is taken."),
    LAST_OPEN(HttpStatus.CONFLICT, "A project needs at least one open state."),
    LAST_DONE(HttpStatus.CONFLICT, "A project needs at least one done state."),
    ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong on the server.");

    private final HttpStatus status;

    private final String text;

    @JsonValue
    @Override
    public String toString() {
        return name().toLowerCase(Locale.ROOT);
    }

    /** The code of an error that Spring reports by its status only. */
    static ErrorCode of(int status) {
        return switch (status) {
            case 401 -> NOT_SIGNED_IN;
            case 403 -> FORBIDDEN;
            case 404 -> NOT_FOUND;
            default -> status < 500 ? INVALID : ERROR;
        };
    }

}
