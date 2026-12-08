-- A row means that the user has marked the project as a favorite.
CREATE TABLE worklane.project_favorites
(
    id         BIGINT                   NOT NULL GENERATED ALWAYS AS IDENTITY,
    key        UUID                     NOT NULL DEFAULT uuidv7(),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    created_by BIGINT,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_by BIGINT,
    user_id    BIGINT                   NOT NULL,
    project_id BIGINT                   NOT NULL,
    CONSTRAINT pk_project_favorites__id PRIMARY KEY (id),
    CONSTRAINT uk_project_favorites__key UNIQUE (key),
    CONSTRAINT uk_project_favorites__user_id__project_id UNIQUE (user_id, project_id),
    CONSTRAINT fk_project_favorites__created_by FOREIGN KEY (created_by) REFERENCES worklane.users (id),
    CONSTRAINT fk_project_favorites__updated_by FOREIGN KEY (updated_by) REFERENCES worklane.users (id),
    CONSTRAINT fk_project_favorites__user_id FOREIGN KEY (user_id) REFERENCES worklane.users (id) ON DELETE CASCADE,
    CONSTRAINT fk_project_favorites__project_id FOREIGN KEY (project_id) REFERENCES worklane.projects (id) ON DELETE CASCADE
);

CREATE INDEX ix_project_favorites__project_id ON worklane.project_favorites (project_id);
