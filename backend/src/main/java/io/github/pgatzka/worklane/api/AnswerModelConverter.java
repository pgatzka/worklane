package io.github.pgatzka.worklane.api;

import tools.jackson.databind.JavaType;
import io.swagger.v3.core.converter.AnnotatedType;
import io.swagger.v3.core.converter.ModelConverter;
import io.swagger.v3.core.converter.ModelConverterContext;
import io.swagger.v3.core.util.Json31;
import io.swagger.v3.oas.models.media.Schema;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;

import java.lang.reflect.RecordComponent;
import java.util.Arrays;
import java.util.Iterator;

/**
 * Marks every property of an answer as required unless it is
 * {@link Nullable}; Jackson leaves those out when they are null. What a
 * request needs comes from its validation; the name of its record ends in
 * "Request".
 */
@Component
class AnswerModelConverter implements ModelConverter {

    @Override
    public Schema<?> resolve(AnnotatedType type, ModelConverterContext context, Iterator<ModelConverter> chain) {
        if (!chain.hasNext()) {
            return null;
        }
        Schema<?> resolved = chain.next().resolve(type, context, chain);
        JavaType javaType = Json31.mapper().constructType(type.getType());
        if (javaType != null && javaType.getRawClass().isRecord()) {
            Class<?> record = javaType.getRawClass();
            Schema<?> model = context.getDefinedModels().get(record.getSimpleName());
            if (model != null && !record.getSimpleName().endsWith("Request")) {
                model.setRequired(Arrays.stream(record.getRecordComponents())
                        .filter(component -> !component.getAnnotatedType().isAnnotationPresent(Nullable.class))
                        .map(RecordComponent::getName)
                        .sorted()
                        .toList());
            }
        }
        return resolved;
    }

}
