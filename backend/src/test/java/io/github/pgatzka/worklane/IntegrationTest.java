package io.github.pgatzka.worklane;

import org.jooq.DSLContext;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

/**
 * Base of every test that needs the application. All of them share one
 * application and one database, which is emptied before each test.
 */
@SpringBootTest
@Import(TestDatabase.class)
public abstract class IntegrationTest {

    @Autowired
    protected DSLContext dsl;

    @BeforeEach
    void emptyDatabase() {
        // Every table refers to users through its audit columns.
        dsl.execute("TRUNCATE worklane.users CASCADE");
    }

}
