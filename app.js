// === START: app.js — PART 1 OF 3 ===

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  GithubAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { renderExtraPages } from "./pages-extra.js";
import {
  renderProCodeEditor,
  renderProGithubBuild,
  buildConsoleInjectedHtml,
  fetchGithubActionsDiagnostics
} from "./ide-editors.js";
import { generateWorkflowYaml, injectAndroidPermissionsToManifest } from "./gradle-analyzer.js";
import {
  AI_PROVIDERS,
  openQrShareModal,
  getAiConfig,
  saveAiConfig,
  testStudioAI,
  callStudioAI,
  generatePrivacyPolicyText
} from "./studio-tools.js";
import { syncWorkspaceToCloud, pullWorkspaceFromCloud, generateProWebViewJavaSource } from "./firebase-sync.js";

// ======================================================
// 1. Firebase Auth & Firestore Config
// ======================================================
const firebaseConfig = {
  apiKey: "AIzaSyBXUklgCWDOujtIuSZvW_VDnEVu6WKFrNA",
  authDomain: "hwllo-cdde8.firebaseapp.com",
  projectId: "hwllo-cdde8",
  storageBucket: "hwllo-cdde8.firebasestorage.app",
  messagingSenderId: "814010361703",
  appId: "1:814010361703:web:7ae39494076f943b2a71c2"
};

let fbApp = null;
let auth = null;
try {
  fbApp = initializeApp(firebaseConfig);
  auth = getAuth(fbApp);
} catch (err) {
  console.warn("Firebase init error:", err.message);
}

// ======================================================
// 2. Global State (Personal Studio + Cloud Sync + Build History)
// ======================================================
const savedProfile = JSON.parse(localStorage.getItem("wevlo_profile") || "null");
const savedGhSession = JSON.parse(localStorage.getItem("wevlo_gh_session") || "null");

const state = {
  route: window.location.hash || "#/",
  theme: localStorage.getItem("wevlo_theme") || "light",
  user: null,
  profile: savedProfile || { name: "", pkgPrefix: "com.wevlo" },
  githubToken: sessionStorage.getItem("wevlo_gh_token") || null,
  githubUser: JSON.parse(sessionStorage.getItem("wevlo_gh_user") || "null"),
  githubRepos: [],
  repoFilter: "",
  selectedGhRepo: savedGhSession?.repo || "",
  ghBranch: savedGhSession?.branch || "main",
  ghIdeActivePath: savedGhSession?.activePath || "",
  ghOpenTabs: savedGhSession?.openTabs || [],
  ghManualFw: savedGhSession?.manualFw || null,
  ghIdeOpen: false,
  newRepoLang: "java",
  projects: JSON.parse(localStorage.getItem("wevlo_projects") || "[]"),
  projSearch: "",
  activeProjectId: localStorage.getItem("wevlo_active_project") || null,
  activities: JSON.parse(localStorage.getItem("wevlo_activities") || "[]"),
  files: JSON.parse(localStorage.getItem("wevlo_files") || "[]"),
  buildHistory: JSON.parse(localStorage.getItem("wevlo_build_history") || "[]"),
  lastCloudSync: localStorage.getItem("wevlo_last_sync") || "",
  previewDevice: "phone",
  previewConsoleOpen: false,
  previewConsoleLogs: [],
  modalType: "html",
  buildConfig: {
    appName: "",
    pkgName: "com.wevlo.app",
    versionName: "1.0.0",
    versionCode: 1,
    fullscreen: false,
    jsEnabled: true,
    domStorage: true,
    autoBump: true,
    forceUpdate: false,
    fileUpload: true,
    downloadMgr: true,
    offlinePage: true,
    pullRefresh: true,
    externalLinks: true,
    permCamera: false,
    permLocation: false,
    permAudio: false,
    permStorage: false,
    permNotify: false
  },
  web2app: {
    url: "https://example.com",
    appName: "My Web App",
    pkgName: "com.wevlo.mywebapp",
    versionName: "1.0.0",
    versionCode: 1,
    fullscreen: false,
    autoBump: true,
    forceUpdate: false,
    pullRefresh: true,
    offlinePage: true,
    fileUpload: true,
    downloadMgr: true,
    externalLinks: true,
    bottomNav: false,
    pkgEdited: false
  }
};

// ======================================================
// 3. Theme, Modals & Utility Helpers
// ======================================================
function applyTheme() {
  document.documentElement.setAttribute("data-theme", state.theme);
  const lbl = document.getElementById("themeLabel");
  const ic = document.getElementById("themeIcon");
  if (lbl) lbl.textContent = state.theme === "dark" ? "Dark" : "Light";
  if (ic) ic.setAttribute("data-lucide", state.theme === "dark" ? "moon" : "sun");
}
applyTheme();

window.toggleTheme = () => {
  state.theme = state.theme === "light" ? "dark" : "light";
  localStorage.setItem("wevlo_theme", state.theme);
  applyTheme();
  if (window.lucide) window.lucide.createIcons();
};

function saveProjects() {
  localStorage.setItem("wevlo_projects", JSON.stringify(state.projects));
  if (state.activeProjectId) localStorage.setItem("wevlo_active_project", state.activeProjectId);
  else localStorage.removeItem("wevlo_active_project");
}

function saveBuildHistoryEntry(entry) {
  const list = state.buildHistory || [];
  const idx = list.findIndex((x) => x.buildUid === entry.buildUid);
  if (idx >= 0) list[idx] = { ...list[idx], ...entry };
  else list.unshift(entry);
  state.buildHistory = list.slice(0, 30);
  localStorage.setItem("wevlo_build_history", JSON.stringify(state.buildHistory));
}

function addActivity(text) {
  state.activities.unshift({ text, time: new Date().toLocaleTimeString() });
  state.activities = state.activities.slice(0, 8);
  localStorage.setItem("wevlo_activities", JSON.stringify(state.activities));
}

function getActiveProject() {
  return state.projects.find((p) => p.id === state.activeProjectId) || state.projects[0] || null;
}

function slugifyPkgPart(raw, fallback = "myapp") {
  const s = (raw || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return (s ? s.replace(/^[0-9]+/, "") : "") || fallback;
}

function sanitizePkgId(raw, fallback = "com.wevlo.myapp") {
  const clean = (raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, "")
    .replace(/\.+/g, ".")
    .replace(/^\.+|\.+$/g, "");
  const parts = clean.split(".").map((p) => p.replace(/^[^a-z]+/, "")).filter(Boolean);
  return parts.length >= 2 ? parts.join(".") : fallback;
}

function escapeXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeHtmlAttr(str) {
  return escapeXml(str).replace(/'/g, "&#39;");
}

let confirmCallback = null;
function openConfirmModal({ title, message, onConfirm }) {
  document.getElementById("confirmTitle").textContent = title;
  document.getElementById("confirmMsg").textContent = message;
  confirmCallback = onConfirm;
  const m = document.getElementById("confirmModal");
  m.classList.remove("hidden");
  m.classList.add("flex");
}

window.closeConfirmModal = () => {
  const m = document.getElementById("confirmModal");
  m.classList.add("hidden");
  m.classList.remove("flex");
};

document.getElementById("confirmOkBtn")?.addEventListener("click", () => {
  if (confirmCallback) confirmCallback();
  window.closeConfirmModal();
});

let toastTimer = null;
window.showToast = (msg, type = "info") => {
  const t = document.getElementById("toast");
  if (!t) return;
  t.textContent = msg;
  const bg = type === "error" ? "bg-rose-600" : type === "success" ? "bg-emerald-600" : "bg-slate-900";
  t.className = `fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-[80] text-white text-xs font-bold px-5 py-2.5 rounded-full shadow-2xl max-w-[92vw] text-center ${bg}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add("hidden"), 3800);
};

window.resumeGithubIde = async () => {
  if (!state.selectedGhRepo) return window.navigate("#/github-build");
  state.ghIdeOpen = true;
  window.navigate("#/github-build");
  if (!state.ghTreeFiles?.length && window.openGhVsCodeIde) {
    await window.openGhVsCodeIde(state.selectedGhRepo, state.ghBranch || "main");
  }
};

// ======================================================
// 4. Auth + Popup-Free Email & GitHub Token Connect
// ======================================================
function injectPopupFreeAuthUI() {
  const menuBox = document.querySelector("#accountMenu .space-y-2");
  if (menuBox && !document.getElementById("btnEmailLoginMenu")) {
    const emailBtn = document.createElement("button");
    emailBtn.id = "btnEmailLoginMenu";
    emailBtn.className = "w-full flex items-center justify-center gap-2 border border-violet-400/50 bg-violet-500/10 text-violet-700 font-bold text-xs py-3 rounded-2xl transition active:scale-[0.98]";
    emailBtn.textContent = "Email / Password (No Popup)";
    emailBtn.onclick = () => {
      document.getElementById("accountMenu")?.classList.add("hidden");
      window.openEmailAuthModal();
    };
    const ghPatBtn = document.createElement("button");
    ghPatBtn.id = "btnGhTokenMenu";
    ghPatBtn.className = "w-full flex items-center justify-center gap-2 border border-soft hover:bg-violet-500/5 font-semibold text-xs py-2.5 rounded-2xl transition active:scale-[0.98]";
    ghPatBtn.textContent = "GitHub via Token (No Popup)";
    ghPatBtn.onclick = () => {
      document.getElementById("accountMenu")?.classList.add("hidden");
      window.openGhTokenModal();
    };
    menuBox.insertBefore(ghPatBtn, menuBox.children[2] || null);
    menuBox.insertBefore(emailBtn, ghPatBtn);
  }

  if (!document.getElementById("popupFreeAuthModal")) {
    const modal = document.createElement("div");
    modal.id = "popupFreeAuthModal";
    modal.className = "fixed inset-0 z-[65] hidden items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm sm:p-4";
    modal.innerHTML = `
      <div class="surface-card w-full sm:max-w-sm rounded-t-[30px] sm:rounded-[26px] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl animate-slide-up text-xs">
        <div class="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden"></div>
        <div class="flex justify-between items-center">
          <h3 id="pfAuthTitle" class="text-base font-extrabold">Email / Password Login</h3>
          <button onclick="document.getElementById('popupFreeAuthModal').classList.add('hidden'); document.getElementById('popupFreeAuthModal').classList.remove('flex')" class="p-2 rounded-full hover:bg-violet-500/10">✕</button>
        </div>
        <div id="pfEmailBox" class="space-y-3">
          <input id="pfEmailInp" type="email" placeholder="your@email.com" class="studio-input w-full border border-soft rounded-2xl px-4 py-3 text-sm bg-transparent" />
          <input id="pfPassInp" type="password" placeholder="Password (min 6 chars)" class="studio-input w-full border border-soft rounded-2xl px-4 py-3 text-sm bg-transparent" />
          <div class="grid grid-cols-2 gap-2.5">
            <button onclick="submitEmailAuth('login')" class="btn-purple py-3 rounded-2xl font-bold">Sign In</button>
            <button onclick="submitEmailAuth('signup')" class="border border-violet-500 text-violet-700 py-3 rounded-2xl font-bold">Create Account</button>
          </div>
        </div>
        <div id="pfTokenBox" class="hidden space-y-3">
          <p class="text-muted leading-relaxed">Create a Personal Access Token (classic) in GitHub Settings → Developer settings with <b>repo</b> and <b>workflow</b> permissions:</p>
          <input id="pfGhPatInp" type="password" placeholder="ghp_xxxxxxxxxxxx" class="studio-input w-full border border-soft rounded-2xl px-4 py-3 text-sm bg-transparent font-mono" />
          <button onclick="submitGhTokenConnect()" class="w-full btn-purple py-3.5 rounded-2xl font-bold">Connect GitHub</button>
        </div>
      </div>`;
    document.body.appendChild(modal);
  }
}

window.openEmailAuthModal = () => {
  injectPopupFreeAuthUI();
  document.getElementById("pfAuthTitle").textContent = "Email / Password Login";
  document.getElementById("pfEmailBox").classList.remove("hidden");
  document.getElementById("pfTokenBox").classList.add("hidden");
  const m = document.getElementById("popupFreeAuthModal");
  m.classList.remove("hidden");
  m.classList.add("flex");
};

window.openGhTokenModal = () => {
  injectPopupFreeAuthUI();
  document.getElementById("pfAuthTitle").textContent = "Connect GitHub via Token";
  document.getElementById("pfEmailBox").classList.add("hidden");
  document.getElementById("pfTokenBox").classList.remove("hidden");
  const m = document.getElementById("popupFreeAuthModal");
  m.classList.remove("hidden");
  m.classList.add("flex");
};

window.submitEmailAuth = async (mode) => {
  const email = document.getElementById("pfEmailInp")?.value.trim();
  const pass = document.getElementById("pfPassInp")?.value;
  if (!email || !pass || pass.length < 6) {
    return window.showToast("Enter a valid email and at least 6 characters password!", "error");
  }
  try {
    if (mode === "signup") await createUserWithEmailAndPassword(auth, email, pass);
    else await signInWithEmailAndPassword(auth, email, pass);
    const m = document.getElementById("popupFreeAuthModal");
    m.classList.add("hidden");
    m.classList.remove("flex");
    window.showToast("Signed in!", "success");
  } catch (e) {
    window.showToast(e.message, "error");
  }
};

window.submitGhTokenConnect = async () => {
  const tok = document.getElementById("pfGhPatInp")?.value.trim();
  if (!tok) return window.showToast("Please paste your GitHub Token!", "error");
  try {
    state.githubToken = tok;
    const u = await ghFetch("/user");
    state.githubUser = u;
    sessionStorage.setItem("wevlo_gh_token", tok);
    sessionStorage.setItem("wevlo_gh_user", JSON.stringify(u));
    await window.loadGithubRepos();
    const m = document.getElementById("popupFreeAuthModal");
    m.classList.add("hidden");
    m.classList.remove("flex");
    updateAccountUI();
    window.render();
    window.showToast(`GitHub Connected: @${u.login}`, "success");
  } catch (e) {
    state.githubToken = null;
    window.showToast("Invalid or expired token! " + e.message, "error");
  }
};

if (auth) {
  onAuthStateChanged(auth, (u) => {
    state.user = u;
    updateAccountUI();
    if (window.render) window.render();
  });
}

function updateAccountUI() {
  injectPopupFreeAuthUI();
  const av = document.getElementById("userAvatar");
  const accName = document.getElementById("accName");
  const accEmail = document.getElementById("accEmail");
  const btnLogout = document.getElementById("btnLogoutMenu");
  if (!av || !accName || !accEmail || !btnLogout) return;
  if (state.user) {
    const label = state.user.displayName || state.profile.name || state.user.email || "User";
    av.textContent = label[0].toUpperCase();
    accName.textContent = label;
    accEmail.textContent = state.user.email || "Signed in";
    btnLogout.classList.remove("hidden");
  } else if (state.githubUser) {
    av.textContent = state.githubUser.login[0].toUpperCase();
    accName.textContent = state.githubUser.login;
    accEmail.textContent = "GitHub Connected";
    btnLogout.classList.remove("hidden");
  } else {
    av.textContent = "W";
    accName.textContent = "Personal Studio";
    accEmail.textContent = "Connect GitHub or Google";
    btnLogout.classList.add("hidden");
  }
  const ghLbl = document.getElementById("ghMenuLabel");
  if (ghLbl) ghLbl.textContent = state.githubToken ? `GitHub: @${state.githubUser?.login || "Connected"}` : "Connect GitHub Account";
}
updateAccountUI();

let authPopupBusy = false;
window.loginWithGoogle = async () => {
  if (authPopupBusy) return;
  authPopupBusy = true;
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: "select_account" });
  try {
    await signInWithPopup(auth, p);
    window.showToast("Google signed in!", "success");
    document.getElementById("accountMenu").classList.add("hidden");
  } catch (e) {
    if (e.code === "auth/popup-closed-by-user" || e.code === "auth/popup-blocked") {
      window.showToast("Popup blocked! Use Email/Password login.", "error");
      window.openEmailAuthModal();
    } else {
      window.showToast(e.message, "error");
    }
  } finally {
    authPopupBusy = false;
  }
};

window.loginWithGithub = async () => {
  if (authPopupBusy) return;
  authPopupBusy = true;
  const p = new GithubAuthProvider();
  p.addScope("repo");
  p.addScope("workflow");
  try {
    const res = await signInWithPopup(auth, p);
    const cred = GithubAuthProvider.credentialFromResult(res);
    if (cred?.accessToken) {
      state.githubToken = cred.accessToken;
      sessionStorage.setItem("wevlo_gh_token", cred.accessToken);
      state.githubUser = await ghFetch("/user");
      sessionStorage.setItem("wevlo_gh_user", JSON.stringify(state.githubUser));
      await window.loadGithubRepos();
      updateAccountUI();
      window.render();
      window.showToast("GitHub connected!", "success");
    }
    document.getElementById("accountMenu").classList.add("hidden");
  } catch (e) {
    if (e.code === "auth/popup-closed-by-user" || e.code === "auth/popup-blocked") {
      window.showToast("GitHub popup blocked! Connect using a Token.", "error");
      window.openGhTokenModal();
    } else {
      window.showToast(e.message, "error");
    }
  } finally {
    authPopupBusy = false;
  }
};

window.confirmLogout = () =>
  openConfirmModal({
    title: "Disconnect Accounts?",
    message: "Sign out and clear cached GitHub & Google session?",
    onConfirm: async () => {
      try {
        if (auth) await signOut(auth);
      } catch {}
      state.user = null;
      state.githubToken = null;
      state.githubUser = null;
      state.githubRepos = [];
      state.ghIdeOpen = false;
      state.selectedGhRepo = "";
      state._loadedIdeRepo = "";
      state.ghDrafts = {};
      state.ghDirtyMap = {};
      sessionStorage.clear();
      localStorage.removeItem("wevlo_gh_session");
      document.getElementById("accountMenu").classList.add("hidden");
      updateAccountUI();
      window.render();
      window.showToast("Disconnected!", "info");
    }
  });

// ======================================================
// 5. Sidebar & Navigation
// ======================================================
const sidebarMenu = [
  { route: "#/", label: "Dashboard", icon: "home" },
  { route: "#/github-build", label: "GitHub IDE", icon: "github" },
  { route: "#/projects", label: "My Projects", icon: "folder" },
  { route: "#/editor", label: "Web Editor", icon: "code-2" },
  { route: "#/web2app", label: "Website to App", icon: "globe" },
  { route: "#/build", label: "Build APK", icon: "smartphone" },
  { route: "#/builds", label: "Build History", icon: "history" },
  { route: "#/preview", label: "Device Preview", icon: "eye" },
  { route: "#/templates", label: "Templates", icon: "layout-grid" },
  { route: "#/lab", label: "Starter Lab", icon: "flask-conical" },
  { route: "#/files", label: "File Manager", icon: "folder-open" },
  { route: "#/icons", label: "Icon Library", icon: "shapes" },
  { route: "#/privacy-gen", label: "Privacy Generator", icon: "file-check-2" },
  { route: "#/secure-converter", label: "Secure Converter", icon: "shield-check" },
  { route: "#/docs", label: "Documentation", icon: "book-open" },
  { route: "#/settings", label: "Settings", icon: "settings" }
];
const pageTitles = Object.fromEntries(sidebarMenu.map((i) => [i.route, i.label]));

window.navigate = (r) => {
  state.route = r;
  if (window.location.hash !== r) window.location.hash = r;
  window.toggleDrawer(false);
  window.render();
  window.scrollTo({ top: 0, behavior: "smooth" });
};

window.addEventListener("hashchange", () => {
  const next = window.location.hash || "#/";
  if (state.route !== next) {
    state.route = next;
    window.render();
  }
});

window.toggleDrawer = (open) => {
  document.getElementById("sidebar").classList.toggle("-translate-x-full", !open);
  document.getElementById("drawerOverlay").classList.toggle("hidden", !open);
};

window.toggleAccountMenu = () => document.getElementById("accountMenu").classList.toggle("hidden");

function renderHeaderAndNav() {
  const resumeBtn =
    state.githubToken && state.selectedGhRepo
      ? `<button onclick="resumeGithubIde(); toggleDrawer(false)" class="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl mb-2 bg-violet-600/15 text-violet-700 font-bold text-xs"><span class="truncate">⚡ Resume: ${escapeHtmlAttr(state.selectedGhRepo.split("/")[1])}</span><span>→</span></button>`
      : "";

  document.getElementById("sidebarNav").innerHTML =
    resumeBtn +
    sidebarMenu
      .map((item) => {
        const active = state.route === item.route;
        return `<button onclick="navigate('${item.route}')" class="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl transition ${active ? "bg-violet-500/15 text-violet-700 font-bold" : "text-muted hover:bg-violet-500/5"}"><i data-lucide="${item.icon}" class="w-4 h-4"></i><span>${item.label}</span></button>`;
      })
      .join("");

  document.querySelectorAll(".bnav-item").forEach((b) => b.classList.toggle("active", b.dataset.bnav === state.route));
  const subpages = ["#/build", "#/builds", "#/github-build", "#/lab", "#/files", "#/icons", "#/privacy-gen", "#/secure-converter", "#/docs", "#/privacy"];
  const hl = document.getElementById("headerLeft");
  const curTitle = pageTitles[state.route] || "Wevlo Studio";
  hl.innerHTML = subpages.includes(state.route)
    ? `<button onclick="navigate('#/')" class="w-9 h-9 rounded-2xl surface-card flex items-center justify-center active:scale-95 transition shrink-0"><i data-lucide="arrow-left" class="w-4 h-4"></i></button><span class="font-extrabold text-base sm:text-lg truncate">${curTitle}</span>`
    : `<button onclick="toggleDrawer(true)" class="lg:hidden p-2 -ml-1.5 rounded-xl hover:bg-violet-500/10 active:scale-95 transition shrink-0"><i data-lucide="menu" class="w-5 h-5"></i></button><a href="#/" onclick="navigate('#/'); return false;" class="flex items-center gap-2 lg:hidden min-w-0"><span class="w-8 h-8 rounded-xl icon-box-purple flex items-center justify-center shrink-0"><svg width="16" height="12" viewBox="0 0 36 28" fill="none"><path d="M3 5L10.5 22L18 9L25.5 22L33 5" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="text-base font-extrabold tracking-tight truncate">Wevlo</span></a><span class="hidden lg:inline-block font-extrabold text-base truncate">${curTitle}</span>`;
}

window.openNewProjectModal = (type = "html") => {
  window.selectModalType(type);
  document.getElementById("modalProjName").value = "";
  const m = document.getElementById("newProjectModal");
  m.classList.remove("hidden");
  m.classList.add("flex");
};

window.closeNewProjectModal = () => {
  const m = document.getElementById("newProjectModal");
  m.classList.add("hidden");
  m.classList.remove("flex");
};

window.selectModalType = (t) => {
  state.modalType = t;
  document.querySelectorAll(".ptype-card").forEach((c) => c.classList.toggle("active", c.dataset.ptype === t));
};

window.confirmCreateProject = () => {
  const name = document.getElementById("modalProjName").value.trim() || `Project ${state.projects.length + 1}`;
  const slug = slugifyPkgPart(name, "app" + (state.projects.length + 1));
  const prefix = sanitizePkgId(state.profile?.pkgPrefix || "com.wevlo", "com.wevlo");
  state.projects.unshift({
    id: "proj_" + Date.now(),
    name,
    type: state.modalType,
    url: "https://example.com",
    pkgName: `${prefix}.${slug}`,
    versionName: "1.0.0",
    versionCode: 1,
    html: `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>${name}</title></head><body><div class="card"><h1>${name}</h1><p>Built with Wevlo</p><button onclick="go()">Get Started</button></div></body></html>`,
    css: `body{font-family:sans-serif;background:#f6f6fb;display:grid;place-items:center;min-height:100vh;margin:0}.card{background:#fff;padding:28px;border-radius:20px;text-align:center}button{background:#6d28d9;color:#fff;border:none;padding:10px 22px;border-radius:99px;font-weight:bold}`,
    js: `function go(){alert("Hello from ${name}!")}`,
    updatedAt: new Date().toLocaleDateString()
  });
  state.activeProjectId = state.projects[0].id;
  saveProjects();
  addActivity(`Created "${name}"`);
  window.closeNewProjectModal();
  window.navigate(state.modalType === "webview" ? "#/web2app" : "#/editor");
};
// === END: app.js — PART 1 OF 3 ===
// === START: app.js — PART 2 OF 3 ===

// ======================================================
// 6. GitHub REST API (No-Cache) & Pro Web2App / HTML APK Pipeline
// ======================================================
function toBase64(str) {
  let bin = "";
  new TextEncoder().encode(str || "").forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

function fromBase64(b64) {
  const clean = (b64 || "").replace(/\s/g, "");
  if (!clean) return "";
  const binStr = atob(clean);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

async function ghFetch(path, options = {}) {
  const res = await fetch("https://api.github.com" + path, {
    cache: "no-store",
    ...options,
    headers: {
      Authorization: "Bearer " + state.githubToken,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `GitHub Error (${res.status})`);
  return data;
}

window.loadGithubRepos = async () => {
  if (!state.githubToken) return;
  try {
    state.githubRepos = await ghFetch("/user/repos?sort=updated&per_page=100");
  } catch {}
};

window.downloadPipelineKeystore = async (repoNameRaw) => {
  if (!state.githubToken) return window.showToast("Please connect GitHub first!", "error");
  const safeRepo = (repoNameRaw || "wevlo-app").trim().replace(/\s+/g, "-").replace(/[^a-zA-Z0-9._-]/g, "-").replace(/^-+|-+$/g, "") || "wevlo-app";
  try {
    const owner = state.githubUser?.login || (await ghFetch("/user")).login;
    const repoFull = `${owner}/${safeRepo}`;
    window.showToast(`Fetching Keystore (.jks) from ${safeRepo}...`, "info");
    const data = await ghFetch(`/repos/${repoFull}/contents/keystore/wevlo_release.jks`);
    const cleanB64 = (data.content || "").replace(/\s/g, "");
    const binStr = atob(cleanB64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
    a.download = `${safeRepo}-release-key.jks`;
    a.click();
    window.showToast("✓ Keystore (.jks) downloaded!", "success");
  } catch {
    window.showToast("No .jks found yet on GitHub. Build once first so GitHub saves it!", "error");
  }
};

window.downloadPipelineApk = async (apiUrl, fileName, browserUrl) => {
  try {
    window.showToast("Downloading " + fileName + "...", "info");
    const res = await fetch(apiUrl, { headers: { Authorization: "Bearer " + state.githubToken, Accept: "application/octet-stream" } });
    if (!res.ok) throw new Error();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(await res.blob());
    a.download = fileName;
    a.click();
  } catch {
    window.open(browserUrl, "_blank");
  }
};

window.downloadPipelineArtifact = async (artifactApiUrl, artifactName, runUrl) => {
  try {
    window.showToast("Extracting APK from Artifact...", "info");
    if (!window.JSZip) {
      await new Promise((res, rej) => {
        const s = document.createElement("script");
        s.src = "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js";
        s.onload = res;
        s.onerror = rej;
        document.head.appendChild(s);
      });
    }
    const res = await fetch(artifactApiUrl, { headers: { Authorization: "Bearer " + state.githubToken, Accept: "application/vnd.github+json" } });
    if (!res.ok) throw new Error();
    const blob = await res.blob();
    const zip = await window.JSZip.loadAsync(blob);
    const apkEntry = Object.values(zip.files).find((f) => !f.dir && f.name.endsWith(".apk"));
    const a = document.createElement("a");
    if (apkEntry) {
      a.href = URL.createObjectURL(await apkEntry.async("blob"));
      a.download = apkEntry.name.split("/").pop() || "app.apk";
      a.click();
    } else {
      a.href = URL.createObjectURL(blob);
      a.download = (artifactName || "app-output") + ".zip";
      a.click();
    }
  } catch {
    if (runUrl) window.open(runUrl, "_blank");
  }
};

window.__pipelineErrorLogs = {};
window.explainPipelineErrorWithAi = async (logElId) => {
  const errText = window.__pipelineErrorLogs[logElId] || "";
  const box = document.getElementById(`${logElId}_ai`);
  if (!box) return;
  box.classList.remove("hidden");
  box.innerHTML = `<span class="spinner"></span> Analyzing GitHub error with AI...`;
  try {
    const reply = await callStudioAI(`Explain why this Android GitHub Actions build failed and how to fix it:\n\n${errText.slice(-3500)}`);
    box.innerHTML = `<div class="font-bold text-violet-700 mb-1">✨ AI Diagnosis:</div><pre class="whitespace-pre-wrap font-mono text-[11px] leading-relaxed">${escapeXml(reply)}</pre>`;
  } catch (e) {
    box.innerHTML = `<span class="text-rose-600 font-bold">${escapeXml(e.message)}</span>`;
  }
};

async function ghPutPipelineFile(repoFull, path, content, branch) {
  let sha;
  try {
    sha = (await ghFetch(`/repos/${repoFull}/contents/${path}?ref=${encodeURIComponent(branch)}`)).sha;
  } catch {}
  return ghFetch(`/repos/${repoFull}/contents/${path}`, {
    method: "PUT",
    body: JSON.stringify({
      message: `Update ${path}`,
      content: toBase64(content),
      branch,
      ...(sha ? { sha } : {})
    })
  });
}

async function resolvePipelineOutputs(repoFull, runId, runNumber) {
  const out = { apk: null, artifact: null };
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const rel = await ghFetch(`/repos/${repoFull}/releases/latest`);
      const asset = rel.assets?.find((a) => a.name.endsWith(".apk"));
      if (asset) { out.apk = asset; break; }
    } catch {}
    try {
      const rels = await ghFetch(`/repos/${repoFull}/releases?per_page=8`);
      const list = Array.isArray(rels) ? rels : [];
      const foundRel =
        list.find((r) => !r.prerelease && runNumber && (r.tag_name || "").endsWith(`-${runNumber}`) && r.assets?.some((a) => a.name.endsWith(".apk"))) ||
        list.find((r) => !r.prerelease && r.assets?.some((a) => a.name.endsWith(".apk")));
      const asset = foundRel?.assets?.find((a) => a.name.endsWith(".apk"));
      if (asset) { out.apk = asset; break; }
    } catch {}
    if (attempt < 2) await new Promise((r) => setTimeout(r, 1500));
  }
  if (runId) {
    try {
      const artRes = await ghFetch(`/repos/${repoFull}/actions/runs/${runId}/artifacts`);
      out.artifact = (artRes.artifacts || []).find((a) => !a.expired && a.name !== "build-logs") || null;
    } catch {}
  }
  return out;
}

async function runGithubApkPipeline({ repoName, appName, pkgName, versionName = "1.0.0", versionCode = 1, fullscreen = false, autoBump = true, forceUpdate = false, permissions = [], onVersionBumped = null, javaSource, logElId }) {
  const logEl = document.getElementById(logElId);
  logEl.classList.remove("hidden");
  logEl.innerHTML = `<div class="flex items-center gap-2 font-bold mb-2"><span class="spinner"></span><span>Building APK on GitHub Actions (Fixed Keystore)...</span></div><div id="${logElId}_l" class="space-y-1"></div>`;
  const logs = document.getElementById(`${logElId}_l`);
  if (!state.githubToken) return (logs.innerHTML = `<span class="text-rose-600 font-bold">Please connect GitHub first!</span>`);

  const cleanPkg = sanitizePkgId(pkgName, "");
  if (!cleanPkg) {
    return (logs.innerHTML = `<span class="text-rose-600 font-bold">Invalid Package Name! Example: com.mycompany.myapp</span>`);
  }
  let safeVerName = (versionName || "1.0.0").trim().replace(/[^a-zA-Z0-9._-]/g, "") || "1.0.0";
  let safeVerCode = Math.max(1, parseInt(versionCode, 10) || 1);
  const safeRepo = (repoName || "wevlo-app").trim().replace(/\s+/g, "-").replace(/[^a-zA-Z0-9._-]/g, "-").replace(/^-+|-+$/g, "") || "wevlo-app";
  const themeAttr = fullscreen ? "@android:style/Theme.DeviceDefault.Light.NoActionBar.Fullscreen" : "@android:style/Theme.DeviceDefault.Light.NoActionBar";

  try {
    const owner = state.githubUser?.login || (await ghFetch("/user")).login;
    const repoFull = `${owner}/${safeRepo}`;
    let branch = "main";
    let repoExists = false;
    let prevRunId = null;

    try {
      const existing = await ghFetch(`/repos/${repoFull}`);
      branch = existing.default_branch || "main";
      repoExists = true;
      const prevLatest = (await ghFetch(`/repos/${repoFull}/actions/runs?per_page=1`)).workflow_runs?.[0];
      if (prevLatest) prevRunId = prevLatest.id;
      logs.innerHTML += `<div>• Updating existing repository <b>${escapeXml(repoFull)}</b> (preserving Keystore)...</div>`;

      if (autoBump) {
        try {
          const oldVjRes = await ghFetch(`/repos/${repoFull}/contents/version.json?ref=${encodeURIComponent(branch)}`);
          const oldVj = JSON.parse(fromBase64(oldVjRes.content || ""));
          const remoteCode = parseInt(oldVj.versionCode, 10) || 1;
          if (remoteCode >= safeVerCode) {
            safeVerCode = remoteCode + 1;
            const vp = (oldVj.versionName || safeVerName).split(".");
            if (vp.length >= 3 && /^\d+$/.test(vp[2])) {
              vp[2] = String(parseInt(vp[2], 10) + 1);
              safeVerName = vp.join(".");
            }
            if (onVersionBumped) onVersionBumped(safeVerName, safeVerCode);
          }
        } catch {}
      }
    } catch {
      const r = await ghFetch("/user/repos", { method: "POST", body: JSON.stringify({ name: safeRepo, private: true, auto_init: true }) });
      branch = r.default_branch || "main";
      await new Promise((res) => setTimeout(res, 800));
      logs.innerHTML += `<div>• Created repository <b>${escapeXml(repoFull)}</b>...</div>`;
    }

    const pkgPath = cleanPkg.replace(/\./g, "/");
    const versionJsonObj = {
      versionCode: safeVerCode,
      versionName: safeVerName,
      appName: appName || safeRepo,
      forceUpdate: !!forceUpdate,
      apkUrl: `https://github.com/${repoFull}/releases/latest/download/app-release.apk`
    };

    const baseManifest = `<?xml version="1.0" encoding="utf-8"?><manifest xmlns:android="http://schemas.android.com/apk/res/android"><uses-permission android:name="android.permission.INTERNET"/><application android:label="${escapeXml(appName)}" android:usesCleartextTraffic="true" android:theme="${themeAttr}"><activity android:name=".MainActivity" android:exported="true" android:configChanges="orientation|screenSize|keyboardHidden"><intent-filter><action android:name="android.intent.action.MAIN"/><category android:name="android.intent.category.LAUNCHER"/></intent-filter></activity></application></manifest>`;
    const finalManifest = injectAndroidPermissionsToManifest(baseManifest, permissions || []);

    const files = [
      { path: "version.json", content: JSON.stringify(versionJsonObj, null, 2) },
      { path: "settings.gradle", content: `pluginManagement{repositories{google();mavenCentral();gradlePluginPortal()}}\ndependencyResolutionManagement{repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS);repositories{google();mavenCentral()}}\nrootProject.name="WevloApp"\ninclude ':app'\n` },
      { path: "build.gradle", content: `plugins{id 'com.android.application' version '8.5.2' apply false}\n` },
      { path: "gradle.properties", content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8\nandroid.useAndroidX=true\nandroid.nonTransitiveRClass=true\n` },
      { path: "app/build.gradle", content: `plugins{id 'com.android.application'}\nandroid{namespace '${cleanPkg}';compileSdk 34;defaultConfig{applicationId "${cleanPkg}";minSdk 24;targetSdk 34;versionCode ${safeVerCode};versionName "${safeVerName}"};compileOptions{sourceCompatibility JavaVersion.VERSION_17;targetCompatibility JavaVersion.VERSION_17}}\n` },
      { path: "app/src/main/AndroidManifest.xml", content: finalManifest },
      { path: `app/src/main/java/${pkgPath}/MainActivity.java`, content: `package ${cleanPkg};\n${javaSource}` },
      { path: ".github/workflows/wevlo-build.yml", content: generateWorkflowYaml(branch, "assembleDebug", safeVerName, false, "java", cleanPkg) }
    ];

    for (const f of files) {
      await ghPutPipelineFile(repoFull, f.path, f.content, branch);
    }
    if (!repoExists) await window.loadGithubRepos();

    const buildUid = "pip_" + Date.now();
    saveBuildHistoryEntry({
      buildUid, repoFull, appName: appName || safeRepo, framework: "java", task: "assembleDebug",
      versionName: safeVerName, versionCode: String(safeVerCode), status: "running", time: new Date().toLocaleString()
    });
    logs.innerHTML += `<div>• Pushed ${cleanPkg} (v${safeVerName}, code ${safeVerCode}) with Zero-Code Auto-Updater &amp; Permanent Keystore. Building APK...</div>`;

    clearInterval(window.__wevloPipelineTimer);
    window.__wevloPipelineTimer = setInterval(async () => {
      try {
        const latest = (await ghFetch(`/repos/${repoFull}/actions/runs?per_page=1`)).workflow_runs?.[0];
        if (!latest) return;
        if (prevRunId && latest.id === prevRunId) return;
        if (latest.status === "completed") {
          clearInterval(window.__wevloPipelineTimer);
          if (latest.conclusion === "success") {
            const { apk, artifact } = await resolvePipelineOutputs(repoFull, latest.id, latest.run_number);
            saveBuildHistoryEntry({
              buildUid, repoFull, appName: appName || safeRepo, framework: "java", task: "assembleDebug",
              versionName: safeVerName, versionCode: String(safeVerCode), status: "success",
              apkUrl: apk?.browser_download_url || "", apkApiUrl: apk?.url || "", apkName: apk?.name || "app-release.apk",
              apkSize: apk ? (apk.size / 1048576).toFixed(2) + " MB" : "", runUrl: latest.html_url, time: new Date().toLocaleString()
            });
            if (apk) {
              logs.innerHTML += `<div class="mt-3 flex flex-wrap gap-2"><button onclick="downloadPipelineApk('${apk.url}','${apk.name}','${apk.browser_download_url}')" class="btn-purple px-4 py-2.5 rounded-2xl text-xs font-bold inline-block">⬇ Download APK (${(apk.size / 1048576).toFixed(2)} MB)</button><button data-url="${escapeHtmlAttr(apk.browser_download_url)}" data-name="${escapeHtmlAttr(apk.name)}" onclick="window.openQrShareModal(this.dataset.url, this.dataset.name)" class="border border-violet-500/40 bg-violet-500/10 text-violet-700 px-4 py-2.5 rounded-2xl text-xs font-bold">📱 QR Share</button><button onclick="downloadPipelineKeystore('${safeRepo}')" class="border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 px-4 py-2.5 rounded-2xl text-xs font-bold inline-block">🔐 Backup Keystore (.jks)</button></div>`;
            }
            if (artifact) {
              logs.innerHTML += `<div class="mt-2"><button onclick="downloadPipelineArtifact('${artifact.archive_download_url}','${artifact.name}','${latest.html_url}')" class="bg-emerald-600 text-white px-4 py-2.5 rounded-2xl text-xs font-bold inline-block">⬇ Download Artifact APK (${(artifact.size_in_bytes / 1048576).toFixed(2)} MB)</button></div>`;
            }
            if (!apk && !artifact) {
              logs.innerHTML += `<div class="text-amber-600 font-bold mt-2">Build succeeded — <a class="underline" target="_blank" href="${latest.html_url}">Open GitHub Run ↗</a></div>`;
            }
          } else {
            saveBuildHistoryEntry({
              buildUid, repoFull, appName: appName || safeRepo, framework: "java", task: "assembleDebug",
              versionName: safeVerName, versionCode: String(safeVerCode), status: "failed",
              runUrl: latest.html_url, time: new Date().toLocaleString()
            });
            const diag = await fetchGithubActionsDiagnostics({ repoFull, runId: latest.id, ghFetch, githubToken: state.githubToken });
            const errCombined = [
              ...(diag.compilerErrors || []).map((e) => `${e.file}:${e.line} — ${e.message}`),
              ...(diag.importantErrors || []),
              diag.rawLogText || ""
            ].filter(Boolean).join("\n");
            window.__pipelineErrorLogs[logElId] = errCombined || `Build Failed (${latest.conclusion})`;

            logs.innerHTML += `
              <div class="mt-3 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/35 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="text-rose-600 font-extrabold">✖ Build Failed (${escapeXml(latest.conclusion)})</span>
                  <div class="flex gap-1.5">
                    <button onclick="explainPipelineErrorWithAi('${logElId}')" class="ai-pill px-3 py-1.5 rounded-xl text-[11px] font-bold">✨ Explain with AI</button>
                    <a class="px-3 py-1.5 rounded-xl border border-soft font-bold" target="_blank" href="${latest.html_url}">GitHub ↗</a>
                  </div>
                </div>
                ${(diag.compilerErrors || []).length ? `<div class="space-y-1">${diag.compilerErrors.slice(0, 6).map((e) => `<div class="p-2 rounded-xl bg-rose-500/10 text-rose-600 font-mono text-[10.5px]"><b>${escapeXml(e.file)}:${e.line}</b> — ${escapeXml(e.message)}</div>`).join("")}</div>` : ""}
                ${diag.rawLogText ? `<pre class="bg-[#0d0c18] text-slate-200 p-3 rounded-xl font-mono text-[10px] max-h-56 overflow-auto whitespace-pre-wrap">${escapeXml(diag.rawLogText.slice(-5000))}</pre>` : ""}
                <div id="${logElId}_ai" class="hidden p-3 rounded-xl surface-card border border-soft"></div>
              </div>`;
          }
        }
      } catch {}
    }, 7000);
  } catch (e) {
    logs.innerHTML += `<div class="text-rose-600 font-bold">${escapeXml(e.message)}</div>`;
  }
}

// ======================================================
// 7. Mobile-First Studio Pages (Dashboard, Projects, Build APK)
// ======================================================
function renderDashboard() {
  const c = state.projects.length;
  const repoCount = (state.githubRepos || []).length;
  const buildCount = (state.buildHistory || []).length;
  const langCards = [
    ["java", "Java Android", "Gradle & XML", "coffee", "bg-amber-500/15 text-amber-600"],
    ["kotlin", "Kotlin Native", "Modern Android", "sparkles", "bg-purple-500/15 text-purple-600"],
    ["flutter", "Flutter Dart", "Cross-Platform", "wind", "bg-sky-500/15 text-sky-600"],
    ["capacitor", "Capacitor JS", "Web to APK", "zap", "bg-emerald-500/15 text-emerald-600"],
    ["python", "Python Kivy", "Buildozer APK", "terminal", "bg-yellow-500/15 text-yellow-600"]
  ];

  return `
    ${state.githubToken && state.selectedGhRepo ? `
    <div onclick="resumeGithubIde()" class="wevlo-card wevlo-card-hover p-3.5 sm:p-4 border-violet-500/35 bg-violet-500/10 flex items-center justify-between gap-3 cursor-pointer">
      <div class="flex items-center gap-3 min-w-0">
        <span class="w-10 h-10 rounded-2xl icon-box-purple flex items-center justify-center shrink-0"><i data-lucide="github" class="w-5 h-5"></i></span>
        <div class="min-w-0">
          <p class="text-[10px] font-extrabold text-violet-600 uppercase tracking-wider">Active Workspace</p>
          <p class="font-extrabold text-sm truncate">${escapeHtmlAttr(state.selectedGhRepo.split("/")[1])} <span class="text-[11px] font-medium text-muted">(${escapeHtmlAttr(state.ghBranch || "main")})</span></p>
        </div>
      </div>
      <span class="btn-purple px-3.5 py-2 rounded-xl text-xs font-bold shrink-0">Open IDE →</span>
    </div>` : ""}

    <!-- Pro Mobile Hero Card -->
    <div class="hero-lavender rounded-[28px] p-5 sm:p-7 relative overflow-hidden">
      <div class="flex items-start justify-between gap-3">
        <div class="space-y-2 max-w-xl">
          <span class="inline-flex items-center gap-1.5 bg-white/85 text-violet-700 text-[10px] font-extrabold px-3 py-1 rounded-full shadow-sm">
            <span class="w-2 h-2 rounded-full bg-emerald-500"></span> Wevlo Pro Studio
          </span>
          <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
            Build &amp; Update Apps <span class="text-violet-700">From Mobile</span>
          </h1>
          <p class="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Java, Kotlin, Flutter, Capacitor &amp; Python — Google AI Studio ও যেকোনো AI API, লাইভ GitHub Error Console, Fixed Keystore ও ZIP Export!
          </p>
        </div>
        <div class="icon-box-purple w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shrink-0">
          <i data-lucide="rocket" class="w-6 h-6 sm:w-7 sm:h-7"></i>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-5">
        <button onclick="openNewProjectModal()" class="btn-purple py-3.5 px-5 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2">
          <i data-lucide="plus-circle" class="w-4 h-4"></i> Create New App
        </button>
        <button onclick="navigate('#/github-build')" class="bg-white/95 text-slate-900 border border-[#e3dff2] py-3.5 px-5 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition">
          <i data-lucide="github" class="w-4 h-4"></i> GitHub Cloud IDE
        </button>
      </div>
    </div>

    <!-- Mobile Horizontal Quick Action Chips -->
    <div class="flex md:hidden items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
      <button onclick="navigate('#/github-build')" class="surface-card px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 shrink-0 active:scale-95 transition">
        <i data-lucide="upload-cloud" class="w-4 h-4 text-violet-600"></i> Import ZIP
      </button>
      <button onclick="navigate('#/builds')" class="surface-card px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 shrink-0 active:scale-95 transition">
        <i data-lucide="history" class="w-4 h-4 text-sky-500"></i> Builds (${buildCount})
      </button>
      <button onclick="exportAllProjectsZip()" class="surface-card px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 shrink-0 active:scale-95 transition">
        <i data-lucide="archive" class="w-4 h-4 text-emerald-500"></i> All ZIP
      </button>
      <button onclick="navigate('#/privacy-gen')" class="surface-card px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 shrink-0 active:scale-95 transition">
        <i data-lucide="file-check-2" class="w-4 h-4 text-amber-500"></i> Privacy Gen
      </button>
    </div>

    <!-- Bento Stats Grid -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div onclick="navigate('#/projects')" class="wevlo-card wevlo-card-hover p-4 flex items-center gap-3 cursor-pointer">
        <span class="w-11 h-11 rounded-2xl bg-violet-500/12 text-violet-600 flex items-center justify-center shrink-0"><i data-lucide="folder" class="w-5 h-5"></i></span>
        <div class="min-w-0"><p class="text-[11px] font-semibold text-muted">Projects</p><p class="text-xl font-extrabold leading-tight">${c}</p></div>
      </div>
      <div onclick="navigate('#/github-build')" class="wevlo-card wevlo-card-hover p-4 flex items-center gap-3 cursor-pointer">
        <span class="w-11 h-11 rounded-2xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0"><i data-lucide="github" class="w-5 h-5"></i></span>
        <div class="min-w-0"><p class="text-[11px] font-semibold text-muted">Repositories</p><p class="text-xl font-extrabold leading-tight">${repoCount}</p></div>
      </div>
      <div onclick="navigate('#/builds')" class="wevlo-card wevlo-card-hover p-4 flex items-center gap-3 cursor-pointer">
        <span class="w-11 h-11 rounded-2xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0"><i data-lucide="history" class="w-5 h-5"></i></span>
        <div class="min-w-0"><p class="text-[11px] font-semibold text-muted">APK Builds</p><p class="text-xl font-extrabold leading-tight">${buildCount}</p></div>
      </div>
      <div onclick="navigate('#/settings')" class="wevlo-card wevlo-card-hover p-4 flex items-center gap-3 cursor-pointer">
        <span class="w-11 h-11 rounded-2xl bg-amber-500/12 text-amber-500 flex items-center justify-center shrink-0"><i data-lucide="sparkles" class="w-5 h-5"></i></span>
        <div class="min-w-0"><p class="text-[11px] font-semibold text-muted">AI &amp; GitHub</p><p class="text-sm font-extrabold truncate">${getAiConfig().apiKey ? "AI Ready" : state.githubToken ? "Git Ready" : "Setup"}</p></div>
      </div>
    </div>

    <!-- Swipeable Multi-Language Carousel -->
    <div class="space-y-2.5">
      <div class="flex items-center justify-between px-1">
        <h2 class="font-extrabold text-sm sm:text-base flex items-center gap-2"><i data-lucide="cpu" class="w-4 h-4 text-violet-600"></i> Multi-Language Studio</h2>
        <span class="text-[11px] font-bold text-violet-600">5 Frameworks →</span>
      </div>
      <div class="flex sm:grid sm:grid-cols-5 gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1">
        ${langCards.map(([id, title, sub, ic, badgeCls]) => `
          <button onclick="openStudioLanguage('${id}')" class="snap-start min-w-[148px] sm:min-w-0 wevlo-card wevlo-card-hover p-3.5 text-left flex flex-col gap-2.5 shrink-0">
            <span class="w-9 h-9 rounded-xl ${badgeCls} flex items-center justify-center"><i data-lucide="${ic}" class="w-4 h-4"></i></span>
            <div>
              <p class="font-extrabold text-xs sm:text-sm">${title}</p>
              <p class="text-[10px] text-muted mt-0.5">${sub}</p>
            </div>
          </button>`).join("")}
      </div>
    </div>

    <!-- Quick Tools Grid -->
    <div class="wevlo-card p-4 sm:p-5 space-y-3">
      <h2 class="font-extrabold text-sm sm:text-base flex items-center gap-2"><i data-lucide="sparkles" class="w-4 h-4 text-violet-600"></i> Quick Tools</h2>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        ${[
          ["New Project", "Create Web App", "rocket", "bg-violet-500/12 text-violet-600", "openNewProjectModal()"],
          ["Web Editor", "AI + JS Console", "code-2", "bg-sky-500/12 text-sky-600", "navigate('#/editor')"],
          ["GitHub IDE", "Logs & Icon Studio", "github", "bg-slate-500/12 text-main", "navigate('#/github-build')"],
          ["Website to App", "Web2App Pro", "globe", "bg-emerald-500/12 text-emerald-600", "navigate('#/web2app')"],
          ["Build APK", "Permissions + APK", "smartphone", "bg-rose-500/12 text-rose-500", "navigate('#/build')"],
          ["Build History", "APKs & QR Share", "history", "bg-indigo-500/12 text-indigo-600", "navigate('#/builds')"],
          ["Templates", "Ready Starter Apps", "layout-grid", "bg-amber-500/12 text-amber-500", "navigate('#/templates')"],
          ["AI & Settings", "All Free/Paid Keys", "settings", "bg-cyan-500/12 text-cyan-600", "navigate('#/settings')"]
        ].map(([l, sub, ic, bg, act]) => `
          <button onclick="${act}" class="surface-soft border border-soft wevlo-card-hover rounded-2xl p-3 flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2 text-left">
            <span class="w-10 h-10 rounded-xl ${bg} flex items-center justify-center shrink-0"><i data-lucide="${ic}" class="w-5 h-5"></i></span>
            <div class="min-w-0">
              <span class="text-xs font-extrabold block truncate">${l}</span>
              <span class="text-[10px] text-muted block truncate sm:hidden">${sub}</span>
            </div>
          </button>`).join("")}
      </div>
    </div>`;
}

function renderProjects() {
  const filtered = state.projects.filter((p) => p.name.toLowerCase().includes(state.projSearch.toLowerCase()));
  if (state.projects.length === 0) {
    return `
      <div class="wevlo-card p-8 sm:p-12 border-2 border-dashed border-soft text-center space-y-4">
        <span class="w-14 h-14 rounded-2xl icon-box-purple mx-auto flex items-center justify-center"><i data-lucide="folder-plus" class="w-7 h-7"></i></span>
        <div class="space-y-1">
          <h2 class="text-lg font-extrabold">No web projects yet</h2>
          <p class="text-xs text-muted">Create an HTML, Multi-File, or WebView app to get started.</p>
        </div>
        <button onclick="openNewProjectModal()" class="btn-purple px-6 py-3 rounded-2xl text-xs font-bold">+ Create Project</button>
      </div>`;
  }
  return `
    <div class="space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h1 class="text-lg sm:text-xl font-extrabold">My Projects (${filtered.length})</h1>
        <div class="flex items-center gap-2">
          <button onclick="exportAllProjectsZip()" class="surface-card border border-emerald-500/40 text-emerald-700 px-3.5 py-2.5 rounded-2xl text-xs font-bold shrink-0">📦 Export ALL (.zip)</button>
          <button onclick="openNewProjectModal()" class="btn-purple px-4 py-2.5 rounded-2xl text-xs font-bold shrink-0">+ New</button>
        </div>
      </div>
      <input value="${escapeHtmlAttr(state.projSearch)}" oninput="state.projSearch=this.value;render()" placeholder="Search your projects..." class="studio-input w-full surface-card border border-soft rounded-2xl px-4 py-2.5 text-xs focus:outline-none focus:border-violet-500"/>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
      ${filtered.map((p) => `
        <div class="wevlo-card wevlo-card-hover p-4 sm:p-5 space-y-3.5">
          <div class="flex justify-between items-start gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <h3 class="font-extrabold text-sm sm:text-base truncate">${escapeHtmlAttr(p.name)}</h3>
                <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-violet-500/12 text-violet-600 uppercase shrink-0">${escapeHtmlAttr(p.type)}</span>
              </div>
              <p class="text-[11px] text-muted font-mono truncate mt-0.5">${p.pkgName ? escapeHtmlAttr(p.pkgName) : "Local web project"}</p>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <button onclick="exportSingleProjectZip('${p.id}')" title="Export Project as ZIP" class="p-2 rounded-xl text-emerald-600 hover:bg-emerald-500/10"><i data-lucide="download" class="w-4 h-4"></i></button>
              <button onclick="confirmDeleteProject('${p.id}')" class="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
            </div>
          </div>
          <div class="grid grid-cols-3 gap-2 pt-1">
            <button onclick="openProjectInEditor('${p.id}')" class="btn-purple py-2.5 rounded-xl text-xs font-bold">Edit</button>
            <button onclick="openProjectInPreview('${p.id}')" class="surface-soft border border-soft py-2.5 rounded-xl text-xs font-bold">Preview</button>
            <button onclick="openProjectInBuild('${p.id}')" class="bg-violet-500/12 text-violet-700 py-2.5 rounded-xl text-xs font-bold">Build APK</button>
          </div>
        </div>`).join("")}
    </div>`;
}

function renderBuildApk() {
  const proj = getActiveProject();
  if (!proj) {
    return `<div class="wevlo-card p-8 text-center space-y-3"><h3 class="font-extrabold text-base">No projects to build</h3><button onclick="navigate('#/projects')" class="btn-purple px-6 py-3 rounded-2xl text-xs font-bold">Go to My Projects</button></div>`;
  }
  const prefix = sanitizePkgId(state.profile?.pkgPrefix || "com.wevlo", "com.wevlo");
  const defaultSlug = slugifyPkgPart(proj.name, "myapp");
  if (!proj.pkgName) proj.pkgName = `${prefix}.${defaultSlug}`;
  if (!proj.appName) proj.appName = proj.name;
  if (!proj.versionName) proj.versionName = "1.0.0";
  if (!proj.versionCode) proj.versionCode = 1;
  if (!proj.repoName) proj.repoName = `wevlo-${proj.name.toLowerCase().replace(/[^a-z0-9]/g, "-")}`;

  const b = state.buildConfig;
  const toggleRow = (l, k) => `<div class="flex justify-between items-center py-3 px-1"><span>${l}</span><label class="toggle-switch"><input type="checkbox" ${b[k] ? "checked" : ""} onchange="state.buildConfig['${k}']=this.checked"><span class="toggle-slider"></span></label></div>`;
  return `
    <div class="wevlo-card p-5 space-y-4 text-xs">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-soft">
        <div>
          <b class="text-base font-extrabold">Build APK (${escapeHtmlAttr(proj.name)})</b>
          <p class="text-[11px] text-muted mt-0.5">একই Repo ও Package ID রাখলে আগের অ্যাপ ডিলিট না করেই আপডেট হবে।</p>
        </div>
        <button onclick="downloadPipelineKeystore(document.getElementById('bRepoName')?.value || '${escapeHtmlAttr(proj.repoName)}')" class="px-3.5 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 font-bold">📥 Keystore (.jks)</button>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div><label class="font-bold text-muted">App Name</label><input value="${escapeHtmlAttr(proj.appName)}" oninput="updateActiveProjBuildField('${proj.id}','appName',this.value)" placeholder="My App" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent"/></div>
        <div><label class="font-bold text-muted">Package Name (Unique ID)</label><input value="${escapeHtmlAttr(proj.pkgName)}" oninput="updateActiveProjBuildField('${proj.id}','pkgName',this.value)" placeholder="${prefix}.${defaultSlug}" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent font-mono"/></div>
        <div class="grid grid-cols-2 gap-2.5 sm:col-span-2">
          <div><label class="font-bold text-muted">Version Name</label><input id="bVerName" value="${escapeHtmlAttr(proj.versionName)}" oninput="updateActiveProjBuildField('${proj.id}','versionName',this.value)" placeholder="1.0.0" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent font-mono"/></div>
          <div><label class="font-bold text-muted">Version Code</label><input id="bVerCode" type="number" min="1" value="${escapeHtmlAttr(proj.versionCode)}" oninput="updateActiveProjBuildField('${proj.id}','versionCode',this.value)" placeholder="1" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent font-mono"/></div>
        </div>
        <div class="sm:col-span-2"><label class="font-bold text-muted">GitHub Repository Name</label><input id="bRepoName" value="${escapeHtmlAttr(proj.repoName)}" oninput="updateActiveProjBuildField('${proj.id}','repoName',this.value)" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent font-mono"/></div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div class="divide-y border border-soft rounded-2xl px-3.5 surface-soft font-semibold">
          <div class="py-2.5 text-[11px] font-extrabold text-violet-600 uppercase">App Features</div>
          ${toggleRow("Auto-Increment VersionCode", "autoBump")}
          ${toggleRow("Mandatory / Force Update", "forceUpdate")}
          ${toggleRow("Enable JavaScript", "jsEnabled")}
          ${toggleRow("Enable DOM Storage", "domStorage")}
          ${toggleRow("File Upload Support", "fileUpload")}
          ${toggleRow("Download Manager (PDF/APK)", "downloadMgr")}
          ${toggleRow("Custom Offline Fallback", "offlinePage")}
          ${toggleRow("Pull-to-Refresh", "pullRefresh")}
          ${toggleRow("Fullscreen Mode", "fullscreen")}
        </div>
        <div class="divide-y border border-soft rounded-2xl px-3.5 surface-soft font-semibold h-fit">
          <div class="py-2.5 text-[11px] font-extrabold text-amber-600 uppercase">Android Permissions</div>
          ${toggleRow("Camera (CAMERA)", "permCamera")}
          ${toggleRow("GPS Location (FINE_LOCATION)", "permLocation")}
          ${toggleRow("Microphone (RECORD_AUDIO)", "permAudio")}
          ${toggleRow("Gallery / Media (READ_MEDIA)", "permStorage")}
          ${toggleRow("Notifications (POST_NOTIF)", "permNotify")}
          ${toggleRow("Open External Apps (WA/Tel)", "externalLinks")}
        </div>
      </div>

      <button onclick="buildProjectToApk('${proj.id}')" class="w-full btn-purple py-3.5 rounded-2xl text-sm font-extrabold">🚀 Start Build APK →</button>
      <div id="buildProjLog" class="hidden border border-soft rounded-2xl p-4"></div>
    </div>`;
}
// === END: app.js — PART 2 OF 3 ===
