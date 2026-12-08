package io.github.pgatzka.worklane.api;

import io.github.pgatzka.worklane.IntegrationTest;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ApiErrorsTest extends IntegrationTest {

    @Test
    void anUnknownPathHasTheSameShapeOfError() {
        assertThat(mvc.get().uri("/api/nothing").with(as(ANNA))).hasStatus(404)
                .bodyJson().isLenientlyEqualTo("{\"status\": 404, \"code\": \"not_found\"}");
    }

    @Test
    void aMissingSessionHasTheSameShapeOfError() {
        assertThat(mvc.get().uri("/api/me")).hasStatus(401)
                .bodyJson().isLenientlyEqualTo("{\"status\": 401, \"code\": \"not_signed_in\"}");
    }

    @Test
    void aMissingCsrfTokenHasTheSameShapeOfError() {
        assertThat(mvc.put().uri("/api/me").with(as(ANNA))).hasStatus(403)
                .bodyJson().isLenientlyEqualTo("{\"status\": 403, \"code\": \"forbidden\"}");
    }

    @Test
    void theHealthEndpointIsOpen() {
        assertThat(mvc.get().uri("/actuator/health")).hasStatusOk().bodyText().contains("\"status\":\"UP\"");
    }

}
