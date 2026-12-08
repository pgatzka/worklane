package io.github.pgatzka.worklane.api;

import io.github.pgatzka.worklane.IntegrationTest;
import org.junit.jupiter.api.Test;

import java.nio.file.Files;
import java.nio.file.Path;

/** Not a test: the Gradle task {@code generateOpenApi} runs it to write the document. */
class OpenApiWriter extends IntegrationTest {

    @Test
    void write() throws Exception {
        Path file = Path.of(System.getProperty("openapi.file"));
        Files.createDirectories(file.getParent());
        Files.writeString(file, mvc.get().uri("/v3/api-docs").with(as(ANNA)).exchange()
                .getResponse().getContentAsString());
    }

}
