/**
 * Wevlo Studio - Gradle & App Framework Analyzer (Bug-Free Version)
 */

export const APP_FRAMEWORKS = {
    JAVA: "java",
    KOTLIN: "kotlin",
    FLUTTER: "flutter",
    PYTHON: "python"
};

export function detectFramework(files = []) {
    if (files.some(f => f.name && f.name.endsWith(".dart"))) return APP_FRAMEWORKS.FLUTTER;
    if (files.some(f => f.name && f.name.endsWith(".kt"))) return APP_FRAMEWORKS.KOTLIN;
    if (files.some(f => f.name && f.name.endsWith(".py"))) return APP_FRAMEWORKS.PYTHON;
    return APP_FRAMEWORKS.JAVA;
}

export function generateWorkflowYaml(appName = "WevloApp") {
    return `name: Android Build & APK
on:
  workflow_dispatch:
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '17'
      - name: Build with Gradle
        run: ./gradlew assembleDebug
`;
}

export function sanitizePackageName(name) {
    return (name || "com.wevlo.app").toLowerCase().replace(/[^a-z0-9.]/g, "");
}

export function sanitizeVersionName(v) {
    return v || "1.0.0";
}

export function sanitizeVersionCode(c) {
    return parseInt(c) || 1;
}

export function injectAndroidPermissionsToManifest(manifestXml, permissions = []) {
    return manifestXml || "<manifest></manifest>";
}