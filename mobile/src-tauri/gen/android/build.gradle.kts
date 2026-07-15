buildscript {
    repositories {
        google()
        mavenCentral()
    }
    dependencies {
        classpath("com.android.tools.build:gradle:8.11.0")
        classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:1.9.25")
        // The modern `plugins { id(...) version ... }` DSL only resolves
        // against the Gradle Plugin Portal unless settings.gradle declares a
        // pluginManagement block pointing at google() - this project's
        // (Tauri-generated) settings.gradle doesn't, so google-services has
        // to be applied the classic way: on the classpath here, then
        // `apply(plugin = ...)` in app/build.gradle.kts.
        classpath("com.google.gms:google-services:4.4.2")
    }
}

allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

tasks.register("clean").configure {
    delete("build")
}

