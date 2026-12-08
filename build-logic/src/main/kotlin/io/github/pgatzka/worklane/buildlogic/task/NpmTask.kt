package io.github.pgatzka.worklane.buildlogic.task

import org.gradle.api.file.ProjectLayout
import org.gradle.api.tasks.Exec
import javax.inject.Inject

/** Runs npm in the root directory of the build. */
abstract class NpmTask @Inject constructor(layout: ProjectLayout) : Exec() {

    init {
        group = "npm"
        workingDir = layout.settingsDirectory.asFile
    }

    fun npm(vararg arguments: String) {
        val executable = if (System.getProperty("os.name").startsWith("Windows")) "npm.cmd" else "npm"
        commandLine(executable, *arguments)
    }

}
