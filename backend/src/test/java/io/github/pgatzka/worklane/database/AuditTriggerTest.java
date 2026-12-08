package io.github.pgatzka.worklane.database;

import io.github.pgatzka.worklane.IntegrationTest;
import io.github.pgatzka.worklane.jooq.tables.records.UsersRecord;
import org.jooq.Record;
import org.junit.jupiter.api.Test;

import java.time.OffsetDateTime;
import java.util.UUID;

import static io.github.pgatzka.worklane.jooq.tables.UsersTable.USERS;
import static org.assertj.core.api.Assertions.assertThat;

class AuditTriggerTest extends IntegrationTest {

    private static final OffsetDateTime LONG_AGO = OffsetDateTime.parse("2000-01-01T00:00:00Z");

    @Test
    void aChangeGetsTheTimeOfTheDatabase() {
        UsersRecord user = insertUser();

        dsl.update(USERS).set(USERS.USERNAME, "new").set(USERS.UPDATED_BY, user.getId())
                .set(USERS.UPDATED_AT, LONG_AGO).execute();

        UsersRecord changed = dsl.fetchSingle(USERS);
        assertThat(changed.getUpdatedAt()).isAfter(user.getUpdatedAt());
        assertThat(changed.getUpdatedBy()).isEqualTo(user.getId());
    }

    @Test
    void anUpdateThatChangesNothingLeavesNoTrace() {
        UsersRecord user = insertUser();

        dsl.update(USERS).set(USERS.USERNAME, user.getUsername()).set(USERS.UPDATED_BY, user.getId()).execute();

        UsersRecord same = dsl.fetchSingle(USERS);
        assertThat(same.getUpdatedAt()).isEqualTo(user.getUpdatedAt());
        assertThat(same.getUpdatedBy()).isNull();
    }

    @Test
    void aColumnNamedByTheTriggerDoesNotCountAsAChange() {
        dsl.connection(connection -> {
            var session = org.jooq.impl.DSL.using(connection, org.jooq.SQLDialect.POSTGRES);
            session.execute("""
                    CREATE TEMPORARY TABLE counted (name TEXT, counter INT, updated_at TIMESTAMPTZ, updated_by BIGINT)""");
            session.execute("""
                    CREATE TRIGGER set_audit_columns BEFORE UPDATE ON counted
                    FOR EACH ROW EXECUTE FUNCTION worklane.set_audit_columns('counter')""");
            session.execute("INSERT INTO counted VALUES ('a', 0, '2000-01-01Z', 1)");

            session.execute("UPDATE counted SET counter = 1, updated_by = 2");
            Record counted = session.fetchSingle("SELECT * FROM counted");
            assertThat(counted.get("counter")).isEqualTo(1);
            assertThat(counted.get("updated_by")).isEqualTo(1L);

            session.execute("UPDATE counted SET name = 'b', updated_by = 2");
            assertThat(session.fetchSingle("SELECT * FROM counted").get("updated_by")).isEqualTo(2L);
            session.execute("DROP TABLE counted");
        });
    }

    private UsersRecord insertUser() {
        return dsl.insertInto(USERS).set(USERS.KEYCLOAK_ID, UUID.randomUUID()).set(USERS.USERNAME, "anna")
                .returning().fetchSingle();
    }

}
