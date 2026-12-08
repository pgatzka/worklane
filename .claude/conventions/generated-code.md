# Generated code is not committed

Do not commit code that the build generates from another file in the
repository. The build produces it on every run, and git ignores its
output directory.

This applies to:

- the jOOQ sources, generated from the migrations
- the OpenAPI document, generated from the backend
- the API types and values of the frontend, generated from the
  OpenAPI document

Do not edit a generated file. Change its source and build again.

Not meant are files that a tool writes once and that are then kept in
the repository: `package-lock.json`, the Gradle wrapper and the
export of the Keycloak realm. These are committed.

Why: the migrations and the API of the backend stay the only source,
and a generated file cannot be out of date.
