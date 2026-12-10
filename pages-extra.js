// === START: pages-extra.js — PART 1 OF 2 ===

import { generatePrivacyPolicyText, generatePrivacyPolicyHtml, openQrShareModal } from "./studio-tools.js";

export function renderExtraPages(ctx) {
  const { state, saveProjects, navigate, showToast, render, openConfirmModal } = ctx;

  const docGuides = [
    { cat: "Getting started", route: "#/settings", title: "Connect Google, GitHub & AI", desc: "Sign in, sync projects to Firestore, or add Gemini/OpenAI API keys.", body: "Open Settings to connect Google (Firebase Cloud Sync), GitHub (OAuth or Personal Access Token), or paste a Gemini/OpenAI/Groq API key for AI Error Fixing." },
    { cat: "Getting started", route: "#/", title: "Dashboard", desc: "Your studio home: projects, languages, and shortcuts.", body: "Create web projects, open the multi-language GitHub IDE, or launch Website-to-App." },
    { cat: "Getting started", route: "#/projects", title: "My Projects", desc: "Create, search, and manage local web projects.", body: "Edit HTML/CSS/JS projects, preview across screen sizes, or package into an Android APK." },
    { cat: "Build apps", route: "#/web2app", title: "Website to App Pro", desc: "Turn any https website into a full-featured Android APK.", body: "Includes Pull-to-Refresh, File Upload, Offline Fallback page, Download Manager, External App links (WhatsApp/Tel), Bottom Bar & Fixed Keystore." },
    { cat: "Build apps", route: "#/editor", title: "Web Code Editor + Live Console", desc: "Write HTML, CSS, and JS with Find/Replace & JS Console.", body: "Full-screen mobile-friendly code editor with Find & Replace, Format Code, symbol bar, and Live Preview with integrated JS Console." },
    { cat: "Tools", route: "#/preview", title: "Device Preview", desc: "Test your web project on phone, tablet, and desktop sizes.", body: "Switch between Phone, Tablet, and Desktop viewports with live JS Console inspection." },
    { cat: "Build apps", route: "#/build", title: "Build APK", desc: "Package a local web project into an installable Android APK.", body: "Configure Android permissions (Camera, Location, Mic, Storage, Notifications), WebView settings, and build via GitHub Actions." },
    { cat: "GitHub Build", route: "#/github-build", title: "GitHub IDE Pro", desc: "Java, Kotlin, Flutter, Capacitor JS & Python + AI & Icon Studio.", body: "Browse, rename, download & upload files, generate mipmap App Icons, view Commit History & Rollback, fix errors with AI, and share APKs via QR Code." },
    { cat: "GitHub Build", route: "#/builds", title: "Build History & QR Share", desc: "Track all past APK builds and share via QR codes.", body: "View recent cloud builds, download APKs, open GitHub runs, or generate instant QR codes to install APKs on any phone." },
    { cat: "Tools", route: "#/privacy-gen", title: "Privacy Policy Generator", desc: "Generate Play Store-ready Privacy Policy HTML.", body: "Create a compliant Privacy Policy page for Google Play Console in 1 click based on your app permissions." },
    { cat: "Tools", route: "#/icons", title: "Icon Library", desc: "Free outline icons for your projects.", body: "Search Lucide icons and copy HTML tags with one click." },
    { cat: "Tools", route: "#/secure-converter", title: "Secure Converter", desc: "Encode HTML source code before bundling.", body: "Convert HTML into Base64 loader or hex entities." }
  ];

  const faqs = [
    ["What is the difference between APK and AAB?", "APK installs directly on Android phones. AAB is required by Google Play Store."],
    ["How does Auto-Update work without deleting the old app?", "Wevlo preserves your permanent keystore (keystore/wevlo_release.jks), keeps the same Package ID, and auto-increments versionCode."],
    ["How do I use AI Error Fixer?", "Add a free Gemini, Groq, or OpenAI API key in Settings → AI Assistant. Then tap 'Fix with AI' inside the IDE Editor or Build Problems tab."],
    ["How do I backup all my local projects?", "Go to Settings → Studio Backup & Restore to export/import a .json backup or enable Firebase Cloud Sync."],
    ["Are my GitHub & AI tokens safe?", "Yes, tokens and API keys stay strictly inside your browser storage and are never sent to any third-party Wevlo server."]
  ];

  const glossary = [
    ["APK", "Installable Android app package."],
    ["AAB", "Android App Bundle for Google Play."],
    ["Keystore (.jks)", "Digital signing certificate required to update apps."],
    ["Gradle", "Android build automation system."],
    ["WebView", "Embedded browser container for web-to-app builds."],
    ["PWA", "Progressive Web App installable on mobile home screen."]
  ];

  if (!state.privGen) {
    state.privGen = {
      appName: state.web2app?.appName || "My Android App",
      devName: state.profile?.name || "Wevlo Developer",
      email: "support@example.com",
      internet: true,
      camera: false,
      location: false,
      storage: false,
      admob: false,
      firebase: false
    };
  }

  function encodeUtf8Base64(str) {
    let bin = "";
    new TextEncoder().encode(str || "").forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin);
  }

  window.openGuideDetail = (idx) => {
    const g = docGuides[idx];
    if (!g) return;
    document.getElementById("guideCatBadge").textContent = g.cat;
    document.getElementById("guideTitle").textContent = g.title;
    document.getElementById("guideBody").textContent = g.body;
    document.getElementById("guideActionBtn").onclick = () => {
      const m = document.getElementById("guideModal");
      m.classList.add("hidden");
      m.classList.remove("flex");
      navigate(g.route);
    };
    const m = document.getElementById("guideModal");
    m.classList.remove("hidden");
    m.classList.add("flex");
  };

  window.runSecureConvert = () => {
    const raw = document.getElementById("secInput").value;
    const mode = document.getElementById("secMode").value;
    if (!raw.trim()) return showToast("Please paste HTML code first!", "error");
    const out =
      mode === "base64"
        ? `<!-- Protected by Wevlo -->\n<script>document.write(new TextDecoder().decode(Uint8Array.from(atob("${encodeUtf8Base64(raw)}"), c => c.charCodeAt(0))));<\/script>`
        : `<div>${Array.from(raw).map((c) => "&#x" + c.charCodeAt(0).toString(16) + ";").join("")}</div>`;
    state.secOutput = out;
    document.getElementById("secOutput").value = out;
    showToast("Converted!", "success");
  };

  window.applySecuredToProject = () => {
    const out = document.getElementById("secOutput").value;
    const proj = state.projects.find((p) => p.id === state.activeProjectId) || state.projects[0];
    if (!proj || !out) return showToast("No active project or output found!", "error");
    proj.html = out;
    if (Array.isArray(proj.files)) {
      const htmlF = proj.files.find((f) => f.name.endsWith(".html"));
      if (htmlF) htmlF.content = out;
    }
    saveProjects();
    showToast(`Applied to "${proj.name}"!`, "success");
  };

  window.cloneLabProject = (idx) => {
    const items = [
      { name: "Neon Task Tracker", html: `<div class="app"><h2>My Tasks</h2><div class="row"><input id="t" placeholder="New task..."/><button onclick="add()">Add</button></div><ul id="l"></ul></div>`, css: `body{font-family:system-ui,sans-serif;background:#0f172a;color:#fff;padding:24px;margin:0}.app{max-width:420px;margin:0 auto}.row{display:flex;gap:8px}input{flex:1;padding:10px;border-radius:12px;border:none}button{padding:10px 16px;border-radius:12px;background:#7c3aed;color:#fff;border:none;font-weight:700}ul{padding:0;list-style:none;margin-top:16px}li{background:rgba(255,255,255,.08);padding:10px 14px;border-radius:12px;margin-bottom:8px;display:flex;justify-content:space-between}`, js: `function add(){const v=document.getElementById('t');if(v.value.trim()){const li=document.createElement('li');li.innerHTML='<span>'+v.value+'</span><button onclick="this.parentElement.remove()">✓</button>';document.getElementById('l').appendChild(li);v.value='';}}` },
      { name: "Flashlight UI", html: `<div class="center"><button onclick="toggleLight(this)">POWER</button><p id="st">OFF</p></div>`, css: `body{margin:0;display:grid;place-items:center;height:100vh;background:#090912;color:#fff;font-family:sans-serif;transition:.25s}.center{text-align:center}button{width:140px;height:140px;border-radius:99px;background:#6d28d9;color:#fff;border:none;font-weight:800;font-size:18px;box-shadow:0 12px 32px rgba(109,40,217,.4)}.on{background:#facc15;color:#0f172a;box-shadow:0 0 60px #facc15}`, js: `function toggleLight(b){b.classList.toggle('on');const on=b.classList.contains('on');document.body.style.background=on?'#fef9c3':'#090912';document.getElementById('st').textContent=on?'ON':'OFF';}` },
      { name: "Business Bio Card", html: `<div class="card"><div class="badge">PRO</div><h1>Studio Digital</h1><p>Web &amp; Mobile Apps Builder</p><a href="mailto:hello@example.com">Email Us</a></div>`, css: `body{background:#ece8ff;font-family:system-ui,sans-serif;padding:30px;display:grid;place-items:center;min-height:100vh;margin:0}.card{background:#fff;padding:28px;border-radius:24px;text-align:center;max-width:300px;width:100%;box-shadow:0 16px 36px rgba(15,23,42,.08)}.badge{display:inline-block;background:#ede9fe;color:#6d28d9;padding:4px 12px;border-radius:99px;font-size:11px;font-weight:800}a{display:inline-block;margin-top:12px;background:#6d28d9;color:#fff;text-decoration:none;padding:10px 20px;border-radius:99px;font-weight:700;font-size:13px}`, js: `` },
      { name: "Pomodoro Focus Timer", html: `<div class="box"><h3>Focus Timer</h3><div id="tm" class="tm">25:00</div><div class="btns"><button onclick="startT()">Start</button><button onclick="resetT()">Reset</button></div></div>`, css: `body{margin:0;min-height:100vh;display:grid;place-items:center;background:#111021;color:#fff;font-family:system-ui,sans-serif}.box{text-align:center;background:#1b1836;padding:28px;border-radius:28px;width:260px}.tm{font-size:48px;font-weight:800;margin:12px 0}.btns{display:flex;gap:8px;justify-content:center}button{padding:10px 18px;border:none;border-radius:12px;background:#7c3aed;color:#fff;font-weight:700}`, js: `let s=1500,iv=null;function upd(){const m=String(Math.floor(s/60)).padStart(2,'0'),sc=String(s%60).padStart(2,'0');document.getElementById('tm').textContent=m+':'+sc;}function startT(){if(iv)return;iv=setInterval(()=>{if(s>0){s--;upd();}else{clearInterval(iv);iv=null;alert('Focus session done!');}},1000);}function resetT(){clearInterval(iv);iv=null;s=1500;upd();}` }
    ];
    const it = items[idx];
    if (!it) return;
    state.projects.unshift({
      id: "proj_" + Date.now(),
      name: it.name,
      type: "html",
      html: it.html,
      css: it.css,
      js: it.js,
      updatedAt: new Date().toLocaleDateString()
    });
    state.activeProjectId = state.projects[0].id;
    saveProjects();
    navigate("#/editor");
  };

  window.uploadFileManagerItem = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 1024 * 1024) return showToast("Please choose a file smaller than 1MB.", "error");
    const r = new FileReader();
    r.onload = () => {
      state.files.unshift({
        id: "f_" + Date.now(),
        name: file.name,
        size: (file.size / 1024).toFixed(1) + " KB",
        type: file.type || "file",
        dataUrl: r.result
      });
      localStorage.setItem("wevlo_files", JSON.stringify(state.files));
      render();
      showToast(`Uploaded ${file.name}!`, "success");
    };
    r.readAsDataURL(file);
  };

  window.deleteFileItem = (id) =>
    openConfirmModal({
      title: "Delete File?",
      message: "Remove this file from local storage?",
      onConfirm: () => {
        state.files = state.files.filter((f) => f.id !== id);
        localStorage.setItem("wevlo_files", JSON.stringify(state.files));
        render();
      }
    });

  window.copyLucideIconSvg = (name) => {
    navigator.clipboard?.writeText(`<i data-lucide="${name}"></i>`);
    showToast(`Copied ${name}!`, "success");
  };

  window.copyPrivacyPolicyText = async () => {
    const txt = generatePrivacyPolicyText(state.privGen);
    try {
      await navigator.clipboard.writeText(txt);
      showToast("Privacy Policy copied!", "success");
    } catch {
      showToast("Clipboard blocked!", "error");
    }
  };

  window.downloadPrivacyPolicyHtml = () => {
    const html = generatePrivacyPolicyHtml(state.privGen);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    a.download = "privacy-policy.html";
    a.click();
    showToast("Downloaded privacy-policy.html!", "success");
  };

  window.clearBuildHistoryList = () =>
    openConfirmModal({
      title: "Clear Build History?",
      message: "Remove all saved build logs from history?",
      onConfirm: () => {
        state.buildHistory = [];
        localStorage.setItem("wevlo_build_history", "[]");
        render();
        showToast("Build history cleared!", "info");
      }
    });

  window.shareBuildQr = (url, name) => openQrShareModal(url, `Download ${name || "APK"}`);

  switch (state.route) {
    case "#/secure-converter":
      return `
        <div class="wevlo-card p-5 space-y-4">
          <div class="flex items-center justify-between">
            <h1 class="text-xl font-extrabold">Secure Converter</h1>
            <select id="secMode" class="border border-soft rounded-xl px-3 py-1.5 text-xs font-bold bg-transparent">
              <option value="base64">Base64 JS Loader</option>
              <option value="entities">HTML Hex Entities</option>
            </select>
          </div>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <textarea id="secInput" rows="9" placeholder="<h1>Paste HTML...</h1>" class="w-full bg-slate-950 text-sky-300 font-mono text-xs p-3.5 rounded-2xl focus:outline-none"></textarea>
            <textarea id="secOutput" rows="9" readonly class="w-full bg-slate-950 text-emerald-300 font-mono text-xs p-3.5 rounded-2xl focus:outline-none">${state.secOutput || ""}</textarea>
          </div>
          <div class="flex flex-wrap gap-2">
            <button onclick="runSecureConvert()" class="btn-purple px-5 py-2.5 rounded-full text-xs font-bold">Convert</button>
            <button onclick="applySecuredToProject()" class="border border-soft px-4 py-2.5 rounded-full text-xs font-bold">Apply to Active Project</button>
          </div>
        </div>`;

    case "#/lab":
      return `
        <h1 class="text-xl font-extrabold">Starter Lab</h1>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${[
            ["Neon Task Tracker", "Interactive dark to-do app with delete"],
            ["Flashlight UI", "One-tap light mode toggle interface"],
            ["Business Bio Card", "Clean developer/brand profile card"],
            ["Pomodoro Focus Timer", "25-minute countdown focus timer app"]
          ]
            .map(
              ([t, desc], i) => `
            <div class="wevlo-card wevlo-card-hover p-5 space-y-3">
              <h3 class="font-bold text-base">${t}</h3>
              <p class="text-xs text-muted">${desc}</p>
              <button onclick="cloneLabProject(${i})" class="w-full btn-purple py-2.5 rounded-full text-xs font-bold">Clone &amp; Edit →</button>
            </div>`
            )
            .join("")}
        </div>`;
// === END: pages-extra.js — PART 1 OF 2 ===// Created with Wevlo Studio
// === START: pages-extra.js — PART 2 OF 2 ===

    case "#/files":
      return `
        <div class="wevlo-card p-5 space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h2 class="font-extrabold text-lg">Local File Manager</h2>
              <p class="text-xs text-muted">Store small local assets up to 1MB.</p>
            </div>
            <label class="btn-purple px-4 py-2 rounded-full text-xs font-bold cursor-pointer">+ Upload<input type="file" class="hidden" onchange="uploadFileManagerItem(event)"/></label>
          </div>
          ${
            state.files.length === 0
              ? `<p class="text-center text-xs text-muted py-8">No files yet.</p>`
              : state.files
                  .map(
                    (f) => `
                <div class="p-3 rounded-2xl border border-soft flex justify-between items-center text-xs gap-2">
                  <div class="min-w-0">
                    <b class="truncate block">${f.name}</b>
                    <span class="text-muted">${f.size}</span>
                  </div>
                  <div class="flex items-center gap-3 shrink-0">
                    <a href="${f.dataUrl}" download="${f.name}" class="text-violet-600 font-bold">Download</a>
                    <button onclick="deleteFileItem('${f.id}')" class="text-rose-500 font-bold">Delete</button>
                  </div>
                </div>`
                  )
                  .join("")
          }
        </div>`;

    case "#/icons": {
      const icons = ["home", "rocket", "code-2", "smartphone", "globe", "folder", "settings", "shield-check", "lock", "eye", "download", "github", "zap", "heart", "star", "search", "user", "upload", "terminal", "cpu", "camera", "map-pin", "bell", "qr-code", "sparkles", "history", "share-2", "trash-2", "play", "check-circle"];
      const q = (state.iconSearch || "").toLowerCase();
      return `
        <div class="wevlo-card p-5 space-y-4">
          <div class="flex flex-wrap justify-between items-center gap-2">
            <h2 class="font-extrabold text-lg">Icon Library</h2>
            <input value="${state.iconSearch || ""}" oninput="state.iconSearch=this.value;render()" placeholder="Search icons..." class="border border-soft rounded-full px-4 py-1.5 text-xs bg-transparent"/>
          </div>
          <div class="grid grid-cols-4 sm:grid-cols-6 gap-3">
            ${icons
              .filter((i) => i.includes(q))
              .map(
                (ic) => `
              <button onclick="copyLucideIconSvg('${ic}')" class="p-3 rounded-2xl border border-soft wevlo-card-hover flex flex-col items-center gap-1.5">
                <i data-lucide="${ic}" class="w-5 h-5 text-violet-600"></i>
                <span class="text-[10px] truncate w-full text-center">${ic}</span>
              </button>`
              )
              .join("")}
          </div>
        </div>`;
    }

    case "#/docs": {
      const q = (state.docSearch || "").toLowerCase();
      const cat = state.docCat || "All";
      const cats = ["All", "Getting started", "Build apps", "GitHub Build", "Tools"];
      const filtered = docGuides
        .map((g, i) => ({ ...g, idx: i }))
        .filter((g) => (cat === "All" || g.cat === cat) && (g.title.toLowerCase().includes(q) || g.desc.toLowerCase().includes(q)));
      return `
        <div class="hero-lavender rounded-[24px] p-5 space-y-3">
          <h1 class="text-xl font-extrabold">Help &amp; Documentation</h1>
          <input value="${state.docSearch || ""}" oninput="state.docSearch=this.value;render()" placeholder="Search guides..." class="w-full bg-white text-slate-900 rounded-full px-4 py-2 text-xs"/>
          <div class="flex flex-wrap gap-1.5">
            ${cats.map((c) => `<button onclick="state.docCat='${c}';render()" class="px-3 py-1 rounded-full text-[11px] font-bold ${cat === c ? "btn-purple" : "bg-white text-slate-700"}">${c}</button>`).join("")}
          </div>
        </div>
        <div class="wevlo-card p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          ${filtered
            .map(
              (g) => `
            <button onclick="openGuideDetail(${g.idx})" class="text-left p-3.5 rounded-2xl border border-soft wevlo-card-hover">
              <p class="font-bold text-xs">${g.title}</p>
              <p class="text-[11px] text-muted mt-1">${g.desc}</p>
            </button>`
            )
            .join("")}
        </div>
        <div class="wevlo-card p-5 space-y-2">
          ${faqs.map(([qT, a]) => `<details class="p-3 rounded-2xl border border-soft text-xs"><summary class="font-bold cursor-pointer">${qT}</summary><p class="text-muted mt-2">${a}</p></details>`).join("")}
        </div>
        <div class="wevlo-card p-5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          ${glossary.map(([t, d]) => `<div class="p-2.5 rounded-xl border border-soft"><b>${t}:</b> ${d}</div>`).join("")}
        </div>`;
    }

    case "#/privacy-gen": {
      const pg = state.privGen;
      const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      const previewTxt = generatePrivacyPolicyText(pg);
      const pgToggle = (lbl, key) => `
        <label class="flex items-center justify-between py-2.5 px-1 cursor-pointer">
          <span class="font-semibold">${lbl}</span>
          <input type="checkbox" ${pg[key] ? "checked" : ""} onchange="state.privGen['${key}']=this.checked; render()" class="accent-violet-600 w-4 h-4"/>
        </label>`;
      return `
        <div class="hero-lavender rounded-[26px] p-5 flex items-center justify-between gap-3">
          <div>
            <h1 class="text-xl font-extrabold text-slate-900">Play Store <span class="text-violet-700">Privacy Generator</span></h1>
            <p class="text-[11px] text-slate-600 mt-0.5">Generate ready-to-host HTML Privacy Policy in 1 click</p>
          </div>
          <span class="w-12 h-12 rounded-2xl icon-box-purple flex items-center justify-center shrink-0"><i data-lucide="file-check-2" class="w-6 h-6"></i></span>
        </div>
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div class="lg:col-span-5 wevlo-card p-5 space-y-3">
            <div><label class="font-bold text-muted">App Name</label><input value="${esc(pg.appName)}" oninput="state.privGen.appName=this.value; document.getElementById('pgPreviewArea').value=window.__genPgTxt()" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent font-semibold"/></div>
            <div><label class="font-bold text-muted">Developer / Company Name</label><input value="${esc(pg.devName)}" oninput="state.privGen.devName=this.value; document.getElementById('pgPreviewArea').value=window.__genPgTxt()" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent font-semibold"/></div>
            <div><label class="font-bold text-muted">Contact Email</label><input value="${esc(pg.email)}" oninput="state.privGen.email=this.value; document.getElementById('pgPreviewArea').value=window.__genPgTxt()" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent font-mono"/></div>
            <div class="surface-soft border border-soft rounded-2xl px-3.5 divide-y border-soft">
              ${pgToggle("Internet Access", "internet")}
              ${pgToggle("Camera Permission", "camera")}
              ${pgToggle("GPS Location", "location")}
              ${pgToggle("Storage / Media Upload", "storage")}
              ${pgToggle("Google AdMob Ads", "admob")}
              ${pgToggle("Firebase Auth / Sync", "firebase")}
            </div>
            <div class="grid grid-cols-2 gap-2 pt-1">
              <button onclick="copyPrivacyPolicyText()" class="py-3 rounded-2xl border border-soft font-bold">Copy Text</button>
              <button onclick="downloadPrivacyPolicyHtml()" class="btn-purple py-3 rounded-2xl font-bold">⬇ Download .html</button>
            </div>
          </div>
          <div class="lg:col-span-7 wevlo-card p-5 space-y-2">
            <p class="font-extrabold text-sm">Live Policy Preview</p>
            <textarea id="pgPreviewArea" rows="18" readonly class="w-full surface-soft border border-soft rounded-2xl p-4 font-mono text-[11px] leading-relaxed focus:outline-none">${esc(previewTxt)}</textarea>
          </div>
        </div>
        <script style="display:none"></script>`;
    }

    case "#/builds": {
      const list = state.buildHistory || [];
      const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      return `
        <div class="wevlo-card p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 class="text-lg sm:text-xl font-extrabold flex items-center gap-2"><i data-lucide="history" class="w-5 h-5 text-violet-600"></i> Cloud Build History (${list.length})</h1>
            <p class="text-xs text-muted mt-0.5">Recent APK/AAB builds with instant QR sharing &amp; downloads</p>
          </div>
          <div class="flex gap-2">
            <button onclick="navigate('#/github-build')" class="btn-purple px-4 py-2.5 rounded-2xl text-xs font-bold">+ New Build</button>
            ${list.length ? `<button onclick="clearBuildHistoryList()" class="border border-soft px-3.5 py-2.5 rounded-2xl text-xs font-bold text-rose-500">Clear</button>` : ""}
          </div>
        </div>
        ${
          list.length === 0
            ? `<div class="wevlo-card p-10 text-center space-y-3 text-xs"><i data-lucide="package" class="w-10 h-10 mx-auto text-muted"></i><p class="font-bold text-sm">No build history yet</p><p class="text-muted">Run a cloud build in GitHub IDE, Web2App, or Build APK to track APKs here.</p></div>`
            : `<div class="space-y-3">${list
                .map((b) => {
                  const badge =
                    b.status === "success"
                      ? `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-600">SUCCESS</span>`
                      : b.status === "failed"
                      ? `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/15 text-rose-600">FAILED</span>`
                      : `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-600">RUNNING</span>`;
                  const shareLink = b.apkUrl || b.runUrl || "";
                  return `
                  <div class="wevlo-card p-4 sm:p-5 space-y-3 text-xs">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div class="min-w-0">
                        <div class="flex items-center gap-2 flex-wrap">
                          <b class="text-sm font-extrabold truncate">${esc(b.repoFull || b.appName || "App Build")}</b>
                          ${badge}
                          ${b.framework ? `<span class="px-2 py-0.5 rounded-full bg-violet-500/12 text-violet-700 font-bold text-[10px] uppercase">${esc(b.framework)}</span>` : ""}
                        </div>
                        <p class="text-[11px] text-muted mt-0.5">v${esc(b.versionName || "1.0.0")} (#${esc(b.versionCode || "1")}) • ${esc(b.task || "assembleDebug")} • ${esc(b.time || "")}</p>
                      </div>
                      <div class="flex items-center gap-1.5 flex-wrap">
                        ${shareLink ? `<button data-url="${esc(shareLink)}" data-name="${esc(b.apkName || b.repoFull || "APK")}" onclick="shareBuildQr(this.dataset.url, this.dataset.name)" class="px-3 py-2 rounded-xl surface-soft border border-soft font-bold flex items-center gap-1"><i data-lucide="qr-code" class="w-3.5 h-3.5 text-violet-600"></i> QR</button>` : ""}
                        ${b.apkUrl ? `<button data-api="${esc(b.apkApiUrl || "")}" data-name="${esc(b.apkName || "app-release.apk")}" data-url="${esc(b.apkUrl)}" onclick="window.downloadBuiltApkAsset ? downloadBuiltApkAsset(this.dataset.api, this.dataset.name, this.dataset.url) : window.open(this.dataset.url,'_blank')" class="btn-purple px-3.5 py-2 rounded-xl font-bold">⬇ APK ${b.apkSize ? `(${esc(b.apkSize)})` : ""}</button>` : ""}
                        ${b.runUrl ? `<a href="${esc(b.runUrl)}" target="_blank" class="px-3 py-2 rounded-xl border border-soft font-bold">Run ↗</a>` : ""}
                      </div>
                    </div>
                  </div>`;
                })
                .join("")}</div>`
        }`;
    }

    case "#/privacy":
      return `
        <div class="wevlo-card p-6 space-y-3 text-xs">
          <h1 class="text-xl font-extrabold">Privacy Policy</h1>
          <p class="text-muted">Your local projects stay on your device (or optionally sync to your own Firebase account), and your GitHub projects are stored directly in your own GitHub repositories.</p>
        </div>`;
  }
  return "";
}
// === END: pages-extra.js — PART 2 OF 2 ===