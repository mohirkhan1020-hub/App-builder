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
import { renderAiStudioPage } from "./ai-studio.js";
import { generateWorkflowYaml, injectAndroidPermissionsToManifest } from "./gradle-analyzer.js";
import {
  AI_PROVIDERS,
  openQrShareModal,
  getAiConfig,
  saveAiConfig,
  getCachedAiModels,
  fetchAvailableAiModels,
  testStudioAI,
  callStudioAI,
  streamStudioAIChat,
  parseAiAgentResponse,
  formatAiMarkdownSafe,
  getCursorSystemPrompt,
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

function safeJsonParse(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

// ======================================================
// 2. Global State
// ======================================================
const savedProfile = safeJsonParse(localStorage.getItem("wevlo_profile"), null);
const savedGhSession = safeJsonParse(localStorage.getItem("wevlo_gh_session"), null);

const state = {
  route: window.location.hash || "#/",
  theme: localStorage.getItem("wevlo_theme") || "light",
  user: null,
  profile: savedProfile || { name: "", pkgPrefix: "com.wevlo" },
  githubToken: sessionStorage.getItem("wevlo_gh_token") || null,
  githubUser: safeJsonParse(sessionStorage.getItem("wevlo_gh_user"), null),
  githubRepos: [],
  repoFilter: "",
  selectedGhRepo: savedGhSession?.repo || "",
  ghBranch: savedGhSession?.branch || "main",
  ghIdeActivePath: savedGhSession?.activePath || "",
  ghOpenTabs: savedGhSession?.openTabs || [],
  ghManualFw: savedGhSession?.manualFw || null,
  ghIdeOpen: false,
  newRepoLang: "java",
  projects: safeJsonParse(localStorage.getItem("wevlo_projects"), []),
  projSearch: "",
  activeProjectId: localStorage.getItem("wevlo_active_project") || null,
  activities: safeJsonParse(localStorage.getItem("wevlo_activities"), []),
  files: safeJsonParse(localStorage.getItem("wevlo_files"), []),
  buildHistory: safeJsonParse(localStorage.getItem("wevlo_build_history"), []),
  lastCloudSync: localStorage.getItem("wevlo_last_sync") || "",
  aiModelsLoading: false,
  aiModelsFreeOnly: false,
  aiModelsError: "",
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
  { route: "#/ai", label: "⚡ Cursor AI Studio", icon: "sparkles" },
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
// 6. GitHub REST API & Pro Web2App / HTML APK Pipeline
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
  box.innerHTML = `<span class="spinner"></span> Cursor AI analyzing GitHub error...`;
  try {
    const reply = await callStudioAI(`Explain clearly why this Android GitHub Actions build failed and give exact fix steps:\n\n${errText.slice(-3500)}`);
    box.innerHTML = `<div class="font-bold text-violet-700 mb-1">✨ Cursor AI Diagnosis:</div><div class="text-[11px] leading-relaxed">${formatAiMarkdownSafe(reply)}</div>`;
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
// 7. Mobile-First Studio Pages (With Cursor AI Command Bar)
// ======================================================
window.launchDashboardCursorPrompt = (preset = null) => {
  const inp = document.getElementById("dashCursorInp");
  const text = (preset !== null ? preset : inp?.value || "").trim();
  if (!text) return window.navigate("#/ai");
  state.aiAutopilot = true;
  state.aiContextMode = "builder";
  window.navigate("#/ai");
  setTimeout(() => {
    window.aiSendPrompt?.(text);
  }, 150);
};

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

    <div class="hero-lavender rounded-[28px] p-5 sm:p-7 relative overflow-hidden space-y-4">
      <div class="flex items-start justify-between gap-3">
        <div class="space-y-2 max-w-xl">
          <span class="inline-flex items-center gap-1.5 bg-white/85 text-violet-700 text-[10px] font-extrabold px-3 py-1 rounded-full shadow-sm">
            <span class="w-2 h-2 rounded-full bg-emerald-500"></span> Cursor AI Powered Studio
          </span>
          <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
            Describe Any App. <span class="text-violet-700">AI Builds It All.</span>
          </h1>
          <p class="text-xs sm:text-sm text-slate-600 leading-relaxed">
            আপনার কিছু লিখতে হবে না — শুধু বলুন কী অ্যাপ চান! Cursor AI নিজেই কোড লিখবে, প্রিভিউ চালাবে, এরর ফিক্স করবে ও APK তৈরি করবে।
          </p>
        </div>
        <div class="icon-box-purple w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shrink-0">
          <i data-lucide="sparkles" class="w-6 h-6 sm:w-7 sm:h-7"></i>
        </div>
      </div>

      <!-- Cursor AI Quick Command Bar right on Home -->
      <div class="surface-card p-2 rounded-2xl border border-violet-500/25 flex items-center gap-2 shadow-lg">
        <input id="dashCursorInp" onkeydown="if(event.key==='Enter') launchDashboardCursorPrompt()" placeholder="e.g. একটি Modern Expense Tracker বা Calculator অ্যাপ বানাও..." class="flex-1 bg-transparent px-3 py-2.5 text-xs sm:text-sm font-medium focus:outline-none min-w-0" />
        <button onclick="launchDashboardCursorPrompt()" class="ai-pill px-4 py-2.5 rounded-xl text-xs font-extrabold shrink-0 flex items-center gap-1.5">
          <i data-lucide="sparkles" class="w-3.5 h-3.5"></i> <span>Build</span>
        </button>
      </div>

      <div class="flex flex-wrap gap-1.5 text-[11px] font-bold">
        ${[
          ["💸 Expense Tracker", "একটি আধুনিক Expense Tracker ও Budget Web App বানাও (চার্ট ও সেভ অপশন সহ)।"],
          ["📝 Smart Notes", "একটি সুন্দর Dark Mode Notes ও Checklist Web App বানাও।"],
          ["☕ Android App", "একটি সম্পূর্ণ Android Java Habit Tracker App বানাও (XML ও Gradle সহ)।"]
        ].map(([lbl, p]) => `<button data-p="${escapeHtmlAttr(p)}" onclick="launchDashboardCursorPrompt(this.dataset.p)" class="px-3 py-1.5 rounded-full bg-white/85 text-violet-700 hover:bg-white shadow-xs transition">${lbl}</button>`).join("")}
      </div>
    </div>

    <div class="flex md:hidden items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
      <button onclick="navigate('#/ai')" class="surface-card px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 shrink-0 active:scale-95 transition">
        <i data-lucide="sparkles" class="w-4 h-4 text-violet-600"></i> Cursor AI
      </button>
      <button onclick="openNewProjectModal()" class="surface-card px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 shrink-0 active:scale-95 transition">
        <i data-lucide="plus-circle" class="w-4 h-4 text-violet-600"></i> New App
      </button>
      <button onclick="navigate('#/github-build')" class="surface-card px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 shrink-0 active:scale-95 transition">
        <i data-lucide="upload-cloud" class="w-4 h-4 text-violet-600"></i> Import ZIP
      </button>
      <button onclick="navigate('#/builds')" class="surface-card px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 shrink-0 active:scale-95 transition">
        <i data-lucide="history" class="w-4 h-4 text-sky-500"></i> Builds (${buildCount})
      </button>
    </div>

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
      <div onclick="navigate('#/ai')" class="wevlo-card wevlo-card-hover p-4 flex items-center gap-3 cursor-pointer">
        <span class="w-11 h-11 rounded-2xl ai-pill flex items-center justify-center shrink-0"><i data-lucide="sparkles" class="w-5 h-5"></i></span>
        <div class="min-w-0"><p class="text-[11px] font-semibold text-muted">Cursor AI</p><p class="text-sm font-extrabold truncate">${getAiConfig().apiKey ? "Autopilot Ready" : "Setup Key"}</p></div>
      </div>
    </div>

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

    <div class="wevlo-card p-4 sm:p-5 space-y-3">
      <h2 class="font-extrabold text-sm sm:text-base flex items-center gap-2"><i data-lucide="sparkles" class="w-4 h-4 text-violet-600"></i> Quick Tools</h2>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        ${[
          ["Cursor AI", "Autopilot Builder", "sparkles", "ai-pill", "navigate('#/ai')"],
          ["New Project", "Create Web App", "rocket", "bg-violet-500/12 text-violet-600", "openNewProjectModal()"],
          ["Web Editor", "⌘K + Agent + Fix", "code-2", "bg-sky-500/12 text-sky-600", "navigate('#/editor')"],
          ["GitHub IDE", "Logs & Icon Studio", "github", "bg-slate-500/12 text-main", "navigate('#/github-build')"],
          ["Website to App", "Web2App Pro", "globe", "bg-emerald-500/12 text-emerald-600", "navigate('#/web2app')"],
          ["Build APK", "Permissions + APK", "smartphone", "bg-rose-500/12 text-rose-500", "navigate('#/build')"],
          ["Build History", "APKs & QR Share", "history", "bg-indigo-500/12 text-indigo-600", "navigate('#/builds')"],
          ["AI & Settings", "Auto Models + Keys", "settings", "bg-cyan-500/12 text-cyan-600", "navigate('#/settings')"]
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
          <p class="text-xs text-muted">Create an HTML, Multi-File, or WebView app — or ask Cursor AI to build one for you!</p>
        </div>
        <div class="flex justify-center gap-2">
          <button onclick="openNewProjectModal()" class="btn-purple px-5 py-3 rounded-2xl text-xs font-bold">+ Create Project</button>
          <button onclick="navigate('#/ai')" class="ai-pill px-5 py-3 rounded-2xl text-xs font-bold">✨ Build with Cursor AI</button>
        </div>
      </div>`;
  }
  return `
    <div class="space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h1 class="text-lg sm:text-xl font-extrabold">My Projects (${filtered.length})</h1>
        <div class="flex items-center gap-2">
          <button onclick="exportAllProjectsZip()" class="surface-card border border-emerald-500/40 text-emerald-700 px-3.5 py-2.5 rounded-2xl text-xs font-bold shrink-0">📦 Export ALL (.zip)</button>
          <button onclick="navigate('#/ai')" class="ai-pill px-3.5 py-2.5 rounded-2xl text-xs font-bold shrink-0">✨ AI Build</button>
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
// === END: app.js — PART 2 OF 3 ==
// === START: app.js — PART 3 OF 3 ===

function renderWeb2App() {
  const w = state.web2app;
  const repoGuess = "wevlo-" + slugifyPkgPart(w.appName, "webapp");
  const w2aToggle = (lbl, key) => `
    <div class="flex justify-between items-center py-2.5">
      <span>${lbl}</span>
      <label class="toggle-switch"><input type="checkbox" ${w[key] ? "checked" : ""} onchange="updateW2A('${key}',this.checked); ${key === "bottomNav" ? "render()" : ""}"><span class="toggle-slider"></span></label>
    </div>`;

  return `
    <div class="hero-lavender rounded-[26px] p-5 flex justify-between items-center gap-3">
      <div>
        <h1 class="text-xl font-extrabold text-slate-900">Website Into <span class="text-violet-700">Android App Pro</span></h1>
        <p class="text-[11px] text-slate-600 mt-0.5">Fixed Keystore, File Upload, Offline Page, Pull-to-Refresh &amp; Auto-Updater!</p>
      </div>
      <div class="icon-box-purple w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"><i data-lucide="globe" class="w-6 h-6"></i></div>
    </div>
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div class="lg:col-span-7 wevlo-card p-5 space-y-3.5 text-xs">
        <div><label class="font-bold text-muted">Website URL</label><input value="${escapeHtmlAttr(w.url)}" oninput="updateW2A('url',this.value)" placeholder="https://" class="studio-input w-full mt-1 border border-soft rounded-2xl px-4 py-2.5 bg-transparent"/></div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><label class="font-bold text-muted">App Name</label><input value="${escapeHtmlAttr(w.appName)}" oninput="updateW2A('appName',this.value)" placeholder="App Name" class="studio-input w-full mt-1 border border-soft rounded-2xl px-4 py-2.5 bg-transparent"/></div>
          <div><label class="font-bold text-muted">Package ID (Unique)</label><input id="w2aPkgInput" value="${escapeHtmlAttr(w.pkgName)}" oninput="state.web2app.pkgEdited=true; updateW2A('pkgName',this.value)" placeholder="com.myapp.web" class="studio-input w-full mt-1 border border-soft rounded-2xl px-4 py-2.5 bg-transparent font-mono"/></div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div><label class="font-bold text-muted">Version Name</label><input id="w2aVerName" value="${escapeHtmlAttr(w.versionName || "1.0.0")}" oninput="updateW2A('versionName',this.value)" placeholder="1.0.0" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent font-mono"/></div>
          <div><label class="font-bold text-muted">Version Code</label><input id="w2aVerCode" type="number" min="1" value="${escapeHtmlAttr(w.versionCode || 1)}" oninput="updateW2A('versionCode',this.value)" placeholder="1" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent font-mono"/></div>
        </div>
        <div class="surface-soft border border-soft rounded-2xl px-3.5 divide-y border-soft font-semibold">
          ${w2aToggle("Auto-Increment VersionCode", "autoBump")}
          ${w2aToggle("Mandatory / Force Update", "forceUpdate")}
          ${w2aToggle("Swipe Pull-to-Refresh", "pullRefresh")}
          ${w2aToggle("Custom Offline Fallback Page", "offlinePage")}
          ${w2aToggle("File Upload (<input type='file'>)", "fileUpload")}
          ${w2aToggle("Download Manager (PDF/APK)", "downloadMgr")}
          ${w2aToggle("Open WhatsApp / Tel / External Apps", "externalLinks")}
          ${w2aToggle("Native Bottom Nav Bar (Back/Home/Share)", "bottomNav")}
          ${w2aToggle("Fullscreen Mode", "fullscreen")}
        </div>
        <div class="flex gap-2 pt-1">
          <button onclick="startWeb2AppBuild()" class="flex-1 btn-purple py-3.5 rounded-2xl text-sm font-extrabold">🚀 Convert to APK →</button>
          <button onclick="downloadPipelineKeystore('${repoGuess}')" title="Download Keystore (.jks)" class="px-4 py-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 font-bold shrink-0">🔐 .jks</button>
        </div>
        <div id="w2aLog" class="hidden border border-soft rounded-2xl p-4"></div>
      </div>
      <div class="lg:col-span-5 wevlo-card p-5 flex justify-center items-start">
        <div class="phone-mockup flex flex-col">
          <div class="phone-notch"></div>
          <div class="btn-purple pt-6 pb-2.5 px-3 text-white text-xs font-bold" id="mockAppName">${escapeHtmlAttr(w.appName)}</div>
          <div class="flex-1 flex flex-col items-center justify-center p-4 text-center">
            <p class="font-extrabold text-sm" id="mockWelcome">Welcome to ${escapeHtmlAttr(w.appName)}</p>
            <p class="text-[11px] text-slate-400 break-all mt-1" id="mockUrl">${escapeHtmlAttr(w.url)}</p>
          </div>
          ${w.bottomNav ? `<div class="bg-[#17142e] text-white text-[10px] font-bold py-2.5 px-3 flex justify-around"><span>← Back</span><span>⌂ Home</span><span>↻ Reload</span><span>↗ Share</span></div>` : ""}
        </div>
      </div>
    </div>`;
}

function renderTemplates() {
  const list = window.WEVLO_WEB_TEMPLATES || [
    { id: "portfolio", name: "Portfolio Landing", desc: "Personal bio & showcase UI", icon: "user" },
    { id: "ecommerce", name: "E-Commerce Store", desc: "Shop cards & cart layout", icon: "shopping-bag" },
    { id: "news", name: "News & Blog App", desc: "Article feed & reader UI", icon: "newspaper" }
  ];
  return `
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-lg sm:text-xl font-extrabold">Starter Templates (${list.length})</h1>
        <p class="text-xs text-muted">Full working HTML, CSS &amp; JS starter apps</p>
      </div>
      <button onclick="navigate('#/lab')" class="surface-soft border border-soft px-3.5 py-2 rounded-2xl text-xs font-bold">Starter Lab →</button>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-3 gap-3.5">
      ${list
        .map(
          (tpl) => `
        <div class="wevlo-card wevlo-card-hover p-5 space-y-3.5 flex flex-col justify-between">
          <div class="flex items-center gap-3">
            <span class="w-11 h-11 rounded-2xl bg-violet-500/12 text-violet-600 flex items-center justify-center shrink-0"><i data-lucide="${tpl.icon || "layout-grid"}" class="w-5 h-5"></i></span>
            <div>
              <h3 class="font-extrabold text-base">${escapeHtmlAttr(tpl.name)}</h3>
              <p class="text-xs text-muted">${escapeHtmlAttr(tpl.desc)}</p>
            </div>
          </div>
          <button onclick="cloneTemplate('${escapeHtmlAttr(tpl.id || tpl.name)}')" class="w-full btn-purple py-3 rounded-2xl text-xs font-bold">Use Template →</button>
        </div>`
        )
        .join("")}
    </div>`;
}

window.autoFixPreviewConsoleErrors = async () => {
  const proj = getActiveProject();
  const errs = (state.previewConsoleLogs || []).filter((l) => l.level === "error");
  if (!proj || !errs.length) return window.showToast("No JS errors found!", "info");
  state.previewFixing = true;
  window.render();
  try {
    const filesList =
      Array.isArray(proj.files) && proj.files.length
        ? proj.files
        : [
            { name: "index.html", content: proj.html || "" },
            { name: "styles.css", content: proj.css || "" },
            { name: "script.js", content: proj.js || "" }
          ];
    const ctxText = filesList.map((f) => `===FILE: ${f.name}===\n${(f.content || "").slice(0, 4500)}\n===END_FILE===`).join("\n\n");
    const sysPrompt = getCursorSystemPrompt({ mode: "builder", fileContext: `WEB PROJECT: ${proj.name}\n\n${ctxText}` });
    const reply = await streamStudioAIChat(
      [{ role: "user", text: `Fix these JS Console errors automatically:\n${errs.map((e) => "- " + e.text).join("\n")}` }],
      sysPrompt
    );
    const parsed = parseAiAgentResponse(reply);
    if (!parsed.files.length) throw new Error("AI could not generate fixed files.");

    if (!Array.isArray(proj.files)) proj.files = filesList.map((x) => ({ ...x, lang: x.name.split(".").pop().toUpperCase() }));
    for (const af of parsed.files) {
      const cleanName = af.path.replace(/^www\//, "");
      const ex = proj.files.find((x) => x.name === cleanName);
      if (ex) ex.content = af.content;
      else proj.files.push({ name: cleanName, lang: cleanName.split(".").pop().toUpperCase(), content: af.content });
    }
    const hF = proj.files.find((f) => f.name === "index.html") || proj.files.find((f) => f.name.endsWith(".html"));
    const cF = proj.files.find((f) => f.name.endsWith(".css"));
    const jF = proj.files.find((f) => f.name.endsWith(".js"));
    if (hF) proj.html = hF.content;
    if (cF) proj.css = cF.content;
    if (jF) proj.js = jF.content;
    saveProjects();
    state.previewConsoleLogs = [];
    window.showToast(`🤖 Cursor AI fixed ${parsed.files.length} file(s)!`, "success");
  } catch (e) {
    window.showToast("Auto-Fix failed: " + e.message, "error");
  }
  state.previewFixing = false;
  window.render();
};

function renderPreview() {
  const proj = getActiveProject();
  if (!proj) return `<div class="wevlo-card p-8 text-center text-xs text-muted">Please create a project first.</div>`;
  let htmlBody = proj.html || "";
  let cssBody = proj.css || "";
  let jsBody = proj.js || "";
  if (Array.isArray(proj.files) && proj.files.length > 0) {
    const htmlFile = proj.files.find((f) => f.name === "index.html") || proj.files.find((f) => f.name.endsWith(".html"));
    if (htmlFile) htmlBody = htmlFile.content || "";
    const cssFiles = proj.files.filter((f) => f.name.endsWith(".css"));
    if (cssFiles.length) cssBody = cssFiles.map((f) => f.content || "").join("\n");
    const jsFiles = proj.files.filter((f) => f.name.endsWith(".js"));
    if (jsFiles.length) jsBody = jsFiles.map((f) => f.content || "").join("\n");
  }
  const doc = buildConsoleInjectedHtml(htmlBody, cssBody, jsBody);
  const w = { phone: "max-w-[360px]", tablet: "max-w-[700px]", desktop: "max-w-full" }[state.previewDevice];
  const hasErr = (state.previewConsoleLogs || []).some((l) => l.level === "error");

  if (!window.__wevloPreviewConsoleBound) {
    window.__wevloPreviewConsoleBound = true;
    window.addEventListener("message", (ev) => {
      if (!ev.data || !ev.data.__wevloConsole) return;
      state.previewConsoleLogs.push({ time: new Date().toLocaleTimeString(), level: ev.data.level || "log", text: ev.data.text || "" });
      if (state.previewConsoleLogs.length > 60) state.previewConsoleLogs.shift();
      const box = document.getElementById("previewConsoleBody");
      const badge = document.getElementById("previewConsoleCount");
      const fixBtn = document.getElementById("previewConsoleFixBtn");
      if (badge) badge.textContent = state.previewConsoleLogs.length;
      if (fixBtn && ev.data.level === "error") fixBtn.classList.remove("hidden");
      if (box) {
        const cls = ev.data.level === "error" ? "console-err" : ev.data.level === "warn" ? "console-warn" : "console-info";
        const row = document.createElement("div");
        row.className = `console-line ${cls}`;
        row.textContent = `[${new Date().toLocaleTimeString()}] ${ev.data.text}`;
        box.appendChild(row);
        box.scrollTop = box.scrollHeight;
      }
    });
  }

  return `
    <div class="wevlo-card p-3.5 flex flex-wrap justify-between items-center gap-2">
      <b class="text-sm truncate">${escapeHtmlAttr(proj.name)}</b>
      <div class="flex items-center gap-2">
        <button onclick="state.previewConsoleOpen=!state.previewConsoleOpen; render()" class="px-3 py-1.5 rounded-xl surface-soft border border-soft text-xs font-bold flex items-center gap-1.5">
          <span>&gt;_ Console</span>
          <span id="previewConsoleCount" class="px-1.5 py-0.5 rounded-full ${hasErr ? "bg-rose-600" : "bg-violet-600"} text-white text-[10px]">${state.previewConsoleLogs.length}</span>
        </button>
        <div class="flex gap-1 surface-soft p-1 rounded-2xl border border-soft">
          ${["phone", "tablet", "desktop"].map((d) => `<button onclick="state.previewConsoleLogs=[]; state.previewDevice='${d}';render()" class="px-3 py-1.5 rounded-xl text-xs font-bold capitalize ${state.previewDevice === d ? "btn-purple" : "text-muted"}">${d}</button>`).join("")}
        </div>
      </div>
    </div>
    <div class="flex justify-center">
      <iframe class="${w} w-full h-[500px] bg-white rounded-[32px] border-[6px] border-slate-900 shadow-2xl" srcdoc="${escapeHtmlAttr(doc)}"></iframe>
    </div>
    ${state.previewConsoleOpen ? `
    <div class="wevlo-card overflow-hidden">
      <div class="px-4 py-2.5 bg-[#17142e] text-white flex justify-between items-center text-xs font-bold gap-2">
        <span>Live JavaScript Console</span>
        <div class="flex items-center gap-2">
          <button id="previewConsoleFixBtn" onclick="autoFixPreviewConsoleErrors()" class="${hasErr ? "" : "hidden"} ai-pill px-3 py-1 rounded-lg text-[10px] font-extrabold">${state.previewFixing ? "Fixing..." : "🤖 Cursor Auto-Fix"}</button>
          <button onclick="state.previewConsoleLogs=[]; render()" class="text-rose-400">Clear</button>
        </div>
      </div>
      <div id="previewConsoleBody" class="console-panel max-h-48 overflow-y-auto">
        ${state.previewConsoleLogs.length === 0 ? `<div class="console-line text-slate-500">No console logs yet...</div>` : state.previewConsoleLogs.map((l) => `<div class="console-line ${l.level === "error" ? "console-err" : l.level === "warn" ? "console-warn" : "console-info"}">[${escapeHtmlAttr(l.time)}] ${escapeHtmlAttr(l.text)}</div>`).join("")}
      </div>
    </div>` : ""}`;
}

function renderSettings() {
  const pr = state.profile;
  const ai = getAiConfig();
  const activeProv = AI_PROVIDERS.find((p) => p.id === (ai.provider || "gemini")) || AI_PROVIDERS[0];
  const allModels = getCachedAiModels(activeProv.id);
  const shownModels = state.aiModelsFreeOnly ? allModels.filter((m) => m.isFree) : allModels;
  const selectedModel = ai.model || activeProv.defaultModel;

  return `
    <div class="space-y-4 max-w-2xl mx-auto">
      <div class="wevlo-card p-5 space-y-4 text-xs">
        <div class="flex items-center gap-3 pb-2 border-b border-soft">
          <span class="w-10 h-10 rounded-2xl icon-box-purple flex items-center justify-center"><i data-lucide="user" class="w-5 h-5"></i></span>
          <div>
            <h1 class="text-base font-extrabold">Developer Profile</h1>
            <p class="text-[11px] text-muted">Default identity for new Android apps</p>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="font-bold text-muted">Developer Name</label>
            <input value="${escapeHtmlAttr(pr.name || "")}" placeholder="Enter your name" oninput="state.profile.name=this.value" class="studio-input w-full mt-1 border border-soft rounded-2xl px-4 py-2.5 bg-transparent"/>
          </div>
          <div>
            <label class="font-bold text-muted">Default Package Prefix</label>
            <input value="${escapeHtmlAttr(pr.pkgPrefix || "com.wevlo")}" placeholder="com.mycompany" oninput="state.profile.pkgPrefix=this.value" class="studio-input w-full mt-1 border border-soft rounded-2xl px-4 py-2.5 bg-transparent font-mono"/>
          </div>
        </div>
        <button onclick="saveUserProfile()" class="w-full sm:w-auto btn-purple px-6 py-3 rounded-2xl font-bold">Save Profile</button>
      </div>

      <div class="wevlo-card p-5 space-y-4 text-xs">
        <div class="flex items-center justify-between gap-2 pb-2 border-b border-soft">
          <div class="flex items-center gap-3">
            <span class="w-10 h-10 rounded-2xl ai-pill flex items-center justify-center shrink-0"><i data-lucide="sparkles" class="w-5 h-5"></i></span>
            <div>
              <h2 class="text-base font-extrabold">Cursor AI Assistant (Auto Model Loader)</h2>
              <p class="text-[11px] text-muted">API Key দিলেই সব ফ্রি ও পেইড মডেল অটোমেটিক চলে আসবে!</p>
            </div>
          </div>
          ${activeProv.keyUrl ? `<a href="${escapeHtmlAttr(activeProv.keyUrl)}" target="_blank" class="px-3 py-1.5 rounded-xl bg-violet-500/12 text-violet-700 font-bold shrink-0">Get Key ↗</a>` : ""}
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="sm:col-span-2">
            <label class="font-bold text-muted">1. Select AI Provider</label>
            <select id="aiProvSel" onchange="onAiProviderChange(this.value)" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent font-bold">
              ${AI_PROVIDERS.map((p) => `<option value="${escapeHtmlAttr(p.id)}" ${activeProv.id === p.id ? "selected" : ""}>${escapeHtmlAttr(p.name)}</option>`).join("")}
            </select>
          </div>

          <div class="sm:col-span-2">
            <label class="font-bold text-muted">2. Paste API Key (Auto-loads all models!)</label>
            <div class="flex gap-1.5 mt-1">
              <input id="aiKeyInp" type="password" value="${escapeHtmlAttr(ai.apiKey || "")}" oninput="onAiKeyAutoFetch(this.value)" placeholder="${escapeHtmlAttr(activeProv.keyHint)}" class="studio-input flex-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent font-mono"/>
              <button type="button" onclick="const i=document.getElementById('aiKeyInp'); i.type=i.type==='password'?'text':'password'" class="px-3 border border-soft rounded-2xl">👁</button>
              <button type="button" onclick="fetchAiModelsNow(false)" class="btn-purple px-3.5 rounded-2xl font-bold shrink-0">${state.aiModelsLoading ? "..." : "🔄 Models"}</button>
            </div>
          </div>

          <div class="sm:col-span-2 p-3.5 rounded-2xl surface-soft border border-soft space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-extrabold text-violet-700">3. Choose Model (${shownModels.length} available)</span>
              <label class="flex items-center gap-1.5 cursor-pointer text-[11px] font-bold">
                <input type="checkbox" ${state.aiModelsFreeOnly ? "checked" : ""} onchange="state.aiModelsFreeOnly=this.checked; render()" class="accent-emerald-600 w-4 h-4"/>
                <span>🆓 Free Models Only</span>
              </label>
            </div>
            ${state.aiModelsLoading ? `<div class="py-2 flex items-center gap-2 text-muted"><span class="spinner"></span> Fetching available models from ${escapeHtmlAttr(activeProv.id)}...</div>` : ""}
            ${state.aiModelsError ? `<div class="text-[11px] text-rose-500 font-bold">${escapeHtmlAttr(state.aiModelsError)}</div>` : ""}
            <select id="aiModelSelect" onchange="selectFetchedAiModel(this.value)" class="studio-input w-full border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent font-bold">
              ${shownModels.map((m) => `<option value="${escapeHtmlAttr(m.id)}" ${m.id === selectedModel ? "selected" : ""}>${m.isFree ? "🆓 " : "💎 "}${escapeHtmlAttr(m.label || m.id)}</option>`).join("")}
              ${!shownModels.some((m) => m.id === selectedModel) ? `<option value="${escapeHtmlAttr(selectedModel)}" selected>✓ ${escapeHtmlAttr(selectedModel)}</option>` : ""}
            </select>
            <div>
              <label class="text-[10px] font-bold text-muted">Selected Model ID (Editable):</label>
              <input id="aiModelInp" value="${escapeHtmlAttr(selectedModel)}" oninput="selectFetchedAiModel(this.value, true)" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2 bg-transparent font-mono text-xs"/>
            </div>
          </div>

          <div class="sm:col-span-2">
            <label class="font-bold text-muted">API Endpoint / Base URL ${activeProv.id === "custom" ? "(Required for Custom AI)" : "(Optional override)"}</label>
            <input id="aiBaseUrlInp" value="${escapeHtmlAttr(ai.baseUrl || activeProv.baseUrl)}" placeholder="https://api.example.com/v1/chat/completions" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent font-mono text-[11px]"/>
          </div>
        </div>

        <div class="flex flex-wrap gap-2">
          <button onclick="saveAiSettings()" class="ai-pill px-6 py-3 rounded-2xl font-bold">Save AI Settings</button>
          <button onclick="testAiKeySettings()" class="surface-soft border border-soft px-5 py-3 rounded-2xl font-bold">⚡ Test Selected Model</button>
        </div>
        <div id="aiTestResult" class="hidden p-3 rounded-2xl border border-soft text-xs font-bold"></div>
      </div>

      <div class="wevlo-card p-5 space-y-3.5 text-xs">
        <div class="flex items-center justify-between pb-2 border-b border-soft">
          <div>
            <h2 class="text-base font-extrabold">Cloud Sync, ZIP Export &amp; Studio Backup</h2>
            <p class="text-[11px] text-muted">${state.lastCloudSync ? `Last synced: ${escapeHtmlAttr(state.lastCloudSync)}` : "Sync to Firebase, export ALL apps as .zip or .json backup"}</p>
          </div>
          <span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold ${state.user ? "bg-emerald-500/15 text-emerald-600" : "bg-amber-500/15 text-amber-600"}">${state.user ? "SIGNED IN" : "LOCAL"}</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button onclick="exportAllProjectsZip()" class="btn-purple py-3 px-4 rounded-2xl font-bold flex items-center justify-center gap-2 sm:col-span-2"><i data-lucide="archive" class="w-4 h-4"></i> Export ALL Local Apps as .ZIP</button>
          <button onclick="pushToFirebaseCloud()" class="surface-soft border border-soft py-3 px-4 rounded-2xl font-bold flex items-center justify-center gap-2"><i data-lucide="cloud-upload" class="w-4 h-4 text-violet-600"></i> Push to Cloud (Firestore)</button>
          <button onclick="pullFromFirebaseCloud()" class="surface-soft border border-soft py-3 px-4 rounded-2xl font-bold flex items-center justify-center gap-2"><i data-lucide="cloud-download" class="w-4 h-4 text-sky-500"></i> Pull from Cloud</button>
          <button onclick="exportStudioBackupJson()" class="surface-soft border border-soft py-3 px-4 rounded-2xl font-bold flex items-center justify-center gap-2"><i data-lucide="download" class="w-4 h-4 text-emerald-500"></i> Export Backup (.json)</button>
          <label class="surface-soft border border-soft py-3 px-4 rounded-2xl font-bold flex items-center justify-center gap-2 cursor-pointer"><i data-lucide="upload" class="w-4 h-4 text-violet-600"></i> Restore Backup (.json)<input type="file" accept=".json" class="hidden" onchange="importStudioBackupJson(event)" /></label>
        </div>
      </div>

      <div class="wevlo-card p-5 space-y-3 text-xs">
        <h2 class="text-base font-extrabold pb-2 border-b border-soft">Accounts &amp; Cloud Connections</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button onclick="loginWithGithub()" class="surface-soft border border-soft py-3 px-4 rounded-2xl font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition"><i data-lucide="github" class="w-4 h-4"></i> Connect GitHub (OAuth)</button>
          <button onclick="openGhTokenModal()" class="surface-soft border border-soft py-3 px-4 rounded-2xl font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition"><i data-lucide="key" class="w-4 h-4 text-violet-600"></i> GitHub via Token</button>
          <button onclick="loginWithGoogle()" class="surface-soft border border-soft py-3 px-4 rounded-2xl font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition">Continue with Google</button>
          <button onclick="openEmailAuthModal()" class="border border-violet-500/40 bg-violet-500/10 text-violet-700 py-3 px-4 rounded-2xl font-bold active:scale-[0.98] transition">Email / Password</button>
        </div>
        <button onclick="confirmLogout()" class="w-full border border-rose-500/30 bg-rose-500/5 text-rose-600 py-3 rounded-2xl font-bold mt-2 active:scale-[0.98] transition">Disconnect / Sign Out</button>
      </div>
    </div>`;
}

// ======================================================
// 8. Bindings & Router
// ======================================================
window.openStudioLanguage = (lang) => {
  state.newRepoLang = lang;
  state.ghNewProjModalOpen = true;
  state.ghIdeOpen = false;
  window.navigate("#/github-build");
};

window.openProjectInEditor = (id) => {
  state.activeProjectId = id;
  saveProjects();
  window.navigate("#/editor");
};
window.openProjectInPreview = (id) => {
  state.activeProjectId = id;
  state.previewConsoleLogs = [];
  saveProjects();
  window.navigate("#/preview");
};
window.openProjectInBuild = (id) => {
  state.activeProjectId = id;
  saveProjects();
  window.navigate("#/build");
};
window.updateActiveProjBuildField = (id, key, val) => {
  const proj = state.projects.find((p) => p.id === id);
  if (!proj) return;
  proj[key] = val;
  saveProjects();
};
window.confirmDeleteProject = (id) =>
  openConfirmModal({
    title: "Delete Project?",
    message: "Delete this project?",
    onConfirm: () => {
      state.projects = state.projects.filter((p) => p.id !== id);
      if (state.activeProjectId === id) {
        state.activeProjectId = state.projects[0]?.id || null;
      }
      saveProjects();
      window.render();
    }
  });
window.updateW2A = (k, v) => {
  state.web2app[k] = v;
  if (k === "appName") {
    const el = document.getElementById("mockAppName");
    const wel = document.getElementById("mockWelcome");
    if (el) el.textContent = v;
    if (wel) wel.textContent = "Welcome to " + v;
    if (!state.web2app.pkgEdited) {
      const prefix = sanitizePkgId(state.profile?.pkgPrefix || "com.wevlo", "com.wevlo");
      const nextPkg = `${prefix}.${slugifyPkgPart(v, "webapp")}`;
      state.web2app.pkgName = nextPkg;
      const pkgEl = document.getElementById("w2aPkgInput");
      if (pkgEl) pkgEl.value = nextPkg;
    }
  } else if (k === "url") {
    const uEl = document.getElementById("mockUrl");
    if (uEl) uEl.textContent = v;
  }
};

window.startWeb2AppBuild = () => {
  const w = state.web2app;
  const javaSource = generateProWebViewJavaSource({
    mode: "url",
    url: w.url || "https://example.com",
    appName: w.appName || "My Web App",
    jsEnabled: true,
    domStorage: true,
    fileUpload: w.fileUpload !== false,
    downloadMgr: w.downloadMgr !== false,
    offlinePage: w.offlinePage !== false,
    pullRefresh: w.pullRefresh !== false,
    externalLinks: w.externalLinks !== false,
    bottomNav: !!w.bottomNav
  });

  runGithubApkPipeline({
    repoName: "wevlo-" + slugifyPkgPart(w.appName, "webapp"),
    appName: w.appName || "My Web App",
    pkgName: w.pkgName,
    versionName: w.versionName || "1.0.0",
    versionCode: w.versionCode || 1,
    fullscreen: !!w.fullscreen,
    autoBump: w.autoBump !== false,
    forceUpdate: !!w.forceUpdate,
    permissions: [],
    onVersionBumped: (vn, vc) => {
      w.versionName = vn;
      w.versionCode = vc;
      const vnEl = document.getElementById("w2aVerName");
      const vcEl = document.getElementById("w2aVerCode");
      if (vnEl) vnEl.value = vn;
      if (vcEl) vcEl.value = vc;
    },
    javaSource,
    logElId: "w2aLog"
  });
};

window.buildProjectToApk = (id) => {
  const proj = state.projects.find((p) => p.id === id);
  if (!proj) return;
  let htmlBody = proj.html || "";
  let cssBody = proj.css || "";
  let jsBody = proj.js || "";
  if (Array.isArray(proj.files) && proj.files.length > 0) {
    const htmlFile = proj.files.find((f) => f.name === "index.html") || proj.files.find((f) => f.name.endsWith(".html"));
    if (htmlFile) htmlBody = htmlFile.content || "";
    const cssFiles = proj.files.filter((f) => f.name.endsWith(".css"));
    if (cssFiles.length) cssBody = cssFiles.map((f) => f.content || "").join("\n");
    const jsFiles = proj.files.filter((f) => f.name.endsWith(".js"));
    if (jsFiles.length) jsBody = jsFiles.map((f) => f.content || "").join("\n");
  }
  const fullHtml = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${cssBody}</style></head><body>${htmlBody}<script>${jsBody}<\/script></body></html>`;
  const htmlB64 = toBase64(fullHtml);
  const b = state.buildConfig;

  const selectedPerms = [];
  const runtimePerms = [];
  if (b.permCamera) { selectedPerms.push("android.permission.CAMERA"); runtimePerms.push("android.permission.CAMERA"); }
  if (b.permLocation) { selectedPerms.push("android.permission.ACCESS_FINE_LOCATION"); runtimePerms.push("android.permission.ACCESS_FINE_LOCATION"); }
  if (b.permAudio) { selectedPerms.push("android.permission.RECORD_AUDIO"); runtimePerms.push("android.permission.RECORD_AUDIO"); }
  if (b.permStorage) { selectedPerms.push("android.permission.READ_MEDIA_IMAGES"); runtimePerms.push("android.permission.READ_MEDIA_IMAGES"); }
  if (b.permNotify) { selectedPerms.push("android.permission.POST_NOTIFICATIONS"); runtimePerms.push("android.permission.POST_NOTIFICATIONS"); }

  const javaSource = generateProWebViewJavaSource({
    mode: "html",
    htmlBase64: htmlB64,
    appName: proj.appName || proj.name,
    jsEnabled: !!b.jsEnabled,
    domStorage: !!b.domStorage,
    fileUpload: !!b.fileUpload,
    downloadMgr: !!b.downloadMgr,
    offlinePage: !!b.offlinePage,
    pullRefresh: !!b.pullRefresh,
    externalLinks: !!b.externalLinks,
    bottomNav: false,
    runtimePerms
  });

  const repoInput = document.getElementById("bRepoName")?.value.trim() || proj.repoName || `wevlo-${proj.name}`;
  runGithubApkPipeline({
    repoName: repoInput,
    appName: proj.appName || proj.name,
    pkgName: proj.pkgName || b.pkgName,
    versionName: proj.versionName || "1.0.0",
    versionCode: proj.versionCode || 1,
    fullscreen: !!b.fullscreen,
    autoBump: b.autoBump !== false,
    forceUpdate: !!b.forceUpdate,
    permissions: selectedPerms,
    onVersionBumped: (vn, vc) => {
      proj.versionName = vn;
      proj.versionCode = vc;
      saveProjects();
      const vnEl = document.getElementById("bVerName");
      const vcEl = document.getElementById("bVerCode");
      if (vnEl) vnEl.value = vn;
      if (vcEl) vcEl.value = vc;
    },
    javaSource,
    logElId: "buildProjLog"
  });
};

window.cloneTemplate = (idOrName) => {
  const list = window.WEVLO_WEB_TEMPLATES || [];
  const tpl = list.find((t) => t.id === idOrName || t.name === idOrName);
  const name = tpl?.name || idOrName;
  const slug = slugifyPkgPart(name, "template");
  const prefix = sanitizePkgId(state.profile?.pkgPrefix || "com.wevlo", "com.wevlo");
  const html = tpl?.html || `<h1>${name}</h1>`;
  const css = tpl?.css || `body{font-family:sans-serif;text-align:center;padding:30px}`;
  const js = tpl?.js || ``;

  state.projects.unshift({
    id: "proj_" + Date.now(),
    name,
    type: "multifile",
    pkgName: `${prefix}.${slug}`,
    versionName: "1.0.0",
    versionCode: 1,
    html,
    css,
    js,
    files: [
      { name: "index.html", lang: "HTML", content: `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>${name}</title>\n</head>\n<body>\n${html}\n</body>\n</html>` },
      { name: "styles.css", lang: "CSS", content: css },
      { name: "script.js", lang: "JS", content: js }
    ],
    updatedAt: new Date().toLocaleDateString()
  });
  state.activeProjectId = state.projects[0].id;
  saveProjects();
  addActivity(`Cloned template "${name}"`);
  window.navigate("#/editor");
};

window.saveUserProfile = () => {
  state.profile.pkgPrefix = sanitizePkgId(state.profile.pkgPrefix, "com.wevlo");
  localStorage.setItem("wevlo_profile", JSON.stringify(state.profile));
  updateAccountUI();
  window.showToast("Profile saved!", "success");
};

window.onAiProviderChange = (provId) => {
  const meta = AI_PROVIDERS.find((p) => p.id === provId) || AI_PROVIDERS[0];
  const cur = getAiConfig();
  state.aiModelsError = "";
  saveAiConfig({
    ...cur,
    provider: meta.id,
    model: meta.defaultModel,
    baseUrl: meta.baseUrl
  });
  window.render();
};

let aiAutoFetchTimer = null;
window.onAiKeyAutoFetch = (val) => {
  const cur = getAiConfig();
  saveAiConfig({ ...cur, apiKey: val.trim() });
  clearTimeout(aiAutoFetchTimer);
  if (val.trim().length >= 12) {
    aiAutoFetchTimer = setTimeout(() => window.fetchAiModelsNow(true), 650);
  }
};

window.fetchAiModelsNow = async (silent = false) => {
  const provider = document.getElementById("aiProvSel")?.value || getAiConfig().provider || "gemini";
  const meta = AI_PROVIDERS.find((p) => p.id === provider) || AI_PROVIDERS[0];
  const apiKey = document.getElementById("aiKeyInp")?.value.trim() || getAiConfig().apiKey || "";
  const baseUrl = document.getElementById("aiBaseUrlInp")?.value.trim() || meta.baseUrl;
  const curModel = document.getElementById("aiModelInp")?.value.trim() || getAiConfig().model || meta.defaultModel;

  state.aiModelsLoading = true;
  state.aiModelsError = "";
  if (!silent) window.render();

  try {
    const models = await fetchAvailableAiModels({ provider, apiKey, baseUrl, model: curModel });
    let nextModel = curModel;
    if (!models.some((m) => m.id === curModel)) {
      const preferred = models.find((m) => m.isFree && /hydrogen|neon|flash|lite|coder|llama|deepseek/i.test(m.id)) || models.find((m) => m.isFree) || models[0];
      nextModel = preferred?.id || curModel;
    }
    saveAiConfig({ provider, apiKey, baseUrl, model: nextModel });
    state.aiModelsLoading = false;
    window.render();
    window.showToast(`✓ ${models.length}টি মডেল লোড হয়েছে!`, "success");
  } catch (err) {
    state.aiModelsLoading = false;
    state.aiModelsError = err.message;
    window.render();
    if (!silent) window.showToast(err.message, "error");
  }
};

window.selectFetchedAiModel = (modelId, skipRender = false) => {
  const cur = getAiConfig();
  const clean = (modelId || "").trim();
  if (!clean) return;
  saveAiConfig({ ...cur, model: clean });
  const inp = document.getElementById("aiModelInp");
  if (inp && inp.value !== clean) inp.value = clean;
  if (!skipRender) {
    window.showToast(`✓ Selected: ${clean}`, "success");
  }
};

window.saveAiSettings = () => {
  const provider = document.getElementById("aiProvSel")?.value || "gemini";
  const meta = AI_PROVIDERS.find((p) => p.id === provider) || AI_PROVIDERS[0];
  const model = document.getElementById("aiModelInp")?.value.trim() || meta.defaultModel;
  const apiKey = document.getElementById("aiKeyInp")?.value.trim() || "";
  const baseUrl = document.getElementById("aiBaseUrlInp")?.value.trim() || meta.baseUrl;
  saveAiConfig({ provider, model, apiKey, baseUrl });
  window.showToast(`Saved (${model})!`, "success");
};

window.testAiKeySettings = async () => {
  window.saveAiSettings();
  const resBox = document.getElementById("aiTestResult");
  if (resBox) {
    resBox.classList.remove("hidden");
    resBox.className = "p-3 rounded-2xl border border-soft text-xs font-bold";
    resBox.innerHTML = `<span class="spinner"></span> Testing ${escapeXml(getAiConfig().model)}...`;
  }
  try {
    const out = await testStudioAI(getAiConfig());
    if (resBox) {
      resBox.className = "p-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 text-xs font-bold";
      resBox.textContent = `✓ Working (${getAiConfig().model})! Reply: ${out.slice(0, 80)}`;
    }
    window.showToast("AI Model is working!", "success");
  } catch (err) {
    if (resBox) {
      resBox.className = "p-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 text-rose-600 text-xs font-bold";
      resBox.textContent = `✖ Error: ${err.message}`;
    }
    window.showToast("AI Test Failed: " + err.message, "error");
  }
};

window.pushToFirebaseCloud = async () => {
  if (!state.user) {
    window.showToast("Sign in with Google or Email first!", "error");
    return window.openEmailAuthModal();
  }
  try {
    window.showToast("Syncing workspace to Firestore...", "info");
    const ts = await syncWorkspaceToCloud(fbApp, state.user, state);
    state.lastCloudSync = new Date(ts).toLocaleString();
    localStorage.setItem("wevlo_last_sync", state.lastCloudSync);
    window.render();
    window.showToast("✓ Workspace synced to Cloud!", "success");
  } catch (err) {
    window.showToast("Cloud sync failed: " + err.message, "error");
  }
};

window.pullFromFirebaseCloud = async () => {
  if (!state.user) {
    window.showToast("Sign in with Google or Email first!", "error");
    return window.openEmailAuthModal();
  }
  try {
    window.showToast("Fetching workspace from Firestore...", "info");
    const data = await pullWorkspaceFromCloud(fbApp, state.user);
    if (!data) return window.showToast("No cloud backup found for this account yet!", "info");
    if (Array.isArray(data.projects)) {
      const existingIds = new Set(state.projects.map((p) => p.id));
      data.projects.forEach((p) => { if (!existingIds.has(p.id)) state.projects.push(p); });
      if (!state.activeProjectId && state.projects[0]) state.activeProjectId = state.projects[0].id;
      saveProjects();
    }
    if (Array.isArray(data.buildHistory) && data.buildHistory.length) {
      state.buildHistory = data.buildHistory;
      localStorage.setItem("wevlo_build_history", JSON.stringify(state.buildHistory));
    }
    if (data.profile) {
      state.profile = { ...state.profile, ...data.profile };
      localStorage.setItem("wevlo_profile", JSON.stringify(state.profile));
    }
    state.lastCloudSync = new Date().toLocaleString();
    localStorage.setItem("wevlo_last_sync", state.lastCloudSync);
    window.render();
    window.showToast("✓ Cloud workspace pulled & merged!", "success");
  } catch (err) {
    window.showToast("Pull failed: " + err.message, "error");
  }
};

window.__genPgTxt = () => generatePrivacyPolicyText(state.privGen || {});
window.openQrShareModal = openQrShareModal;

window.state = state;
window.render = function render() {
  renderHeaderAndNav();

  const isFullIde =
    (state.route === "#/editor" && !!getActiveProject()) ||
    (state.route === "#/github-build" && !!state.ghIdeOpen && !!state.selectedGhRepo) ||
    state.route === "#/ai";

  const headerEl = document.querySelector("header");
  const sidebarEl = document.getElementById("sidebar");
  const bnavEl = document.querySelector("nav.fixed");
  const c = document.getElementById("appContent");
  if (headerEl) headerEl.classList.toggle("hidden", isFullIde);
  if (sidebarEl) sidebarEl.classList.toggle("lg:hidden", isFullIde);
  if (bnavEl) bnavEl.classList.toggle("hidden", isFullIde);
  if (c?.parentElement) c.parentElement.className = isFullIde ? "flex-1 flex flex-col min-w-0" : "flex-1 flex flex-col min-w-0 pb-28 lg:pb-8";
  if (c) c.className = isFullIde ? "w-full min-h-screen p-0" : "max-w-5xl w-full mx-auto px-3.5 sm:px-5 py-4 sm:py-5 space-y-4 sm:space-y-5";

  if (state.route === "#/ai") {
    c.innerHTML = renderAiStudioPage({
      state,
      saveProjects,
      ghFetch,
      showToast: window.showToast,
      render: window.render,
      navigate: window.navigate,
      loadGithubRepos: window.loadGithubRepos
    });
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  const extraHtml = renderExtraPages({
    state,
    saveProjects,
    navigate: window.navigate,
    showToast: window.showToast,
    render: window.render,
    addActivity,
    openConfirmModal
  });
  if (extraHtml) {
    c.innerHTML = extraHtml;
  } else {
    switch (state.route) {
      case "#/projects":
        c.innerHTML = renderProjects();
        break;
      case "#/editor":
        c.innerHTML = renderProCodeEditor({
          state,
          saveProjects,
          navigate: window.navigate,
          showToast: window.showToast,
          render: window.render,
          openNewProjectModal: window.openNewProjectModal
        });
        break;
      case "#/build":
        c.innerHTML = renderBuildApk();
        break;
      case "#/web2app":
        c.innerHTML = renderWeb2App();
        break;
      case "#/github-build":
        c.innerHTML = renderProGithubBuild({
          state,
          ghFetch,
          showToast: window.showToast,
          render: window.render,
          navigate: window.navigate,
          confirmLogout: window.confirmLogout,
          loginWithGithub: window.loginWithGithub,
          loadGithubRepos: window.loadGithubRepos
        });
        break;
      case "#/templates":
        c.innerHTML = renderTemplates();
        break;
      case "#/preview":
        c.innerHTML = renderPreview();
        break;
      case "#/settings":
        c.innerHTML = renderSettings();
        break;
      default:
        c.innerHTML = renderDashboard();
    }
  }
  if (window.lucide) window.lucide.createIcons();
};

window.render();
if (state.githubToken) window.loadGithubRepos().then(() => window.render());
// === END: app.js — PART 3 OF 3 ===