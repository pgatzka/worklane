package io.github.pgatzka.worklane;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;

/** The files it serves are stand-ins from the test resources. */
class FrontendConfigurationTest extends IntegrationTest {

    @Test
    void theStartPageBelongsToTheFrontend() {
        assertThat(mvc.get().uri("/").with(as(ANNA))).hasStatusOk().hasForwardedUrl("index.html");
    }

    @ParameterizedTest
    @ValueSource(strings = {"/projects", "/projects/1/tasks/2", "/apiary"})
    void thePagesBelongToTheFrontend(String path) {
        assertThat(mvc.get().uri(path).with(as(ANNA))).hasStatusOk().hasHeader("Cache-Control", "no-cache")
                .bodyText().contains("the frontend");
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api", "/api/nothing", "/missing.png", "/assets/missing.js"})
    void whatIsNoPageIsNotFound(String path) {
        assertThat(mvc.get().uri(path).with(as(ANNA))).hasStatus(404);
    }

    @Test
    void anAssetNeedsNoSessionAndIsKeptByTheBrowser() {
        assertThat(mvc.get().uri("/assets/a.txt")).hasStatusOk()
                .hasHeader("Cache-Control", "max-age=31536000, immutable");
    }

}
