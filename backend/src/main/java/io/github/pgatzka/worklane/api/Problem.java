package io.github.pgatzka.worklane.api;

/** Describes the body of every error in the OpenAPI document: problem details (RFC 9457) with a code. */
record Problem(String title, int status, String detail, ErrorCode code) {
}
