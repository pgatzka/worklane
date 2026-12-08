package io.github.pgatzka.worklane.buildlogic

import org.jooq.codegen.DefaultGeneratorStrategy
import org.jooq.codegen.GeneratorStrategy
import org.jooq.meta.Definition
import org.jooq.meta.TableDefinition

class WorklaneStrategy : DefaultGeneratorStrategy() {

    override fun getJavaClassName(definition: Definition?, mode: GeneratorStrategy.Mode?): String? {
        var name = super.getJavaClassName(definition, mode)
        if (mode == GeneratorStrategy.Mode.DEFAULT && definition is TableDefinition) {
            name += "Table"
        }
        return name
    }

}
