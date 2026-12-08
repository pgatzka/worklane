-- The accounts live in Keycloak; a row is the local copy that the other
-- tables refer to. The username is not unique: Keycloak can give the name
-- of a deleted account to a new one.
CREATE TABLE worklane.users
(
    id           BIGINT                   NOT NULL GENERATED ALWAYS AS IDENTITY,
    key          UUID                     NOT NULL DEFAULT uuidv7(),
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    created_by   BIGINT,
    updated_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_by   BIGINT,
    keycloak_id  UUID                     NOT NULL,
    username     VARCHAR(255)             NOT NULL,
    active       BOOLEAN                  NOT NULL DEFAULT TRUE,
    avatar_icon  worklane.avatar_icon     NOT NULL DEFAULT 'user',
    avatar_color worklane.color           NOT NULL DEFAULT 'blue',
    CONSTRAINT pk_users__id PRIMARY KEY (id),
    CONSTRAINT uk_users__key UNIQUE (key),
    CONSTRAINT uk_users__keycloak_id UNIQUE (keycloak_id),
    CONSTRAINT fk_users__created_by FOREIGN KEY (created_by) REFERENCES worklane.users (id),
    CONSTRAINT fk_users__updated_by FOREIGN KEY (updated_by) REFERENCES worklane.users (id),
    CONSTRAINT ck_users__username CHECK (username <> '')
);
