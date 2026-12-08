-- Runs once, when the development database is created.
CREATE ROLE worklane LOGIN PASSWORD 'worklane';
CREATE ROLE keycloak LOGIN PASSWORD 'keycloak';

CREATE SCHEMA worklane AUTHORIZATION worklane;
CREATE SCHEMA keycloak AUTHORIZATION keycloak;
