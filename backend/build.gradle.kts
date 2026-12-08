import io.github.pgatzka.worklane.buildlogic.service.DatabaseService
import io.github.pgatzka.worklane.buildlogic.task.GenerateJooqTask

plugins {
    id("worklane.java")
    alias(libs.plugins.org.springframework.boot)
    alias(libs.plugins.io.spring.dependency.management)
}

gradle.sharedServices.registerIfAbsent("databaseService", DatabaseService::class.java)

val generateJooqTask = tasks.register<GenerateJooqTask>("generateJooq")

tasks {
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
    implementation(libs.bundles.backend.implementation)
    runtimeOnly(libs.bundles.backend.runtimeOnly)
    developmentOnly(libs.bundles.backend.developmentOnly)
    testImplementation(libs.bundles.backend.testImplementation)
    testRuntimeOnly(libs.bundles.backend.testRuntimeOnly)
}
