package io.github.pgatzka.worklane.users.sync;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.client.RestClientException;

@Slf4j
@Configuration(proxyBeanMethods = false)
@EnableScheduling
@ConditionalOnBooleanProperty("worklane.keycloak.sync.enabled")
@RequiredArgsConstructor
class AccountSyncJob {

    private final AccountSync sync;

    @Scheduled(fixedDelayString = "${worklane.keycloak.sync.interval}")
    void run() {
        try {
            sync.run();
        } catch (RestClientException exception) {
            // The next run tries again; until then the accounts stay as they are.
            log.warn("Could not read the accounts from Keycloak: {}", exception.getMessage());
        }
    }

}
