// === START: wevlo-pro-engine.js ===
// WEVLO CORE PRO ENGINE (TEMPLATES + SINGLE/ALL PROJECT ZIP EXPORT + ANDROID ZIP + BACKUP)

const WEVLO_TEMPLATES = {
  java_native: { name: "Java Native Pro", desc: "Complete Java Android project with OTA update" },
  webview_pro: { name: "WebView Pro", desc: "Pull-to-refresh, File Upload & offline support" },
  kotlin_modern: { name: "Kotlin Modern Starter", desc: "Modern Kotlin Coroutines template" },
  python_kivy: { name: "Python Kivy Mobile", desc: "Android APK with Python" }
};

const WEVLO_WEB_TEMPLATES = [
  {
    id: "portfolio",
    name: "Portfolio Landing",
    desc: "Modern bio, skills & social showcase UI",
    icon: "user",
    html: `<div class="wrap">
  <div class="avatar">W</div>
  <h1>Wevlo Developer</h1>
  <p class="role">Android &amp; Full-Stack App Creator</p>
  <div class="chips"><span>Java</span><span>Kotlin</span><span>Flutter</span><span>Web</span></div>
  <div class="card">
    <h3>About Me</h3>
    <p>I build fast, clean mobile &amp; web applications directly using Wevlo Studio.</p>
  </div>
  <button onclick="contactMe()">Contact Me</button>
</div>`,
    css: `body{margin:0;font-family:system-ui,sans-serif;background:linear-gradient(135deg,#0f172a,#1e1b4b);color:#f8fafc;min-height:100vh;display:grid;place-items:center;padding:20px}
.wrap{max-width:360px;width:100%;text-align:center;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:28px;padding:28px 22px;backdrop-filter:blur(14px)}
.avatar{width:72px;height:72px;margin:0 auto 12px;border-radius:22px;background:linear-gradient(135deg,#7c3aed,#4f46e5);display:grid;place-items:center;font-size:28px;font-weight:800}
h1{margin:0;font-size:22px}.role{margin:6px 0 14px;color:#cbd5e1;font-size:13px}
.chips{display:flex;justify-content:center;gap:6px;flex-wrap:wrap;margin-bottom:16px}
.chips span{background:rgba(124,58,237,.25);color:#ddd6fe;padding:4px 10px;border-radius:99px;font-size:11px;font-weight:700}
.card{background:rgba(0,0,0,.22);border-radius:18px;padding:14px;text-align:left;font-size:12px;color:#cbd5e1;margin-bottom:16px}
.card h3{margin:0 0 6px;color:#fff;font-size:13px}
button{width:100%;padding:13px;border:none;border-radius:16px;background:linear-gradient(135deg,#7c3aed,#4f46e5);color:#fff;font-weight:700;font-size:14px;cursor:pointer}`,
    js: `function contactMe(){alert("Thanks for visiting! Customize this email in script.js.");}`
  },
  {
    id: "ecommerce",
    name: "E-Commerce Store",
    desc: "Product cards, live cart count & checkout",
    icon: "shopping-bag",
    html: `<header class="top">
  <b>Wevlo Shop</b>
  <span class="cart-pill">Cart: <b id="cartCount">0</b></span>
</header>
<div class="grid" id="prodList"></div>
<div class="bar">
  <span>Total: $<b id="cartTotal">0</b></span>
  <button onclick="checkout()">Checkout</button>
</div>`,
    css: `body{margin:0;font-family:system-ui,sans-serif;background:#f4f5fb;color:#0f172a;padding-bottom:80px}
.top{position:sticky;top:0;background:#fff;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e2e8f0}
.cart-pill{background:#ede9fe;color:#6d28d9;padding:6px 12px;border-radius:99px;font-size:12px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:14px}
.item{background:#fff;border-radius:20px;padding:12px;box-shadow:0 6px 18px rgba(15,23,42,.05)}
.thumb{height:84px;border-radius:14px;background:linear-gradient(135deg,#ede9fe,#dbeafe);display:grid;place-items:center;font-size:28px;margin-bottom:8px}
.item h4{margin:0;font-size:13px}.price{font-weight:800;color:#6d28d9;margin:4px 0 8px;font-size:13px}
.item button{width:100%;padding:8px;border:none;border-radius:12px;background:#6d28d9;color:#fff;font-weight:700;font-size:12px}
.bar{position:fixed;bottom:12px;left:12px;right:12px;background:#0f172a;color:#fff;border-radius:20px;padding:12px 16px;display:flex;justify-content:space-between;align-items:center}
.bar button{background:#7c3aed;color:#fff;border:none;padding:9px 18px;border-radius:12px;font-weight:700}`,
    js: `const items=[{n:"Smart Watch",p:49,e:"⌚"},{n:"Earbuds Pro",p:35,e:"🎧"},{n:"Mini Speaker",p:28,e:"🔊"},{n:"Power Bank",p:22,e:"🔋"}];
let count=0,total=0;
document.getElementById("prodList").innerHTML=items.map((x,i)=>\`<div class="item"><div class="thumb">\${x.e}</div><h4>\${x.n}</h4><div class="price">$\${x.p}</div><button onclick="addCart(\${i})">+ Add</button></div>\`).join("");
function addCart(i){count++;total+=items[i].p;document.getElementById("cartCount").textContent=count;document.getElementById("cartTotal").textContent=total;}
function checkout(){if(!count)return alert("Cart is empty!");alert("Order placed! Items: "+count+", Total: $"+total);count=0;total=0;document.getElementById("cartCount").textContent=0;document.getElementById("cartTotal").textContent=0;}`
  },
  {
    id: "news",
    name: "News & Blog App",
    desc: "Article feed with category filter & reader",
    icon: "newspaper",
    html: `<div class="app">
  <h2>Daily Tech Feed</h2>
  <div class="tabs">
    <button class="active" onclick="filterNews('All',this)">All</button>
    <button onclick="filterNews('Mobile',this)">Mobile</button>
    <button onclick="filterNews('AI',this)">AI</button>
  </div>
  <div id="feed"></div>
</div>`,
    css: `body{margin:0;font-family:system-ui,sans-serif;background:#f8fafc;color:#0f172a;padding:16px}
.app{max-width:480px;margin:0 auto}h2{margin:0 0 12px}
.tabs{display:flex;gap:8px;margin-bottom:14px}
.tabs button{border:1px solid #e2e8f0;background:#fff;padding:7px 14px;border-radius:99px;font-weight:700;font-size:12px}
.tabs button.active{background:#6d28d9;color:#fff;border-color:#6d28d9}
.post{background:#fff;border-radius:20px;padding:16px;margin-bottom:12px;border:1px solid #e2e8f0}
.tag{font-size:10px;font-weight:800;color:#6d28d9;text-transform:uppercase}.post h3{margin:6px 0;font-size:15px}.post p{margin:0;font-size:12px;color:#475569;line-height:1.5}`,
    js: `const posts=[{c:"Mobile",t:"Build Android Apps from Phone",d:"Cloud CI makes mobile app development faster than ever."},{c:"AI",t:"AI Error Fixing in Editors",d:"Developers now debug Gradle and JS errors in seconds."},{c:"Mobile",t:"PWA & Offline Web Apps",d:"Installable web apps provide near-native speed."}];
function filterNews(cat,btn){
  if(btn){document.querySelectorAll(".tabs button").forEach(b=>b.classList.remove("active"));btn.classList.add("active");}
  const list=cat==="All"?posts:posts.filter(p=>p.c===cat);
  document.getElementById("feed").innerHTML=list.map(p=>\`<div class="post"><span class="tag">\${p.c}</span><h3>\${p.t}</h3><p>\${p.d}</p></div>\`).join("");
}
filterNews("All");`
  },
  {
    id: "calculator",
    name: "Pro Calculator",
    desc: "Clean glassmorphic mobile calculator app",
    icon: "calculator",
    html: `<div class="calc">
  <div id="disp" class="disp">0</div>
  <div class="keys">
    <button class="fn" onclick="clr()">C</button><button class="fn" onclick="back()">⌫</button><button class="fn" onclick="press('%')">%</button><button class="op" onclick="press('/')">÷</button>
    <button onclick="press('7')">7</button><button onclick="press('8')">8</button><button onclick="press('9')">9</button><button class="op" onclick="press('*')">×</button>
    <button onclick="press('4')">4</button><button onclick="press('5')">5</button><button onclick="press('6')">6</button><button class="op" onclick="press('-')">−</button>
    <button onclick="press('1')">1</button><button onclick="press('2')">2</button><button onclick="press('3')">3</button><button class="op" onclick="press('+')">+</button>
    <button class="wide" onclick="press('0')">0</button><button onclick="press('.')">.</button><button class="eq" onclick="calc()">=</button>
  </div>
</div>`,
    css: `body{margin:0;min-height:100vh;display:grid;place-items:center;background:#090914;font-family:system-ui,sans-serif;padding:16px}
.calc{width:100%;max-width:320px;background:#141229;border-radius:30px;padding:18px;border:1px solid rgba(255,255,255,.08)}
.disp{color:#fff;font-size:34px;font-weight:800;text-align:right;padding:18px 12px;word-break:break-all;min-height:46px}
.keys{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
button{height:56px;border:none;border-radius:18px;background:#221f3d;color:#fff;font-size:18px;font-weight:700;cursor:pointer}
button:active{transform:scale(.95)}.fn{background:#2d294f;color:#c4b5fd}.op{background:#5b21b6}.eq{background:linear-gradient(135deg,#7c3aed,#4f46e5)}.wide{grid-column:span 2}`,
    js: `let exp="";const d=document.getElementById("disp");
function press(v){exp+=v;d.textContent=exp;}
function clr(){exp="";d.textContent="0";}
function back(){exp=exp.slice(0,-1);d.textContent=exp||"0";}
function calc(){try{exp=String(Function('"use strict";return ('+exp+')')());d.textContent=exp;}catch{d.textContent="Error";exp="";}}`
  },
  {
    id: "quiz",
    name: "Quiz & Trivia App",
    desc: "Multiple-choice quiz with live score tracker",
    icon: "help-circle",
    html: `<div class="qbox">
  <div class="meta"><span>Question <b id="qNum">1</b></span><span>Score: <b id="qScore">0</b></span></div>
  <h2 id="qText">Loading...</h2>
  <div id="opts" class="opts"></div>
</div>`,
    css: `body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f3f4fa;font-family:system-ui,sans-serif;padding:18px}
.qbox{width:100%;max-width:360px;background:#fff;border-radius:26px;padding:22px;box-shadow:0 14px 34px rgba(15,23,42,.08)}
.meta{display:flex;justify-content:space-between;font-size:12px;font-weight:700;color:#6d28d9;margin-bottom:10px}
h2{font-size:17px;margin:0 0 16px}.opts{display:grid;gap:10px}
.opts button{padding:12px 14px;border-radius:14px;border:1px solid #e2e8f0;background:#f8fafc;text-align:left;font-weight:700;font-size:13px}`,
    js: `const qs=[{q:"Android APK stands for?",a:["Android Package Kit","App Public Key","Auto Program Kit"],c:0},{q:"Which language powers Flutter?",a:["Python","Dart","Ruby"],c:1},{q:"HTML stands for?",a:["Hyper Text Markup Language","High Tech Mail Link","Home Tool Mode"],c:0}];
let idx=0,score=0;
function showQ(){
  if(idx>=qs.length){document.querySelector(".qbox").innerHTML=\`<h2>Finished!</h2><p>Your Score: \${score}/\${qs.length}</p><button onclick="idx=0;score=0;location.reload()">Play Again</button>\`;return;}
  document.getElementById("qNum").textContent=(idx+1)+"/"+qs.length;
  document.getElementById("qText").textContent=qs[idx].q;
  document.getElementById("opts").innerHTML=qs[idx].a.map((o,i)=>\`<button onclick="ans(\${i})">\${o}</button>\`).join("");
}
function ans(i){if(i===qs[idx].c)score++;document.getElementById("qScore").textContent=score;idx++;showQ();}
showQ();`
  },
  {
    id: "tasbih",
    name: "Digital Tasbih Counter",
    desc: "Clean tap counter with reset & vibration",
    icon: "heart",
    html: `<div class="box">
  <p class="sub">Digital Counter</p>
  <div id="cnt" class="num">0</div>
  <button class="tap" onclick="inc()">TAP</button>
  <button class="rst" onclick="rst()">Reset</button>
</div>`,
    css: `body{margin:0;min-height:100vh;display:grid;place-items:center;background:#071318;color:#fff;font-family:system-ui,sans-serif}
.box{text-align:center}.sub{color:#5eead4;font-weight:700;letter-spacing:1px;text-transform:uppercase;font-size:12px}
.num{font-size:64px;font-weight:800;margin:12px 0 24px}
.tap{width:160px;height:160px;border-radius:50%;border:none;background:linear-gradient(135deg,#14b8a6,#0d9488);color:#fff;font-size:24px;font-weight:800;box-shadow:0 16px 36px rgba(20,184,166,.35)}
.tap:active{transform:scale(.95)}.rst{display:block;margin:20px auto 0;background:transparent;border:1px solid rgba(255,255,255,.2);color:#94a3b8;padding:8px 18px;border-radius:99px;font-weight:700}`,
    js: `let c=Number(localStorage.getItem("tasbih_c")||0);document.getElementById("cnt").textContent=c;
function inc(){c++;localStorage.setItem("tasbih_c",c);document.getElementById("cnt").textContent=c;if(navigator.vibrate)navigator.vibrate(20);}
function rst(){c=0;localStorage.setItem("tasbih_c",0);document.getElementById("cnt").textContent=0;}`
  }
];

window.WEVLO_TEMPLATES = WEVLO_TEMPLATES;
window.WEVLO_WEB_TEMPLATES = WEVLO_WEB_TEMPLATES;

function addProjectToZipFolder(zipFolder, proj, includeAndroid = true) {
  const pkg = proj.pkgName || "com.wevlo.app";
  const pkgPath = pkg.replace(/\./g, "/");
  const appName = proj.appName || proj.name || "WevloApp";
  const verName = proj.versionName || "1.0.0";
  const verCode = proj.versionCode || 1;

  let htmlBody = proj.html || "";
  let cssBody = proj.css || "";
  let jsBody = proj.js || "";

  if (Array.isArray(proj.files) && proj.files.length > 0) {
    const hFile = proj.files.find((f) => f.name === "index.html") || proj.files.find((f) => f.name.endsWith(".html"));
    if (hFile) htmlBody = hFile.content || "";
    const cFiles = proj.files.filter((f) => f.name.endsWith(".css"));
    if (cFiles.length) cssBody = cFiles.map((f) => f.content || "").join("\n");
    const jFiles = proj.files.filter((f) => f.name.endsWith(".js"));
    if (jFiles.length) jsBody = jFiles.map((f) => f.content || "").join("\n");
    proj.files.forEach((f) => zipFolder.file((includeAndroid ? "www/" : "") + f.name, f.content || ""));
  } else {
    if (!includeAndroid) {
      zipFolder.file("index.html", htmlBody);
      zipFolder.file("styles.css", cssBody);
      zipFolder.file("script.js", jsBody);
    }
  }

  if (!includeAndroid) return;

  const fullHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"><title>${appName}</title><style>${cssBody}</style></head><body>${htmlBody}<script>${jsBody}<\/script></body></html>`;

  zipFolder.file("version.json", JSON.stringify({ versionCode: verCode, versionName: verName, appName }, null, 2));
  if (!Array.isArray(proj.files) || !proj.files.length) zipFolder.file("www/index.html", fullHtml);
  zipFolder.file(
    `app/src/main/java/${pkgPath}/MainActivity.java`,
    `package ${pkg};\nimport android.app.Activity;\nimport android.os.Bundle;\nimport android.webkit.WebView;\npublic class MainActivity extends Activity {\n  @Override protected void onCreate(Bundle b) {\n    super.onCreate(b);\n    WebView w = new WebView(this);\n    w.getSettings().setJavaScriptEnabled(true);\n    w.getSettings().setDomStorageEnabled(true);\n    w.loadUrl("file:///android_asset/index.html");\n    setContentView(w);\n  }\n}`
  );
  zipFolder.file("app/src/main/assets/index.html", fullHtml);
  zipFolder.file(
    "app/src/main/AndroidManifest.xml",
    `<?xml version="1.0" encoding="utf-8"?><manifest xmlns:android="http://schemas.android.com/apk/res/android"><uses-permission android:name="android.permission.INTERNET"/><application android:label="${appName}" android:usesCleartextTraffic="true"><activity android:name=".MainActivity" android:exported="true"><intent-filter><action android:name="android.intent.action.MAIN"/><category android:name="android.intent.category.LAUNCHER"/></intent-filter></activity></application></manifest>`
  );
  zipFolder.file(
    "app/build.gradle",
    `plugins { id 'com.android.application' }\nandroid {\n  namespace '${pkg}'\n  compileSdk 34\n  defaultConfig { applicationId "${pkg}"; minSdk 24; targetSdk 34; versionCode ${verCode}; versionName "${verName}" }\n  compileOptions { sourceCompatibility JavaVersion.VERSION_17; targetCompatibility JavaVersion.VERSION_17 }\n}`
  );
  zipFolder.file("build.gradle", `plugins { id 'com.android.application' version '8.5.2' apply false }`);
  zipFolder.file("gradle.properties", `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8\nandroid.useAndroidX=true\nandroid.nonTransitiveRClass=true`);
  zipFolder.file("settings.gradle", `pluginManagement{repositories{google();mavenCentral();gradlePluginPortal()}}\ndependencyResolutionManagement{repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS);repositories{google();mavenCentral()}}\nrootProject.name = "${appName.replace(/[^a-zA-Z0-9_-]/g, "") || "WevloApp"}"\ninclude ':app'`);
}

async function ensureJSZipGlobal() {
  if (typeof JSZip !== "undefined") return JSZip;
  await new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";
    s.onload = res;
    s.onerror = rej;
    document.head.appendChild(s);
  });
  return window.JSZip;
}

function triggerZipDownload(blob, fileName) {
  if (typeof saveAs === "function") {
    saveAs(blob, fileName);
  } else {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    a.click();
  }
}

// Export 1 project (as Android Studio ZIP or clean Web files ZIP)
async function exportFullAndroidZip(projId = null, includeAndroid = true) {
  await ensureJSZipGlobal();
  const zip = new JSZip();
  const st = window.state;
  const activeProj = (projId && st?.projects?.find((p) => p.id === projId)) || st?.projects?.find((p) => p.id === st.activeProjectId) || st?.projects?.[0];

  if (activeProj) {
    addProjectToZipFolder(zip, activeProj, includeAndroid);
  } else {
    zip.file("app/src/main/java/com/wevlo/app/MainActivity.java", "package com.wevlo.app;\nimport android.app.Activity;\npublic class MainActivity extends Activity {}");
    zip.file("app/src/main/AndroidManifest.xml", '<?xml version="1.0" encoding="utf-8"?><manifest xmlns:android="http://schemas.android.com/apk/res/android"><application android:label="WevloApp"></application></manifest>');
    zip.file("app/build.gradle", "plugins { id 'com.android.application' }\nandroid { namespace 'com.wevlo.app'; compileSdk 34 }");
    zip.file("settings.gradle", 'rootProject.name = "WevloApp"\ninclude ":app"');
  }

  const blob = await zip.generateAsync({ type: "blob" });
  const slug = (activeProj?.name || "wevlo_project").toLowerCase().replace(/[^a-z0-9]/g, "_");
  triggerZipDownload(blob, `${slug}${includeAndroid ? "_android" : "_web"}.zip`);
  window.showToast?.(`✔ "${activeProj?.name || "Project"}" (.ZIP) ডাউনলোড হয়েছে!`, "success");
}

async function exportSingleProjectZip(projId = null) {
  return exportFullAndroidZip(projId, true);
}

// Export ALL local projects into ONE Master ZIP
async function exportAllProjectsZip() {
  const st = window.state;
  const projects = st?.projects || [];
  if (!projects.length) {
    return window.showToast?.("কোনো লোকাল প্রজেক্ট নেই!", "error");
  }
  await ensureJSZipGlobal();
  const zip = new JSZip();
  const usedNames = new Set();

  projects.forEach((proj, idx) => {
    let folderName = (proj.name || `project_${idx + 1}`).trim().replace(/[^a-zA-Z0-9._-]/g, "_") || `project_${idx + 1}`;
    if (usedNames.has(folderName)) folderName = `${folderName}_${idx + 1}`;
    usedNames.add(folderName);
    const sub = zip.folder(folderName);
    addProjectToZipFolder(sub, proj, true);
  });

  zip.file("wevlo-projects-manifest.json", JSON.stringify({ exportedAt: new Date().toISOString(), count: projects.length, projects: projects.map((p) => ({ id: p.id, name: p.name, type: p.type, pkgName: p.pkgName })) }, null, 2));

  const blob = await zip.generateAsync({ type: "blob" });
  triggerZipDownload(blob, `wevlo-all-projects-${new Date().toISOString().slice(0, 10)}.zip`);
  window.showToast?.(`✔ সব ${projects.length}টি প্রজেক্ট একসাথে .ZIP হিসেবে ডাউনলোড হয়েছে!`, "success");
}

function exportStudioBackupJson() {
  const st = window.state || {};
  const backup = {
    wevloBackupVersion: 2,
    exportedAt: new Date().toISOString(),
    profile: st.profile || {},
    projects: st.projects || [],
    files: st.files || [],
    buildHistory: st.buildHistory || [],
    web2app: st.web2app || {},
    buildConfig: st.buildConfig || {}
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `wevlo-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  if (window.showToast) window.showToast("✔ Full Studio Backup (.json) ডাউনলোড হয়েছে!", "success");
}

function importStudioBackupJson(event) {
  const file = event?.target?.files?.[0];
  if (event?.target) event.target.value = "";
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!data || (!Array.isArray(data.projects) && !Array.isArray(data.buildHistory))) {
        throw new Error("Invalid Wevlo backup JSON!");
      }
      const st = window.state;
      if (Array.isArray(data.projects)) {
        const existingIds = new Set((st.projects || []).map((p) => p.id));
        const merged = [...(st.projects || [])];
        data.projects.forEach((p) => {
          if (!existingIds.has(p.id)) merged.push(p);
        });
        st.projects = merged;
        if (!st.activeProjectId && st.projects[0]) st.activeProjectId = st.projects[0].id;
        localStorage.setItem("wevlo_projects", JSON.stringify(st.projects));
        if (st.activeProjectId) localStorage.setItem("wevlo_active_project", st.activeProjectId);
      }
      if (Array.isArray(data.files)) {
        st.files = data.files;
        localStorage.setItem("wevlo_files", JSON.stringify(st.files));
      }
      if (Array.isArray(data.buildHistory)) {
        st.buildHistory = data.buildHistory.slice(0, 30);
        localStorage.setItem("wevlo_build_history", JSON.stringify(st.buildHistory));
      }
      if (data.profile) {
        st.profile = { ...st.profile, ...data.profile };
        localStorage.setItem("wevlo_profile", JSON.stringify(st.profile));
      }
      if (window.render) window.render();
      if (window.showToast) window.showToast("✔ Studio Backup সফলভাবে Restore হয়েছে!", "success");
    } catch (e) {
      if (window.showToast) window.showToast("Restore failed: " + e.message, "error");
    }
  };
  reader.readAsText(file);
}

function openCloudBuildTerminal() {
  if (window.state?.selectedGhRepo && window.resumeGithubIde) {
    window.state.ghMobileTab = "build";
    window.resumeGithubIde();
  } else if (window.navigate) {
    window.navigate("#/github-build");
  }
}

function openTemplateSelectorModal() {
  if (window.navigate) {
    window.navigate("#/templates");
  } else {
    const list = Object.values(WEVLO_TEMPLATES).map((t) => `• ${t.name} (${t.desc})`).join("\n");
    alert("📦 রেডিমেড স্টার্টার টেমপ্লেটসমূহ:\n" + list);
  }
}

window.exportFullAndroidZip = exportFullAndroidZip;
window.exportSingleProjectZip = exportSingleProjectZip;
window.exportAllProjectsZip = exportAllProjectsZip;
window.exportStudioBackupJson = exportStudioBackupJson;
window.importStudioBackupJson = importStudioBackupJson;
window.openCloudBuildTerminal = openCloudBuildTerminal;
window.openTemplateSelectorModal = openTemplateSelectorModal;
// === END OF FILE: wevlo-pro-engine.js ===