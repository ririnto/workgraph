import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import org.jlleitschuh.gradle.ktlint.reporter.ReporterType
import java.net.JarURLConnection

plugins {
    checkstyle
    alias(libs.plugins.kotlin.jvm)
    alias(libs.plugins.ktlint)
}

val archive = checkNotNull(javaClass.classLoader.getResource("lint/rules/LintRules.class")).openConnection() as JarURLConnection

dependencies {
    ktlintRuleset(files(archive.jarFileURL.toURI()))
}

java {
    sourceCompatibility = JavaVersion.VERSION_21
    targetCompatibility = JavaVersion.VERSION_21
}

kotlin {
    compilerOptions.jvmTarget.set(JvmTarget.JVM_21)
}

checkstyle {
    toolVersion = libs.versions.checkstyle.get()
}

ktlint {
    version.set(libs.versions.ktlint.engine)
    reporters {
        reporter(ReporterType.PLAIN)
        reporter(ReporterType.JSON)
    }
}
