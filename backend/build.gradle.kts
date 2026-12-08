import io.github.pgatzka.worklane.buildlogic.service.DatabaseService
import io.github.pgatzka.worklane.buildlogic.task.GenerateJooqTask

plugins {
    id("worklane.java")
    alias(libs.plugins.org.springframework.boot)
    alias(libs.plugins.io.spring.dependency.management)
}

gradle.sharedServices.registerIfAbsent("databaseService", DatabaseService::class.java)

val generateJooqTask = tasks.register<GenerateJooqTask>("generateJooq")

val openApiDocument = layout.buildDirectory.file("openapi/openapi.json")

// A test writes the document, because only the running application knows it.
val generateOpenApiTask = tasks.register<Test>("generateOpenApi") {
    description = "Writes the OpenAPI document"
    group = "codegen"
    testClassesDirs = sourceSets.test.get().output.classesDirs
    classpath = sourceSets.test.get().runtimeClasspath
    filter { includeTestsMatching("*.OpenApiWriter") }
    systemProperty("openapi.file", "build/openapi/openapi.json")
    outputs.file(openApiDocument)
}

configurations.consumable("openApiElements") {
    outgoing.artifact(openApiDocument) { builtBy(generateOpenApiTask) }
}

val frontend = configurations.dependencyScope("frontend")

val frontendDist = configurations.resolvable("frontendDist") {
    extendsFrom(frontend.get())
}

tasks {
    test {
        filter { excludeTestsMatching("*.OpenApiWriter") }
    }
    bootJar {
        from(frontendDist) {
            into("BOOT-INF/classes/static")
        }
    }
    compileJava {
        dependsOn(generateJooqTask)
    }
    bootRun {
        // Spring Boot looks for compose.yaml in the working directory.
        workingDir = rootDir
        systemProperty("spring.profiles.active", "development")
    }
}

sourceSets {
    main {
        java {
            srcDir(generateJooqTask.flatMap { it.outputDirectory })
        }
    }
}

dependencies {
    frontend(project(":frontend", "distElements"))
    implementation(libs.bundles.backend.implementation)
    runtimeOnly(libs.bundles.backend.runtimeOnly)
    developmentOnly(libs.bundles.backend.developmentOnly)
    testImplementation(libs.bundles.backend.testImplementation)
    testRuntimeOnly(libs.bundles.backend.testRuntimeOnly)
}
