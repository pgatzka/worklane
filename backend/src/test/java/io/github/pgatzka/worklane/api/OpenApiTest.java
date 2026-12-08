package io.github.pgatzka.worklane.api;

import io.github.pgatzka.worklane.IntegrationTest;
import io.github.pgatzka.worklane.jooq.Worklane;
import org.jooq.EnumType;
import org.junit.jupiter.api.Test;

import java.util.Arrays;

import static org.assertj.core.api.Assertions.assertThat;

class OpenApiTest extends IntegrationTest {

    @Test
    void nothingInTheApiIsAnId() throws Exception {
        String document = mvc.get().uri("/v3/api-docs").with(as(ANNA)).exchange().getResponse().getContentAsString();

        assertThat(document).contains("\"username\":").doesNotContainPattern("\"(id|(?!operation)\\w+Id)\"");
    }

    /** Jackson writes the Java name, so it has to be the value in the database. */
    @Test
    void aValueOfAnEnumHasTheSameNameEverywhere() {
        var values = Worklane.WORKLANE.getTables().stream()
                .flatMap(table -> table.fieldStream())
                .map(field -> field.getType())
                .filter(EnumType.class::isAssignableFrom)
                .flatMap(type -> Arrays.stream(type.getEnumConstants()))
                .toList();

        assertThat(values).isNotEmpty()
                .allSatisfy(value -> assertThat(((EnumType) value).getLiteral()).isEqualTo(((Enum<?>) value).name()));
    }

}
