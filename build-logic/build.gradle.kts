plugins {
    `kotlin-dsl`
}

repositories {
    mavenCentral()
}

dependencies {
    implementation(platform(libs.org.springframework.boot.spring.boot.dependencies))
    implementation(libs.org.flywaydb.flyway.core)
    implementation(libs.org.flywaydb.flyway.database.postgresql)
    implementation(libs.org.postgresql.postgresql)
    implementation(libs.org.jooq.jooq.codegen)
    implementation(libs.org.testcontainers.testcontainers.postgresql)
    implementation(fromPlugin(libs.plugins.io.freefair.lombok))
}

fun fromPlugin(plugin: Provider<PluginDependency>): Provider<String> =
    plugin.map { "${it.pluginId}:${it.pluginId}.gradle.plugin:${it.version}" }
