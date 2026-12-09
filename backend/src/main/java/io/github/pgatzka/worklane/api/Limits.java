package io.github.pgatzka.worklane.api;

import lombok.experimental.UtilityClass;

/**
 * How long a text in a request can be. The check constraints of the tables
 * have the same limits, and the frontend reads them from the OpenAPI
 * document.
 */
@UtilityClass
public class Limits {

    public static final int PROJECT_CODE = 5;

    public static final int PROJECT_NAME = 100;

    public static final int TASK_STATE_NAME = 50;

    public static final int TASK_TYPE_NAME = 50;

    public static final int TASK_TITLE = 200;

    public static final int DESCRIPTION = 5000;

    /** For what a task state, a task type or a transition is for. */
    public static final int NOTE = 500;

}
