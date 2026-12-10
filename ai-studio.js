// === START: ai-studio.js — PART 1 OF 2 ===
// Full ChatGPT / Bolt.new Style AI Workspace & Step-by-Step App Builder Agent

import {
  AI_PROVIDERS,
  getAiConfig,
  saveAiConfig,
  getCachedAiModels,
  callStudioAIChat,
  extractMultiFilesFromAi
} from "./studio-tools.js";
import {
  generateWorkflowYaml,
  detectFramework
} from "./gradle-analyzer.js";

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
        title: "New AI Studio Chat",
        createdAt: new Date().toLocaleDateString(),
        messages: []
      }
    ];
  }
  if (!state.aiActiveChatId || !state.aiChats.some((c) => c.id === state.aiActiveChatId)) {
    state.aiActiveChatId = state.aiChats[0].id;
  }
  if (!state.aiContextMode) state.aiContextMode = "builder";
}

function saveAiChats(state) {
  try {
    // Strip oversized base64 images when saving old messages so localStorage stays fast
    const trimmed = (state.aiChats || []).slice(0, 15).map((chat) => ({
      ...chat,
      messages: (chat.messages || []).slice(-40).map((m, idx, arr) => {
        if (m.imageDataUrl && idx < arr.length - 3) {
          return { ...m, imageDataUrl: "" };
        }
        return m;
      })
    }));
    localStorage.setItem("wevlo_ai_chats", JSON.stringify(trimmed));
  } catch {}
}

function getSystemPromptForMode(mode) {
  const baseAgentRule = `You are Wevlo AI Studio — a helpful, smart AI assistant and Full-Stack Web & Mobile App Builder inside Wevlo Studio.
Reply naturally in the same language the user writes in (Bengali, Banglish, or English).
You can answer general questions, explain code, debug build errors, OR build complete apps step by step.

CRITICAL RULE WHEN CREATING OR EDITING APP FILES:
Whenever the user asks to create an app, add a screen/feature, or fix code files, output the COMPLETE updated code for EACH file using this exact format so the user can apply/push all files with 1 click:

===FILE: path/to/file.ext===
<complete file code here without markdown backticks inside>
===END_FILE===

For Web apps, use paths like:
- index.html
- styles.css
- script.js

For Android Java/Kotlin apps, use paths like:
- settings.gradle
- build.gradle
- gradle.properties
- app/build.gradle
- app/src/main/AndroidManifest.xml
- app/src/main/res/layout/activity_main.xml
- app/src/main/java/com/wevlo/app/MainActivity.java (or .kt)

For Flutter apps, use paths like pubspec.yaml, lib/main.dart.
For Python Kivy apps, use main.py, buildozer.spec.
Briefly explain step by step what each file does.`;

  if (mode === "chat") {
    return "You are a friendly, expert AI assistant inside Wevlo Studio (like ChatGPT/Gemini). Answer clearly in the user's language (Bengali, Banglish, or English). If they ask for code or app files, you can also provide ===FILE: path=== ... ===END_FILE=== blocks.";
  }
  return baseAgentRule;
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
    const parts = [`[ACTIVE LOCAL WEB PROJECT: "${proj.name}"]`];
    for (const f of files.slice(0, 8)) {
      parts.push(`===FILE: ${f.name}===\n${(f.content || "").slice(0, 4500)}\n===END_FILE===`);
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

    const parts = [`[ACTIVE GITHUB REPO: ${repo} (branch: ${branch})]`];
    if (tree.length) {
      parts.push("Repo files:\n" + tree.slice(0, 60).map((f) => "- " + f.path).join("\n"));
    }

    const priorityPaths = [
      state.ghIdeActivePath,
      "app/build.gradle",
      "app/build.gradle.kts",
      "app/src/main/AndroidManifest.xml",
      "pubspec.yaml",
      "lib/main.dart",
      "www/index.html",
      "main.py",
      "buildozer.spec"
    ].filter(Boolean);

    const uniquePaths = Array.from(new Set(priorityPaths)).filter((p) => tree.some((t) => t.path === p)).slice(0, 5);
    for (const p of uniquePaths) {
      try {
        const res = await ghFetch(`/repos/${repo}/contents/${p}?ref=${encodeURIComponent(branch)}`);
        const txt = fromBase64Utf8(res.content || "");
        parts.push(`===FILE: ${p}===\n${txt.slice(0, 3500)}\n===END_FILE===`);
      } catch {}
    }

    if (state.activeBuild?.repoFull === repo && state.activeBuild?.status === "failed") {
      parts.push(`[LAST GITHUB BUILD ERROR]\nSummary: ${state.activeBuild.errorSummary || ""}\n${(state.activeBuild.rawLogText || "").slice(-2500)}`);
    }
    return parts.join("\n\n");
  }

  return "";
}

export function bindAiStudioHandlers(ctx) {
  const { state, saveProjects, ghFetch, showToast, render, navigate, loadGithubRepos } = ctx;
  ensureAiChats(state);

  const getActiveChat = () => state.aiChats.find((c) => c.id === state.aiActiveChatId) || state.aiChats[0];

  window.aiNewChat = () => {
    const c = {
      id: "chat_" + Date.now(),
      title: "New Chat",
      createdAt: new Date().toLocaleDateString(),
      messages: []
    };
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

  window.aiSendPrompt = async (forcedText = null) => {
    if (state.aiBusy) return;
    const inp = document.getElementById("aiStudioInput");
    const text = (forcedText !== null ? forcedText : inp?.value || "").trim();
    const imgUrl = state.aiPendingImage || "";
    if (!text && !imgUrl) return;

    const chat = getActiveChat();
    if (inp && forcedText === null) inp.value = "";
    state.aiPendingImage = "";

    const userMsg = {
      role: "user",
      text: text || "Analyze this image.",
      imageDataUrl: imgUrl,
      time: new Date().toLocaleTimeString()
    };
    chat.messages.push(userMsg);
    if (chat.messages.length === 1 && text) {
      chat.title = text.slice(0, 34) + (text.length > 34 ? "..." : "");
    }
    state.aiBusy = true;
    saveAiChats(state);
    render();

    // Scroll to bottom
    requestAnimationFrame(() => {
      const box = document.getElementById("aiChatMessagesBox");
      if (box) box.scrollTop = box.scrollHeight;
    });

    try {
      const sysPrompt = getSystemPromptForMode(state.aiContextMode);
      const contextSnippet = await gatherProjectContextText({ state, ghFetch });

      // Build conversation payload (include project context cleanly on the latest user turn)
      const recentMsgs = chat.messages.slice(-14).map((m, i, arr) => {
        if (i === arr.length - 1 && m.role === "user" && contextSnippet) {
          return {
            ...m,
            text: `${m.text}\n\n---\nCURRENT WORKSPACE CONTEXT:\n${contextSnippet}`
          };
        }
        return m;
      });

      const reply = await callStudioAIChat(recentMsgs, sysPrompt);
      const parsedFiles = extractMultiFilesFromAi(reply);

      chat.messages.push({
        role: "assistant",
        text: reply,
        files: parsedFiles,
        time: new Date().toLocaleTimeString()
      });
    } catch (err) {
      chat.messages.push({
        role: "assistant",
        text: `❌ Error: ${err.message}`,
        isError: true,
        files: [],
        time: new Date().toLocaleTimeString()
      });
    }

    state.aiBusy = false;
    saveAiChats(state);
    render();
    requestAnimationFrame(() => {
      const box = document.getElementById("aiChatMessagesBox");
      if (box) box.scrollTop = box.scrollHeight;
    });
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
      showToast("Message copied!", "success");
    } catch {}
  };

  // Apply ALL generated files to a Local Web Project & Run Preview
  window.aiApplyToWebProject = (msgIdx, openPreview = true) => {
    const chat = getActiveChat();
    const files = chat.messages[msgIdx]?.files || [];
    if (!files.length) return showToast("No files found in this message!", "error");

    const curProj = state.projects.find((p) => p.id === state.activeProjectId);
    const updateExisting = curProj && state.aiContextMode === "web" && confirm(`Update active project "${curProj.name}"? (Cancel = Create New Project)`);

    let targetProj = updateExisting ? curProj : null;
    if (!targetProj) {
      const name = prompt("New Web Project Name:", "AI App " + (state.projects.length + 1)) || `AI App ${state.projects.length + 1}`;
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
    const hF = targetProj.files.find((f) => f.name.endsWith(".html"));
    const cF = targetProj.files.find((f) => f.name.endsWith(".css"));
    const jF = targetProj.files.find((f) => f.name.endsWith(".js"));
    if (hF) targetProj.html = hF.content;
    if (cF) targetProj.css = cF.content;
    if (jF) targetProj.js = jF.content;

    saveProjects();
    showToast(`✓ Applied ${files.length} file(s) to "${targetProj.name}"!`, "success");
    navigate(openPreview ? "#/preview" : "#/editor");
  };

  // Push ALL generated files step-by-step directly to GitHub Repo!
  window.aiPushFilesToGithub = async (msgIdx) => {
    if (!state.githubToken) {
      showToast("Connect GitHub first!", "error");
      return navigate("#/github-build");
    }
    const chat = getActiveChat();
    const files = chat.messages[msgIdx]?.files || [];
    if (!files.length) return showToast("No files found!", "error");

    let repoFull = state.selectedGhRepo;
    let branch = state.ghBranch || "main";

    if (!repoFull || !confirm(`Push ${files.length} file(s) to "${repoFull}"? (Cancel = Create a New Repo)`)) {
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
        showToast(`Pushing to GitHub (${i + 1}/${files.length}): ${f.path}`, "info");
        let sha;
        try {
          sha = (await ghFetch(`/repos/${repoFull}/contents/${f.path}?ref=${encodeURIComponent(branch)}`)).sha;
        } catch {}
        await ghFetch(`/repos/${repoFull}/contents/${f.path}`, {
          method: "PUT",
          body: JSON.stringify({
            message: `AI Studio: Add/Update ${f.path}`,
            content: toBase64Utf8(f.content),
            branch,
            ...(sha ? { sha } : {})
          })
        });
      }

      // Auto-add workflow YAML if it looks like an app repo and doesn't already have a workflow
      const hasWf = files.some((f) => f.path.includes(".github/workflows/"));
      const fw = detectFramework(files.map((f) => ({ path: f.path })));
      if (!hasWf && (files.some((f) => f.path.includes("build.gradle") || f.path === "pubspec.yaml" || f.path === "main.py" || f.path === "capacitor.config.json"))) {
        const wfPath = ".github/workflows/wevlo-build.yml";
        let wfSha;
        try { wfSha = (await ghFetch(`/repos/${repoFull}/contents/${wfPath}?ref=${encodeURIComponent(branch)}`)).sha; } catch {}
        if (!wfSha) {
          await ghFetch(`/repos/${repoFull}/contents/${wfPath}`, {
            method: "PUT",
            body: JSON.stringify({
              message: "AI Studio: Add Wevlo build workflow",
              content: toBase64Utf8(generateWorkflowYaml(branch, "assembleDebug", "1.0.0", false, fw, "com.wevlo.app")),
              branch
            })
          });
        }
      }

      showToast(`✓ Pushed ${files.length} file(s) to ${repoFull}!`, "success");
      state.ghIdeOpen = true;
      state.ghMobileTab = "files";
      navigate("#/github-build");
      window.refreshGhTree?.();
    } catch (e) {
      showToast("GitHub push error: " + e.message, "error");
    }
  };

  // Download ALL AI-generated files as a .ZIP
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
    a.download = `wevlo-ai-app-${Date.now()}.zip`;
    a.click();
    showToast(`✓ Downloaded ${files.length} files as .ZIP!`, "success");
  };
}
// === END: ai-studio.js — PART 1 OF 2 ===// Created with Wevlo Studio
// === START: ai-studio.js — PART 2 OF 2 ===

function formatAiMessageSummary(rawText = "", hasParsedFiles = false) {
  let clean = String(rawText || "");
  if (hasParsedFiles) {
    clean = clean.replace(/===FILE:\s*[^\n=]+===\s*\n[\s\S]*?===END_FILE===/g, "").trim();
  }
  if (!clean && hasParsedFiles) {
    return "✅ নিচের সবগুলো ফাইল তৈরি হয়ে গেছে! আপনি ১ ক্লিকে Run, Edit, GitHub Push বা ZIP Download করতে পারবেন:";
  }
  return clean;
}

export function renderAiStudioPage(ctx) {
  const { state, navigate, render } = ctx;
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
    ["🧮 Calculator App", "একটা সুন্দর আধুনিক Glassmorphic Calculator Web App বানিয়ে দাও (index.html, styles.css, script.js সব আলাদা ফাইল দিবে)।"],
    ["☕ Android Java App", "একটা সম্পূর্ণ Android Java Notes & Todo App তৈরি করে দাও (settings.gradle, build.gradle, app/build.gradle, AndroidManifest.xml, activity_main.xml, MainActivity.java সহ)।"],
    ["🐦 Flutter App", "একটা সুন্দর Flutter Material 3 Habit Tracker অ্যাপ বানিয়ে দাও (pubspec.yaml এবং lib/main.dart সহ)।"],
    ["🛠 Fix Current Project", "আমার বর্তমান প্রজেক্টের কোডগুলো চেক করো—যদি কোনো ভুল বা এরর থাকে তা ঠিক করে আপডেট ফাইলগুলো দাও।"]
  ];

  return `
    <div class="h-[100dvh] w-full flex flex-col bg-[#0e0c1b] text-slate-100 relative overflow-hidden">
      <!-- Top AI Studio Header -->
      <div class="bg-[#17142e] px-3 h-14 flex items-center justify-between border-b border-[#2b264e] shrink-0 gap-2">
        <div class="flex items-center gap-1.5 min-w-0">
          <button onclick="navigate('#/')" title="Back to Studio" class="p-2 rounded-xl hover:bg-white/10 active:scale-95 transition"><i data-lucide="arrow-left" class="w-5 h-5"></i></button>
          <button onclick="state.aiHistoryDrawerOpen=true; render()" title="Chats History" class="p-2 rounded-xl bg-[#27234a] active:scale-95 transition"><i data-lucide="menu" class="w-4 h-4 text-purple-200"></i></button>
          <div class="min-w-0 pl-1">
            <p class="font-extrabold text-sm truncate flex items-center gap-1.5">✨ Wevlo AI</p>
            <p class="text-[10px] text-purple-300 font-mono truncate">${escHtml(curModel)}</p>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <select onchange="aiSwitchModelQuick(this.value)" class="max-w-[130px] sm:max-w-[190px] bg-[#242047] border border-[#3a3469] rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-white truncate">
            ${models.slice(0, 40).map((m) => `<option value="${escHtml(m.id)}" ${m.id === curModel ? "selected" : ""}>${m.isFree ? "🆓 " : ""}${escHtml(m.id)}</option>`).join("")}
            ${!models.some((m) => m.id === curModel) ? `<option value="${escHtml(curModel)}" selected>${escHtml(curModel)}</option>` : ""}
          </select>
          <button onclick="aiNewChat()" title="New Chat" class="p-2 rounded-xl bg-[#27234a] text-emerald-300 active:scale-95"><i data-lucide="plus" class="w-4 h-4"></i></button>
          <button onclick="navigate('#/settings')" title="AI Keys & Settings" class="p-2 rounded-xl bg-[#27234a] text-slate-200 active:scale-95"><i data-lucide="settings" class="w-4 h-4"></i></button>
        </div>
      </div>

      <!-- Context Mode Strip (What AI can see & build) -->
      <div class="bg-[#141128] px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-[#252142] text-[11px] font-bold shrink-0">
        <button onclick="state.aiContextMode='builder'; render()" class="px-3 py-1.5 rounded-full shrink-0 transition ${mode === "builder" ? "btn-purple" : "bg-[#221e42] text-slate-300"}">🔨 App Builder</button>
        <button onclick="state.aiContextMode='chat'; render()" class="px-3 py-1.5 rounded-full shrink-0 transition ${mode === "chat" ? "btn-purple" : "bg-[#221e42] text-slate-300"}">💬 General Chat</button>
        <button ${activeWebProj ? "" : "disabled"} onclick="state.aiContextMode='web'; render()" class="px-3 py-1.5 rounded-full shrink-0 transition ${mode === "web" ? "btn-purple" : "bg-[#221e42] text-slate-300"} ${activeWebProj ? "" : "opacity-40"}">📁 Web: ${escHtml(activeWebProj?.name || "None")}</button>
        <button ${activeGhName ? "" : "disabled"} onclick="state.aiContextMode='github'; render()" class="px-3 py-1.5 rounded-full shrink-0 transition ${mode === "github" ? "btn-purple" : "bg-[#221e42] text-slate-300"} ${activeGhName ? "" : "opacity-40"}">🐙 GitHub: ${escHtml(activeGhName || "None")}</button>
      </div>

      <!-- API Key Warning Banner if Empty -->
      ${!aiCfg.apiKey && aiCfg.provider !== "custom" ? `
      <div class="bg-amber-500/15 border-b border-amber-500/35 px-4 py-2.5 flex items-center justify-between gap-2 text-xs shrink-0">
        <span class="text-amber-200 font-bold">⚠️ চ্যাট শুরু করতে Settings-এ গিয়ে একটি ফ্রি/পেইড AI API Key দিন।</span>
        <button onclick="navigate('#/settings')" class="btn-purple px-3 py-1.5 rounded-xl font-bold shrink-0">Setup Key →</button>
      </div>` : ""}

      <!-- Chat Messages Area -->
      <div id="aiChatMessagesBox" class="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-4">
        ${
          chat.messages.length === 0
            ? `<div class="max-w-xl mx-auto py-8 text-center space-y-5">
                <div class="w-16 h-16 rounded-3xl ai-pill mx-auto flex items-center justify-center shadow-2xl"><i data-lucide="sparkles" class="w-8 h-8"></i></div>
                <div class="space-y-1.5">
                  <h2 class="text-xl font-extrabold text-white">Wevlo AI Studio</h2>
                  <p class="text-xs text-slate-400 leading-relaxed">আমার সাথে বাংলা, Banglish বা ইংরেজিতে কথা বলুন, স্ক্রিনশট দেখান, অথবা প্রম্পট দিয়ে ধাপে ধাপে পুরো Web / Android / Flutter / Python অ্যাপ তৈরি করুন!</p>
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
                  const displayTxt = isUser ? m.text : formatAiMessageSummary(m.text, files.length > 0);
                  return `
                  <div class="max-w-3xl mx-auto flex flex-col ${isUser ? "items-end" : "items-start"} gap-2">
                    <div class="max-w-[92%] sm:max-w-[82%] rounded-3xl px-4 py-3 text-xs leading-relaxed shadow-lg ${isUser ? "btn-purple text-white rounded-br-md" : m.isError ? "bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-bl-md" : "bg-[#191632] border border-[#2d2854] text-slate-100 rounded-bl-md"}">
                      ${m.imageDataUrl ? `<img src="${m.imageDataUrl}" class="max-w-[200px] rounded-2xl mb-2 border border-white/20" />` : ""}
                      <div class="whitespace-pre-wrap break-words font-sans">${escHtml(displayTxt)}</div>
                      ${!isUser ? `<div class="flex justify-end mt-2 pt-1.5 border-t border-white/10 text-[10px] text-slate-400 gap-3"><span>${escHtml(m.time || "")}</span><button onclick="aiCopyMsg(${idx})" class="hover:text-white font-bold">Copy</button></div>` : ""}
                    </div>

                    ${
                      files.length > 0
                        ? `<div class="w-full max-w-[95%] sm:max-w-[85%] bg-[#17142e] border border-violet-500/40 rounded-3xl p-3.5 space-y-3 text-xs shadow-xl">
                            <div class="flex items-center justify-between gap-2">
                              <span class="font-extrabold text-purple-200">📦 Generated ${files.length} App File(s)</span>
                              <button onclick="aiDownloadFilesZip(${idx})" class="px-3 py-1.5 rounded-xl bg-[#27234a] text-emerald-300 font-bold">⬇ .ZIP</button>
                            </div>
                            <div class="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                              ${files
                                .map(
                                  (f, fIdx) => `
                                <details class="rounded-2xl bg-[#110f22] border border-[#2c2754] overflow-hidden">
                                  <summary class="px-3 py-2 font-mono text-[11px] font-bold text-sky-300 cursor-pointer flex justify-between items-center">
                                    <span class="truncate">${fIdx + 1}. ${escHtml(f.path)}</span>
                                    <span class="text-[10px] text-slate-400 shrink-0 ml-2">${(f.content || "").split("\n").length} lines ▾</span>
                                  </summary>
                                  <pre class="p-3 text-[10.5px] font-mono text-slate-200 overflow-x-auto border-t border-[#252142] max-h-48">${escHtml(f.content)}</pre>
                                </details>`
                                )
                                .join("")}
                            </div>
                            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                              <button onclick="aiApplyToWebProject(${idx}, true)" class="btn-purple py-2.5 px-3 rounded-2xl font-bold">⚡ Run Web Preview</button>
                              <button onclick="aiApplyToWebProject(${idx}, false)" class="py-2.5 px-3 rounded-2xl bg-[#27234a] text-purple-200 font-bold">📝 Edit in Studio</button>
                              <button onclick="aiPushFilesToGithub(${idx})" class="py-2.5 px-3 rounded-2xl bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 font-bold">🚀 Push to GitHub</button>
                            </div>
                          </div>`
                        : ""
                    }
                  </div>`;
                })
                .join("")
        }
        ${
          state.aiBusy
            ? `<div class="max-w-3xl mx-auto flex items-start"><div class="bg-[#191632] border border-[#2d2854] rounded-3xl px-4 py-3 text-xs flex items-center gap-2 text-purple-200 font-bold"><span class="spinner"></span> Thinking &amp; generating...</div></div>`
            : ""
        }
      </div>

      <!-- Pending Attached Image Preview -->
      ${
        state.aiPendingImage
          ? `<div class="bg-[#17142e] px-4 py-2 border-t border-[#2b264e] flex items-center gap-3 shrink-0">
              <img src="${state.aiPendingImage}" class="w-12 h-12 rounded-xl object-cover border border-violet-500" />
              <span class="text-xs text-purple-200 font-bold flex-1">Screenshot / Image attached</span>
              <button onclick="state.aiPendingImage=''; render()" class="text-rose-400 font-bold text-xs px-2">Remove ✕</button>
            </div>`
          : ""
      }

      <!-- Bottom Pinned Chat Input Bar -->
      <div class="bg-[#17142e] border-t border-[#2b264e] px-3 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] shrink-0">
        <div class="max-w-3xl mx-auto flex items-end gap-2">
          <label title="Attach Screenshot / Image" class="p-3 rounded-2xl bg-[#242047] border border-[#342f61] text-purple-200 cursor-pointer shrink-0 active:scale-95 transition">
            <i data-lucide="image-plus" class="w-5 h-5"></i>
            <input type="file" accept="image/*" class="hidden" onchange="aiPickImage(event)" />
          </label>
          <textarea id="aiStudioInput" rows="1" onkeydown="if(event.key==='Enter' && !event.shiftKey){event.preventDefault(); aiSendPrompt();}" oninput="this.style.height='auto'; this.style.height=Math.min(this.scrollHeight, 120)+'px';" placeholder="এখানে লিখুন... (যেমন: একটা Todo অ্যাপ বানাও)" class="flex-1 bg-[#110f22] border border-[#342f61] rounded-2xl px-4 py-3 text-sm text-white focus:outline-none focus:border-violet-500 resize-none max-h-32"></textarea>
          <button onclick="aiSendPrompt()" ${state.aiBusy ? "disabled" : ""} class="btn-purple p-3.5 rounded-2xl shrink-0 active:scale-95 transition">
            <i data-lucide="send" class="w-5 h-5"></i>
          </button>
        </div>
      </div>

      <!-- Chat History Drawer -->
      ${
        state.aiHistoryDrawerOpen
          ? `<div class="absolute inset-0 z-50 flex">
              <div class="w-72 bg-[#17142e] border-r border-[#2b264e] h-full p-4 flex flex-col justify-between shadow-2xl">
                <div class="space-y-3 overflow-y-auto">
                  <div class="flex items-center justify-between">
                    <span class="font-extrabold text-sm">AI Chat History</span>
                    <button onclick="state.aiHistoryDrawerOpen=false; render()" class="p-2 rounded-xl bg-[#27234a]"><i data-lucide="x" class="w-4 h-4"></i></button>
                  </div>
                  <button onclick="aiNewChat(); state.aiHistoryDrawerOpen=false; render()" class="w-full btn-purple py-2.5 rounded-2xl text-xs font-bold">+ New AI Chat</button>
                  <div class="space-y-1.5 pt-1">
                    ${state.aiChats
                      .map(
                        (c) => `
                      <div class="flex items-center justify-between px-3 py-2.5 rounded-2xl ${c.id === chat.id ? "bg-violet-600/30 border border-violet-500/40 text-white font-bold" : "bg-[#121024] text-slate-300"}">
                        <button onclick="aiSelectChat('${c.id}')" class="text-xs flex-1 text-left truncate">${escHtml(c.title || "New Chat")}</button>
                        <button onclick="aiDeleteChat('${c.id}')" class="text-rose-400 px-1.5 text-sm">×</button>
                      </div>`
                      )
                      .join("")}
                  </div>
                </div>
                <button onclick="navigate('#/settings')" class="w-full py-2.5 rounded-2xl bg-[#242047] text-xs font-bold text-purple-200">⚙ Change AI Provider / Key</button>
              </div>
              <div onclick="state.aiHistoryDrawerOpen=false; render()" class="flex-1 bg-black/60 backdrop-blur-xs"></div>
            </div>`
          : ""
      }
    </div>`;
}
// === END: ai-studio.js — PART 2 OF 2 ===