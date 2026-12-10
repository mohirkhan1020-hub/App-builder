// === START OF FILE: ai-studio.js — PART 1 OF 2 ===
// Cursor-Style Autonomous AI Agent & Composer (Full Context + Anti-White-Screen Auto-Sanitizer + Voice + Autopilot)

import {
  AI_PROVIDERS,
  getAiConfig,
  saveAiConfig,
  getCachedAiModels,
  fetchAvailableAiModels,
  streamStudioAIChat,
  parseAiAgentResponse,
  formatAiMarkdownSafe,
  getCursorSystemPrompt
} from "./studio-tools.js";
import { generateWorkflowYaml, detectFramework, DEFAULT_ANDROID_TEMPLATES } from "./gradle-analyzer.js";
import { buildConsoleInjectedHtml } from "./ide-editors.js";

function toBase64Utf8(str) {
  let bin = "";
  new TextEncoder().encode(str || "").forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

function fromBase64Utf8(b64) {
  const clean = (b64 || "").replace(/\s/g, "");
  if (!clean) return "";
  const binStr = atob(clean);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

export function escHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function ensureAiChats(state) {
  if (!state.aiChats) {
    try {
      state.aiChats = JSON.parse(localStorage.getItem("wevlo_ai_chats") || "[]");
    } catch {
      state.aiChats = [];
    }
  }
  if (!Array.isArray(state.aiChats) || state.aiChats.length === 0) {
    state.aiChats = [
      {
        id: "chat_" + Date.now(),
        title: "New Cursor Agent",
        createdAt: new Date().toLocaleDateString(),
        messages: []
      }
    ];
  }
  if (!state.aiActiveChatId || !state.aiChats.some((c) => c.id === state.aiActiveChatId)) {
    state.aiActiveChatId = state.aiChats[0].id;
  }
  if (!state.aiContextMode) state.aiContextMode = "builder";
  if (state.aiAutopilot === undefined) {
    state.aiAutopilot = localStorage.getItem("wevlo_ai_autopilot") !== "0";
  }
}

function saveAiChats(state) {
  try {
    const trimmed = (state.aiChats || []).slice(0, 15).map((chat) => ({
      ...chat,
      messages: (chat.messages || []).slice(-40).map((m, idx, arr) => {
        if (m.imageDataUrl && idx < arr.length - 2) {
          return { ...m, imageDataUrl: "" };
        }
        return m;
      })
    }));
    localStorage.setItem("wevlo_ai_chats", JSON.stringify(trimmed));
  } catch {}
}

// ======================================================
// Anti-White-Screen Auto-Sanitizer before GitHub Push
// ======================================================
function sanitizeGeneratedAndroidFiles(rawFiles = []) {
  const map = new Map();
  rawFiles.forEach((f) => map.set(f.path.replace(/^\/+/, ""), f.content || ""));

  const paths = Array.from(map.keys());
  const isAndroidJavaOrKt = paths.some((p) => p.includes("app/build.gradle") || p.endsWith(".java") || p.endsWith(".kt"));
  if (!isAndroidJavaOrKt) return rawFiles;

  // 1. Detect package name from MainActivity or app/build.gradle
  let pkg = "com.wevlo.app";
  const mainActPath = paths.find((p) => /MainActivity\.(java|kt)$/.test(p));
  if (mainActPath) {
    const pkgM = (map.get(mainActPath) || "").match(/^\s*package\s+([a-zA-Z0-9_.]+)/m);
    if (pkgM) pkg = pkgM[1];
  } else if (map.has("app/build.gradle")) {
    const nsM = map.get("app/build.gradle").match(/namespace\s+['"]([^'"]+)['"]/);
    if (nsM) pkg = nsM[1];
  }

  // Ensure MainActivity path matches its package declaration
  if (mainActPath) {
    const expectedPrefix = `app/src/main/java/${pkg.replace(/\./g, "/")}/`;
    const fileName = mainActPath.split("/").pop();
    const expectedPath = expectedPrefix + fileName;
    if (mainActPath !== expectedPath && !mainActPath.includes("android/app/")) {
      const code = map.get(mainActPath);
      map.delete(mainActPath);
      map.set(expectedPath, code);
    }
  }

  // 2. Ensure core Gradle files exist
  if (!map.has("settings.gradle") && !map.has("settings.gradle.kts")) {
    map.set("settings.gradle", DEFAULT_ANDROID_TEMPLATES["settings.gradle"]);
  }
  if (!map.has("build.gradle") && !map.has("build.gradle.kts")) {
    map.set("build.gradle", DEFAULT_ANDROID_TEMPLATES["build.gradle"]);
  }
  if (!map.has("gradle.properties")) {
    map.set("gradle.properties", DEFAULT_ANDROID_TEMPLATES["gradle.properties"]);
  }

  // 3. Ensure app/build.gradle has matching namespace/applicationId + AppCompat/Material if used
  const usesAppCompat = Array.from(map.values()).some((c) => /AppCompatActivity|androidx\.appcompat|com\.google\.android\.material/.test(c));
  let appGradle = map.get("app/build.gradle") || DEFAULT_ANDROID_TEMPLATES["app/build.gradle"];
  appGradle = appGradle.replace(/namespace\s+['"][^'"]+['"]/, `namespace '${pkg}'`);
  appGradle = appGradle.replace(/applicationId\s+["'][^"']+["']/, `applicationId "${pkg}"`);
  if (usesAppCompat) {
    if (!appGradle.includes("androidx.appcompat:appcompat")) {
      const dep = "    implementation 'androidx.appcompat:appcompat:1.7.0'\n    implementation 'com.google.android.material:material:1.12.0'";
      appGradle = appGradle.includes("dependencies {")
        ? appGradle.replace("dependencies {", `dependencies {\n${dep}`)
        : appGradle + `\ndependencies {\n${dep}\n}\n`;
    }
  }
  map.set("app/build.gradle", appGradle);

  // 4. Fix Manifest theme if AppCompatActivity is used (prevents instant blank/crash!)
  let manifest = map.get("app/src/main/AndroidManifest.xml") || DEFAULT_ANDROID_TEMPLATES["app/src/main/AndroidManifest.xml"];
  if (usesAppCompat && manifest.includes("Theme.DeviceDefault")) {
    manifest = manifest.replace(/@android:style\/Theme\.DeviceDefault[^\s"']*/g, "@style/Theme.MaterialComponents.DayNight.NoActionBar");
  }
  if (!manifest.includes("android:exported")) {
    manifest = manifest.replace("<activity", '<activity android:exported="true"');
  }
  map.set("app/src/main/AndroidManifest.xml", manifest);

  // 5. Fix missing app/src/main/assets/index.html if MainActivity loads file:///android_asset/index.html
  const allJavaTxt = Array.from(map.values()).join("\n");
  if (allJavaTxt.includes("android_asset/index.html") && !map.has("app/src/main/assets/index.html")) {
    const rootHtml = map.get("index.html") || map.get("www/index.html") || map.get("assets/index.html");
    if (rootHtml) {
      let inlined = rootHtml;
      const css = map.get("styles.css") || map.get("style.css") || "";
      const js = map.get("script.js") || map.get("app.js") || "";
      if (css && !inlined.includes(css)) inlined = inlined.replace("</head>", `<style>${css}</style></head>`);
      if (js && !inlined.includes(js)) inlined = inlined.replace("</body>", `<script>${js}</script></body>`);
      map.set("app/src/main/assets/index.html", inlined);
    }
  }

  // 6. Ensure strings.xml if @string/app_name is referenced
  if (manifest.includes("@string/app_name") && !map.has("app/src/main/res/values/strings.xml")) {
    map.set("app/src/main/res/values/strings.xml", `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <string name="app_name">Wevlo App</string>\n</resources>`);
  }

  return Array.from(map.entries()).map(([path, content]) => ({
    path,
    content,
    lines: content.split("\n").length
  }));
}

async function gatherProjectContextText({ state, ghFetch }) {
  const mode = state.aiContextMode || "builder";
  if (mode === "web") {
    const proj = state.projects.find((p) => p.id === state.activeProjectId) || state.projects[0];
    if (!proj) return "";
    const files =
      Array.isArray(proj.files) && proj.files.length
        ? proj.files
        : [
            { name: "index.html", content: proj.html || "" },
            { name: "styles.css", content: proj.css || "" },
            { name: "script.js", content: proj.js || "" }
          ];
    const parts = [`[ACTIVE WEB PROJECT: "${proj.name}" (type: ${proj.type})]`];
    for (const f of files.slice(0, 12)) {
      parts.push(`===FILE: ${f.name}===\n${(f.content || "").slice(0, 8000)}\n===END_FILE===`);
    }
    const jsErrs = [...(state.edConsoleLogs || []), ...(state.previewConsoleLogs || [])]
      .filter((l) => l.level === "error")
      .slice(-10);
    if (jsErrs.length) {
      parts.push(`[RUNTIME JS CONSOLE ERRORS]\n${jsErrs.map((e) => e.text).join("\n")}`);
    }
    return parts.join("\n\n");
  }

  if (mode === "github" && state.githubToken && state.selectedGhRepo) {
    const repo = state.selectedGhRepo;
    const branch = state.ghBranch || "main";
    let tree = state.ghTreeFiles || [];
    if (!tree.length) {
      try {
        const tRes = await ghFetch(`/repos/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`);
        tree = (tRes.tree || []).filter((t) => t.type === "blob").slice(0, 200);
        state.ghTreeFiles = tree;
      } catch {}
    }

    const parts = [
      `[ACTIVE GITHUB REPOSITORY: ${repo} (branch: ${branch})]`,
      `FILE TREE (${tree.length} files):\n${tree.slice(0, 80).map((t) => "- " + t.path).join("\n")}`
    ];

    const mainAct = tree.find((t) => /MainActivity\.(java|kt)$/.test(t.path))?.path;
    const layoutXml = tree.find((t) => t.path.endsWith("res/layout/activity_main.xml"))?.path;
    const assetsHtml = tree.find((t) => t.path.endsWith("assets/index.html"))?.path;
    const targetPaths = [
      state.ghIdeActivePath,
      mainAct,
      layoutXml,
      assetsHtml,
      "app/build.gradle",
      "app/build.gradle.kts",
      "app/src/main/AndroidManifest.xml",
      "app/src/main/res/values/strings.xml",
      "pubspec.yaml",
      "lib/main.dart",
      "main.py"
    ].filter(Boolean);

    const uniquePaths = Array.from(new Set(targetPaths)).filter((p) => tree.some((t) => t.path === p)).slice(0, 8);
    for (const p of uniquePaths) {
      try {
        const res = await ghFetch(`/repos/${repo}/contents/${p}?ref=${encodeURIComponent(branch)}`);
        const txt = fromBase64Utf8(res.content || "");
        if (p.endsWith("build.gradle") || p.endsWith("build.gradle.kts")) {
          const nsM = txt.match(/namespace\s*(?:=|\s)\s*['"]([^'"]+)['"]/);
          if (nsM) parts.unshift(`REQUIRED PACKAGE NAME / NAMESPACE: ${nsM[1]}`);
        }
        parts.push(`===FILE: ${p}===\n${txt.slice(0, 6000)}\n===END_FILE===`);
      } catch {}
    }

    if (state.activeBuild?.repoFull === repo && state.activeBuild?.status === "failed") {
      parts.push(
        `[LATEST GITHUB BUILD ERROR]\n${state.activeBuild.errorSummary || ""}\n${(state.activeBuild.compilerErrors || [])
          .map((e) => `${e.file}:${e.line} - ${e.message}`)
          .join("\n")}\n${(state.activeBuild.rawLogText || "").slice(-3500)}`
      );
    }
    return parts.join("\n\n");
  }

  return "";
}
// === END OF FILE: ai-studio.js — PART 1 OF 2 ===
// === START OF FILE: ai-studio.js — PART 2 OF 2 ===

function applyFilesToWebProjectInternal({ state, saveProjects, files, preferNew = false, suggestedName = "" }) {
  const curProj = state.projects.find((p) => p.id === state.activeProjectId);
  const updateExisting = curProj && !preferNew && state.aiContextMode === "web";

  let targetProj = updateExisting ? curProj : null;
  if (!targetProj) {
    const cleanTitle = (suggestedName || "").replace(/[^a-zA-Z0-9 ]/g, "").trim().slice(0, 24);
    const name = cleanTitle || `Cursor App ${state.projects.length + 1}`;
    const slug = name.toLowerCase().replace(/[^a-z0-9]/g, "") || "aiapp";
    const prefix = (state.profile?.pkgPrefix || "com.wevlo").toLowerCase();
    targetProj = {
      id: "proj_" + Date.now(),
      name,
      type: "multifile",
      pkgName: `${prefix}.${slug}`,
      versionName: "1.0.0",
      versionCode: 1,
      html: "",
      css: "",
      js: "",
      files: [],
      updatedAt: new Date().toLocaleDateString()
    };
    state.projects.unshift(targetProj);
    state.activeProjectId = targetProj.id;
  }

  if (!Array.isArray(targetProj.files)) targetProj.files = [];
  for (const f of files) {
    const cleanName = f.path.replace(/^www\//, "");
    const existing = targetProj.files.find((x) => x.name === cleanName);
    if (existing) existing.content = f.content;
    else targetProj.files.push({ name: cleanName, lang: cleanName.split(".").pop().toUpperCase(), content: f.content });
  }
  const hF = targetProj.files.find((f) => f.name === "index.html") || targetProj.files.find((f) => f.name.endsWith(".html"));
  const cF = targetProj.files.find((f) => f.name.endsWith(".css"));
  const jF = targetProj.files.find((f) => f.name.endsWith(".js"));
  if (hF) targetProj.html = hF.content;
  if (cF) targetProj.css = cF.content;
  if (jF) targetProj.js = jF.content;
  targetProj.updatedAt = new Date().toLocaleDateString();

  saveProjects();
  return targetProj;
}

export function bindAiStudioHandlers(ctx) {
  const { state, saveProjects, ghFetch, showToast, render, navigate, loadGithubRepos } = ctx;
  ensureAiChats(state);

  const getActiveChat = () => state.aiChats.find((c) => c.id === state.aiActiveChatId) || state.aiChats[0];

  window.aiToggleAutopilot = () => {
    state.aiAutopilot = !state.aiAutopilot;
    localStorage.setItem("wevlo_ai_autopilot", state.aiAutopilot ? "1" : "0");
    showToast(state.aiAutopilot ? "🤖 Autopilot ON: AI নিজেই কোড Apply করবে!" : "Autopilot OFF (Manual Apply)", "info");
    render();
  };

  window.aiQuickSaveKeyInline = async () => {
    const prov = document.getElementById("aiQuickProv")?.value || "gemini";
    const key = document.getElementById("aiQuickKey")?.value.trim();
    if (!key) return showToast("API Key পেস্ট করুন!", "error");
    const meta = AI_PROVIDERS.find((p) => p.id === prov) || AI_PROVIDERS[0];
    saveAiConfig({ provider: prov, apiKey: key, model: meta.defaultModel, baseUrl: meta.baseUrl });
    showToast("Key Saved! Loading models...", "info");
    try {
      await fetchAvailableAiModels({ provider: prov, apiKey: key, baseUrl: meta.baseUrl, model: meta.defaultModel });
      showToast("✓ AI Ready! এখন যেকোনো অ্যাপ তৈরি করতে বলুন।", "success");
    } catch {
      showToast("✓ Key Saved!", "success");
    }
    render();
  };

  window.aiNewChat = () => {
    const c = { id: "chat_" + Date.now(), title: "New Cursor Agent", createdAt: new Date().toLocaleDateString(), messages: [] };
    state.aiChats.unshift(c);
    state.aiActiveChatId = c.id;
    state.aiPendingImage = "";
    saveAiChats(state);
    render();
  };

  window.aiSelectChat = (id) => {
    state.aiActiveChatId = id;
    state.aiHistoryDrawerOpen = false;
    render();
  };

  window.aiDeleteChat = (id) => {
    state.aiChats = state.aiChats.filter((c) => c.id !== id);
    ensureAiChats(state);
    saveAiChats(state);
    render();
  };

  window.aiPickImage = (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > 4 * 1024 * 1024) return showToast("Image must be under 4MB!", "error");
    const r = new FileReader();
    r.onload = () => {
      state.aiPendingImage = r.result;
      render();
    };
    r.readAsDataURL(f);
  };

  window.aiToggleVoiceInput = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return showToast("Voice input supported নয় এই ব্রাউজারে।", "error");
    if (state.aiListening && window.__aiVoiceRec) {
      window.__aiVoiceRec.stop();
      state.aiListening = false;
      render();
      return;
    }
    const rec = new SR();
    rec.lang = "bn-BD";
    rec.interimResults = true;
    rec.continuous = false;
    window.__aiVoiceRec = rec;
    state.aiListening = true;
    render();

    rec.onresult = (ev) => {
      let transcript = "";
      for (let i = 0; i < ev.results.length; i++) transcript += ev.results[i][0].transcript;
      const inp = document.getElementById("aiStudioInput");
      if (inp) {
        inp.value = transcript;
        inp.style.height = "auto";
        inp.style.height = Math.min(inp.scrollHeight, 120) + "px";
      }
    };
    rec.onerror = () => {
      state.aiListening = false;
      render();
    };
    rec.onend = () => {
      state.aiListening = false;
      render();
    };
    rec.start();
  };

  window.aiStopGeneration = () => {
    if (window.__aiAbortCtrl) {
      window.__aiAbortCtrl.abort();
      window.__aiAbortCtrl = null;
    }
    state.aiBusy = false;
    const chat = getActiveChat();
    const last = chat.messages[chat.messages.length - 1];
    if (last && last.role === "assistant" && last.streaming) {
      last.streaming = false;
      const parsed = parseAiAgentResponse(last.text);
      last.files = sanitizeGeneratedAndroidFiles(parsed.files);
      last.displayText = parsed.summaryText;
    }
    saveAiChats(state);
    render();
    showToast("Stopped AI generation.", "info");
  };

  window.aiSendPrompt = async (forcedText = null) => {
    if (state.aiBusy) return;
    const inp = document.getElementById("aiStudioInput");
    const text = (forcedText !== null ? forcedText : inp?.value || "").trim();
    const imgUrl = state.aiPendingImage || "";
    if (!text && !imgUrl) return;

    const chat = getActiveChat();
    if (inp && forcedText === null) {
      inp.value = "";
      inp.style.height = "auto";
    }
    state.aiPendingImage = "";

    const userMsg = {
      role: "user",
      text: text || "Analyze this screenshot and build/fix the app.",
      imageDataUrl: imgUrl,
      time: new Date().toLocaleTimeString()
    };
    chat.messages.push(userMsg);
    if (chat.messages.length === 1 && text) {
      chat.title = text.slice(0, 34) + (text.length > 34 ? "..." : "");
    }

    const assistantMsg = {
      role: "assistant",
      text: "",
      displayText: "",
      streamingFile: "",
      files: [],
      streaming: true,
      time: new Date().toLocaleTimeString()
    };
    chat.messages.push(assistantMsg);

    state.aiBusy = true;
    window.__aiAbortCtrl = new AbortController();
    render();

    const scrollBottom = () => {
      const box = document.getElementById("aiChatMessagesBox");
      if (box) box.scrollTop = box.scrollHeight;
    };
    scrollBottom();

    try {
      const contextSnippet = await gatherProjectContextText({ state, ghFetch });
      const sysPrompt = getCursorSystemPrompt({
        mode: state.aiContextMode === "chat" ? "chat" : "builder",
        fileContext: contextSnippet
      });

      const payload = chat.messages.slice(0, -1).slice(-12);
      let renderThrottle = 0;

      await streamStudioAIChat(
        payload,
        sysPrompt,
        (_delta, full) => {
          assistantMsg.text = full;
          const now = Date.now();
          if (now - renderThrottle > 80) {
            renderThrottle = now;
            const parsed = parseAiAgentResponse(full);
            assistantMsg.displayText = parsed.summaryText;
            assistantMsg.streamingFile = parsed.streamingFile;
            const idx = chat.messages.length - 1;
            const liveEl = document.getElementById(`aiLiveMsg_${idx}`);
            const statusEl = document.getElementById(`aiLiveFileBadge_${idx}`);
            if (liveEl) {
              liveEl.innerHTML = formatAiMarkdownSafe(parsed.summaryText || "Thinking & architecting complete app...");
            }
            if (statusEl) {
              if (parsed.streamingFile) {
                statusEl.classList.remove("hidden");
                statusEl.textContent = `⚡ Writing ${parsed.streamingFile}...`;
              } else if (parsed.files.length) {
                statusEl.classList.remove("hidden");
                statusEl.textContent = `✓ Prepared ${parsed.files.length} complete file(s)...`;
              }
            }
            scrollBottom();
          }
        },
        null,
        window.__aiAbortCtrl.signal
      );

      assistantMsg.streaming = false;
      assistantMsg.streamingFile = "";
      const finalParsed = parseAiAgentResponse(assistantMsg.text);
      assistantMsg.displayText = finalParsed.summaryText;
      assistantMsg.files = sanitizeGeneratedAndroidFiles(finalParsed.files);

      if (state.aiAutopilot && assistantMsg.files.length > 0) {
        const isWebOnly = assistantMsg.files.every((f) => /\.(html|css|js|json|md|svg)$/i.test(f.path) && !f.path.includes("capacitor.config"));
        if (isWebOnly && state.aiContextMode !== "github") {
          const appliedProj = applyFilesToWebProjectInternal({
            state,
            saveProjects,
            files: assistantMsg.files,
            preferNew: state.aiContextMode === "builder",
            suggestedName: text.slice(0, 22)
          });
          assistantMsg.autoAppliedProjectId = appliedProj.id;
          assistantMsg.autoAppliedProjectName = appliedProj.name;
          showToast(`🤖 Autopilot: "${appliedProj.name}" তৈরি ও আপডেট হয়েছে!`, "success");
        }
      }
    } catch (err) {
      assistantMsg.streaming = false;
      assistantMsg.streamingFile = "";
      if (err.name !== "AbortError") {
        assistantMsg.isError = true;
        assistantMsg.text = `❌ Error: ${err.message}`;
        assistantMsg.displayText = assistantMsg.text;
      }
    }

    window.__aiAbortCtrl = null;
    state.aiBusy = false;
    saveAiChats(state);
    render();
    scrollBottom();
  };

  window.aiOpenInlinePreview = (msgIdx) => {
    const chat = getActiveChat();
    const files = chat.messages[msgIdx]?.files || [];
    if (!files.length) return;
    const hF = files.find((f) => f.path.endsWith(".html"));
    const cF = files.find((f) => f.path.endsWith(".css"));
    const jF = files.find((f) => f.path.endsWith(".js"));
    if (!hF) return showToast("No index.html found in this response!", "info");
    state.aiPreviewModalHtml = buildConsoleInjectedHtml(hF.content || "", cF?.content || "", jF?.content || "");
    state.aiPreviewMsgIdx = msgIdx;
    render();
  };

  window.aiSwitchModelQuick = (modelId) => {
    const cur = getAiConfig();
    saveAiConfig({ ...cur, model: modelId });
    showToast(`Model: ${modelId}`, "success");
    render();
  };

  window.aiCopyMsg = async (msgIdx) => {
    const chat = getActiveChat();
    const msg = chat.messages[msgIdx];
    if (!msg) return;
    try {
      await navigator.clipboard.writeText(msg.text || "");
      showToast("Copied!", "success");
    } catch {}
  };

  window.aiApplyToWebProject = (msgIdx, openPreview = true) => {
    const chat = getActiveChat();
    const files = chat.messages[msgIdx]?.files || [];
    if (!files.length) return showToast("No files found in message!", "error");
    const targetProj = applyFilesToWebProjectInternal({
      state,
      saveProjects,
      files,
      preferNew: state.aiContextMode !== "web" && !chat.messages[msgIdx]?.autoAppliedProjectId
    });
    showToast(`✓ Applied ${files.length} file(s) to "${targetProj.name}"!`, "success");
    navigate(openPreview ? "#/preview" : "#/editor");
  };

  window.aiPushFilesToGithub = async (msgIdx, autoTriggerBuild = false) => {
    if (!state.githubToken) {
      showToast("Connect GitHub first!", "error");
      return navigate("#/github-build");
    }
    const chat = getActiveChat();
    const rawFiles = chat.messages[msgIdx]?.files || [];
    if (!rawFiles.length) return showToast("No files found!", "error");
    const files = sanitizeGeneratedAndroidFiles(rawFiles);

    let repoFull = state.selectedGhRepo;
    let branch = state.ghBranch || "main";

    if (!repoFull || (!autoTriggerBuild && !confirm(`Push ${files.length} file(s) to "${repoFull}"?`))) {
      const rawName = prompt("Enter New GitHub Repository Name:", "wevlo-ai-app");
      if (!rawName || !rawName.trim()) return;
      const safeName = rawName.trim().replace(/\s+/g, "-").replace(/[^a-zA-Z0-9._-]/g, "-");
      try {
        showToast(`Creating GitHub repo "${safeName}"...`, "info");
        const r = await ghFetch("/user/repos", { method: "POST", body: JSON.stringify({ name: safeName, private: true, auto_init: true }) });
        repoFull = r.full_name;
        branch = r.default_branch || "main";
        state.selectedGhRepo = repoFull;
        state.ghBranch = branch;
        state._loadedIdeRepo = repoFull;
        await new Promise((res) => setTimeout(res, 800));
        await loadGithubRepos?.();
      } catch (e) {
        return showToast("Repo creation failed: " + e.message, "error");
      }
    }

    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        showToast(`Pushing (${i + 1}/${files.length}): ${f.path}`, "info");
        let sha;
        try {
          sha = (await ghFetch(`/repos/${repoFull}/contents/${f.path}?ref=${encodeURIComponent(branch)}`)).sha;
        } catch {}
        await ghFetch(`/repos/${repoFull}/contents/${f.path}`, {
          method: "PUT",
          body: JSON.stringify({
            message: `Cursor Agent: Update ${f.path}`,
            content: toBase64Utf8(f.content),
            branch,
            ...(sha ? { sha } : {})
          })
        });
      }

      const hasWf = files.some((f) => f.path.includes(".github/workflows/"));
      const fw = detectFramework(files.map((f) => ({ path: f.path })));
      if (!hasWf && files.some((f) => f.path.includes("build.gradle") || f.path === "pubspec.yaml" || f.path === "main.py")) {
        const wfPath = ".github/workflows/wevlo-build.yml";
        let wfSha;
        try { wfSha = (await ghFetch(`/repos/${repoFull}/contents/${wfPath}?ref=${encodeURIComponent(branch)}`)).sha; } catch {}
        if (!wfSha) {
          await ghFetch(`/repos/${repoFull}/contents/${wfPath}`, {
            method: "PUT",
            body: JSON.stringify({
              message: "Cursor Agent: Add build workflow",
              content: toBase64Utf8(generateWorkflowYaml(branch, "assembleDebug", "1.0.0", false, fw, "com.wevlo.app")),
              branch
            })
          });
        }
      }

      showToast(`✓ Pushed ${files.length} file(s) to ${repoFull}!`, "success");
      state.ghIdeOpen = true;
      state.ghMobileTab = autoTriggerBuild ? "output" : "files";
      navigate("#/github-build");
      await window.refreshGhTree?.();
      if (autoTriggerBuild) {
        setTimeout(() => window.startPersistentIdeBuild?.(0), 350);
      }
    } catch (e) {
      showToast("Push failed: " + e.message, "error");
    }
  };

  window.aiDownloadFilesZip = async (msgIdx) => {
    const chat = getActiveChat();
    const files = chat.messages[msgIdx]?.files || [];
    if (!files.length) return showToast("No files to zip!", "error");
    if (!window.JSZip) {
      await new Promise((res, rej) => {
        const s = document.createElement("script");
        s.src = "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js";
        s.onload = res;
        s.onerror = rej;
        document.head.appendChild(s);
      });
    }
    const zip = new window.JSZip();
    files.forEach((f) => zip.file(f.path, f.content || ""));
    const blob = await zip.generateAsync({ type: "blob" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `wevlo-cursor-app-${Date.now()}.zip`;
    a.click();
    showToast(`✓ Downloaded ${files.length} files as .ZIP!`, "success");
  };
}

export function renderAiStudioPage(ctx) {
  const { state } = ctx;
  bindAiStudioHandlers(ctx);

  const chat = state.aiChats.find((c) => c.id === state.aiActiveChatId) || state.aiChats[0];
  const aiCfg = getAiConfig();
  const activeProv = AI_PROVIDERS.find((p) => p.id === (aiCfg.provider || "gemini")) || AI_PROVIDERS[0];
  const models = getCachedAiModels(activeProv.id);
  const curModel = aiCfg.model || activeProv.defaultModel;
  const mode = state.aiContextMode || "builder";

  const activeWebProj = state.projects.find((p) => p.id === state.activeProjectId) || state.projects[0];
  const activeGhName = state.selectedGhRepo ? state.selectedGhRepo.split("/")[1] : "";

  const starters = [
    ["💎 AI SaaS / Todo Web App", "একটি সুন্দর Dark Glassmorphism Todo & Habit Tracker Web App বানাও (index.html, styles.css, script.js সহ, LocalStorage save থাকবে)।"],
    ["☕ Full Android Java App", "একটি সম্পূর্ণ Android Java Notes & Expense App তৈরি করো (সুন্দর XML লেআউট, Material কার্ড ও Gradle সহ যেন সাদা স্ক্রিন না আসে)।"],
    ["🐦 Flutter Material 3 App", "একটি আধুনিক Flutter Water Reminder & Tracker App বানিয়ে দাও (pubspec.yaml ও lib/main.dart সহ)।"],
    ["🛠 Auto-Fix All Bugs", "আমার বর্তমান প্রোজেক্টের সব কোড ও এরর চেক করে সব বাগ ফিক্স করে আপডেটেড ফাইলগুলো দাও।"]
  ];

  return `
    <div class="h-[100dvh] w-full flex flex-col bg-[#0c0a18] text-slate-100 relative overflow-hidden">
      <div class="bg-[#16132c] px-3 h-14 flex items-center justify-between border-b border-[#2b264e] shrink-0 gap-2">
        <div class="flex items-center gap-1.5 min-w-0">
          <button onclick="navigate('#/')" title="Back" class="p-2 rounded-xl hover:bg-white/10 active:scale-95 transition"><i data-lucide="arrow-left" class="w-5 h-5"></i></button>
          <button onclick="state.aiHistoryDrawerOpen=true; render()" title="History" class="p-2 rounded-xl bg-[#27234a] active:scale-95 transition"><i data-lucide="menu" class="w-4 h-4 text-purple-200"></i></button>
          <div class="min-w-0 pl-1">
            <p class="font-extrabold text-sm truncate flex items-center gap-1.5">⚡ Cursor AI <span class="text-[9px] px-1.5 py-0.5 rounded-full bg-violet-600/30 text-purple-200 border border-violet-500/40">PRO</span></p>
            <p class="text-[10px] text-purple-300 font-mono truncate">${escHtml(curModel)}</p>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button onclick="aiToggleAutopilot()" title="Toggle Autopilot" class="px-2.5 py-1.5 rounded-xl text-[10px] font-extrabold border transition ${state.aiAutopilot ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300" : "bg-[#242047] border-[#3a3469] text-slate-300"}">
            ${state.aiAutopilot ? "🤖 Auto: ON" : "Auto: OFF"}
          </button>
          <select onchange="aiSwitchModelQuick(this.value)" class="hidden sm:block max-w-[165px] bg-[#242047] border border-[#3a3469] rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-white truncate">
            ${models.slice(0, 40).map((m) => `<option value="${escHtml(m.id)}" ${m.id === curModel ? "selected" : ""}>${m.isFree ? "🆓 " : ""}${escHtml(m.id)}</option>`).join("")}
            ${!models.some((m) => m.id === curModel) ? `<option value="${escHtml(curModel)}" selected>${escHtml(curModel)}</option>` : ""}
          </select>
          <button onclick="aiNewChat()" title="New Chat" class="p-2 rounded-xl bg-[#27234a] text-emerald-300 active:scale-95"><i data-lucide="plus" class="w-4 h-4"></i></button>
          <button onclick="navigate('#/settings')" title="AI Settings" class="p-2 rounded-xl bg-[#27234a] text-slate-200 active:scale-95"><i data-lucide="settings" class="w-4 h-4"></i></button>
        </div>
      </div>

      <div class="bg-[#131026] px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-[#252142] text-[11px] font-bold shrink-0">
        <button onclick="state.aiContextMode='builder'; render()" class="px-3 py-1.5 rounded-full shrink-0 transition ${mode === "builder" ? "btn-purple" : "bg-[#221e42] text-slate-300"}">🚀 New App</button>
        <button ${activeWebProj ? "" : "disabled"} onclick="state.aiContextMode='web'; render()" class="px-3 py-1.5 rounded-full shrink-0 transition ${mode === "web" ? "btn-purple" : "bg-[#221e42] text-slate-300"} ${activeWebProj ? "" : "opacity-40"}">📁 Edit Web: ${escHtml(activeWebProj?.name || "None")}</button>
        <button ${activeGhName ? "" : "disabled"} onclick="state.aiContextMode='github'; render()" class="px-3 py-1.5 rounded-full shrink-0 transition ${mode === "github" ? "btn-purple" : "bg-[#221e42] text-slate-300"} ${activeGhName ? "" : "opacity-40"}">🐙 Edit Repo: ${escHtml(activeGhName || "None")}</button>
        <button onclick="state.aiContextMode='chat'; render()" class="px-3 py-1.5 rounded-full shrink-0 transition ${mode === "chat" ? "btn-purple" : "bg-[#221e42] text-slate-300"}">💬 Ask AI</button>
      </div>

      <div id="aiChatMessagesBox" class="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-4">
        ${
          !aiCfg.apiKey
            ? `<div class="max-w-xl mx-auto p-4 rounded-3xl bg-[#191632] border border-amber-500/40 space-y-3 text-xs shadow-xl">
                <div class="flex items-center justify-between gap-2">
                  <b class="text-sm text-amber-300">⚡ 1-Step Quick AI Setup (Free Key)</b>
                  <a href="${escHtml(activeProv.keyUrl || "https://aistudio.google.com/apikey")}" target="_blank" class="px-2.5 py-1 rounded-xl bg-violet-600/30 text-purple-200 font-bold">Get Free Key ↗</a>
                </div>
                <p class="text-slate-300">Google Gemini বা Groq-এর ফ্রি API Key এখানে বসালেই Cursor AI আপনার হয়ে সব কোড লিখে দেবে:</p>
                <div class="flex flex-col sm:flex-row gap-2">
                  <select id="aiQuickProv" class="bg-[#110f22] border border-[#342f61] rounded-2xl px-3 py-2.5 font-bold text-white">
                    ${AI_PROVIDERS.slice(0, 4).map((p) => `<option value="${escHtml(p.id)}" ${p.id === activeProv.id ? "selected" : ""}>${escHtml(p.id.toUpperCase())}</option>`).join("")}
                  </select>
                  <input id="aiQuickKey" type="password" placeholder="Paste API Key here..." class="flex-1 bg-[#110f22] border border-[#342f61] rounded-2xl px-3.5 py-2.5 text-white font-mono" />
                  <button onclick="aiQuickSaveKeyInline()" class="btn-purple px-5 py-2.5 rounded-2xl font-bold shrink-0">Save &amp; Start</button>
                </div>
              </div>`
            : ""
        }

        ${
          chat.messages.length === 0
            ? `<div class="max-w-xl mx-auto py-6 text-center space-y-5">
                <div class="w-16 h-16 rounded-3xl ai-pill mx-auto flex items-center justify-center shadow-2xl"><i data-lucide="sparkles" class="w-8 h-8"></i></div>
                <div class="space-y-1.5">
                  <h2 class="text-xl font-extrabold text-white">Wevlo Cursor AI Composer</h2>
                  <p class="text-xs text-slate-400 leading-relaxed">আপনি শুধু বলুন বা ভয়েসে নির্দেশ দিন — AI নিজেই সম্পূর্ণ কোড লিখবে (32K token + অটো-কন্টিনিউ), সাদা স্ক্রিন ফিক্স করবে এবং সরাসরি প্রিভিউ বা APK বিল্ড করবে!</p>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                  ${starters
                    .map(
                      ([title, pText]) => `
                    <button data-p="${escHtml(pText)}" onclick="aiSendPrompt(this.dataset.p)" class="p-3.5 rounded-2xl bg-[#191632] border border-[#2f2a57] hover:border-violet-500 transition space-y-1 active:scale-[0.98]">
                      <p class="font-extrabold text-xs text-purple-300">${title}</p>
                      <p class="text-[11px] text-slate-300 line-clamp-2">${escHtml(pText)}</p>
                    </button>`
                    )
                    .join("")}
                </div>
              </div>`
            : chat.messages
                .map((m, idx) => {
                  const isUser = m.role === "user";
                  const files = m.files || [];
                  const hasHtmlFile = files.some((f) => f.path.endsWith(".html"));
                  const shownText = isUser ? m.text || "" : m.displayText || (m.streaming ? "Thinking & architecting complete app..." : m.text || "");
                  return `
                  <div class="max-w-3xl mx-auto flex flex-col ${isUser ? "items-end" : "items-start"} gap-2">
                    <div class="max-w-[92%] sm:max-w-[85%] rounded-3xl px-4 py-3 text-xs leading-relaxed shadow-lg ${isUser ? "btn-purple text-white rounded-br-md" : m.isError ? "bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-bl-md" : "bg-[#191632] border border-[#2d2854] text-slate-100 rounded-bl-md"}">
                      ${m.imageDataUrl ? `<img src="${m.imageDataUrl}" class="max-w-[200px] rounded-2xl mb-2 border border-white/20" />` : ""}
                      <div id="aiLiveMsg_${idx}" class="whitespace-pre-wrap break-words font-sans">${isUser ? escHtml(shownText) : formatAiMarkdownSafe(shownText)}</div>
                      ${
                        !isUser && m.streaming
                          ? `<div id="aiLiveFileBadge_${idx}" class="${m.streamingFile ? "" : "hidden"} mt-2 px-3 py-1.5 rounded-xl bg-violet-600/20 border border-violet-500/40 text-purple-200 font-mono text-[11px] font-bold animate-pulse">${m.streamingFile ? `⚡ Writing ${escHtml(m.streamingFile)}...` : ""}</div>`
                          : ""
                      }
                      ${
                        !isUser && !m.streaming
                          ? `<div class="flex justify-between items-center mt-2 pt-1.5 border-t border-white/10 text-[10px] text-slate-400 gap-3">
                              <span>${m.autoAppliedProjectName ? `🤖 Auto-Applied to "${escHtml(m.autoAppliedProjectName)}"` : escHtml(m.time || "")}</span>
                              <button onclick="aiCopyMsg(${idx})" class="hover:text-white font-bold">Copy</button>
                            </div>`
                          : ""
                      }
                    </div>

                    ${
                      files.length > 0 && !m.streaming
                        ? `<div class="w-full max-w-[95%] sm:max-w-[85%] bg-[#16132c] border border-violet-500/40 rounded-3xl p-3.5 space-y-3 text-xs shadow-xl">
                            <div class="flex items-center justify-between gap-2">
                              <span class="font-extrabold text-purple-200 flex items-center gap-1.5">⚡ Cursor Composer (${files.length} Files)</span>
                              <div class="flex items-center gap-1.5">
                                ${hasHtmlFile ? `<button onclick="aiOpenInlinePreview(${idx})" class="px-3 py-1.5 rounded-xl bg-violet-600/35 border border-violet-500/40 text-white font-bold">👁 Run Here</button>` : ""}
                                <button onclick="aiDownloadFilesZip(${idx})" class="px-3 py-1.5 rounded-xl bg-[#27234a] text-emerald-300 font-bold">⬇ .ZIP</button>
                              </div>
                            </div>
                            <div class="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                              ${files
                                .map(
                                  (f, fIdx) => `
                                <details class="rounded-2xl bg-[#100e20] border border-[#2c2754] overflow-hidden">
                                  <summary class="px-3 py-2 font-mono text-[11px] font-bold text-sky-300 cursor-pointer flex justify-between items-center">
                                    <span class="truncate">${fIdx + 1}. ${escHtml(f.path)}</span>
                                    <span class="text-[10px] text-emerald-300 shrink-0 ml-2">+${f.lines || (f.content || "").split("\n").length} lines ▾</span>
                                  </summary>
                                  <pre class="p-3 text-[10.5px] font-mono text-slate-200 overflow-x-auto border-t border-[#252142] max-h-48">${escHtml(f.content)}</pre>
                                </details>`
                                )
                                .join("")}
                            </div>
                            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                              <button onclick="aiApplyToWebProject(${idx}, true)" class="btn-purple py-2.5 px-3 rounded-2xl font-bold">⚡ Preview App</button>
                              <button onclick="aiApplyToWebProject(${idx}, false)" class="py-2.5 px-3 rounded-2xl bg-[#27234a] text-purple-200 font-bold">📝 Open Editor</button>
                              <button onclick="aiPushFilesToGithub(${idx}, true)" class="py-2.5 px-3 rounded-2xl bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 font-bold">🚀 Push &amp; Build APK</button>
                            </div>
                          </div>`
                        : ""
                    }
                  </div>`;
                })
                .join("")
        }
      </div>

      ${
        state.aiPendingImage
          ? `<div class="bg-[#16132c] px-4 py-2 border-t border-[#2b264e] flex items-center gap-3 shrink-0">
              <img src="${state.aiPendingImage}" class="w-12 h-12 rounded-xl object-cover border border-violet-500" />
              <span class="text-xs text-purple-200 font-bold flex-1">Screenshot / UI attached</span>
              <button onclick="state.aiPendingImage=''; render()" class="text-rose-400 font-bold text-xs px-2">✕</button>
            </div>`
          : ""
      }

      <div class="bg-[#16132c] border-t border-[#2b264e] px-3 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] shrink-0">
        <div class="max-w-3xl mx-auto flex items-end gap-1.5 sm:gap-2">
          <label title="Attach Screenshot" class="p-3 rounded-2xl bg-[#242047] border border-[#342f61] text-purple-200 cursor-pointer shrink-0 active:scale-95 transition">
            <i data-lucide="image-plus" class="w-5 h-5"></i>
            <input type="file" accept="image/*" class="hidden" onchange="aiPickImage(event)" />
          </label>
          <button onclick="aiToggleVoiceInput()" title="Speak Prompt (Voice)" class="p-3 rounded-2xl border shrink-0 active:scale-95 transition ${state.aiListening ? "bg-rose-600 border-rose-400 text-white animate-pulse" : "bg-[#242047] border-[#342f61] text-sky-300"}">
            <i data-lucide="mic" class="w-5 h-5"></i>
          </button>
          <textarea id="aiStudioInput" rows="1" onkeydown="if(event.key==='Enter' && !event.shiftKey){event.preventDefault(); aiSendPrompt();}" oninput="this.style.height='auto'; this.style.height=Math.min(this.scrollHeight, 120)+'px';" placeholder="${state.aiListening ? "Listening... কথা বলুন" : "কী অ্যাপ বানাবেন বা ফিক্স করবেন বলুন..."}" class="flex-1 bg-[#100e20] border border-[#342f61] rounded-2xl px-3.5 py-3 text-sm text-white focus:outline-none focus:border-violet-500 resize-none max-h-32"></textarea>
          ${
            state.aiBusy
              ? `<button onclick="aiStopGeneration()" title="Stop Generating" class="bg-rose-600 hover:bg-rose-700 text-white p-3.5 rounded-2xl shrink-0 active:scale-95 transition"><i data-lucide="square" class="w-5 h-5 fill-current"></i></button>`
              : `<button onclick="aiSendPrompt()" title="Send" class="btn-purple p-3.5 rounded-2xl shrink-0 active:scale-95 transition"><i data-lucide="send" class="w-5 h-5"></i></button>`
          }
        </div>
      </div>

      ${
        state.aiPreviewModalHtml
          ? `<div class="fixed inset-0 z-50 bg-white text-slate-900 flex flex-col">
              <div class="h-14 px-3 bg-[#16132c] text-white border-b border-[#2b264e] flex items-center justify-between gap-2 shrink-0">
                <button onclick="state.aiPreviewModalHtml=''; render()" class="font-bold text-xs px-3 py-2 rounded-xl bg-[#27234a]">← Back to AI</button>
                <span class="font-extrabold text-xs text-purple-200">⚡ Live App Preview</span>
                <button onclick="const idx=state.aiPreviewMsgIdx; state.aiPreviewModalHtml=''; aiApplyToWebProject(idx, false)" class="btn-purple px-3 py-2 rounded-xl text-xs font-bold">Open Editor →</button>
              </div>
              <iframe class="flex-1 w-full bg-white" srcdoc="${escHtml(state.aiPreviewModalHtml)}"></iframe>
            </div>`
          : ""
      }

      ${
        state.aiHistoryDrawerOpen
          ? `<div class="absolute inset-0 z-50 flex">
              <div class="w-72 bg-[#16132c] border-r border-[#2b264e] h-full p-4 flex flex-col justify-between shadow-2xl">
                <div class="space-y-3 overflow-y-auto">
                  <div class="flex items-center justify-between">
                    <span class="font-extrabold text-sm">Cursor Agent Chats</span>
                    <button onclick="state.aiHistoryDrawerOpen=false; render()" class="p-2 rounded-xl bg-[#27234a]"><i data-lucide="x" class="w-4 h-4"></i></button>
                  </div>
                  <button onclick="aiNewChat(); state.aiHistoryDrawerOpen=false; render()" class="w-full btn-purple py-2.5 rounded-2xl text-xs font-bold">+ New Agent Chat</button>
                  <div class="space-y-1.5 pt-1">
                    ${state.aiChats
                      .map(
                        (c) => `
                      <div class="flex items-center justify-between px-3 py-2.5 rounded-2xl ${c.id === chat.id ? "bg-violet-600/30 border border-violet-500/40 text-white font-bold" : "bg-[#110f22] text-slate-300"}">
                        <button onclick="aiSelectChat('${c.id}')" class="text-xs flex-1 text-left truncate">${escHtml(c.title || "New Chat")}</button>
                        <button onclick="aiDeleteChat('${c.id}')" class="text-rose-400 px-1.5 text-sm">×</button>
                      </div>`
                      )
                      .join("")}
                  </div>
                </div>
                <button onclick="navigate('#/settings')" class="w-full py-2.5 rounded-2xl bg-[#242047] text-xs font-bold text-purple-200">⚙ AI Models &amp; Keys</button>
              </div>
              <div onclick="state.aiHistoryDrawerOpen=false; render()" class="flex-1 bg-black/60 backdrop-blur-xs"></div>
            </div>`
          : ""
      }
    </div>`;
}
// === END OF FILE: ai-studio.js ===