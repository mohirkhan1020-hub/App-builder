// === START: gradle-analyzer.js — PART 1 OF 2 ===
// Complete Multi-Language, Fixed-Keystore, Permissions, AdMob & Zero-Code Auto-Updater Engine

export const APP_FRAMEWORKS = [
  { id: "java", name: "Java Android", badge: "☕ Java", desc: "Android Studio Gradle", color: "text-amber-500", bg: "bg-amber-500/15" },
  { id: "kotlin", name: "Kotlin Native", badge: "🟣 Kotlin", desc: "Modern Android Native", color: "text-purple-500", bg: "bg-purple-500/15" },
  { id: "flutter", name: "Flutter (Dart)", badge: "🐦 Flutter", desc: "Cross-platform Dart UI", color: "text-sky-500", bg: "bg-sky-500/15" },
  { id: "capacitor", name: "Capacitor JS", badge: "⚡ JS / Web", desc: "HTML/CSS/JS to APK", color: "text-emerald-500", bg: "bg-emerald-500/15" },
  { id: "python", name: "Python Kivy", badge: "🐍 Python", desc: "Python Buildozer APK", color: "text-yellow-500", bg: "bg-yellow-500/15" }
];

export const ANDROID_LIBRARIES = [
  { id: "appcompat", name: "AndroidX AppCompat", impl: "implementation 'androidx.appcompat:appcompat:1.7.0'", desc: "Modern ActionBar & compatibility" },
  { id: "material", name: "Material Components", impl: "implementation 'com.google.android.material:material:1.12.0'", desc: "Material buttons, cards & sheets" },
  { id: "constraintlayout", name: "ConstraintLayout", impl: "implementation 'androidx.constraintlayout:constraintlayout:2.1.4'", desc: "Responsive constraints" },
  { id: "swiperefresh", name: "SwipeRefreshLayout", impl: "implementation 'androidx.swiperefreshlayout:swiperefreshlayout:1.1.0'", desc: "Pull-to-refresh container" },
  { id: "recyclerview", name: "RecyclerView", impl: "implementation 'androidx.recyclerview:recyclerview:1.3.2'", desc: "Fast scrolling lists" },
  { id: "glide", name: "Glide Image Loader", impl: "implementation 'com.github.bumptech.glide:glide:4.16.0'", desc: "Network image loader" },
  { id: "retrofit", name: "Retrofit2 + Gson", impl: "implementation 'com.squareup.retrofit2:retrofit:2.11.0'\n    implementation 'com.squareup.retrofit2:converter-gson:2.11.0'", desc: "REST API JSON networking" },
  { id: "lottie", name: "Lottie Animations", impl: "implementation 'com.airbnb.android:lottie:6.4.0'", desc: "JSON animations" },
  { id: "admob", name: "Google AdMob Ads", impl: "implementation 'com.google.android.gms:play-services-ads:23.3.0'", desc: "Banner & Interstitial Ads SDK" },
  { id: "onesignal", name: "OneSignal Push", impl: "implementation 'com.onesignal:OneSignal:[5.0.0, 5.99.99]'", desc: "Push notifications SDK" }
];

export const ANDROID_PERMISSIONS = [
  { id: "android.permission.CAMERA", label: "Camera", desc: "Photo, QR scanner & WebRTC" },
  { id: "android.permission.ACCESS_FINE_LOCATION", label: "GPS Location", desc: "Maps & location features" },
  { id: "android.permission.RECORD_AUDIO", label: "Microphone", desc: "Voice & audio recording" },
  { id: "android.permission.POST_NOTIFICATIONS", label: "Notifications (Android 13+)", desc: "Push & local alerts" },
  { id: "android.permission.READ_MEDIA_IMAGES", label: "Gallery / Media", desc: "File & image uploads" },
  { id: "android.permission.VIBRATE", label: "Vibration", desc: "Haptic feedback" }
];

export function sanitizePackageName(raw, fallback = "com.wevlo.myapp") {
  const clean = (raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, "")
    .replace(/\.+/g, ".")
    .replace(/^\.+|\.+$/g, "");
  const parts = clean.split(".").map((p) => p.replace(/^[^a-z]+/, "")).filter(Boolean);
  return parts.length >= 2 ? parts.join(".") : fallback;
}

export function sanitizeVersionName(raw, fallback = "1.0.0") {
  const v = (raw || "").trim().replace(/[^a-zA-Z0-9._-]/g, "");
  return v || fallback;
}

export function sanitizeVersionCode(raw, fallback = 1) {
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n >= 1 ? n : fallback;
}

function escapeXmlText(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export const DEFAULT_ANDROID_TEMPLATES = {
  "MainActivity.java": `package com.wevlo.app;\n\nimport android.app.Activity;\nimport android.os.Bundle;\n\npublic class MainActivity extends Activity {\n    @Override\n    protected void onCreate(Bundle savedInstanceState) {\n        super.onCreate(savedInstanceState);\n        setContentView(R.layout.activity_main);\n    }\n}`,

  "settings.gradle": `pluginManagement {\n    repositories {\n        gradlePluginPortal()\n        google()\n        mavenCentral()\n    }\n}\ndependencyResolutionManagement {\n    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)\n    repositories {\n        google()\n        mavenCentral()\n        maven { url 'https://jitpack.io' }\n    }\n}\nrootProject.name = "WevloApp"\ninclude ':app'`,

  "build.gradle": `plugins {\n    id 'com.android.application' version '8.5.2' apply false\n}`,

  "app/build.gradle": `plugins {\n    id 'com.android.application'\n}\n\nandroid {\n    namespace 'com.wevlo.app'\n    compileSdk 34\n\n    defaultConfig {\n        applicationId "com.wevlo.app"\n        minSdk 24\n        targetSdk 34\n        versionCode 1\n        versionName "1.0.0"\n    }\n\n    buildTypes {\n        release {\n            minifyEnabled false\n        }\n    }\n\n    compileOptions {\n        sourceCompatibility JavaVersion.VERSION_17\n        targetCompatibility JavaVersion.VERSION_17\n    }\n}\n\ndependencies {\n}`,

  "gradle.properties": `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8\nandroid.useAndroidX=true\nandroid.nonTransitiveRClass=true`,

  "app/src/main/AndroidManifest.xml": `<?xml version="1.0" encoding="utf-8"?>\n<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <uses-permission android:name="android.permission.INTERNET" />\n    <application\n        android:label="@string/app_name"\n        android:usesCleartextTraffic="true"\n        android:theme="@android:style/Theme.DeviceDefault.Light.NoActionBar">\n        <activity\n            android:name=".MainActivity"\n            android:exported="true"\n            android:configChanges="orientation|screenSize|keyboardHidden">\n            <intent-filter>\n                <action android:name="android.intent.action.MAIN" />\n                <category android:name="android.intent.category.LAUNCHER" />\n            </intent-filter>\n        </activity>\n    </application>\n</manifest>`
};

export function buildFrameworkStarter(lang = "java", opts = {}) {
  const pkg = sanitizePackageName(opts.packageName, "com.wevlo.app");
  const pkgPath = pkg.replace(/\./g, "/");
  const appName = (opts.appName || "").trim() || `Hello ${lang.charAt(0).toUpperCase() + lang.slice(1)}`;
  const safeXmlAppName = escapeXmlText(appName);
  const verName = sanitizeVersionName(opts.versionName, "1.0.0");
  const verCode = sanitizeVersionCode(opts.versionCode, 1);
  const forceUpdate = !!opts.forceUpdate;
  const gradleRootName = appName.replace(/[^a-zA-Z0-9_-]/g, "") || "WevloApp";
  const settingsGradle = DEFAULT_ANDROID_TEMPLATES["settings.gradle"].replace('rootProject.name = "WevloApp"', `rootProject.name = "${gradleRootName}"`);

  if (lang === "java") {
    return {
      "settings.gradle": settingsGradle,
      "build.gradle": DEFAULT_ANDROID_TEMPLATES["build.gradle"],
      "gradle.properties": DEFAULT_ANDROID_TEMPLATES["gradle.properties"],
      "version.json": JSON.stringify({ versionCode: verCode, versionName: verName, appName, forceUpdate }, null, 2),
      "app/build.gradle": `plugins {\n    id 'com.android.application'\n}\n\nandroid {\n    namespace '${pkg}'\n    compileSdk 34\n\n    defaultConfig {\n        applicationId "${pkg}"\n        minSdk 24\n        targetSdk 34\n        versionCode ${verCode}\n        versionName "${verName}"\n    }\n\n    buildTypes {\n        release {\n            minifyEnabled false\n        }\n    }\n\n    compileOptions {\n        sourceCompatibility JavaVersion.VERSION_17\n        targetCompatibility JavaVersion.VERSION_17\n    }\n}\n\ndependencies {\n}`,
      "app/src/main/AndroidManifest.xml": DEFAULT_ANDROID_TEMPLATES["app/src/main/AndroidManifest.xml"],
      "app/src/main/res/values/strings.xml": `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <string name="app_name">${safeXmlAppName}</string>\n</resources>`,
      "app/src/main/res/layout/activity_main.xml": `<?xml version="1.0" encoding="utf-8"?>\n<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"\n    android:layout_width="match_parent"\n    android:layout_height="match_parent"\n    android:orientation="vertical"\n    android:gravity="center"\n    android:padding="24dp">\n\n    <TextView\n        android:layout_width="wrap_content"\n        android:layout_height="wrap_content"\n        android:text="Hello, ${safeXmlAppName}!"\n        android:textSize="22sp"\n        android:textStyle="bold" />\n</LinearLayout>`,
      [`app/src/main/java/${pkgPath}/MainActivity.java`]: `package ${pkg};\n\nimport android.app.Activity;\nimport android.os.Bundle;\n\npublic class MainActivity extends Activity {\n    @Override\n    protected void onCreate(Bundle savedInstanceState) {\n        super.onCreate(savedInstanceState);\n        setContentView(R.layout.activity_main);\n    }\n}`
    };
  }

  if (lang === "kotlin") {
    return {
      "settings.gradle": settingsGradle,
      "build.gradle": `plugins {\n    id 'com.android.application' version '8.5.2' apply false\n    id 'org.jetbrains.kotlin.android' version '1.9.24' apply false\n}`,
      "gradle.properties": DEFAULT_ANDROID_TEMPLATES["gradle.properties"],
      "version.json": JSON.stringify({ versionCode: verCode, versionName: verName, appName, forceUpdate }, null, 2),
      "app/build.gradle": `plugins {\n    id 'com.android.application'\n    id 'org.jetbrains.kotlin.android'\n}\n\nandroid {\n    namespace '${pkg}'\n    compileSdk 34\n\n    defaultConfig {\n        applicationId "${pkg}"\n        minSdk 24\n        targetSdk 34\n        versionCode ${verCode}\n        versionName "${verName}"\n    }\n\n    compileOptions {\n        sourceCompatibility JavaVersion.VERSION_17\n        targetCompatibility JavaVersion.VERSION_17\n    }\n\n    kotlinOptions {\n        jvmTarget = '17'\n    }\n}\n\ndependencies {\n    implementation 'androidx.core:core-ktx:1.13.1'\n}`,
      "app/src/main/AndroidManifest.xml": DEFAULT_ANDROID_TEMPLATES["app/src/main/AndroidManifest.xml"],
      "app/src/main/res/values/strings.xml": `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <string name="app_name">${safeXmlAppName}</string>\n</resources>`,
      "app/src/main/res/layout/activity_main.xml": `<?xml version="1.0" encoding="utf-8"?>\n<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"\n    android:layout_width="match_parent"\n    android:layout_height="match_parent"\n    android:orientation="vertical"\n    android:gravity="center"\n    android:padding="24dp">\n\n    <TextView\n        android:layout_width="wrap_content"\n        android:layout_height="wrap_content"\n        android:text="Hello, ${safeXmlAppName}!"\n        android:textSize="22sp"\n        android:textStyle="bold" />\n</LinearLayout>`,
      [`app/src/main/java/${pkgPath}/MainActivity.kt`]: `package ${pkg}\n\nimport android.app.Activity\nimport android.os.Bundle\n\nclass MainActivity : Activity() {\n    override fun onCreate(savedInstanceState: Bundle?) {\n        super.onCreate(savedInstanceState)\n        setContentView(R.layout.activity_main)\n    }\n}`
    };
  }

  if (lang === "flutter") {
    const dartPubName = (pkg.split(".").pop() || "wevlo_app").replace(/[^a-z0-9_]/g, "_") || "wevlo_app";
    return {
      "version.json": JSON.stringify({ versionCode: verCode, versionName: verName, appName, forceUpdate }, null, 2),
      "pubspec.yaml": `name: ${dartPubName}\ndescription: ${appName}\npublish_to: 'none'\nversion: ${verName}+${verCode}\n\nenvironment:\n  sdk: '>=3.2.0 <4.0.0'\n\ndependencies:\n  flutter:\n    sdk: flutter\n\nflutter:\n  uses-material-design: true\n`,
      "lib/main.dart": `import 'package:flutter/material.dart';\n\nvoid main() {\n  runApp(const MyApp());\n}\n\nclass MyApp extends StatelessWidget {\n  const MyApp({super.key});\n\n  @override\n  Widget build(BuildContext context) {\n    return MaterialApp(\n      title: '${appName.replace(/'/g, "\\'")}',\n      debugShowCheckedModeBanner: false,\n      theme: ThemeData(\n        colorSchemeSeed: const Color(0xFF6D28D9),\n        useMaterial3: true,\n      ),\n      home: const HomePage(),\n    );\n  }\n}\n\nclass HomePage extends StatelessWidget {\n  const HomePage({super.key});\n\n  @override\n  Widget build(BuildContext context) {\n    return Scaffold(\n      appBar: AppBar(title: const Text('${appName.replace(/'/g, "\\'")}')),\n      body: const Center(\n        child: Text(\n          'Hello, World!',\n          style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold),\n        ),\n      ),\n    );\n  }\n}`,
      "android/app/src/main/AndroidManifest.xml": `<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <uses-permission android:name="android.permission.INTERNET" />\n    <application\n        android:label="${safeXmlAppName}"\n        android:name="\${applicationName}"\n        android:icon="@mipmap/ic_launcher">\n        <activity\n            android:name=".MainActivity"\n            android:exported="true"\n            android:launchMode="singleTop"\n            android:theme="@style/LaunchTheme"\n            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|smallestScreenSize|locale|layoutDirection|fontScale|screenLayout|density|uiMode"\n            android:hardwareAccelerated="true"\n            android:windowSoftInputMode="adjustResize">\n            <meta-data\n                android:name="io.flutter.embedding.android.NormalTheme"\n                android:resource="@style/NormalTheme" />\n            <intent-filter>\n                <action android:name="android.intent.action.MAIN" />\n                <category android:name="android.intent.category.LAUNCHER" />\n            </intent-filter>\n        </activity>\n        <meta-data\n            android:name="flutterEmbedding"\n            android:value="2" />\n    </application>\n</manifest>`,
      "android/app/src/main/res/values/styles.xml": `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <style name="LaunchTheme" parent="@android:style/Theme.Light.NoTitleBar">\n        <item name="android:windowBackground">@android:color/white</item>\n    </style>\n    <style name="NormalTheme" parent="@android:style/Theme.Light.NoTitleBar">\n        <item name="android:windowBackground">?android:colorBackground</item>\n    </style>\n</resources>`,
      [`android/app/src/main/kotlin/${pkgPath}/MainActivity.kt`]: `package ${pkg}\n\nimport io.flutter.embedding.android.FlutterActivity\n\nclass MainActivity: FlutterActivity()\n`,
      "android/app/build.gradle": `plugins {\n    id "com.android.application"\n    id "kotlin-android"\n    id "dev.flutter.flutter-gradle-plugin"\n}\n\nandroid {\n    namespace = "${pkg}"\n    compileSdk = flutter.compileSdkVersion\n\n    compileOptions {\n        sourceCompatibility = JavaVersion.VERSION_17\n        targetCompatibility = JavaVersion.VERSION_17\n    }\n\n    kotlinOptions {\n        jvmTarget = JavaVersion.VERSION_17\n    }\n\n    defaultConfig {\n        applicationId = "${pkg}"\n        minSdk = flutter.minSdkVersion\n        targetSdk = flutter.targetSdkVersion\n        versionCode = ${verCode}\n        versionName = "${verName}"\n    }\n\n    buildTypes {\n        release {\n            signingConfig = signingConfigs.getByName("debug")\n        }\n    }\n}\n\nflutter {\n    source = "../.."\n}`
    };
  }

  if (lang === "capacitor") {
    const capName = (pkg.split(".").pop() || "wevlo-cap-app").replace(/[^a-z0-9-]/g, "-") || "wevlo-cap-app";
    return {
      "version.json": JSON.stringify({ versionCode: verCode, versionName: verName, appName, forceUpdate }, null, 2),
      "package.json": `{\n  "name": "${capName}",\n  "version": "${verName}",\n  "dependencies": {\n    "@capacitor/core": "^6.1.0",\n    "@capacitor/android": "^6.1.0",\n    "@capacitor/cli": "^6.1.0"\n  }\n}`,
      "capacitor.config.json": `{\n  "appId": "${pkg}",\n  "appName": "${appName.replace(/"/g, '\\"')}",\n  "webDir": "www"\n}`,
      "www/index.html": `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>${safeXmlAppName}</title>\n  <style>\n    body { font-family: sans-serif; display: grid; place-items: center; min-height: 100vh; margin: 0; background: #f6f6fb; color: #0f172a; text-align: center; }\n    button { margin-top: 12px; padding: 12px 24px; border: none; border-radius: 999px; background: #6d28d9; color: #fff; font-weight: 700; }\n  </style>\n</head>\n<body>\n  <div>\n    <h1>${safeXmlAppName}</h1>\n    <p>Capacitor Android App</p>\n    <button onclick="alert('Working!')">Test Button</button>\n  </div>\n</body>\n</html>`
    };
  }

  const parts = pkg.split(".");
  const pyName = (parts.pop() || "wevlopy").replace(/[^a-z0-9]/g, "") || "wevlopy";
  const pyDomain = parts.join(".") || "com.wevlo";
  return {
    "version.json": JSON.stringify({ versionCode: verCode, versionName: verName, appName, forceUpdate }, null, 2),
    "main.py": `from kivy.app import App\nfrom kivy.uix.label import Label\n\nclass MainApp(App):\n    def build(self):\n        return Label(text="Hello, ${appName.replace(/"/g, '\\"')}!", font_size="24sp")\n\nif __name__ == "__main__":\n    MainApp().run()`,
    "buildozer.spec": `[app]\ntitle = ${appName}\npackage.name = ${pyName}\npackage.domain = ${pyDomain}\nsource.dir = .\nsource.include_exts = py,png,jpg,kv,atlas\nversion = ${verName}\nrequirements = python3,kivy\norientation = portrait\n\n[buildozer]\nlog_level = 2`
  };
}

export const FRAMEWORK_STARTERS = {
  java: buildFrameworkStarter("java", { appName: "Hello Java", packageName: "com.wevlo.app" }),
  kotlin: buildFrameworkStarter("kotlin", { appName: "Hello Kotlin", packageName: "com.wevlo.app" }),
  flutter: buildFrameworkStarter("flutter", { appName: "Hello Flutter", packageName: "com.wevlo.flutterapp" }),
  capacitor: buildFrameworkStarter("capacitor", { appName: "Hello Capacitor", packageName: "com.wevlo.capapp" }),
  python: buildFrameworkStarter("python", { appName: "Hello Python", packageName: "com.wevlo.wevlopy" })
};

export function extractAppConfigFromFiles(filesMap = {}, framework = "java") {
  const cfg = { appName: "", packageName: "", versionName: "1.0.0", versionCode: "1", forceUpdate: false };
  if (framework === "java" || framework === "kotlin") {
    const gradle = filesMap["app/build.gradle"] || filesMap["app/build.gradle.kts"] || "";
    const appIdM = gradle.match(/applicationId\s*(?:=|\s)\s*["']([^"']+)["']/);
    const nsM = gradle.match(/namespace\s*(?:=|\s)\s*["']([^"']+)["']/);
    const vcM = gradle.match(/versionCode\s*(?:=|\s)\s*(\d+)/);
    const vnM = gradle.match(/versionName\s*(?:=|\s)\s*["']([^"']+)["']/);
    if (appIdM) cfg.packageName = appIdM[1];
    else if (nsM) cfg.packageName = nsM[1];
    if (vcM) cfg.versionCode = vcM[1];
    if (vnM) cfg.versionName = vnM[1];
    const stringsXml = filesMap["app/src/main/res/values/strings.xml"] || "";
    const strM = stringsXml.match(/<string\s+name=["']app_name["'][^>]*>([^<]*)<\/string>/);
    const manifest = filesMap["app/src/main/AndroidManifest.xml"] || "";
    const manLblM = manifest.match(/android:label=["']([^"'@][^"']*)["']/);
    cfg.appName = (strM && strM[1]) || (manLblM && manLblM[1]) || "";
  } else if (framework === "flutter") {
    const pub = filesMap["pubspec.yaml"] || "";
    const pubVer = pub.match(/^\s*version:\s*([^\s+#]+)(?:\+(\d+))?/m);
    if (pubVer) {
      cfg.versionName = pubVer[1];
      if (pubVer[2]) cfg.versionCode = pubVer[2];
    }
    const gradle = filesMap["android/app/build.gradle"] || filesMap["android/app/build.gradle.kts"] || "";
    const appIdM = gradle.match(/applicationId\s*(?:=|\s)\s*["']([^"']+)["']/);
    if (appIdM) cfg.packageName = appIdM[1];
    const manifest = filesMap["android/app/src/main/AndroidManifest.xml"] || "";
    const manLblM = manifest.match(/android:label=["']([^"']+)["']/);
    if (manLblM) cfg.appName = manLblM[1];
  } else if (framework === "capacitor") {
    try {
      const cap = JSON.parse(filesMap["capacitor.config.json"] || "{}");
      cfg.packageName = cap.appId || "";
      cfg.appName = cap.appName || "";
    } catch {}
    try {
      const pkgJ = JSON.parse(filesMap["package.json"] || "{}");
      if (pkgJ.version) cfg.versionName = pkgJ.version;
    } catch {}
  } else if (framework === "python") {
    const spec = filesMap["buildozer.spec"] || "";
    const tM = spec.match(/^\s*title\s*=\s*(.+)$/m);
    const nM = spec.match(/^\s*package\.name\s*=\s*(.+)$/m);
    const dM = spec.match(/^\s*package\.domain\s*=\s*(.+)$/m);
    const vM = spec.match(/^\s*version\s*=\s*(.+)$/m);
    if (tM) cfg.appName = tM[1].trim();
    if (dM && nM) cfg.packageName = `${dM[1].trim()}.${nM[1].trim()}`;
    if (vM) cfg.versionName = vM[1].trim();
  }
  if (filesMap["version.json"]) {
    try {
      const vj = JSON.parse(filesMap["version.json"]);
      if (vj.versionCode) cfg.versionCode = String(vj.versionCode);
      if (vj.versionName) cfg.versionName = vj.versionName;
      if (!cfg.appName && vj.appName) cfg.appName = vj.appName;
      if (typeof vj.forceUpdate === "boolean") cfg.forceUpdate = vj.forceUpdate;
    } catch {}
  }
  return cfg;
}

export function applyAppConfigToFiles(filesMap = {}, config = {}, framework = "java") {
  const updates = {};
  const pkg = sanitizePackageName(config.packageName, "");
  const appName = (config.appName || "").trim();
  const verName = sanitizeVersionName(config.versionName, "");
  const verCode = sanitizeVersionCode(config.versionCode, 0);
  const forceUpdate = !!config.forceUpdate;

  if (framework === "java" || framework === "kotlin") {
    const gradlePath = filesMap["app/build.gradle.kts"] !== undefined ? "app/build.gradle.kts" : "app/build.gradle";
    if (filesMap[gradlePath] !== undefined) {
      let g = filesMap[gradlePath];
      if (pkg) g = g.replace(/(applicationId\s*(?:=|\s)\s*)["'][^"']+["']/, `$1"${pkg}"`);
      if (verCode >= 1) g = g.replace(/(versionCode\s*(?:=|\s)\s*)\d+/, `$1${verCode}`);
      if (verName) g = g.replace(/(versionName\s*(?:=|\s)\s*)["'][^"']+["']/, `$1"${verName}"`);
      if (g !== filesMap[gradlePath]) updates[gradlePath] = g;
    }
    if (appName) {
      const safeName = escapeXmlText(appName);
      const strPath = "app/src/main/res/values/strings.xml";
      if (filesMap[strPath] !== undefined) {
        let s = filesMap[strPath];
        if (/<string\s+name=["']app_name["']/.test(s)) {
          s = s.replace(/(<string\s+name=["']app_name["'][^>]*>)[^<]*(<\/string>)/, `$1${safeName}$2`);
        } else {
          s = s.replace("</resources>", `    <string name="app_name">${safeName}</string>\n</resources>`);
        }
        if (s !== filesMap[strPath]) updates[strPath] = s;
      } else {
        const manPath = "app/src/main/AndroidManifest.xml";
        if (filesMap[manPath] !== undefined) {
          let m = filesMap[manPath];
          if (m.includes("@string/app_name")) {
            updates[strPath] = `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <string name="app_name">${safeName}</string>\n</resources>`;
          } else {
            m = m.replace(/(android:label=["'])[^"']+["']/, `$1${safeName}"`);
            if (m !== filesMap[manPath]) updates[manPath] = m;
          }
        }
      }
    }
  } else if (framework === "flutter") {
    if (filesMap["pubspec.yaml"] !== undefined && (verName || verCode >= 1)) {
      let p = filesMap["pubspec.yaml"];
      const vn = verName || "1.0.0";
      const vc = verCode >= 1 ? verCode : 1;
      p = /^\s*version:/m.test(p) ? p.replace(/^(\s*version:\s*).+$/m, `$1${vn}+${vc}`) : p + `\nversion: ${vn}+${vc}\n`;
      if (p !== filesMap["pubspec.yaml"]) updates["pubspec.yaml"] = p;
    }
    const gPath = filesMap["android/app/build.gradle.kts"] !== undefined ? "android/app/build.gradle.kts" : "android/app/build.gradle";
    if (filesMap[gPath] !== undefined) {
      let g = filesMap[gPath];
      if (pkg) g = g.replace(/(applicationId\s*(?:=|\s)\s*)["'][^"']+["']/, `$1"${pkg}"`);
      if (verCode >= 1 && /versionCode\s*(?:=|\s)\s*\d+/.test(g)) g = g.replace(/(versionCode\s*(?:=|\s)\s*)\d+/, `$1${verCode}`);
      if (verName && /versionName\s*(?:=|\s)\s*["'][^"']+["']/.test(g)) g = g.replace(/(versionName\s*(?:=|\s)\s*)["'][^"']+["']/, `$1"${verName}"`);
      if (g !== filesMap[gPath]) updates[gPath] = g;
    }
    const mPath = "android/app/src/main/AndroidManifest.xml";
    if (appName && filesMap[mPath] !== undefined) {
      const m = filesMap[mPath].replace(/(android:label=["'])[^"']+["']/, `$1${escapeXmlText(appName)}"`);
      if (m !== filesMap[mPath]) updates[mPath] = m;
    }
  } else if (framework === "capacitor") {
    if (filesMap["capacitor.config.json"] !== undefined) {
      try {
        const cap = JSON.parse(filesMap["capacitor.config.json"]);
        if (pkg) cap.appId = pkg;
        if (appName) cap.appName = appName;
        const next = JSON.stringify(cap, null, 2);
        if (next !== filesMap["capacitor.config.json"]) updates["capacitor.config.json"] = next;
      } catch {}
    }
    if (verName && filesMap["package.json"] !== undefined) {
      try {
        const pkgJ = JSON.parse(filesMap["package.json"]);
        pkgJ.version = verName;
        const next = JSON.stringify(pkgJ, null, 2);
        if (next !== filesMap["package.json"]) updates["package.json"] = next;
      } catch {}
    }
  } else if (framework === "python") {
    if (filesMap["buildozer.spec"] !== undefined) {
      let s = filesMap["buildozer.spec"];
      if (appName) s = s.replace(/^(\s*title\s*=\s*).+$/m, `$1${appName}`);
      if (verName) s = s.replace(/^(\s*version\s*=\s*).+$/m, `$1${verName}`);
      if (pkg) {
        const parts = pkg.split(".");
        const pyName = (parts.pop() || "wevlopy").replace(/[^a-z0-9]/g, "") || "wevlopy";
        const pyDomain = parts.join(".") || "com.wevlo";
        s = s.replace(/^(\s*package\.name\s*=\s*).+$/m, `$1${pyName}`);
        s = s.replace(/^(\s*package\.domain\s*=\s*).+$/m, `$1${pyDomain}`);
      }
      if (s !== filesMap["buildozer.spec"]) updates["buildozer.spec"] = s;
    }
  }

  if (verName || verCode >= 1 || config.forceUpdate !== undefined) {
    let oldVj = {};
    try { oldVj = JSON.parse(filesMap["version.json"] || "{}"); } catch {}
    const nextVj = JSON.stringify({
      ...oldVj,
      versionCode: verCode >= 1 ? verCode : (oldVj.versionCode || 1),
      versionName: verName || oldVj.versionName || "1.0.0",
      forceUpdate,
      ...(appName ? { appName } : {})
    }, null, 2);
    if (nextVj !== filesMap["version.json"]) updates["version.json"] = nextVj;
  }

  return updates;
}

export function injectAndroidPermissionsToManifest(manifestXml = "", permissionNames = []) {
  let out = manifestXml || DEFAULT_ANDROID_TEMPLATES["app/src/main/AndroidManifest.xml"];
  for (const perm of permissionNames) {
    if (!perm || out.includes(perm)) continue;
    out = out.replace("<application", `    <uses-permission android:name="${perm}" />\n    <application`);
  }
  return out;
}

export function injectAdMobToProjectFiles({ manifestXml = "", gradleTxt = "", gradlePath = "app/build.gradle", appId = "ca-app-pub-3940256099942544~3347511713" }) {
  let nextManifest = manifestXml || DEFAULT_ANDROID_TEMPLATES["app/src/main/AndroidManifest.xml"];
  const safeId = escapeXmlText(appId.trim() || "ca-app-pub-3940256099942544~3347511713");
  if (!nextManifest.includes("com.google.android.gms.ads.APPLICATION_ID")) {
    nextManifest = nextManifest.replace(
      "</application>",
      `        <meta-data\n            android:name="com.google.android.gms.ads.APPLICATION_ID"\n            android:value="${safeId}" />\n    </application>`
    );
  } else {
    nextManifest = nextManifest.replace(
      /(<meta-data\s+android:name="com\.google\.android\.gms\.ads\.APPLICATION_ID"\s+android:value=")[^"]*(")/,
      `$1${safeId}$2`
    );
  }

  let nextGradle = gradleTxt || DEFAULT_ANDROID_TEMPLATES["app/build.gradle"];
  const coord = "com.google.android.gms:play-services-ads";
  if (!nextGradle.includes(coord)) {
    const depLine = gradlePath.endsWith(".kts")
      ? 'implementation("com.google.android.gms:play-services-ads:23.3.0")'
      : "implementation 'com.google.android.gms:play-services-ads:23.3.0'";
    nextGradle = nextGradle.includes("dependencies {")
      ? nextGradle.replace("dependencies {", `dependencies {\n    ${depLine}`)
      : nextGradle + `\ndependencies {\n    ${depLine}\n}\n`;
  }
  return { manifestXml: nextManifest, gradleTxt: nextGradle };
}

export function detectFramework(treeFiles = []) {
  const paths = treeFiles.map((f) => f.path);
  if (paths.includes("pubspec.yaml")) return "flutter";
  if (paths.includes("buildozer.spec") || paths.includes("main.py")) return "python";
  if (paths.includes("capacitor.config.json")) return "capacitor";
  if (paths.some((p) => p.endsWith(".kt") || p.endsWith(".kts"))) return "kotlin";
  return "java";
}
// === END: gradle-analyzer.js — PART 1 OF 2 ===