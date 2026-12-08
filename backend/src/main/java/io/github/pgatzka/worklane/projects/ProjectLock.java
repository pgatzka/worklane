package io.github.pgatzka.worklane.projects;

import io.github.pgatzka.worklane.api.ErrorCode;
import io.github.pgatzka.worklane.api.Refusal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

/**
 * Locks the row of a project until the transaction ends. Whoever changes
 * something in a project takes the lock first, so that nothing changes
 * between the check of a rule and the write.
 */
@Service
@RequiredArgsConstructor
public class ProjectLock {

    private final ProjectRepository projects;

    /** Refuses a project that does not exist any more. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void lock(long id) {
        if (!projects.lock(id)) {
            throw new Refusal(ErrorCode.NOT_FOUND);
        }
    }

    /** Returns the id of the project; refuses a project that does not exist. */
    @Transactional(propagation = Propagation.MANDATORY)
    public long lock(UUID key) {
        return projects.lock(key).orElseThrow(() -> new Refusal(ErrorCode.NOT_FOUND));
    }

}
