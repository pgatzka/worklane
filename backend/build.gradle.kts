plugins {
    id("worklane.java")
    alias(libs.plugins.org.springframework.boot)
    alias(libs.plugins.io.spring.dependency.management)
}

tasks {
    bootRun {
        // Spring Boot looks for compose.yaml in the working directory.
        workingDir = rootDir
        systemProperty("spring.profiles.active", "development")
    }
}

dependencies {
    implementation(libs.bundles.backend.implementation)
    developmentOnly(libs.bundles.backend.developmentOnly)
    testImplementation(libs.bundles.backend.testImplementation)
    testRuntimeOnly(libs.bundles.backend.testRuntimeOnly)
}
