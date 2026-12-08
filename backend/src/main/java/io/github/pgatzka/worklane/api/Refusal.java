package io.github.pgatzka.worklane.api;

import lombok.Getter;

/** Thrown to refuse a request; {@link ErrorHandler} turns it into the answer. */
@Getter
public class Refusal extends RuntimeException {

    private static final long serialVersionUID = 1L;

    private final ErrorCode code;

    public Refusal(ErrorCode code) {
        super(code.getText(), null, false, false);
        this.code = code;
    }

}
