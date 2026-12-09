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
    LAST_TYPE(HttpStatus.CONFLICT, "A project needs at least one task type."),
    IS_START(HttpStatus.CONFLICT, "New tasks of a type start in this state."),
    NEEDED_BY_WORKFLOW(HttpStatus.CONFLICT, "A workflow could not reach a done state any more."),
    UNKNOWN_STATE(HttpStatus.BAD_REQUEST, "The project has no such task state."),
    INVALID_START(HttpStatus.BAD_REQUEST, "The start state must be an open state of the workflow."),
    NO_DONE(HttpStatus.BAD_REQUEST, "A workflow needs at least one done state."),
    UNREACHABLE_DONE(HttpStatus.BAD_REQUEST, "The transitions must lead from the start state to a done state."),
    INVALID_TRANSITION(HttpStatus.BAD_REQUEST, "A transition joins two different states of the workflow, once."),
    HAS_TASKS(HttpStatus.CONFLICT, "The project has tasks."),
    IN_USE(HttpStatus.CONFLICT, "Tasks use it."),
    STATE_IN_USE(HttpStatus.CONFLICT, "Tasks of this type are in a state that the workflow would lose."),
    NOT_ALLOWED(HttpStatus.CONFLICT, "The workflow of the task type does not allow this move."),
    UNKNOWN_TYPE(HttpStatus.BAD_REQUEST, "The project has no such task type."),
    UNKNOWN_ASSIGNEE(HttpStatus.BAD_REQUEST, "There is no such active account."),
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
