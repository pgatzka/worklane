package io.github.pgatzka.worklane.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ErrorHandlerTest {

    private final MockMvcTester mvc = MockMvcTester.of(List.of(new Failing()),
            builder -> builder.setControllerAdvice(new ErrorHandler()).build());

    @Test
    void aRefusalHasItsStatusAndCode() {
        assertThat(mvc.get().uri("/refused")).hasStatus(404).hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson().isLenientlyEqualTo("""
                        {"status": 404, "title": "Not Found", "detail": "There is nothing here.", "code": "not_found"}""");
    }

    @Test
    void aValidationErrorNamesTheField() {
        assertThat(mvc.post().uri("/validated").contentType(MediaType.APPLICATION_JSON).content("{\"name\": \" \"}"))
                .hasStatus(400).bodyJson().isLenientlyEqualTo("""
                        {"status": 400, "detail": "name must not be blank", "code": "invalid"}""");
    }

    @Test
    void aBodyThatCannotBeReadIsInvalid() {
        assertThat(mvc.post().uri("/validated").contentType(MediaType.APPLICATION_JSON).content("{"))
                .hasStatus(400).bodyJson().isLenientlyEqualTo("{\"code\": \"invalid\"}");
    }

    @Test
    void aServerErrorKeepsItsMessageToItself() {
        assertThat(mvc.get().uri("/broken")).hasStatus(500).bodyText()
                .contains("\"code\":\"error\"").doesNotContain("secret");
    }

    record Named(@NotBlank String name) {
    }

    @RestController
    static class Failing {

        @GetMapping("/refused")
        void refuse() {
            throw new Refusal(ErrorCode.NOT_FOUND);
        }

        @GetMapping("/broken")
        void fail() {
            throw new IllegalStateException("secret");
        }

        @PostMapping("/validated")
        void validate(@Valid @RequestBody Named body) {
        }

    }

}
