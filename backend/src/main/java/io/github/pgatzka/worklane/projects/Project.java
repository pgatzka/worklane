package io.github.pgatzka.worklane.projects;

import java.util.UUID;

/**
 * A project as one account sees it.
 *
 * @param code short code that stands for the project, such as WEB
 * @param favorite whether the account has marked it
 */
record Project(UUID key, String code, String name, String description, boolean favorite) {
}
