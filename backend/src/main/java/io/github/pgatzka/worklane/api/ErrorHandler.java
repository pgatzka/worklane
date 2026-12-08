package io.github.pgatzka.worklane.api;

import lombok.extern.slf4j.Slf4j;
import org.postgresql.util.PSQLException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

import java.util.stream.Collectors;

/** Gives every error the shape of {@link Problem}. */
@Slf4j
@RestControllerAdvice
class ErrorHandler extends ResponseEntityExceptionHandler {

    @ExceptionHandler
    ResponseEntity<Object> refused(Refusal refusal) {
        return answer(refusal.getCode());
    }

    /** The unique indexes decide what is taken, so that two requests at the same time cannot both pass. */
    @ExceptionHandler
    ResponseEntity<Object> taken(DuplicateKeyException exception) {
        String constraint = exception.getMostSpecificCause() instanceof PSQLException cause
                && cause.getServerErrorMessage() != null ? cause.getServerErrorMessage().getConstraint() : null;
        if ("uk_projects__code".equals(constraint)) {
            return answer(ErrorCode.CODE_TAKEN);
        }
        if (constraint != null && constraint.endsWith("__name")) {
            return answer(ErrorCode.NAME_TAKEN);
        }
        return failed(exception);
    }

    /** The message could be one of the database, so it goes to the log only. */
    @ExceptionHandler
    ResponseEntity<Object> failed(Exception exception) {
        log.error("A request failed", exception);
        return answer(ErrorCode.ERROR);
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException exception, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        exception.getBody().setDetail(exception.getFieldErrors().stream()
                .map(error -> error.getField() + " " + error.getDefaultMessage())
                .sorted()
                .collect(Collectors.joining(", ")));
        return super.handleMethodArgumentNotValid(exception, headers, status, request);
    }

    @Override
    protected ResponseEntity<Object> createResponseEntity(
            Object body, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        if (body instanceof ProblemDetail problem) {
            problem.setProperty("code", ErrorCode.of(status.value()));
        }
        return super.createResponseEntity(body, headers, status, request);
    }

    private static ResponseEntity<Object> answer(ErrorCode code) {
        var problem = ProblemDetail.forStatusAndDetail(code.getStatus(), code.getText());
        problem.setProperty("code", code);
        return ResponseEntity.of(problem).build();
    }

}
