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

    public static final int DESCRIPTION = 5000;

}
