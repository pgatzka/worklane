package io.github.pgatzka.worklane;

import lombok.RequiredArgsConstructor;
import org.jooq.DSLContext;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.function.Supplier;

import static io.github.pgatzka.worklane.jooq.tables.ProjectsTable.PROJECTS;

/**
 * Lets requests meet at the lock of the projects. It holds the lock until
 * every request waits for it. A request that checks a rule before it has the
 * lock, or that does not take it, always fails the test.
 */
@TestComponent
@RequiredArgsConstructor
public class Collision {

    private final DSLContext dsl;

    private final TransactionTemplate transaction;

    /** Returns the statuses of the answers, sorted. */
    @SafeVarargs
    public final List<Integer> statuses(Supplier<MvcTestResult>... requests) {
        List<CompletableFuture<MvcTestResult>> answers = transaction.execute(status -> {
            dsl.selectFrom(PROJECTS).forUpdate().fetch();
            var started = Arrays.stream(requests).map(CompletableFuture::supplyAsync).toList();
            Instant end = Instant.now().plus(Duration.ofSeconds(5));
            while (waiting() < requests.length) {
                if (Instant.now().isAfter(end) || started.stream().anyMatch(CompletableFuture::isDone)) {
                    throw new AssertionError("A request did not wait for the lock of the project");
                }
            }
            return started;
        });
        return answers.stream().map(answer -> answer.join().getResponse().getStatus()).sorted().toList();
    }

    private int waiting() {
        return dsl.fetchSingle("SELECT COUNT(*) FROM pg_stat_activity WHERE wait_event_type = 'Lock'")
                .get(0, int.class);
    }

}
