package io.github.pgatzka.worklane.users;

import io.github.pgatzka.worklane.jooq.enums.AvatarIcon;
import io.github.pgatzka.worklane.jooq.enums.Color;
import lombok.RequiredArgsConstructor;
import org.jooq.DSLContext;
import org.jooq.Records;
import org.springframework.stereotype.Repository;

import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static io.github.pgatzka.worklane.jooq.tables.UsersTable.USERS;
import static org.jooq.impl.DSL.lower;

@Repository
@RequiredArgsConstructor
class UserRepository {

    private final DSLContext dsl;

    Optional<User> findActive(UUID keycloakId) {
        return dsl.select(USERS.ID, USERS.KEY, USERS.USERNAME, USERS.AVATAR_ICON, USERS.AVATAR_COLOR)
                .from(USERS)
                .where(USERS.KEYCLOAK_ID.eq(keycloakId), USERS.ACTIVE.isTrue())
                .fetchOptional(Records.mapping(User::new));
    }

    /** Every account by name. */
    List<Account> list() {
        return dsl.select(USERS.KEY, USERS.USERNAME, USERS.AVATAR_ICON, USERS.AVATAR_COLOR, USERS.ACTIVE)
                .from(USERS)
                .orderBy(lower(USERS.USERNAME))
                .fetch(Records.mapping(Account::new));
    }

    void save(UUID keycloakId, String username, boolean active, Long actorId) {
        dsl.insertInto(USERS)
                .set(USERS.KEYCLOAK_ID, keycloakId)
                .set(USERS.USERNAME, username)
                .set(USERS.ACTIVE, active)
                .set(USERS.CREATED_BY, actorId)
                .set(USERS.UPDATED_BY, actorId)
                .onConflict(USERS.KEYCLOAK_ID)
                .doUpdate()
                .set(USERS.USERNAME, username)
                .set(USERS.ACTIVE, active)
                .set(USERS.UPDATED_BY, actorId)
                .execute();
    }

    Set<UUID> activeKeycloakIds() {
        return new HashSet<>(dsl.select(USERS.KEYCLOAK_ID).from(USERS).where(USERS.ACTIVE.isTrue())
                .fetch(USERS.KEYCLOAK_ID));
    }

    /** Whether the row of an account exists with exactly this content. */
    boolean isCurrent(UUID keycloakId, String username, boolean active) {
        return dsl.fetchExists(USERS, USERS.KEYCLOAK_ID.eq(keycloakId), USERS.USERNAME.eq(username),
                USERS.ACTIVE.eq(active));
    }

    void deactivate(UUID keycloakId, Long actorId) {
        dsl.update(USERS)
                .set(USERS.ACTIVE, false)
                .set(USERS.UPDATED_BY, actorId)
                .where(USERS.KEYCLOAK_ID.eq(keycloakId))
                .execute();
    }

    void changeAvatar(long id, AvatarIcon icon, Color color, Long actorId) {
        dsl.update(USERS)
                .set(USERS.AVATAR_ICON, icon)
                .set(USERS.AVATAR_COLOR, color)
                .set(USERS.UPDATED_BY, actorId)
                .where(USERS.ID.eq(id))
                .execute();
    }

}
