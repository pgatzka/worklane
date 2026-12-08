import io.github.pgatzka.worklane.buildlogic.task.NpmTask

plugins {
    id("worklane.build-logic")
    base
}

val openApiDocument = configurations.dependencyScope("openApiDocument")

val openApi = configurations.resolvable("openApi") {
    extendsFrom(openApiDocument.get())
}

dependencies {
    openApiDocument(project(":backend", "openApiElements"))
}

val npmInstall = tasks.register<NpmTask>("npmInstall") {
    description = "Installs the npm dependencies"
    npm("ci")
    inputs.files(rootDir.resolve("package.json"), rootDir.resolve("package-lock.json"), "package.json")
    outputs.file(rootDir.resolve("node_modules/.package-lock.json"))
}

val generateApi = tasks.register<NpmTask>("generateApi") {
    description = "Generates the API types from the OpenAPI document"
    dependsOn(npmInstall)
    val document = openApi.get().incoming.files
    inputs.files(document).withPropertyName("document").withPathSensitivity(PathSensitivity.NONE)
    inputs.file("scripts/generate-api.mjs")
    inputs.file(rootDir.resolve("package-lock.json"))
    outputs.dir("src/api/generated")
    npm("run", "generate", "--workspace", "frontend", "--", rootDir.resolve("backend/build/openapi/openapi.json").path)
}

fun NpmTask.usesSources() {
    dependsOn(generateApi)
    inputs.files(fileTree("src"), fileTree("public"), "index.html", "vite.config.ts", fileTree(".") { include("tsconfig*.json") })
    inputs.file(rootDir.resolve("package-lock.json"))
}

val dist = tasks.register<NpmTask>("dist") {
    description = "Checks the types and builds the frontend"
    usesSources()
    npm("run", "build")
    outputs.dir("dist")
}

val test = tasks.register<NpmTask>("test") {
    description = "Runs the frontend tests"
    usesSources()
    npm("test")
    val done = layout.buildDirectory.file("test/done")
    outputs.file(done)
    doLast { done.get().asFile.writeText("") }
}

val lint = tasks.register<NpmTask>("lint") {
    description = "Lints the frontend"
    dependsOn(generateApi)
    npm("run", "lint")
}

val formatCheck = tasks.register<NpmTask>("formatCheck") {
    description = "Checks the formatting of everything but the Java code"
    dependsOn(npmInstall)
    npm("run", "format:check")
}

tasks {
    assemble {
        dependsOn(dist)
    }
    check {
        dependsOn(test, lint, formatCheck)
    }
    clean {
        delete("dist", "src/api/generated")
    }
}

configurations.consumable("distElements") {
    outgoing.artifact(layout.projectDirectory.dir("dist")) { builtBy(dist) }
}
