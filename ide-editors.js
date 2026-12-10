// === START: ide-editors.js — PART 1 OF 4 ===

import {
  APP_FRAMEWORKS,
  FRAMEWORK_STARTERS,
  buildFrameworkStarter,
  detectFramework,
  ANDROID_LIBRARIES,
  ANDROID_PERMISSIONS,
  DEFAULT_ANDROID_TEMPLATES,
  analyzeProjectIssues,
  extractCompilerErrors,
  createActivityTemplates,
  runTerminalCommand,
  generateWorkflowYaml,
  sanitizePackageName,
  sanitizeVersionName,
  sanitizeVersionCode,
  extractAppConfigFromFiles,
  applyAppConfigToFiles,
  injectAndroidPermissionsToManifest,
  injectAdMobToProjectFiles
} from "./gradle-analyzer.js";
import {
  mountCodeMirror,
  runEditorToolbarAction,
  findNextInEditor,
  replaceInEditor,
  showAndroidHints,
  renderVisualXmlDesigner,
  encryptGithubSecret,
  XML_WIDGET_SELECTOR
} from "./aide-features.js";
import {
  openQrShareModal,
  generateAndroidIconPackFromImage,
  callStudioAI,
  streamStudioAIChat,
  extractCodeBlockFromAi,
  extractMultiFilesFromAi,
  parseAiAgentResponse,
  formatAiMarkdownSafe,
  getCursorSystemPrompt,
  stripAnsiCodes,
  extractImportantErrorLines
} from "./studio-tools.js";

// ======================================================
// Shared Helpers
// ======================================================
async function ensureJSZip() {
  if (window.JSZip) return window.JSZip;
  await new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js";
    s.onload = res;
    s.onerror = rej;
    document.head.appendChild(s);
  });
  return window.JSZip;
}

function escapeAttr(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function ensureProjectFiles(proj) {
  if (!proj.files || !Array.isArray(proj.files) || proj.files.length === 0) {
    proj.files = [
      {
        name: "index.html",
        lang: "HTML",
        content:
          proj.html ||
          `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>${proj.name}</title>\n</head>\n<body>\n  <h1>${proj.name}</h1>\n  <p>Built with Wevlo Studio</p>\n</body>\n</html>`
      },
      { name: "styles.css", lang: "CSS", content: proj.css || `body { font-family: sans-serif; padding: 20px; }` },
      { name: "script.js", lang: "JS", content: proj.js || `console.log("Ready!");` }
    ];
  }
  return proj.files;
}

function syncProjectPreviewData(proj) {
  const files = ensureProjectFiles(proj);
  const htmlF = files.find((f) => f.name.endsWith(".html"));
  const cssF = files.find((f) => f.name.endsWith(".css"));
  const jsF = files.find((f) => f.name.endsWith(".js"));
  if (htmlF) proj.html = htmlF.content;
  if (cssF) proj.css = cssF.content;
  if (jsF) proj.js = jsF.content;
}

function isImageFile(path = "") {
  return /\.(png|jpe?g|webp|gif)$/i.test(path);
}

function getFileBadge(path) {
  if (path.endsWith(".java")) return `<span class="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-400 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">J</span>`;
  if (path.endsWith(".kt") || path.endsWith(".kts")) return `<span class="w-6 h-6 rounded-lg bg-purple-500/20 text-purple-400 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">K</span>`;
  if (path.endsWith(".dart")) return `<span class="w-6 h-6 rounded-lg bg-sky-500/20 text-sky-400 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">D</span>`;
  if (path.endsWith(".py")) return `<span class="w-6 h-6 rounded-lg bg-yellow-500/20 text-yellow-300 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">Py</span>`;
  if (path.endsWith(".gradle")) return `<span class="w-6 h-6 rounded-lg bg-teal-500/20 text-teal-300 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">G</span>`;
  if (path.endsWith(".xml") || path.endsWith(".html")) return `<span class="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 text-[9px] font-extrabold inline-flex items-center justify-center shrink-0">&lt;&gt;</span>`;
  if (path.endsWith(".css")) return `<span class="w-6 h-6 rounded-lg bg-blue-500/20 text-blue-300 text-[9px] font-extrabold inline-flex items-center justify-center shrink-0">#</span>`;
  if (path.endsWith(".js")) return `<span class="w-6 h-6 rounded-lg bg-amber-400/20 text-amber-300 text-[9px] font-extrabold inline-flex items-center justify-center shrink-0">JS</span>`;
  if (path.endsWith(".yaml") || path.endsWith(".yml")) return `<span class="w-6 h-6 rounded-lg bg-pink-500/20 text-pink-400 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">Y</span>`;
  if (path.endsWith(".json")) return `<span class="w-6 h-6 rounded-lg bg-indigo-500/20 text-indigo-300 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">{}</span>`;
  if (path.endsWith(".md")) return `<span class="w-6 h-6 rounded-lg bg-cyan-500/20 text-cyan-300 text-[9px] font-extrabold inline-flex items-center justify-center shrink-0">MD</span>`;
  if (isImageFile(path) || path.endsWith(".svg")) return `<span class="w-6 h-6 rounded-lg bg-rose-500/20 text-rose-300 text-[9px] font-extrabold inline-flex items-center justify-center shrink-0">IMG</span>`;
  if (path.endsWith(".properties") || path.endsWith(".spec")) return `<span class="w-6 h-6 rounded-lg bg-slate-500/25 text-slate-300 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">P</span>`;
  if (path.endsWith(".jks") || path.endsWith(".keystore")) return `<span class="w-6 h-6 rounded-lg bg-emerald-500/25 text-emerald-300 text-[9px] font-extrabold inline-flex items-center justify-center shrink-0">KEY</span>`;
  return `<span class="w-6 h-6 rounded-lg bg-slate-500/20 text-slate-400 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">•</span>`;
}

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

function arrayBufferToBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function sanitizeRepoName(raw) {
  return (
    (raw || "wevlo-app")
      .trim()
      .replace(/\s+/g, "-")
      .replace(/[^a-zA-Z0-9._-]/g, "-")
      .replace(/^-+|-+$/g, "") || "wevlo-app"
  );
}

// ======================================================
// Exact Failed Step Log Extractor (Skips Runner Provisioner Noise!)
// ======================================================
function extractFocusedFailureLog(fullRawLog = "") {
  const clean = stripAnsiCodes(fullRawLog || "");
  if (!clean) return "";
  const lines = clean.split("\n");

  // Remove the noisy "Runner Image Provisioner" / "Operating System" header & "Post " teardown
  const startIdx = lines.findIndex((l) => /^##\[group\]Run\s|^>\s*Task\s|^FAILURE:|^\*\s*What went wrong:|^\s*Building|^##\[error\]/i.test(l.trim()));
  const trimmedLines = startIdx > 0 ? lines.slice(startIdx) : lines;

  // Strip trailing Post-job cleanup lines so the actual Gradle/Compiler failure stays right at the bottom/top
  const postIdx = trimmedLines.findIndex((l, idx) => idx > 15 && /^Post job cleanup\.|^##\[group\]Post\s/i.test(l.trim()));
  const coreLines = postIdx > 10 ? trimmedLines.slice(0, postIdx) : trimmedLines;
  const coreText = coreLines.join("\n");

  // If there's a Gradle FAILURE: or Execution failed block, highlight it at the top!
  const failIdx = coreLines.findIndex((l) => /FAILURE:|Execution failed for task|\*\s*What went wrong:|##\[error\]|error:\s/i.test(l));
  if (failIdx >= 0) {
    const sliceStart = Math.max(0, failIdx - 12);
    const focused = coreLines.slice(sliceStart).join("\n");
    return focused.slice(-10000);
  }
  return coreText.slice(-10000);
}

export async function fetchGithubActionsDiagnostics({ repoFull, runId, ghFetch, githubToken }) {
  const result = { steps: [], annotations: [], rawLogText: "", compilerErrors: [], importantErrors: [] };
  if (!repoFull || !runId || !githubToken) return result;

  try {
    const jobsRes = await ghFetch(`/repos/${repoFull}/actions/runs/${runId}/jobs`);
    const jobs = jobsRes.jobs || [];
    if (jobs[0]?.steps) {
      result.steps = jobs[0].steps.map((s) => ({ name: s.name, status: s.status, conclusion: s.conclusion }));
    }

    for (const j of jobs.slice(0, 3)) {
      try {
        const annList = await ghFetch(`/repos/${repoFull}/check-runs/${j.id}/annotations`);
        if (Array.isArray(annList)) {
          annList.forEach((a) => {
            result.annotations.push({
              file: a.path || "Workflow",
              line: a.start_line || 1,
              severity: a.annotation_level === "failure" ? "error" : a.annotation_level || "error",
              message: (a.title ? `${a.title}: ` : "") + (a.message || "")
            });
          });
        }
      } catch {}
    }

    if (jobs[0]?.id) {
      try {
        const res = await fetch(`https://api.github.com/repos/${repoFull}/actions/jobs/${jobs[0].id}/logs`, {
          headers: { Authorization: "Bearer " + githubToken, Accept: "application/vnd.github+json" }
        });
        if (res.ok) {
          const txt = await res.text();
          if (txt && txt.length > 20) result.rawLogText = extractFocusedFailureLog(txt);
        }
      } catch {}
    }
  } catch {}

  if (!result.rawLogText) {
    try {
      const artRes = await ghFetch(`/repos/${repoFull}/actions/runs/${runId}/artifacts`);
      const logArt = (artRes.artifacts || []).find((a) => !a.expired && a.name === "build-logs");
      if (logArt) {
        const res = await fetch(logArt.archive_download_url, {
          headers: { Authorization: "Bearer " + githubToken, Accept: "application/vnd.github+json" }
        });
        if (res.ok) {
          const JSZip = await ensureJSZip();
          const zip = await JSZip.loadAsync(await res.blob());
          const entry = Object.values(zip.files).find((f) => !f.dir);
          if (entry) result.rawLogText = extractFocusedFailureLog(await entry.async("text"));
        }
      }
    } catch {}
  }

  if (!result.rawLogText) {
    try {
      const logAsset = (await ghFetch(`/repos/${repoFull}/releases/tags/log-latest`)).assets?.find((a) => a.name === "build-output.log");
      if (logAsset) {
        const logTxt = await (await fetch(logAsset.url, { headers: { Authorization: "Bearer " + githubToken, Accept: "application/octet-stream" }, cache: "no-store" })).text();
        if (logTxt) result.rawLogText = extractFocusedFailureLog(logTxt);
      }
    } catch {}
  }

  if (!result.rawLogText && (result.annotations.length || result.steps.length)) {
    const failedSteps = result.steps.filter((s) => s.conclusion === "failure").map((s) => `FAILED STEP: ${s.name}`);
    const annLines = result.annotations.map((a) => `[${a.severity.toUpperCase()}] ${a.file}:${a.line} — ${a.message}`);
    result.rawLogText = [...failedSteps, ...annLines].join("\n");
  }

  const parsed = extractCompilerErrors(result.rawLogText || "");
  result.compilerErrors = [...parsed, ...result.annotations].slice(0, 30);
  result.importantErrors = extractImportantErrorLines(result.rawLogText || "");
  return result;
}

export function buildConsoleInjectedHtml(htmlBody = "", cssBody = "", jsBody = "") {
  const bridge = `<script>
(function(){
  function send(lvl, args){
    try {
      var txt = Array.prototype.map.call(args, function(a){
        if (typeof a === 'object') { try { return JSON.stringify(a); } catch(e) { return String(a); } }
        return String(a);
      }).join(' ');
      parent.postMessage({ __wevloConsole: true, level: lvl, text: txt }, '*');
    } catch(e){}
  }
  ['log','warn','error','info'].forEach(function(m){
    var orig = console[m];
    console[m] = function(){ send(m, arguments); if(orig) orig.apply(console, arguments); };
  });
  window.addEventListener('error', function(e){
    send('error', [(e.message || 'Script Error') + (e.lineno ? ' (Line ' + e.lineno + ')' : '')]);
  });
  window.addEventListener('unhandledrejection', function(e){
    send('error', ['Unhandled Promise: ' + (e.reason && e.reason.message ? e.reason.message : e.reason)]);
  });
})();
<\/script>`;
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">${bridge}<style>${cssBody}</style></head><body>${htmlBody}<script>${jsBody}<\/script></body></html>`;
}

// ======================================================
// 1. Full-Screen Pro Mobile Web Code Editor (With Docked Cursor AI Panel + Inline Edit + Self-Healing Console)
// ======================================================
export function renderProCodeEditor(ctx) {
  const { state, saveProjects, navigate, showToast, render } = ctx;
  const proj = state.projects.find((p) => p.id === state.activeProjectId) || state.projects[0];

  if (!proj) {
    return `
      <div class="max-w-5xl mx-auto px-4 py-6">
        <div class="wevlo-card p-6">
          <div class="flex items-center justify-between mb-8">
            <div class="flex items-center gap-2.5"><i data-lucide="folder" class="w-5 h-5 text-violet-600"></i><h2 class="font-extrabold text-base">Choose a project</h2></div>
            <button onclick="openNewProjectModal()" class="btn-purple px-4 py-2.5 rounded-2xl text-xs font-bold">+ New project</button>
          </div>
          <div class="py-10 text-center space-y-2"><i data-lucide="folder" class="w-10 h-10 mx-auto text-muted"></i><p class="font-bold">No projects yet</p></div>
        </div>
      </div>`;
  }

  const files = ensureProjectFiles(proj);
  if (!state.edActiveFile || !files.some((f) => f.name === state.edActiveFile)) state.edActiveFile = files[0].name;
  const activeFile = files.find((f) => f.name === state.edActiveFile) || files[0];
  if (!state.edConsoleLogs) state.edConsoleLogs = [];
  if (state.edConsoleOpen === undefined) state.edConsoleOpen = false;
  if (!state.edAiChatMsgs) state.edAiChatMsgs = [];
  if (state.edAiAutopilot === undefined) state.edAiAutopilot = true;

  if (!window.__wevloConsoleListenerAttached) {
    window.__wevloConsoleListenerAttached = true;
    window.addEventListener("message", (ev) => {
      if (!ev.data || !ev.data.__wevloConsole) return;
      state.edConsoleLogs = state.edConsoleLogs || [];
      state.edConsoleLogs.push({
        time: new Date().toLocaleTimeString(),
        level: ev.data.level || "log",
        text: ev.data.text || ""
      });
      if (state.edConsoleLogs.length > 80) state.edConsoleLogs.shift();
      const box = document.getElementById("liveConsoleBody");
      const badge = document.getElementById("liveConsoleBadge");
      const fixBtn = document.getElementById("liveConsoleAutoFixBtn");
      if (badge) badge.textContent = state.edConsoleLogs.length;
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

  function flushWebEditorBuffer() {
    if (window.__wevloCM && window.__wevloCMHostId === "proCmHost" && window.__wevloCMPath === activeFile.name) {
      activeFile.content = window.__wevloCM.getValue();
    }
    syncProjectPreviewData(proj);
    saveProjects();
  }

  window.cmToolbarAct = (act) => runEditorToolbarAction(act, showToast);
  window.webFindNext = () => findNextInEditor(document.getElementById("webFindInput")?.value || "", showToast);
  window.webReplaceOne = () => replaceInEditor(document.getElementById("webFindInput")?.value || "", document.getElementById("webReplaceInput")?.value || "", false, showToast);
  window.webReplaceAll = () => replaceInEditor(document.getElementById("webFindInput")?.value || "", document.getElementById("webReplaceInput")?.value || "", true, showToast);
  window.saveWebEditorNow = () => { flushWebEditorBuffer(); showToast("Saved!", "success"); };
  window.previewWebEditorNow = () => { flushWebEditorBuffer(); state.edConsoleLogs = []; state.edQuickPreview = true; render(); };
  window.buildWebEditorNow = () => { flushWebEditorBuffer(); navigate("#/build"); };
  window.toggleEdDrawer = (open) => { flushWebEditorBuffer(); state.edDrawerOpen = open; render(); };
  window.selectEdFile = (name) => { flushWebEditorBuffer(); state.edActiveFile = name; state.edDrawerOpen = false; render(); };
  window.createEdNewFile = () => {
    const name = prompt("New file name (e.g. about.html):");
    if (!name || !name.trim()) return;
    flushWebEditorBuffer();
    files.push({ name: name.trim(), lang: name.trim().split(".").pop().toUpperCase(), content: "" });
    state.edActiveFile = name.trim();
    state.edDrawerOpen = false;
    saveProjects();
    render();
  };
  window.importEdFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const existing = files.find((x) => x.name === f.name);
      if (existing) existing.content = r.result;
      else files.push({ name: f.name, lang: f.name.split(".").pop().toUpperCase(), content: r.result });
      state.edActiveFile = f.name;
      state.edDrawerOpen = false;
      syncProjectPreviewData(proj);
      saveProjects();
      render();
      showToast(`Imported ${f.name}!`, "success");
    };
    r.readAsText(f);
    e.target.value = "";
  };
  window.exportEdProject = () => {
    flushWebEditorBuffer();
    const full = `<!DOCTYPE html><html><head><style>${proj.css}</style></head><body>${proj.html}<script>${proj.js}<\/script></body></html>`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([full], { type: "text/html" }));
    a.download = `${proj.name.replace(/\s+/g, "-").toLowerCase()}.html`;
    a.click();
  };
  window.exportEdProjectZip = (includeAndroid = false) => {
    flushWebEditorBuffer();
    if (window.exportFullAndroidZip) window.exportFullAndroidZip(proj.id, includeAndroid);
  };
  window.deleteEdFile = (name) => {
    if (files.length <= 1) return showToast("At least 1 file is required!", "error");
    proj.files = files.filter((f) => f.name !== name);
    state.edActiveFile = proj.files[0].name;
    syncProjectPreviewData(proj);
    saveProjects();
    render();
  };
  window.insertWebSymbol = (sym) => {
    const cm = window.__wevloCM;
    if (!cm) return;
    cm.replaceSelection(sym === "TAB" ? "  " : sym);
    cm.focus();
  };

  window.runWebCursorInlineEdit = async () => {
    flushWebEditorBuffer();
    const promptTxt = document.getElementById("webInlineInp")?.value.trim();
    if (!promptTxt) return showToast("কী পরিবর্তন করবেন তা লিখুন!", "error");
    state.edInlinePrompt = promptTxt;
    state.edInlineBusy = true;
    render();
    try {
      const sel = window.__wevloCM?.getSelection() || "";
      const sysPrompt = getCursorSystemPrompt({ mode: "inline" });
      const userPrompt = `File: ${activeFile.name}\nInstruction: ${promptTxt}\n${sel ? `Selected Snippet:\n\`\`\`\n${sel}\n\`\`\`\n` : ""}Complete Current File:\n\`\`\`\n${activeFile.content || ""}\n\`\`\``;
      const reply = await streamStudioAIChat([{ role: "user", text: userPrompt }], sysPrompt);
      const multi = extractMultiFilesFromAi(reply);
      const nextCode = multi[0]?.content || extractCodeBlockFromAi(reply);
      if (!nextCode) throw new Error("AI did not return updated code.");
      state.edInlineBackup = activeFile.content;
      activeFile.content = nextCode;
      syncProjectPreviewData(proj);
      saveProjects();
      state.edInlinePendingAccept = true;
      showToast(`✨ Cursor Edit applied to ${activeFile.name} — Accept or Undo!`, "success");
    } catch (e) {
      showToast("Inline Edit failed: " + e.message, "error");
    }
    state.edInlineBusy = false;
    render();
  };

  window.acceptWebInlineEdit = () => {
    state.edInlinePendingAccept = false;
    state.edInlineBackup = "";
    state.edInlineOpen = false;
    render();
    showToast("✓ Accepted Cursor changes!", "success");
  };

  window.rejectWebInlineEdit = () => {
    if (state.edInlineBackup !== undefined) {
      activeFile.content = state.edInlineBackup;
      syncProjectPreviewData(proj);
      saveProjects();
    }
    state.edInlinePendingAccept = false;
    state.edInlineBackup = "";
    render();
    showToast("Reverted changes.", "info");
  };

  window.runWebAiPrompt = async (forcedPrompt = null, autoApplyAndRun = false) => {
    if (state.edAiLoading) return;
    flushWebEditorBuffer();
    const inp = document.getElementById("webAiPromptInp");
    const promptTxt = (forcedPrompt !== null ? forcedPrompt : inp?.value || "").trim();
    if (!promptTxt) return showToast("Enter a prompt for Cursor AI!", "error");
    if (inp && forcedPrompt === null) inp.value = "";

    state.edAiChatMsgs.push({ role: "user", text: promptTxt });
    const aiMsg = { role: "assistant", text: "", displayText: "", files: [], streaming: true };
    state.edAiChatMsgs.push(aiMsg);
    state.edAiLoading = true;
    render();

    const scrollAi = () => {
      const box = document.getElementById("webAiChatBox");
      if (box) box.scrollTop = box.scrollHeight;
    };
    scrollAi();

    try {
      const ctxFiles = files.map((f) => `===FILE: ${f.name}===\n${(f.content || "").slice(0, 4500)}\n===END_FILE===`).join("\n\n");
      const errLogs = (state.edConsoleLogs || []).filter((l) => l.level === "error").slice(-8);
      const sysPrompt = getCursorSystemPrompt({
        mode: "builder",
        fileContext: `WEB PROJECT: ${proj.name}\nACTIVE FILE: ${activeFile.name}\n\n${ctxFiles}${errLogs.length ? `\n\n[JS CONSOLE ERRORS]\n${errLogs.map((e) => e.text).join("\n")}` : ""}`
      });

      const full = await streamStudioAIChat(state.edAiChatMsgs.slice(0, -1).slice(-10), sysPrompt, (_d, curFull) => {
        const parsed = parseAiAgentResponse(curFull);
        aiMsg.text = curFull;
        aiMsg.displayText = parsed.summaryText;
        const liveEl = document.getElementById(`webAiLive_${state.edAiChatMsgs.length - 1}`);
        if (liveEl) {
          liveEl.innerHTML = formatAiMarkdownSafe(parsed.summaryText || "Writing code...");
          scrollAi();
        }
      });

      const parsed = parseAiAgentResponse(full);
      aiMsg.streaming = false;
      aiMsg.text = full;
      aiMsg.displayText = parsed.summaryText || full;
      aiMsg.files = parsed.files;

      if ((state.edAiAutopilot || autoApplyAndRun) && parsed.files.length > 0) {
        for (const af of parsed.files) {
          const cleanName = af.path.replace(/^www\//, "");
          const existing = files.find((x) => x.name === cleanName);
          if (existing) existing.content = af.content;
          else files.push({ name: cleanName, lang: cleanName.split(".").pop().toUpperCase(), content: af.content });
        }
        syncProjectPreviewData(proj);
        saveProjects();
        aiMsg.autoApplied = true;
        showToast(`🤖 Cursor AI updated ${parsed.files.length} file(s)!`, "success");
        if (autoApplyAndRun) {
          state.edConsoleLogs = [];
          state.edQuickPreview = true;
        }
      }
    } catch (err) {
      aiMsg.streaming = false;
      aiMsg.displayText = "❌ Error: " + err.message;
    }
    state.edAiLoading = false;
    render();
    scrollAi();
  };

  window.applyWebAiMsgFiles = (msgIdx, reopenPreview = false) => {
    const aiFiles = state.edAiChatMsgs[msgIdx]?.files || [];
    if (!aiFiles.length) return;
    for (const af of aiFiles) {
      const cleanName = af.path.replace(/^www\//, "");
      const existing = files.find((x) => x.name === cleanName);
      if (existing) existing.content = af.content;
      else files.push({ name: cleanName, lang: cleanName.split(".").pop().toUpperCase(), content: af.content });
    }
    syncProjectPreviewData(proj);
    saveProjects();
    if (reopenPreview) {
      state.edConsoleLogs = [];
      state.edQuickPreview = true;
    }
    render();
    showToast(`✓ Applied ${aiFiles.length} file(s) to "${proj.name}"!`, "success");
  };

  window.autoFixWebConsoleErrors = async () => {
    const errs = (state.edConsoleLogs || []).filter((l) => l.level === "error");
    if (!errs.length) return showToast("No JS console errors detected!", "info");
    state.edConsoleFixing = true;
    render();
    await window.runWebAiPrompt(
      `Fix these JavaScript runtime errors automatically across the project files:\n${errs.map((e) => "- " + e.text).join("\n")}`,
      true
    );
    state.edConsoleFixing = false;
    render();
  };

  syncProjectPreviewData(proj);
  const quickPreviewDoc = buildConsoleInjectedHtml(proj.html || "", proj.css || "", proj.js || "");
  const hasConsoleErr = (state.edConsoleLogs || []).some((l) => l.level === "error");

  requestAnimationFrame(() => {
    if (!state.edQuickPreview && !state.edDrawerOpen) {
      mountCodeMirror({
        hostId: "proCmHost",
        value: activeFile.content || "",
        filePath: activeFile.name,
        onChange: (val) => {
          activeFile.content = val;
          syncProjectPreviewData(proj);
          saveProjects();
        },
        onCursor: (ln, col) => {
          const el = document.getElementById("webCursorPos");
          if (el) el.textContent = `${activeFile.lang}  Ln ${ln}, Col ${col}`;
        }
      });
    }
  });

  return `
    <div class="h-[100dvh] w-full flex flex-col bg-[#121024] text-slate-100 relative overflow-hidden">
      <!-- Sleek Pro Dark IDE Header -->
      <div class="bg-[#17142e] px-2.5 sm:px-3 h-14 flex items-center justify-between border-b border-[#2b264e] shrink-0">
        <div class="flex items-center gap-1.5 min-w-0">
          <button onclick="navigate('#/projects')" class="p-2 rounded-xl hover:bg-white/10 active:scale-95 transition"><i data-lucide="arrow-left" class="w-5 h-5"></i></button>
          <button onclick="toggleEdDrawer(true)" class="p-2 rounded-xl bg-[#27234a] active:scale-95 transition"><i data-lucide="menu" class="w-4 h-4 text-purple-200"></i></button>
          <span class="font-extrabold text-sm sm:text-base truncate pl-1">${escapeAttr(proj.name)}</span>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button onclick="state.edInlineOpen=!state.edInlineOpen; render()" title="Cursor Inline Edit" class="px-2.5 py-2 rounded-xl text-[11px] font-extrabold active:scale-95 ${state.edInlineOpen ? "bg-violet-600 text-white" : "bg-[#27234a] text-sky-300"}">⌘K</button>
          <button onclick="flushWebEditorBuffer?.(); state.edAiModalOpen=!state.edAiModalOpen; render()" title="Docked Cursor AI Panel" class="ai-pill px-2.5 py-2 rounded-xl text-[11px] font-extrabold active:scale-95">✨ AI</button>
          <button onclick="state.edFindOpen=!state.edFindOpen; render()" title="Find & Replace" class="p-2 rounded-xl ${state.edFindOpen ? "bg-violet-600 text-white" : "bg-[#27234a] text-slate-200"} active:scale-95 transition"><i data-lucide="search" class="w-4 h-4"></i></button>
          <button onclick="saveWebEditorNow()" title="Save" class="p-2 rounded-xl bg-[#27234a] text-emerald-300 active:scale-95 transition"><i data-lucide="save" class="w-4 h-4"></i></button>
          <button onclick="previewWebEditorNow()" title="Run Preview" class="btn-purple px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1"><i data-lucide="play" class="w-3.5 h-3.5 fill-current"></i><span>Run</span></button>
          <button onclick="buildWebEditorNow()" title="Build APK" class="p-2 rounded-xl bg-[#27234a] text-purple-300 active:scale-95 transition"><i data-lucide="rocket" class="w-4 h-4"></i></button>
        </div>
      </div>

      ${state.edInlineOpen ? `
      <div class="bg-[#1b1836] border-b border-violet-500/40 px-2.5 py-2 flex flex-wrap items-center gap-1.5 text-xs shrink-0">
        <input id="webInlineInp" value="${escapeAttr(state.edInlinePrompt || "")}" onkeydown="if(event.key==='Enter') runWebCursorInlineEdit()" placeholder="Cursor Edit: কী পরিবর্তন করবেন লিখুন..." class="bg-[#100e20] border border-violet-500/50 rounded-xl px-3 py-2 text-white flex-1 min-w-[160px]" />
        <button onclick="runWebCursorInlineEdit()" ${state.edInlineBusy ? "disabled" : ""} class="ai-pill px-3.5 py-2 rounded-xl font-bold shrink-0">${state.edInlineBusy ? "Editing..." : "✨ Apply"}</button>
        ${state.edInlinePendingAccept ? `<button onclick="acceptWebInlineEdit()" class="px-3 py-2 rounded-xl bg-emerald-600 text-white font-bold">✓ Accept</button><button onclick="rejectWebInlineEdit()" class="px-3 py-2 rounded-xl bg-rose-600/80 text-white font-bold">↺ Undo</button>` : ""}
      </div>` : ""}

      ${state.edFindOpen ? `
      <div class="cm-find-bar px-2.5 py-2 flex flex-wrap items-center gap-1.5 text-xs shrink-0">
        <input id="webFindInput" placeholder="Find..." class="bg-[#121024] border border-[#342f61] rounded-lg px-2.5 py-1.5 text-white flex-1 min-w-[100px]" />
        <input id="webReplaceInput" placeholder="Replace..." class="bg-[#121024] border border-[#342f61] rounded-lg px-2.5 py-1.5 text-white flex-1 min-w-[100px]" />
        <button onclick="webFindNext()" class="px-2.5 py-1.5 rounded-lg bg-[#27234a] font-bold">Find</button>
        <button onclick="webReplaceOne()" class="px-2.5 py-1.5 rounded-lg bg-violet-600 font-bold">Repl</button>
        <button onclick="webReplaceAll()" class="px-2.5 py-1.5 rounded-lg bg-emerald-600/30 text-emerald-300 font-bold">All</button>
      </div>` : ""}

      <!-- Main Split Workspace: Code Editor + Docked Cursor AI Panel -->
      <div class="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        <div class="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div class="bg-[#1b1836] px-2 pt-1.5 flex items-center justify-between gap-2 border-b border-[#2b264e] shrink-0">
            <div class="flex items-center gap-1 overflow-x-auto no-scrollbar">
              ${files.map((f) => `<button data-fname="${escapeAttr(f.name)}" onclick="selectEdFile(this.dataset.fname)" class="px-3.5 py-2 rounded-t-xl text-xs font-bold shrink-0 transition ${f.name === activeFile.name ? "bg-[#282a36] text-white border-t-2 border-violet-500" : "text-slate-400 hover:text-slate-200"}">${escapeAttr(f.name)}</button>`).join("")}
            </div>
            <div class="flex items-center gap-1 pb-1 shrink-0">
              <button onclick="cmToolbarAct('all')" class="px-2 py-1.5 rounded-lg bg-[#27234a] text-[10px] font-bold text-slate-200">All</button>
              <button onclick="cmToolbarAct('clear')" class="px-2 py-1.5 rounded-lg bg-rose-500/20 text-[10px] font-bold text-rose-300">Clr</button>
              <button onclick="cmToolbarAct('paste')" class="px-2 py-1.5 rounded-lg bg-emerald-500/20 text-[10px] font-bold text-emerald-300">Paste</button>
              <button onclick="cmToolbarAct('copy')" class="px-2 py-1.5 rounded-lg bg-[#27234a] text-[10px] font-bold text-slate-200">Copy</button>
            </div>
          </div>

          <div id="proCmHost" class="flex-1 min-h-0 overflow-hidden bg-[#282a36]"></div>

          <div class="bg-[#1b1836] px-2 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-t border-[#2b264e] shrink-0">
            <button onclick="cmToolbarAct('undo')" class="px-3 h-9 rounded-xl bg-[#27234a] text-amber-300 text-sm font-bold shrink-0">↶</button>
            <button onclick="cmToolbarAct('redo')" class="px-3 h-9 rounded-xl bg-[#27234a] text-amber-300 text-sm font-bold shrink-0">↷</button>
            ${[["Tab", "TAB"], ["{ }", "{}"], ["( )", "()"], ["[ ]", "[]"], ['" "', '""'], ["< >", "<>"], [";", ";"], ["=", "="]].map(([lbl, val]) => `<button onclick='insertWebSymbol(${JSON.stringify(val)})' class="px-3 h-9 rounded-xl bg-[#27234a] text-white font-mono text-xs font-bold shrink-0">${lbl}</button>`).join("")}
          </div>

          <div class="bg-[#0e0c1a] px-3.5 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex justify-between text-[11px] text-slate-400 shrink-0">
            <span id="webCursorPos">${activeFile.lang}  Ln 1, Col 1</span>
            <span class="text-emerald-400 font-semibold">● Auto-Saved</span>
          </div>
        </div>

        ${state.edAiModalOpen ? `
        <div class="h-[52%] lg:h-full w-full lg:w-[370px] bg-[#141128] border-t lg:border-t-0 lg:border-l border-violet-500/40 flex flex-col shrink-0">
          <div class="px-3 py-2.5 bg-[#191632] border-b border-[#2b264e] flex items-center justify-between gap-2 text-xs">
            <div class="flex items-center gap-2 min-w-0">
              <span class="font-extrabold text-purple-200">⚡ Cursor AI</span>
              <span class="px-2 py-0.5 rounded-full bg-violet-600/25 text-purple-200 text-[10px] font-bold truncate">${files.length} files in view</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button onclick="state.edAiAutopilot=!state.edAiAutopilot; render()" class="px-2 py-1 rounded-lg text-[10px] font-bold ${state.edAiAutopilot ? "bg-emerald-600/30 text-emerald-300" : "bg-[#27234a] text-slate-300"}">${state.edAiAutopilot ? "🤖 Auto" : "Manual"}</button>
              <button onclick="state.edAiModalOpen=false; render()" class="p-1.5 rounded-lg bg-[#27234a]"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>
            </div>
          </div>
          <div id="webAiChatBox" class="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
            ${state.edAiChatMsgs.length === 0 ? `<div class="p-3 rounded-2xl bg-[#191632] border border-[#2c2754] text-slate-300 space-y-1"><b class="text-purple-300">Cursor AI Ready</b><p class="text-[11px] text-slate-400">আমি আপনার ${files.length}টি ফাইল দেখতে পাচ্ছি। যা বদলাতে বা ঠিক করতে চান লিখুন — আমি সরাসরি কোড আপডেট করে দেব!</p></div>` : state.edAiChatMsgs.map((m, idx) => `
              <div class="flex flex-col ${m.role === "user" ? "items-end" : "items-start"} gap-1.5">
                <div class="max-w-[92%] rounded-2xl px-3 py-2 ${m.role === "user" ? "btn-purple text-white" : "bg-[#191632] border border-[#2d2854] text-slate-100"}">
                  <div id="webAiLive_${idx}" class="whitespace-pre-wrap break-words">${m.role === "user" ? escHtmlLocal(m.text) : formatAiMarkdownSafe(m.displayText || "Thinking...")}</div>
                  ${m.autoApplied ? `<div class="mt-1.5 text-[10px] text-emerald-300 font-bold">🤖 Auto-Applied to project!</div>` : ""}
                </div>
                ${(m.files || []).length && !m.streaming ? `<div class="flex flex-wrap gap-1.5"><button onclick="applyWebAiMsgFiles(${idx}, false)" class="px-2.5 py-1 rounded-lg bg-[#27234a] text-purple-200 font-bold text-[10px]">⚡ Apply (${m.files.length})</button><button onclick="applyWebAiMsgFiles(${idx}, true)" class="btn-purple px-2.5 py-1 rounded-lg font-bold text-[10px]">▶ Apply &amp; Run</button></div>` : ""}
              </div>`).join("")}
          </div>
          <div class="p-2.5 bg-[#17142e] border-t border-[#2b264e] flex items-end gap-1.5">
            <textarea id="webAiPromptInp" rows="1" onkeydown="if(event.key==='Enter' && !event.shiftKey){event.preventDefault(); runWebAiPrompt();}" placeholder="এডিটর AI-কে বলুন কী পরিবর্তন করতে হবে..." class="flex-1 bg-[#100e20] border border-[#342f61] rounded-xl px-3 py-2 text-xs text-white resize-none"></textarea>
            <button onclick="runWebAiPrompt()" ${state.edAiLoading ? "disabled" : ""} class="ai-pill px-3.5 py-2 rounded-xl text-xs font-bold shrink-0">${state.edAiLoading ? "..." : "Send"}</button>
          </div>
        </div>` : ""}
      </div>

      ${state.edDrawerOpen ? `
        <div class="absolute inset-0 z-40 flex">
          <div class="w-72 bg-[#17142e] text-slate-100 h-full flex flex-col justify-between p-4 shadow-2xl border-r border-[#2b264e]">
            <div class="space-y-4 overflow-y-auto">
              <div class="flex items-center justify-between">
                <span class="font-extrabold text-sm truncate">${escapeAttr(proj.name)}</span>
                <button onclick="toggleEdDrawer(false)" class="p-2 rounded-xl bg-[#27234a]"><i data-lucide="x" class="w-4 h-4"></i></button>
              </div>
              <div class="grid grid-cols-3 gap-1.5 text-center text-[11px] font-bold">
                <button onclick="createEdNewFile()" class="p-2.5 rounded-xl bg-[#242047] border border-[#342f61]">+ File</button>
                <label class="p-2.5 rounded-xl bg-[#242047] border border-[#342f61] cursor-pointer">Import<input type="file" class="hidden" onchange="importEdFile(event)" /></label>
                <button onclick="exportEdProject()" class="p-2.5 rounded-xl bg-[#242047] border border-[#342f61]">HTML</button>
              </div>
              <div class="space-y-1.5">
                ${files.map((f) => `
                  <div class="flex items-center justify-between px-3 py-2.5 rounded-xl ${f.name === activeFile.name ? "bg-violet-600/30 text-white font-bold border border-violet-500/40" : "hover:bg-white/5"}">
                    <button data-fname="${escapeAttr(f.name)}" onclick="selectEdFile(this.dataset.fname)" class="text-xs flex-1 text-left truncate">${escapeAttr(f.name)}</button>
                    <button data-fname="${escapeAttr(f.name)}" onclick="deleteEdFile(this.dataset.fname)" class="text-rose-400 px-2 text-sm">×</button>
                  </div>`).join("")}
              </div>
              <div class="pt-3 border-t border-[#2b264e] space-y-2 text-[11px] font-bold">
                <button onclick="exportEdProjectZip(false)" class="w-full py-2.5 px-3 rounded-xl bg-emerald-600/25 border border-emerald-500/40 text-emerald-200 text-left">⬇ Export Project Web (.zip)</button>
                <button onclick="exportEdProjectZip(true)" class="w-full py-2.5 px-3 rounded-xl bg-violet-600/25 border border-violet-500/40 text-purple-200 text-left">⬇ Export Android Project (.zip)</button>
                <button onclick="window.exportAllProjectsZip && exportAllProjectsZip()" class="w-full py-2.5 px-3 rounded-xl bg-[#242047] border border-[#342f61] text-sky-200 text-left">📦 Export ALL Apps (.zip)</button>
              </div>
            </div>
          </div>
          <div onclick="toggleEdDrawer(false)" class="flex-1 bg-black/55 backdrop-blur-xs"></div>
        </div>` : ""}

      ${state.edQuickPreview ? `
        <div class="fixed inset-0 z-50 bg-white text-slate-900 flex flex-col">
          <div class="h-14 px-3 bg-[#17142e] text-white border-b border-[#2b264e] flex items-center justify-between gap-2 shrink-0">
            <button onclick="state.edQuickPreview=false; render()" class="font-bold text-xs px-3 py-2 rounded-xl bg-[#27234a]">← Editor</button>
            <span class="font-extrabold text-xs text-purple-200 truncate">${escapeAttr(proj.name)}</span>
            <div class="flex items-center gap-1.5">
              <button onclick="state.edConsoleOpen=!state.edConsoleOpen; render()" class="px-3 py-1.5 rounded-xl bg-[#27234a] text-xs font-bold flex items-center gap-1.5">
                <span>&gt;_ Console</span>
                <span id="liveConsoleBadge" class="px-1.5 py-0.5 rounded-full ${hasConsoleErr ? "bg-rose-600" : "bg-violet-600"} text-[10px]">${state.edConsoleLogs.length}</span>
              </button>
              <button onclick="buildWebEditorNow()" class="btn-purple px-3 py-1.5 rounded-xl text-xs font-bold">APK →</button>
            </div>
          </div>
          <iframe class="flex-1 w-full bg-white min-h-0" srcdoc="${escapeAttr(quickPreviewDoc)}"></iframe>
          ${state.edConsoleOpen ? `
          <div class="console-panel h-52 flex flex-col shrink-0">
            <div class="px-3 py-1.5 bg-[#17142e] flex items-center justify-between border-b border-[#2b264e] gap-2">
              <span class="font-bold text-purple-300">Live JS Console</span>
              <div class="flex items-center gap-2">
                <button id="liveConsoleAutoFixBtn" onclick="autoFixWebConsoleErrors()" class="${hasConsoleErr ? "" : "hidden"} ai-pill px-3 py-1 rounded-lg text-[10px] font-extrabold">${state.edConsoleFixing ? "Fixing..." : "🤖 Cursor Auto-Fix"}</button>
                <button onclick="state.edConsoleLogs=[]; render()" class="text-rose-400 font-bold">Clear</button>
              </div>
            </div>
            <div id="liveConsoleBody" class="flex-1 overflow-y-auto">
              ${state.edConsoleLogs.length === 0 ? `<div class="console-line text-slate-500">No console output yet...</div>` : state.edConsoleLogs.map((l) => `<div class="console-line ${l.level === "error" ? "console-err" : l.level === "warn" ? "console-warn" : "console-info"}">[${escapeAttr(l.time)}] ${escapeAttr(l.text)}</div>`).join("")}
            </div>
          </div>` : ""}
        </div>` : ""}
    </div>`;
}
function escHtmlLocal(s) { return escapeAttr(s); }
// === END: ide-editors.js — PART 1 OF 4 ===
// === START: ide-editors.js — PART 2 OF 4 ===

// ======================================================
// 2. Multi-Language GitHub Build + Full AIDE IDE Tree Helpers
// ======================================================
function buildNestedTree(blobs) {
  const root = { folders: {}, files: [] };
  for (const item of blobs) {
    const parts = item.path.split("/");
    let cur = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const f = parts[i];
      if (!cur.folders[f]) cur.folders[f] = { folders: {}, files: [] };
      cur = cur.folders[f];
    }
    cur.files.push({ name: parts[parts.length - 1], path: item.path, sha: item.sha });
  }
  return root;
}

function renderFolderTreeHtml(node, prefix, expandedMap, activePath, dirtyMap = {}, repoFull = "") {
  let html = "";
  for (const fname of Object.keys(node.folders).sort()) {
    const fullFolder = prefix ? `${prefix}/${fname}` : fname;
    const isOpen = !!expandedMap[fullFolder];
    const folderColor = fname === "res" || fname === "assets" ? "text-amber-400" : fname === "keystore" ? "text-emerald-400" : "text-sky-400";
    html += `
      <div>
        <div class="flex items-center justify-between py-2 px-2.5 rounded-xl hover:bg-white/5 active:bg-white/10 transition">
          <button data-folder="${escapeAttr(fullFolder)}" onclick="toggleGhFolder(this.dataset.folder)" class="flex items-center gap-2.5 min-w-0 flex-1 text-left">
            <span class="text-slate-400 text-[10px] w-3">${isOpen ? "▾" : "▸"}</span>
            <i data-lucide="folder" class="w-4 h-4 ${folderColor} shrink-0"></i>
            <span class="text-sm font-semibold text-slate-100 truncate">${escapeAttr(fname)}</span>
          </button>
          <button data-path="${escapeAttr(fullFolder)}" onclick="openGhItemMenu('folder', this.dataset.path)" class="text-slate-400 hover:text-white p-1.5"><i data-lucide="more-vertical" class="w-4 h-4"></i></button>
        </div>
        ${isOpen ? `<div class="pl-3.5 border-l border-[#2c2750] ml-3.5">${renderFolderTreeHtml(node.folders[fname], fullFolder, expandedMap, activePath, dirtyMap, repoFull)}</div>` : ""}
      </div>`;
  }
  for (const file of node.files.sort((a, b) => a.name.localeCompare(b.name))) {
    const active = file.path === activePath;
    const isDirty = !!dirtyMap[`${repoFull}::${file.path}`];
    html += `
      <div class="flex items-center justify-between py-2 px-2.5 rounded-xl ${active ? "bg-violet-600/35 text-white font-bold shadow-sm border border-violet-500/40" : "hover:bg-white/5 text-slate-200"}">
        <button data-path="${escapeAttr(file.path)}" onclick="openGhIdeFile(this.dataset.path)" class="flex items-center gap-2.5 min-w-0 flex-1 text-left">
          ${getFileBadge(file.name)}
          <span class="text-sm truncate">${escapeAttr(file.name)}</span>
          ${isDirty ? `<span class="w-2 h-2 rounded-full bg-amber-400 shrink-0" title="Unsaved changes"></span>` : ""}
        </button>
        <button data-path="${escapeAttr(file.path)}" onclick="openGhItemMenu('file', this.dataset.path)" class="text-slate-400 hover:text-white p-1.5"><i data-lucide="more-vertical" class="w-4 h-4"></i></button>
      </div>`;
  }
  return html;
}

export function renderProGithubBuild(ctx) {
  const { state, ghFetch, showToast, render, navigate, confirmLogout, loginWithGithub, loadGithubRepos } = ctx;

  if (!state.ghExpandedFolders) {
    state.ghExpandedFolders = {
      app: true,
      "app/src": true,
      "app/src/main": true,
      "app/src/main/java": true,
      "app/src/main/res": true,
      android: true,
      "android/app": true,
      "android/app/src": true,
      "android/app/src/main": true,
      lib: true,
      www: true,
      keystore: true,
      ".github": true,
      ".github/workflows": true
    };
  }
  if (!state.ghOpenTabs) state.ghOpenTabs = [];
  if (!state.ghDrafts) state.ghDrafts = {};
  if (!state.ghDirtyMap) state.ghDirtyMap = {};
  if (!state.repoAppConfigs) state.repoAppConfigs = {};
  if (!state.ghBuildVariant) state.ghBuildVariant = "debug";
  if (!state.ghGradleTask) state.ghGradleTask = "assembleDebug";
  if (!state.ghOutputSubTab) state.ghOutputSubTab = "output";
  if (!state.ghTerminalLines) state.ghTerminalLines = ["$ Multi-Language AIDE Terminal Ready — type 'help' or 'gradle check'."];
  if (!state.ghLogcat) state.ghLogcat = JSON.parse(localStorage.getItem("wevlo_logcat") || "[]");
  if (!state.activeBuild) state.activeBuild = JSON.parse(localStorage.getItem("wevlo_active_build") || "null");
  if (!state.buildHistory) state.buildHistory = JSON.parse(localStorage.getItem("wevlo_build_history") || "[]");
  if (!state.ghAiChatMsgs) state.ghAiChatMsgs = [];
  if (state.ghAiAutopilot === undefined) state.ghAiAutopilot = true;
  if (state.ghAutoHealBuild === undefined) state.ghAutoHealBuild = localStorage.getItem("wevlo_gh_autoheal") !== "0";
  if (state.ghAutoSyncYaml === undefined) state.ghAutoSyncYaml = false;
  if (state.ghAutoBumpVersion === undefined) state.ghAutoBumpVersion = true;
  if (state.ghLogErrorsOnly === undefined) state.ghLogErrorsOnly = false;
  if (!state.newRepoPriv) state.newRepoPriv = "private";
  if (!state.newRepoLang) state.newRepoLang = "java";
  if (state.newRepoStarter === undefined) state.newRepoStarter = true;
  if (state.xmlSelIdx === undefined) state.xmlSelIdx = 0;

  function draftKey(path, repoFull = state.selectedGhRepo) {
    return `${repoFull || ""}::${path || ""}`;
  }

  function flushActiveCmDraft() {
    if (
      window.__wevloCM &&
      window.__wevloCMHostId === "ghCmHost" &&
      window.__wevloCMPath &&
      state.ghIdeActivePath === window.__wevloCMPath &&
      !isImageFile(window.__wevloCMPath)
    ) {
      const liveVal = window.__wevloCM.getValue();
      const k = draftKey(window.__wevloCMPath);
      if (state.ghDirtyMap[k] || liveVal !== state.ghIdeContent) {
        state.ghIdeContent = liveVal;
        state.ghDrafts[k] = liveVal;
        if (liveVal !== state.ghLastSavedContent) {
          state.ghDirtyMap[k] = true;
          state.ghIdeDirty = true;
        }
      }
    }
  }

  function getRepoDirtyPaths(repoFull = state.selectedGhRepo) {
    const prefix = `${repoFull || ""}::`;
    return Object.keys(state.ghDirtyMap)
      .filter((k) => k.startsWith(prefix) && state.ghDirtyMap[k])
      .map((k) => k.slice(prefix.length));
  }

  function getRepoAppConfig(repoFull = state.selectedGhRepo) {
    if (!repoFull) return { appName: "", packageName: "", versionName: "1.0.0", versionCode: "1", forceUpdate: false, loaded: false };
    if (!state.repoAppConfigs[repoFull]) {
      const repoSlug = (repoFull.split("/")[1] || "app").toLowerCase().replace(/[^a-z0-9]/g, "") || "app";
      const prefix = sanitizePackageName(state.profile?.pkgPrefix || "com.wevlo", "com.wevlo");
      state.repoAppConfigs[repoFull] = {
        appName: repoFull.split("/")[1] || "MyApp",
        packageName: `${prefix}.${repoSlug}`,
        versionName: "1.0.0",
        versionCode: "1",
        forceUpdate: false,
        loaded: false
      };
    }
    return state.repoAppConfigs[repoFull];
  }

  function persistGhSession() {
    if (!state.selectedGhRepo) return;
    localStorage.setItem(
      "wevlo_gh_session",
      JSON.stringify({
        repo: state.selectedGhRepo,
        branch: state.ghBranch || "main",
        activePath: state.ghIdeActivePath || "",
        openTabs: state.ghOpenTabs || [],
        manualFw: state.ghManualFw || null
      })
    );
  }

  function addLogcat(level, tag, msg) {
    state.ghLogcat.unshift({ time: new Date().toLocaleTimeString(), level, tag, msg });
    state.ghLogcat = state.ghLogcat.slice(0, 60);
    localStorage.setItem("wevlo_logcat", JSON.stringify(state.ghLogcat));
  }

  function recordBuildHistoryEntry(entry) {
    if (!entry) return;
    const list = state.buildHistory || [];
    const idx = list.findIndex((x) => x.buildUid === entry.buildUid);
    if (idx >= 0) list[idx] = { ...list[idx], ...entry };
    else list.unshift(entry);
    state.buildHistory = list.slice(0, 30);
    localStorage.setItem("wevlo_build_history", JSON.stringify(state.buildHistory));
  }

  function saveActiveBuild() {
    if (state.activeBuild) localStorage.setItem("wevlo_active_build", JSON.stringify(state.activeBuild));
    else localStorage.removeItem("wevlo_active_build");
  }

  function appendBuildLog(msg, isErr = false) {
    if (!state.activeBuild) return;
    state.activeBuild.logs.push({ time: new Date().toLocaleTimeString(), msg, isErr });
    saveActiveBuild();
    addLogcat(isErr ? "E" : "I", "CloudCI", msg);
  }

  async function ghPutFileSafe(repoFull, path, contentStr, commitMsg, branch, isBase64 = false) {
    const cleanPath = (path || "").replace(/^\/+/, "");
    let sha;
    try {
      sha = (await ghFetch(`/repos/${repoFull}/contents/${cleanPath}?ref=${encodeURIComponent(branch)}`)).sha;
    } catch {}
    const encodedContent =
      typeof contentStr === "string" && contentStr.startsWith("__BASE64__:")
        ? contentStr.slice("__BASE64__:".length)
        : isBase64
        ? contentStr
        : toBase64Utf8(contentStr);
    return ghFetch(`/repos/${repoFull}/contents/${cleanPath}`, {
      method: "PUT",
      body: JSON.stringify({
        message: commitMsg || `Update ${cleanPath}`,
        content: encodedContent,
        branch,
        ...(sha ? { sha } : {})
      })
    });
  }

  async function resolveBuildOutputs(repoFull, runId, runNumber) {
    const out = { apkApiUrl: "", apkUrl: "", apkName: "", apkSize: "", artifactApiUrl: "", artifactName: "", artifactSize: "" };
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const rel = await ghFetch(`/repos/${repoFull}/releases/latest`);
        const asset = rel.assets?.find((a) => a.name.endsWith(".apk") || a.name.endsWith(".aab"));
        if (asset) {
          out.apkApiUrl = asset.url;
          out.apkUrl = asset.browser_download_url;
          out.apkName = asset.name;
          out.apkSize = (asset.size / 1048576).toFixed(2) + " MB";
          break;
        }
      } catch {}
      try {
        const rels = await ghFetch(`/repos/${repoFull}/releases?per_page=8`);
        const list = Array.isArray(rels) ? rels : [];
        const preferred =
          list.find((r) => !r.prerelease && runNumber && (r.tag_name || "").endsWith(`-${runNumber}`) && r.assets?.some((a) => a.name.endsWith(".apk") || a.name.endsWith(".aab"))) ||
          list.find((r) => !r.prerelease && r.assets?.some((a) => a.name.endsWith(".apk") || a.name.endsWith(".aab")));
        const asset = preferred?.assets?.find((a) => a.name.endsWith(".apk") || a.name.endsWith(".aab"));
        if (asset) {
          out.apkApiUrl = asset.url;
          out.apkUrl = asset.browser_download_url;
          out.apkName = asset.name;
          out.apkSize = (asset.size / 1048576).toFixed(2) + " MB";
          break;
        }
      } catch {}
      if (attempt < 2) await new Promise((r) => setTimeout(r, 1500));
    }

    if (runId) {
      try {
        const artRes = await ghFetch(`/repos/${repoFull}/actions/runs/${runId}/artifacts`);
        const art = (artRes.artifacts || []).find((a) => !a.expired && a.name !== "build-logs");
        if (art) {
          out.artifactApiUrl = art.archive_download_url;
          out.artifactName = art.name;
          out.artifactSize = (art.size_in_bytes / 1048576).toFixed(2) + " MB";
        }
      } catch {}
    }
    return out;
  }

  if (state.activeBuild?.status === "running" && !window.__wevloBuildPolling) {
    window.__wevloBuildPolling = setInterval(async () => {
      if (!state.activeBuild || state.activeBuild.status !== "running" || !state.githubToken) {
        clearInterval(window.__wevloBuildPolling);
        window.__wevloBuildPolling = null;
        return;
      }
      try {
        const repoFull = state.activeBuild.repoFull;
        const latest = (await ghFetch(`/repos/${repoFull}/actions/runs?per_page=1`)).workflow_runs?.[0];
        if (!latest) return;
        if (state.activeBuild.prevRunId && latest.id === state.activeBuild.prevRunId) return;
        state.activeBuild.runId = latest.id;
        state.activeBuild.runNumber = latest.run_number;
        state.activeBuild.runUrl = latest.html_url;
        const job = (await ghFetch(`/repos/${repoFull}/actions/runs/${latest.id}/jobs`)).jobs?.[0];
        if (job) {
          state.activeBuild.steps = (job.steps || []).map((s) => ({ name: s.name, status: s.status, conclusion: s.conclusion }));
          const done = state.activeBuild.steps.filter((s) => s.status === "completed").length;
          state.activeBuild.progress = Math.min(92, Math.max(25, Math.round((done / Math.max(state.activeBuild.steps.length, 1)) * 90)));
        }
        if (latest.status === "completed") {
          clearInterval(window.__wevloBuildPolling);
          window.__wevloBuildPolling = null;
          state.activeBuild.progress = 100;
          if (latest.conclusion === "success") {
            state.activeBuild.status = "success";
            appendBuildLog("Cloud build succeeded! Checking APK download...");
            const out = await resolveBuildOutputs(repoFull, latest.id, latest.run_number);
            Object.assign(state.activeBuild, out);
            recordBuildHistoryEntry({
              buildUid: state.activeBuild.buildUid || String(latest.id),
              repoFull,
              framework: state.activeBuild.framework,
              task: state.activeBuild.task,
              versionName: state.activeBuild.versionName || "1.0.0",
              versionCode: state.activeBuild.versionCode || "1",
              status: "success",
              apkUrl: out.apkUrl,
              apkApiUrl: out.apkApiUrl,
              apkName: out.apkName,
              apkSize: out.apkSize,
              runUrl: latest.html_url,
              time: new Date().toLocaleString()
            });
            showToast(out.apkUrl || out.artifactApiUrl ? "APK Ready to Download!" : "Build succeeded!", "success");
            window.refreshGhTree?.();
          } else {
            state.activeBuild.status = "failed";
            const failedStep = (state.activeBuild.steps || []).find((s) => s.conclusion === "failure");
            state.activeBuild.errorSummary = failedStep ? `Failed at: "${failedStep.name}"` : `Build failed (${latest.conclusion})`;
            appendBuildLog(state.activeBuild.errorSummary, true);
            recordBuildHistoryEntry({
              buildUid: state.activeBuild.buildUid || String(latest.id),
              repoFull,
              framework: state.activeBuild.framework,
              task: state.activeBuild.task,
              versionName: state.activeBuild.versionName || "1.0.0",
              versionCode: state.activeBuild.versionCode || "1",
              status: "failed",
              runUrl: latest.html_url,
              time: new Date().toLocaleString()
            });
            const diag = await fetchGithubActionsDiagnostics({
              repoFull,
              runId: latest.id,
              ghFetch,
              githubToken: state.githubToken
            });
            state.activeBuild.rawLogText = diag.rawLogText || "";
            state.activeBuild.compilerErrors = diag.compilerErrors || [];
            state.activeBuild.importantErrors = diag.importantErrors || [];
            state.activeBuild.annotations = diag.annotations || [];
            if (diag.steps?.length) state.activeBuild.steps = diag.steps;
            saveActiveBuild();

            // Autonomous Cursor Self-Healing Build Loop!
            const curAttempt = state.activeBuild.autoHealAttempt || 0;
            if (state.ghAutoHealBuild && curAttempt < 3 && repoFull === state.selectedGhRepo) {
              showToast(`🤖 Build Failed! Cursor AI Auto-Fixing & Rebuilding (${curAttempt + 1}/3)...`, "info");
              setTimeout(() => window.autoFixFailedBuildAndRebuild?.(true, curAttempt + 1), 600);
            } else {
              showToast("Build Failed! Exact GitHub errors loaded.", "error");
            }
          }
          saveActiveBuild();
          if (state.route === "#/github-build" && state.ghIdeOpen) render();
          return;
        }
        saveActiveBuild();
        if (state.route === "#/github-build" && state.ghIdeOpen) {
          if (state.ghMobileTab === "editor") {
            const bannerTxt = document.getElementById("buildStatusBannerText");
            if (bannerTxt) bannerTxt.textContent = `Building ${(state.activeBuild.framework || "").toUpperCase()} (${state.activeBuild.progress}%)...`;
          } else {
            render();
          }
        }
      } catch {}
    }, 6000);
  }

  window.fetchLatestBuildLogsNow = async () => {
    if (!state.selectedGhRepo || !state.githubToken) return;
    const repoFull = state.selectedGhRepo;
    showToast("Fetching GitHub Actions logs...", "info");
    try {
      let runId = state.activeBuild?.runId;
      let latest = null;
      if (!runId) {
        latest = (await ghFetch(`/repos/${repoFull}/actions/runs?per_page=1`)).workflow_runs?.[0];
        runId = latest?.id;
      }
      if (!runId) return showToast("No workflow run found yet!", "info");
      if (!state.activeBuild) {
        state.activeBuild = {
          repoFull, branch: state.ghBranch || "main", task: state.ghGradleTask || "assembleDebug",
          status: latest?.conclusion === "success" ? "success" : "failed", progress: 100,
          runId, runUrl: latest?.html_url || "", logs: [], steps: [], compilerErrors: []
        };
      }
      const diag = await fetchGithubActionsDiagnostics({ repoFull, runId, ghFetch, githubToken: state.githubToken });
      state.activeBuild.rawLogText = diag.rawLogText || "";
      state.activeBuild.compilerErrors = diag.compilerErrors || [];
      state.activeBuild.importantErrors = diag.importantErrors || [];
      state.activeBuild.annotations = diag.annotations || [];
      if (diag.steps?.length) state.activeBuild.steps = diag.steps;
      saveActiveBuild();
      render();
      showToast(diag.rawLogText ? "GitHub failed step logs loaded!" : "Loaded step & annotation diagnostics!", "success");
    } catch (e) {
      showToast("Could not fetch logs: " + e.message, "error");
    }
  };

  window.exportGhRepoAsZip = async (prefixFilter = "") => {
    flushActiveCmDraft();
    if (!state.githubToken || !state.selectedGhRepo) return showToast("Select a repository first!", "error");
    const repoFull = state.selectedGhRepo;
    const files = (state.ghTreeFiles || []).filter((f) => !prefixFilter || f.path.startsWith(prefixFilter + "/") || f.path === prefixFilter);
    if (!files.length) return showToast("No files to export!", "error");
    try {
      const JSZip = await ensureJSZip();
      const zip = new JSZip();
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        showToast(`Packing ZIP (${i + 1}/${files.length}): ${f.path.split("/").pop()}`, "info");
        const relPath = prefixFilter && f.path.startsWith(prefixFilter + "/") ? f.path.slice(prefixFilter.length + 1) : f.path;
        const k = draftKey(f.path, repoFull);
        if (state.ghDirtyMap[k] && state.ghDrafts[k] !== undefined && !isImageFile(f.path)) {
          zip.file(relPath, state.ghDrafts[k]);
        } else {
          try {
            const blobData = await ghFetch(`/repos/${repoFull}/git/blobs/${f.sha}`);
            const cleanB64 = (blobData.content || "").replace(/\s/g, "");
            zip.file(relPath, cleanB64, { base64: true });
          } catch {}
        }
      }
      const outBlob = await zip.generateAsync({ type: "blob" });
      const repoSlug = (prefixFilter ? `${repoFull.split("/")[1]}-${prefixFilter.split("/").pop()}` : repoFull.split("/")[1]) || "repo";
      const a = document.createElement("a");
      a.href = URL.createObjectURL(outBlob);
      a.download = `${repoSlug}-${state.ghBranch || "main"}.zip`;
      a.click();
      showToast(`✓ Exported ${files.length} files as .ZIP!`, "success");
    } catch (e) {
      showToast("ZIP Export failed: " + e.message, "error");
    }
  };

  window.cmToolbarAct = (act) => runEditorToolbarAction(act, showToast);
  window.ghFindNext = () => findNextInEditor(document.getElementById("ghFindInput")?.value || "", showToast);
  window.ghReplaceOne = () => replaceInEditor(document.getElementById("ghFindInput")?.value || "", document.getElementById("ghReplaceInput")?.value || "", false, showToast);
  window.ghReplaceAll = () => replaceInEditor(document.getElementById("ghFindInput")?.value || "", document.getElementById("ghReplaceInput")?.value || "", true, showToast);

  window.openBranchModal = async () => {
    if (!state.selectedGhRepo) return;
    state.ghBranchModalOpen = true;
    state.ghRepoBranches = [];
    render();
    try {
      const list = await ghFetch(`/repos/${state.selectedGhRepo}/branches?per_page=30`);
      state.ghRepoBranches = Array.isArray(list) ? list : [];
    } catch {}
    render();
  };

  window.switchGhBranch = async (branchName) => {
    state.ghBranch = branchName;
    state.ghBranchModalOpen = false;
    state.ghOpenTabs = [];
    state.ghIdeActivePath = "";
    persistGhSession();
    await window.refreshGhTree();
    showToast(`Switched to branch: ${branchName}`, "success");
  };

  window.createNewGhBranch = async () => {
    const newBr = document.getElementById("ghNewBranchInp")?.value.trim().replace(/\s+/g, "-");
    if (!newBr) return showToast("Enter branch name!", "error");
    try {
      const curRef = await ghFetch(`/repos/${state.selectedGhRepo}/git/ref/heads/${encodeURIComponent(state.ghBranch || "main")}`);
      await ghFetch(`/repos/${state.selectedGhRepo}/git/refs`, {
        method: "POST",
        body: JSON.stringify({ ref: `refs/heads/${newBr}`, sha: curRef.object.sha })
      });
      await window.switchGhBranch(newBr);
    } catch (e) {
      showToast("Branch error: " + e.message, "error");
    }
  };

  window.openCommitHistoryModal = async () => {
    if (!state.selectedGhRepo) return;
    state.ghCommitsModalOpen = true;
    state.ghCommitsLoading = true;
    state.ghCommitsList = [];
    state.ghCommitDetail = null;
    render();
    try {
      const list = await ghFetch(`/repos/${state.selectedGhRepo}/commits?sha=${encodeURIComponent(state.ghBranch || "main")}&per_page=12`);
      state.ghCommitsList = Array.isArray(list) ? list : [];
    } catch (e) {
      showToast(e.message, "error");
    }
    state.ghCommitsLoading = false;
    render();
  };

  window.inspectGhCommit = async (sha) => {
    state.ghCommitsLoading = true;
    render();
    try {
      state.ghCommitDetail = await ghFetch(`/repos/${state.selectedGhRepo}/commits/${sha}`);
    } catch (e) {
      showToast(e.message, "error");
    }
    state.ghCommitsLoading = false;
    render();
  };

  window.restoreFileFromCommit = async (sha, filePath) => {
    if (!confirm(`Restore "${filePath}" from commit ${sha.slice(0, 7)}?`)) return;
    try {
      showToast(`Restoring ${filePath}...`, "info");
      const data = await ghFetch(`/repos/${state.selectedGhRepo}/contents/${filePath}?ref=${sha}`);
      const cleanB64 = (data.content || "").replace(/\s/g, "");
      await ghPutFileSafe(state.selectedGhRepo, filePath, "__BASE64__:" + cleanB64, `Rollback ${filePath} to ${sha.slice(0, 7)}`, state.ghBranch || "main", true);
      const k = draftKey(filePath);
      delete state.ghDrafts[k];
      delete state.ghDirtyMap[k];
      state.ghCommitsModalOpen = false;
      await window.refreshGhTree();
      await window.openGhIdeFile(filePath, true, true);
      showToast(`✓ Restored ${filePath}!`, "success");
    } catch (e) {
      showToast("Restore failed: " + e.message, "error");
    }
  };

  window.renameGhRepoFile = async (oldPath) => {
    state.ghItemMenu = null;
    const nextPath = (prompt("Rename / Move file to:", oldPath) || "").trim().replace(/^\/+/, "");
    if (!nextPath || nextPath === oldPath) return;
    try {
      showToast(`Moving to ${nextPath}...`, "info");
      const br = state.ghBranch || "main";
      const fData = await ghFetch(`/repos/${state.selectedGhRepo}/contents/${oldPath}?ref=${encodeURIComponent(br)}`);
      const cleanB64 = (fData.content || "").replace(/\s/g, "");
      await ghPutFileSafe(state.selectedGhRepo, nextPath, "__BASE64__:" + cleanB64, `Rename ${oldPath} -> ${nextPath}`, br, true);
      await ghFetch(`/repos/${state.selectedGhRepo}/contents/${oldPath}`, {
        method: "DELETE",
        body: JSON.stringify({ message: `Remove old ${oldPath}`, sha: fData.sha, branch: br })
      });
      const oldK = draftKey(oldPath);
      delete state.ghDrafts[oldK];
      delete state.ghDirtyMap[oldK];
      state.ghOpenTabs = state.ghOpenTabs.map((t) => (t === oldPath ? nextPath : t));
      if (state.ghIdeActivePath === oldPath) state.ghIdeActivePath = nextPath;
      await window.refreshGhTree();
      showToast(`✓ Renamed to ${nextPath}!`, "success");
    } catch (e) {
      showToast("Rename error: " + e.message, "error");
    }
  };

  window.duplicateGhRepoFile = async (srcPath) => {
    state.ghItemMenu = null;
    const dot = srcPath.lastIndexOf(".");
    const defCopy = dot > 0 ? `${srcPath.slice(0, dot)}_copy${srcPath.slice(dot)}` : `${srcPath}_copy`;
    const nextPath = (prompt("Duplicate file as:", defCopy) || "").trim().replace(/^\/+/, "");
    if (!nextPath || nextPath === srcPath) return;
    try {
      const br = state.ghBranch || "main";
      const fData = await ghFetch(`/repos/${state.selectedGhRepo}/contents/${srcPath}?ref=${encodeURIComponent(br)}`);
      await ghPutFileSafe(state.selectedGhRepo, nextPath, "__BASE64__:" + (fData.content || "").replace(/\s/g, ""), `Duplicate ${srcPath}`, br, true);
      await window.refreshGhTree();
      showToast(`✓ Duplicated as ${nextPath}!`, "success");
    } catch (e) {
      showToast(e.message, "error");
    }
  };

  window.downloadSingleGhFile = async (path) => {
    state.ghItemMenu = null;
    try {
      const br = state.ghBranch || "main";
      const fData = await ghFetch(`/repos/${state.selectedGhRepo}/contents/${path}?ref=${encodeURIComponent(br)}`);
      const cleanB64 = (fData.content || "").replace(/\s/g, "");
      const binStr = atob(cleanB64);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([bytes]));
      a.download = path.split("/").pop() || "file";
      a.click();
      showToast(`Downloaded ${a.download}!`, "success");
    } catch (e) {
      showToast(e.message, "error");
    }
  };

  window.downloadBuiltApkAsset = async (apiUrl, fileName, browserUrl) => {
    try {
      showToast("Downloading " + fileName + "...", "info");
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

  window.downloadArtifactApk = async (artifactApiUrl, artifactName, runUrl) => {
    try {
      showToast("Extracting APK from Artifact...", "info");
      const res = await fetch(artifactApiUrl, { headers: { Authorization: "Bearer " + state.githubToken, Accept: "application/vnd.github+json" } });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const blob = await res.blob();
      const JSZip = await ensureJSZip();
      const zip = await JSZip.loadAsync(blob);
      const apkEntry = Object.values(zip.files).find((f) => !f.dir && (f.name.endsWith(".apk") || f.name.endsWith(".aab")));
      const a = document.createElement("a");
      if (apkEntry) {
        const apkBlob = await apkEntry.async("blob");
        a.href = URL.createObjectURL(apkBlob);
        a.download = apkEntry.name.split("/").pop() || "app.apk";
        a.click();
        showToast("Downloading " + a.download + "!", "success");
      } else {
        a.href = URL.createObjectURL(blob);
        a.download = (artifactName || "app-output") + ".zip";
        a.click();
      }
    } catch {
      showToast("Opening GitHub Actions run to download artifact...", "info");
      if (runUrl) window.open(runUrl, "_blank");
    }
  };

  window.refreshBuildOutputs = async () => {
    if (!state.activeBuild || !state.githubToken) return;
    showToast("Checking Releases & Artifacts...", "info");
    const repoFull = state.activeBuild.repoFull;
    let runId = state.activeBuild.runId;
    let runNumber = state.activeBuild.runNumber;
    if (!runId) {
      try {
        const latest = (await ghFetch(`/repos/${repoFull}/actions/runs?per_page=1`)).workflow_runs?.[0];
        if (latest) { runId = latest.id; runNumber = latest.run_number; state.activeBuild.runUrl = latest.html_url; }
      } catch {}
    }
    const out = await resolveBuildOutputs(repoFull, runId, runNumber);
    Object.assign(state.activeBuild, out);
    saveActiveBuild();
    render();
    showToast(out.apkUrl || out.artifactApiUrl ? "Download found!" : "No APK found in Releases/Artifacts. Tap Repair & Rebuild.", out.apkUrl || out.artifactApiUrl ? "success" : "error");
  };

  window.repairWorkflowAndRebuild = async () => {
    state.ghAutoSyncYaml = true;
    await window.startPersistentIdeBuild();
  };

  window.shareIdeApkQr = () => {
    const ab = state.activeBuild;
    const link = ab?.apkUrl || ab?.runUrl || (state.selectedGhRepo ? `https://github.com/${state.selectedGhRepo}/releases/latest` : "");
    if (!link) return showToast("No APK download link available yet!", "error");
    openQrShareModal(link, `Download ${ab?.apkName || "App APK"}`);
  };

  window.copyRawBuildLog = async () => {
    const txt = state.activeBuild?.rawLogText || state.activeBuild?.errorSummary || "";
    if (!txt) return showToast("No build log available yet!", "error");
    try {
      await navigator.clipboard.writeText(txt);
      showToast("GitHub error log copied!", "success");
    } catch {
      showToast("Could not copy log!", "error");
    }
  };

  window.downloadRepoKeystoreFile = async () => {
    if (!state.githubToken || !state.selectedGhRepo) return showToast("Please select a repository first!", "error");
    const repoFull = state.selectedGhRepo, branch = state.ghBranch || "main";
    try {
      showToast("Fetching Keystore (.jks) from GitHub...", "info");
      const data = await ghFetch(`/repos/${repoFull}/contents/keystore/wevlo_release.jks?ref=${encodeURIComponent(branch)}`);
      const cleanB64 = (data.content || "").replace(/\s/g, "");
      const binStr = atob(cleanB64);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
      a.download = `${repoFull.split("/")[1] || "app"}-wevlo_release.jks`;
      a.click();
      showToast("✓ Keystore (.jks) downloaded!", "success");
    } catch {
      showToast("No keystore/wevlo_release.jks found yet. Run 1 build first so GitHub saves it!", "error");
    }
  };

  window.importRepoKeystoreFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!state.githubToken || !state.selectedGhRepo) return showToast("Please select a repository first!", "error");
    const branch = state.ghBranch || "main";
    try {
      showToast(`Uploading ${file.name} as keystore/wevlo_release.jks...`, "info");
      const b64 = arrayBufferToBase64(await file.arrayBuffer());
      await ghPutFileSafe(state.selectedGhRepo, "keystore/wevlo_release.jks", b64, "Import permanent release keystore", branch, true);
      addLogcat("I", "Keystore", `Imported ${file.name} to keystore/wevlo_release.jks`);
      await window.refreshGhTree();
      showToast("✓ Keystore imported! Updates will keep your app signature.", "success");
    } catch (err) {
      showToast("Keystore import failed: " + err.message, "error");
    }
  };

  window.openIconStudioModal = () => {
    if (!state.iconStudioCfg) state.iconStudioCfg = { bgColor: "#ffffff", paddingPct: 8, includeSplash: true, previewUrl: "", file: null };
    state.ghIconModalOpen = true;
    render();
  };

  window.onIconStudioFilePicked = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    state.iconStudioCfg.file = f;
    const r = new FileReader();
    r.onload = () => { state.iconStudioCfg.previewUrl = r.result; render(); };
    r.readAsDataURL(f);
  };

  window.uploadGeneratedIconPack = async () => {
    const cfg = state.iconStudioCfg;
    if (!cfg?.file) return showToast("Please choose a PNG or JPG logo image first!", "error");
    const activeFw = state.ghManualFw || detectFramework(state.ghTreeFiles || []);
    const branch = state.ghBranch || "main";
    try {
      showToast("Generating mipmap-* icon pack & splash...", "info");
      const pack = await generateAndroidIconPackFromImage(cfg.file, {
        framework: activeFw,
        bgColor: cfg.bgColor || "#ffffff",
        paddingPct: Number(cfg.paddingPct ?? 8),
        includeSplash: !!cfg.includeSplash
      });
      const entries = Object.entries(pack);
      for (let i = 0; i < entries.length; i++) {
        const [path, obj] = entries[i];
        showToast(`Pushing icons (${i + 1}/${entries.length})...`, "info");
        if (obj.base64) await ghPutFileSafe(state.selectedGhRepo, path, "__BASE64__:" + obj.base64, "Update app icon & splash pack", branch, true);
        else if (obj.text) await ghPutFileSafe(state.selectedGhRepo, path, obj.text, "Update splash drawable", branch, false);
      }
      state.ghIconModalOpen = false;
      await window.refreshGhTree();
      showToast(`✓ Generated & pushed ${entries.length} icon/splash files!`, "success");
    } catch (err) {
      showToast("Icon pack error: " + err.message, "error");
    }
  };

  // Cursor Inline Edit (⌘K) inside GitHub IDE
  window.runGhCursorInlineEdit = async () => {
    flushActiveCmDraft();
    const activePath = state.ghIdeActivePath || "";
    if (!activePath || isImageFile(activePath)) return showToast("Open a code file first!", "error");
    const promptTxt = document.getElementById("ghInlineInp")?.value.trim();
    if (!promptTxt) return showToast("কী পরিবর্তন করবেন লিখুন!", "error");
    state.ghInlinePrompt = promptTxt;
    state.ghInlineBusy = true;
    render();
    try {
      const sel = window.__wevloCM?.getSelection() || "";
      const sysPrompt = getCursorSystemPrompt({ mode: "inline" });
      const userPrompt = `File: ${activePath}\nInstruction: ${promptTxt}\n${sel ? `Selected Snippet:\n\`\`\`\n${sel}\n\`\`\`\n` : ""}Complete Current File:\n\`\`\`\n${state.ghIdeContent || ""}\n\`\`\``;
      const reply = await streamStudioAIChat([{ role: "user", text: userPrompt }], sysPrompt);
      const multi = extractMultiFilesFromAi(reply);
      const nextCode = multi[0]?.content || extractCodeBlockFromAi(reply);
      if (!nextCode) throw new Error("AI did not return updated code.");
      state.ghInlineBackup = state.ghIdeContent;
      state.ghIdeContent = nextCode;
      const k = draftKey(activePath);
      state.ghDrafts[k] = nextCode;
      state.ghDirtyMap[k] = true;
      state.ghIdeDirty = true;
      state.ghInlinePendingAccept = true;
      showToast(`✨ Cursor Edit applied to ${activePath.split("/").pop()} — Accept or Undo!`, "success");
    } catch (e) {
      showToast("Inline Edit failed: " + e.message, "error");
    }
    state.ghInlineBusy = false;
    render();
  };

  window.acceptGhInlineEdit = () => {
    state.ghInlinePendingAccept = false;
    state.ghInlineBackup = "";
    state.ghInlineOpen = false;
    render();
    showToast("✓ Accepted! Tap Save or Run Build.", "success");
  };

  window.rejectGhInlineEdit = () => {
    const activePath = state.ghIdeActivePath || "";
    if (state.ghInlineBackup !== undefined && activePath) {
      state.ghIdeContent = state.ghInlineBackup;
      const k = draftKey(activePath);
      state.ghDrafts[k] = state.ghInlineBackup;
      if (state.ghInlineBackup === state.ghLastSavedContent) {
        delete state.ghDirtyMap[k];
        state.ghIdeDirty = false;
      }
    }
    state.ghInlinePendingAccept = false;
    state.ghInlineBackup = "";
    render();
    showToast("Reverted changes.", "info");
  };

  // ======================================================
  // DOCKED CURSOR AI WORKSPACE & AUTO-HEAL ENGINE INSIDE GITHUB IDE
  // ======================================================
  async function gatherGhRepoAiContext() {
    const activePath = state.ghIdeActivePath || "";
    const curCode = !isImageFile(activePath) && state.ghIdeContent ? state.ghIdeContent : "";
    const ab = state.activeBuild;
    const filesTree = (state.ghTreeFiles || []).map((f) => f.path);
    const branch = state.ghBranch || "main";
    const contextFiles = [];

    if (activePath && curCode) {
      contextFiles.push(`===FILE: ${activePath}===\n${curCode.slice(0, 5000)}\n===END_FILE===`);
    }

    const wfPaths = filesTree.filter((p) => p.startsWith(".github/workflows/"));
    const errPaths = (ab?.compilerErrors || []).map((e) => e.file).filter((p) => p && filesTree.some((t) => t.endsWith(p)));
    const mainSrc = filesTree.find((p) => p.endsWith("MainActivity.java") || p.endsWith("MainActivity.kt") || p === "lib/main.dart" || p === "main.py");
    const keyPaths = Array.from(
      new Set([
        ...wfPaths,
        ...errPaths.map((ep) => filesTree.find((t) => t.endsWith(ep))),
        mainSrc,
        "settings.gradle",
        "build.gradle",
        "app/build.gradle",
        "app/build.gradle.kts",
        "app/src/main/AndroidManifest.xml",
        "pubspec.yaml",
        "android/app/build.gradle"
      ])
    )
      .filter((p) => p && p !== activePath && filesTree.includes(p))
      .slice(0, 7);

    for (const p of keyPaths) {
      const k = draftKey(p);
      if (state.ghDirtyMap[k] && state.ghDrafts[k] !== undefined) {
        contextFiles.push(`===FILE: ${p}===\n${state.ghDrafts[k].slice(0, 3500)}\n===END_FILE===`);
      } else {
        try {
          const res = await ghFetch(`/repos/${state.selectedGhRepo}/contents/${p}?ref=${encodeURIComponent(branch)}`);
          contextFiles.push(`===FILE: ${p}===\n${fromBase64Utf8(res.content || "").slice(0, 3500)}\n===END_FILE===`);
        } catch {}
      }
    }

    const buildErrSection =
      ab && (ab.status === "failed" || ab.errorSummary || (ab.compilerErrors || []).length)
        ? `\n\n[LATEST BUILD ERROR]\nSummary: ${ab.errorSummary || ""}\nParsed Errors:\n${(ab.compilerErrors || []).map((e) => `${e.file}:${e.line} — ${e.message}`).join("\n")}\nKey Lines:\n${(ab.importantErrors || []).join("\n")}\nFailed Step Log:\n${(ab.rawLogText || "").slice(-4500)}`
        : "";

    return `REPO: ${state.selectedGhRepo} (branch: ${branch})\nFILE TREE (${filesTree.length}):\n${filesTree.slice(0, 80).join("\n")}\n\n${contextFiles.join("\n\n")}${buildErrSection}`;
  }

  window.runGhDockedAiChat = async (forcedPrompt = null, autoBuildAfter = false, autoHealAttemptNum = 0) => {
    if (state.ghAiLoading) return;
    flushActiveCmDraft();
    const inp = document.getElementById("ghDockedAiInput");
    const promptTxt = (forcedPrompt !== null ? forcedPrompt : inp?.value || "").trim();
    if (!promptTxt) return showToast("Cursor AI-কে কিছু লিখুন!", "error");
    if (inp && forcedPrompt === null) {
      inp.value = "";
      inp.style.height = "auto";
    }

    state.ghAiChatMsgs.push({ role: "user", text: promptTxt, time: new Date().toLocaleTimeString() });
    const aiMsg = { role: "assistant", text: "", displayText: "", streamingFile: "", files: [], streaming: true, time: new Date().toLocaleTimeString() };
    state.ghAiChatMsgs.push(aiMsg);
    state.ghAiLoading = true;
    window.__ghAiAbortCtrl = new AbortController();
    render();

    const scrollChat = () => {
      const box = document.getElementById("ghDockedAiScroll");
      if (box) box.scrollTop = box.scrollHeight;
    };
    scrollChat();

    try {
      const fileContext = await gatherGhRepoAiContext();
      const sysPrompt = getCursorSystemPrompt({ mode: "builder", fileContext });
      const historyPayload = state.ghAiChatMsgs.slice(0, -1).slice(-10);

      let lastTick = 0;
      const full = await streamStudioAIChat(
        historyPayload,
        sysPrompt,
        (_d, curFull) => {
          aiMsg.text = curFull;
          const now = Date.now();
          if (now - lastTick > 85) {
            lastTick = now;
            const parsed = parseAiAgentResponse(curFull);
            aiMsg.displayText = parsed.summaryText;
            aiMsg.streamingFile = parsed.streamingFile;
            const idx = state.ghAiChatMsgs.length - 1;
            const el = document.getElementById(`ghAiLiveMsg_${idx}`);
            const st = document.getElementById(`ghAiLiveFile_${idx}`);
            if (el) el.innerHTML = formatAiMarkdownSafe(parsed.summaryText || "Analyzing repository & writing code...");
            if (st && parsed.streamingFile) {
              st.classList.remove("hidden");
              st.textContent = `⚡ Updating ${parsed.streamingFile}...`;
            }
            scrollChat();
          }
        },
        null,
        window.__ghAiAbortCtrl.signal
      );

      aiMsg.streaming = false;
      aiMsg.streamingFile = "";
      const finalParsed = parseAiAgentResponse(full);
      aiMsg.displayText = finalParsed.summaryText || full;
      aiMsg.files = finalParsed.files;

      if ((state.ghAiAutopilot || autoBuildAfter) && finalParsed.files.length > 0) {
        const branch = state.ghBranch || "main";
        for (let i = 0; i < finalParsed.files.length; i++) {
          const f = finalParsed.files[i];
          showToast(`🤖 Cursor Pushing (${i + 1}/${finalParsed.files.length}): ${f.path}`, "info");
          await ghPutFileSafe(state.selectedGhRepo, f.path, f.content, `Cursor AI: Update ${f.path}`, branch);
          const k = draftKey(f.path);
          delete state.ghDrafts[k];
          delete state.ghDirtyMap[k];
          if (state.ghIdeActivePath === f.path) {
            state.ghIdeContent = f.content;
            state.ghLastSavedContent = f.content;
            state.ghIdeDirty = false;
          }
        }
        aiMsg.autoPushed = true;
        await window.refreshGhTree();
        showToast(`✓ Cursor AI updated ${finalParsed.files.length} file(s) on GitHub!`, "success");
        if (autoBuildAfter) {
          state.ghAiLoading = false;
          window.__ghAiAbortCtrl = null;
          render();
          await window.startPersistentIdeBuild(autoHealAttemptNum);
          return;
        }
      }
    } catch (err) {
      aiMsg.streaming = false;
      if (err.name !== "AbortError") {
        aiMsg.displayText = "❌ Error: " + err.message;
        aiMsg.isError = true;
      }
    }

    window.__ghAiAbortCtrl = null;
    state.ghAiLoading = false;
    render();
    scrollChat();
  };

  window.stopGhDockedAi = () => {
    if (window.__ghAiAbortCtrl) {
      window.__ghAiAbortCtrl.abort();
      window.__ghAiAbortCtrl = null;
    }
    state.ghAiLoading = false;
    const last = state.ghAiChatMsgs[state.ghAiChatMsgs.length - 1];
    if (last && last.role === "assistant" && last.streaming) last.streaming = false;
    render();
  };

  window.pushGhAiMsgFiles = async (msgIdx, rebuildAfter = false) => {
    const files = state.ghAiChatMsgs[msgIdx]?.files || [];
    if (!files.length) return;
    const branch = state.ghBranch || "main";
    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        showToast(`Pushing (${i + 1}/${files.length}): ${f.path}`, "info");
        await ghPutFileSafe(state.selectedGhRepo, f.path, f.content, `Cursor AI: Update ${f.path}`, branch);
        const k = draftKey(f.path);
        delete state.ghDrafts[k];
        delete state.ghDirtyMap[k];
        if (state.ghIdeActivePath === f.path) {
          state.ghIdeContent = f.content;
          state.ghLastSavedContent = f.content;
          state.ghIdeDirty = false;
        }
      }
      state.ghAiChatMsgs[msgIdx].autoPushed = true;
      await window.refreshGhTree();
      showToast(`✓ Pushed ${files.length} file(s)!`, "success");
      if (rebuildAfter) await window.startPersistentIdeBuild(0);
    } catch (e) {
      showToast("Push failed: " + e.message, "error");
    }
  };

  window.autoFixFailedBuildAndRebuild = async (isAutoTrigger = false, nextAttemptNum = 1) => {
    if (!isAutoTrigger) {
      state.ghMobileTab = "ai";
      render();
    }
    const prompt = `The GitHub Actions APK build just FAILED. Inspect the failed step log, any deprecated Node 20 GitHub Actions (update checkout@v6, setup-java@v5, setup-gradle@v6 with cache-disabled: true, upload-artifact@v6), Gradle errors, AndroidManifest.xml, and Java/Kotlin/Dart/XML source files. Output the COMPLETE fixed files using ===FILE: path=== ... ===END_FILE=== so the build succeeds immediately.`;
    await window.runGhDockedAiChat(prompt, true, nextAttemptNum);
  };

  window.openAiAssistantModal = (presetPrompt = "") => {
    state.ghMobileTab = "ai";
    render();
    if (presetPrompt) {
      setTimeout(() => {
        const inp = document.getElementById("ghDockedAiInput");
        if (inp) inp.value = presetPrompt;
      }, 60);
    }
  };
// === END: ide-editors.js — PART 2 OF 4 ===
  // === START: ide-editors.js — PART 3 OF 4 ===

  window.openPermsAdmobModal = () => {
    if (!state.ghPermsSelection) state.ghPermsSelection = {};
    state.ghPermsModalOpen = true;
    render();
  };

  window.applyPermsAndAdmobToRepo = async () => {
    const branch = state.ghBranch || "main";
    const files = state.ghTreeFiles || [];
    const activeFw = state.ghManualFw || detectFramework(files);
    const manPath = activeFw === "flutter" || activeFw === "capacitor" ? "android/app/src/main/AndroidManifest.xml" : "app/src/main/AndroidManifest.xml";
    const gPath = files.some((f) => f.path === "app/build.gradle.kts") ? "app/build.gradle.kts" : activeFw === "flutter" ? "android/app/build.gradle" : "app/build.gradle";
    const selectedPerms = Object.keys(state.ghPermsSelection || {}).filter((k) => state.ghPermsSelection[k]);
    const admobAppId = document.getElementById("ghAdmobIdInp")?.value.trim() || "";

    try {
      showToast("Updating AndroidManifest & Gradle...", "info");
      let manTxt = "";
      try { manTxt = fromBase64Utf8((await ghFetch(`/repos/${state.selectedGhRepo}/contents/${manPath}?ref=${encodeURIComponent(branch)}`)).content || ""); } catch { manTxt = DEFAULT_ANDROID_TEMPLATES["app/src/main/AndroidManifest.xml"]; }
      if (selectedPerms.length) manTxt = injectAndroidPermissionsToManifest(manTxt, selectedPerms);

      if (admobAppId) {
        let gTxt = "";
        try { gTxt = fromBase64Utf8((await ghFetch(`/repos/${state.selectedGhRepo}/contents/${gPath}?ref=${encodeURIComponent(branch)}`)).content || ""); } catch { gTxt = DEFAULT_ANDROID_TEMPLATES["app/build.gradle"]; }
        const res = injectAdMobToProjectFiles({ manifestXml: manTxt, gradleTxt: gTxt, gradlePath: gPath, appId: admobAppId });
        manTxt = res.manifestXml;
        await ghPutFileSafe(state.selectedGhRepo, gPath, res.gradleTxt, "Add Google AdMob SDK", branch);
      }

      await ghPutFileSafe(state.selectedGhRepo, manPath, manTxt, "Update Android permissions & AdMob", branch);
      state.ghPermsModalOpen = false;
      await window.refreshGhTree();
      showToast("✓ Permissions & AdMob updated on GitHub!", "success");
    } catch (err) {
      showToast("Update failed: " + err.message, "error");
    }
  };

  window.loadRepoAppConfig = async (silent = false) => {
    if (!state.githubToken || !state.selectedGhRepo) return;
    const repoFull = state.selectedGhRepo;
    const branch = state.ghBranch || "main";
    const files = state.ghTreeFiles || [];
    const activeFw = state.ghManualFw || detectFramework(files);
    const candidatePaths = ["version.json", "app/build.gradle.kts", "app/build.gradle", "app/src/main/res/values/strings.xml", "app/src/main/AndroidManifest.xml", "pubspec.yaml", "android/app/build.gradle.kts", "android/app/build.gradle", "android/app/src/main/AndroidManifest.xml", "capacitor.config.json", "package.json", "buildozer.spec"].filter((p) => files.some((f) => f.path === p));
    const filesMap = {};
    for (const p of candidatePaths) {
      const k = draftKey(p, repoFull);
      if (state.ghDirtyMap[k] && state.ghDrafts[k] !== undefined) {
        filesMap[p] = state.ghDrafts[k];
      } else {
        try { filesMap[p] = fromBase64Utf8((await ghFetch(`/repos/${repoFull}/contents/${p}?ref=${encodeURIComponent(branch)}`)).content || ""); } catch {}
      }
    }
    const parsed = extractAppConfigFromFiles(filesMap, activeFw);
    const cur = getRepoAppConfig(repoFull);
    state.repoAppConfigs[repoFull] = {
      appName: parsed.appName || cur.appName || repoFull.split("/")[1],
      packageName: parsed.packageName || cur.packageName,
      versionName: parsed.versionName || cur.versionName || "1.0.0",
      versionCode: parsed.versionCode || cur.versionCode || "1",
      forceUpdate: !!parsed.forceUpdate,
      loaded: true
    };
    if (!silent) { showToast("Loaded App Name, Package & Version from repo!", "success"); render(); }
  };

  window.updateRepoAppConfigField = (field, val) => { getRepoAppConfig(state.selectedGhRepo)[field] = val; };

  window.applyRepoAppConfig = async (silent = false) => {
    if (!state.githubToken || !state.selectedGhRepo) return;
    const repoFull = state.selectedGhRepo, branch = state.ghBranch || "main", files = state.ghTreeFiles || [];
    const activeFw = state.ghManualFw || detectFramework(files);
    const cfg = getRepoAppConfig(repoFull);
    const cleanPkg = sanitizePackageName(cfg.packageName, "");
    if (!cleanPkg) {
      if (!silent) showToast("Invalid Package Name! Example: com.mycompany.myapp", "error");
      return;
    }
    cfg.packageName = cleanPkg;
    cfg.versionName = sanitizeVersionName(cfg.versionName, "1.0.0");
    cfg.versionCode = String(sanitizeVersionCode(cfg.versionCode, 1));
    const candidatePaths = ["version.json", "app/build.gradle.kts", "app/build.gradle", "app/src/main/res/values/strings.xml", "app/src/main/AndroidManifest.xml", "pubspec.yaml", "android/app/build.gradle.kts", "android/app/build.gradle", "android/app/src/main/AndroidManifest.xml", "capacitor.config.json", "package.json", "buildozer.spec"].filter((p) => files.some((f) => f.path === p));
    try {
      if (!silent) showToast("Applying App Name, Package & Version...", "info");
      const filesMap = {};
      for (const p of candidatePaths) {
        try { filesMap[p] = fromBase64Utf8((await ghFetch(`/repos/${repoFull}/contents/${p}?ref=${encodeURIComponent(branch)}`)).content || ""); } catch {}
      }
      const updates = applyAppConfigToFiles(filesMap, cfg, activeFw);
      const changedPaths = Object.keys(updates);
      if (changedPaths.length === 0) {
        if (!silent) { showToast("Config already matches repo files!", "info"); render(); }
        return;
      }
      for (const p of changedPaths) {
        await ghPutFileSafe(repoFull, p, updates[p], `Update app config (${cfg.packageName} v${cfg.versionName} #${cfg.versionCode})`, branch);
        const k = draftKey(p, repoFull);
        delete state.ghDrafts[k];
        delete state.ghDirtyMap[k];
        if (state.ghIdeActivePath === p) { state.ghIdeContent = updates[p]; state.ghLastSavedContent = updates[p]; state.ghIdeDirty = false; }
      }
      addLogcat("I", "AppConfig", `Updated ${changedPaths.join(", ")}`);
      if (!silent) {
        await window.refreshGhTree();
        showToast(`Updated ${changedPaths.length} file(s) on GitHub!`, "success");
      }
    } catch (e) { if (!silent) showToast("Failed: " + e.message, "error"); }
  };

  window.resetRepairWorkflowYaml = async () => {
    if (!state.githubToken || !state.selectedGhRepo) return;
    const branch = state.ghBranch || "main", task = state.ghGradleTask || "assembleDebug";
    const activeFw = state.ghManualFw || detectFramework(state.ghTreeFiles || []);
    const useCloudSign = !!localStorage.getItem("wevlo_cloud_signed_" + state.selectedGhRepo);
    const cfg = getRepoAppConfig(state.selectedGhRepo);
    try {
      showToast("Updating workflow to Node 24 + Fixed Keystore...", "info");
      const wfContent = generateWorkflowYaml(branch, task, cfg.versionName || "1.0", useCloudSign, activeFw, cfg.packageName || "com.wevlo.app");
      await ghPutFileSafe(state.selectedGhRepo, ".github/workflows/wevlo-build.yml", wfContent, `Reset ${activeFw} workflow (Node 24)`, branch);
      const k = draftKey(".github/workflows/wevlo-build.yml");
      delete state.ghDrafts[k]; delete state.ghDirtyMap[k];
      if (state.ghIdeActivePath === ".github/workflows/wevlo-build.yml") { state.ghIdeContent = wfContent; state.ghLastSavedContent = wfContent; state.ghIdeDirty = false; }
      await window.refreshGhTree();
      showToast("Workflow YAML updated! Ready to build.", "success");
    } catch (e) { showToast(e.message, "error"); }
  };

  window.saveAllGhDirtyFiles = async () => {
    if (!state.selectedGhRepo) return 0;
    flushActiveCmDraft();
    const repoFull = state.selectedGhRepo, branch = state.ghBranch || "main";
    const dirtyPaths = getRepoDirtyPaths(repoFull);
    if (dirtyPaths.length === 0) return 0;
    let savedCount = 0;
    for (const p of dirtyPaths) {
      if (isImageFile(p)) continue;
      const k = draftKey(p, repoFull);
      const content = state.ghDrafts[k] !== undefined ? state.ghDrafts[k] : p === state.ghIdeActivePath ? state.ghIdeContent : "";
      const res = await ghPutFileSafe(repoFull, p, content, `Update ${p}`, branch);
      delete state.ghDrafts[k]; delete state.ghDirtyMap[k];
      if (p === state.ghIdeActivePath) { state.ghIdeFileSha = res.content?.sha; state.ghLastSavedContent = content; state.ghIdeDirty = false; }
      addLogcat("I", "GitCommit", `Committed ${p}`);
      savedCount++;
    }
    return savedCount;
  };

  window.startPersistentIdeBuild = async (autoHealAttempt = 0) => {
    if (!state.githubToken) return showToast("Please connect GitHub first!", "error");
    const repoFull = state.selectedGhRepo, branch = state.ghBranch || "main", task = state.ghGradleTask || "assembleDebug";
    const activeFw = state.ghManualFw || detectFramework(state.ghTreeFiles || []);
    const cfg = getRepoAppConfig(repoFull);

    let prevRunId = null;
    try {
      const prevLatest = (await ghFetch(`/repos/${repoFull}/actions/runs?per_page=1`)).workflow_runs?.[0];
      if (prevLatest) prevRunId = prevLatest.id;
    } catch {}

    let savedBeforeBuild = 0;
    try {
      savedBeforeBuild = await window.saveAllGhDirtyFiles();
    } catch (e) {
      return showToast("Failed to save modified files: " + e.message, "error");
    }

    if (state.ghAutoBumpVersion && autoHealAttempt === 0) {
      try {
        let curCode = sanitizeVersionCode(cfg.versionCode, 1);
        let curName = sanitizeVersionName(cfg.versionName, "1.0.0");
        try {
          const vjRes = await ghFetch(`/repos/${repoFull}/contents/version.json?ref=${encodeURIComponent(branch)}`);
          const vj = JSON.parse(fromBase64Utf8(vjRes.content || ""));
          const rCode = parseInt(vj.versionCode, 10) || 0;
          if (rCode >= curCode) curCode = rCode;
          if (vj.versionName) curName = vj.versionName;
        } catch {}
        const nextCode = curCode + 1;
        const vp = curName.split(".");
        if (vp.length >= 3 && /^\d+$/.test(vp[2])) {
          vp[2] = String(parseInt(vp[2], 10) + 1);
          curName = vp.join(".");
        }
        cfg.versionCode = String(nextCode);
        cfg.versionName = curName;
        await window.applyRepoAppConfig(true);
        savedBeforeBuild++;
      } catch {}
    }

    const buildUid = "bld_" + Date.now();
    state.activeBuild = {
      buildUid, repoFull, branch, task, framework: activeFw, versionName: cfg.versionName, versionCode: cfg.versionCode,
      autoHealAttempt,
      status: "running", progress: 15, prevRunId, runId: null, runNumber: null,
      startedAt: new Date().toLocaleTimeString(),
      logs: [{ time: new Date().toLocaleTimeString(), msg: `${autoHealAttempt > 0 ? `🤖 Auto-Heal Rebuild (#${autoHealAttempt}/3) ` : ""}Starting ${activeFw.toUpperCase()} build v${cfg.versionName} (#${cfg.versionCode}) (${task})...${savedBeforeBuild ? ` Pushed ${savedBeforeBuild} update(s).` : ""}`, isErr: false }],
      steps: [], compilerErrors: [], importantErrors: [], annotations: [], rawLogText: "",
      apkUrl: "", apkApiUrl: "", apkName: "", apkSize: "", artifactApiUrl: "", artifactName: "", artifactSize: "", errorSummary: ""
    };
    recordBuildHistoryEntry({
      buildUid, repoFull, framework: activeFw, task, versionName: cfg.versionName, versionCode: cfg.versionCode, status: "running", time: new Date().toLocaleString()
    });
    saveActiveBuild();
    state.ghMobileTab = "output";
    state.ghOutputSubTab = "output";
    render();

    try {
      const wfFiles = (state.ghTreeFiles || []).filter((f) => f.path.startsWith(".github/workflows/") && (f.path.endsWith(".yml") || f.path.endsWith(".yaml")));
      const hasYaml = wfFiles.length > 0;
      if (state.ghAutoSyncYaml || !hasYaml) {
        const useCloudSign = !!localStorage.getItem("wevlo_cloud_signed_" + repoFull);
        const wfContent = generateWorkflowYaml(branch, task, cfg.versionName || "1.0", useCloudSign, activeFw, cfg.packageName || "com.wevlo.app");
        await ghPutFileSafe(repoFull, ".github/workflows/wevlo-build.yml", wfContent, `Run ${activeFw} ${task}`, branch);
        appendBuildLog("Workflow synced & pushed to GitHub Actions. Polling steps...");
      } else {
        const targetWf = wfFiles[0].path.split("/").pop();
        try {
          await ghFetch(`/repos/${repoFull}/actions/workflows/${targetWf}/dispatches`, { method: "POST", body: JSON.stringify({ ref: branch }) });
          appendBuildLog(`Triggered workflow (${targetWf})...`);
        } catch (dispErr) {
          if (savedBeforeBuild > 0 || autoHealAttempt > 0) appendBuildLog(`Push triggered GitHub Actions (${targetWf}). Polling steps...`);
          else throw new Error(`${targetWf} could not be triggered manually (${dispErr.message}). Tap Repair & Rebuild.`);
        }
      }
      render();
    } catch (e) {
      state.activeBuild.status = "failed";
      state.activeBuild.errorSummary = e.message;
      appendBuildLog(e.message, true);
      recordBuildHistoryEntry({ buildUid, repoFull, framework: activeFw, task, versionName: cfg.versionName, versionCode: cfg.versionCode, status: "failed", time: new Date().toLocaleString() });
      saveActiveBuild();
      render();
    }
  };

  window.setupMissingFilesForLang = async (fw) => {
    if (!state.selectedGhRepo) return;
    const cfg = getRepoAppConfig(state.selectedGhRepo);
    const starter = buildFrameworkStarter(fw, cfg);
    const branch = state.ghBranch || "main";
    const existingPaths = (state.ghTreeFiles || []).map((f) => f.path);
    try {
      showToast(`Setting up ${fw.toUpperCase()} structure...`, "info");
      for (const [p, c] of Object.entries(starter)) {
        if (!existingPaths.includes(p)) await ghPutFileSafe(state.selectedGhRepo, p, c, `Add ${p} for ${fw}`, branch);
      }
      await window.refreshGhTree();
      showToast(`${fw.toUpperCase()} files auto-configured!`, "success");
    } catch (e) { showToast(e.message, "error"); }
  };

  window.downloadBuildReportTxt = () => {
    const b = state.activeBuild;
    if (!b) return;
    const text = b.rawLogText || [`=== WEVLO REPORT ===`, `Repo: ${b.repoFull} | Framework: ${b.framework} | Status: ${b.status}`, b.errorSummary || "", ...(b.logs || []).map((l) => `[${l.time}] ${l.msg}`)].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.download = `build-report-${Date.now()}.txt`;
    a.click();
  };

  window.exportLogcatTxt = () => {
    const txt = (state.ghLogcat || []).map((l) => `[${l.time}] ${l.level}/${l.tag}: ${l.msg}`).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/plain" }));
    a.download = "logcat.txt";
    a.click();
  };

  window.jumpToProblemLine = async (filePath, lineNum) => {
    const match = (state.ghTreeFiles || []).find((f) => f.path.endsWith(filePath)) || { path: filePath };
    state.pendingJumpLine = lineNum || 1;
    state.ghEditorView = "code";
    await window.openGhIdeFile(match.path, true);
  };

  window.autoFixProblem = async (idx) => {
    flushActiveCmDraft();
    const activeFw = state.ghManualFw || detectFramework(state.ghTreeFiles || []);
    const issues = analyzeProjectIssues({ treeFiles: state.ghTreeFiles || [], activePath: state.ghIdeActivePath || "", activeContent: state.ghIdeContent || "", branch: state.ghBranch || "main", compilerErrors: state.activeBuild?.compilerErrors || [], framework: activeFw });
    const prob = issues[idx];
    if (!prob || !prob.fixPath || !prob.fixContent) return;
    try {
      showToast(`Fixing ${prob.fixPath}...`, "info");
      await ghPutFileSafe(state.selectedGhRepo, prob.fixPath, prob.fixContent, `Auto-fix ${prob.fixPath}`, state.ghBranch || "main");
      const k = draftKey(prob.fixPath);
      delete state.ghDrafts[k]; delete state.ghDirtyMap[k];
      if (state.ghIdeActivePath === prob.fixPath) { state.ghIdeContent = prob.fixContent; state.ghLastSavedContent = prob.fixContent; state.ghIdeDirty = false; }
      if (state.activeBuild) { state.activeBuild.compilerErrors = []; saveActiveBuild(); }
      showToast(`Fixed ${prob.fixPath}!`, "success");
      await window.refreshGhTree();
    } catch (e) { showToast(e.message, "error"); }
  };

  window.confirmCreateActivityWizard = async () => {
    const rawName = document.getElementById("wizActName")?.value.trim();
    const cfg = getRepoAppConfig(state.selectedGhRepo);
    const pkg = sanitizePackageName(document.getElementById("wizPkgName")?.value.trim(), cfg.packageName || "com.wevlo.app");
    if (!rawName) return showToast("Please enter an Activity name!", "error");
    const { className, layoutName, javaCode, xmlCode } = createActivityTemplates(rawName, pkg);
    const branch = state.ghBranch || "main", pkgPath = pkg.replace(/\./g, "/");
    try {
      showToast(`Creating ${className} + XML + Manifest...`, "info");
      await ghPutFileSafe(state.selectedGhRepo, `app/src/main/java/${pkgPath}/${className}.java`, javaCode, `Add ${className}`, branch);
      await ghPutFileSafe(state.selectedGhRepo, `app/src/main/res/layout/${layoutName}.xml`, xmlCode, `Add ${layoutName}.xml`, branch);
      try {
        const manRes = await ghFetch(`/repos/${state.selectedGhRepo}/contents/app/src/main/AndroidManifest.xml?ref=${encodeURIComponent(branch)}`);
        let manTxt = fromBase64Utf8(manRes.content);
        if (!manTxt.includes(`.${className}`) && manTxt.includes("</application>")) {
          manTxt = manTxt.replace("</application>", `    <activity android:name=".${className}" android:exported="false" />\n    </application>`);
          await ghPutFileSafe(state.selectedGhRepo, "app/src/main/AndroidManifest.xml", manTxt, `Register ${className}`, branch);
        }
      } catch {}
      state.ghWizardOpen = false;
      showToast(`${className} created!`, "success");
      await window.refreshGhTree();
      await window.openGhIdeFile(`app/src/main/java/${pkgPath}/${className}.java`, true);
    } catch (e) { showToast(e.message, "error"); }
  };

  window.openLibraryManager = async () => {
    state.ghLibModalOpen = true;
    state.ghGradleFileText = "";
    const hasKts = (state.ghTreeFiles || []).some((f) => f.path === "app/build.gradle.kts");
    state.ghGradleFilePath = hasKts ? "app/build.gradle.kts" : "app/build.gradle";
    render();
    try {
      const f = await ghFetch(`/repos/${state.selectedGhRepo}/contents/${state.ghGradleFilePath}?ref=${encodeURIComponent(state.ghBranch || "main")}`);
      state.ghGradleFileText = fromBase64Utf8(f.content);
    } catch {
      state.ghGradleFileText = DEFAULT_ANDROID_TEMPLATES["app/build.gradle"];
    }
    render();
  };

  window.addGradleLibrary = async (libId) => {
    const lib = ANDROID_LIBRARIES.find((l) => l.id === libId);
    if (!lib) return;
    const gPath = state.ghGradleFilePath || "app/build.gradle";
    const isKts = gPath.endsWith(".kts");
    const implLine = isKts ? lib.impl.replace(/implementation\s+'([^']+)'/g, 'implementation("$1")') : lib.impl;
    let txt = state.ghGradleFileText || DEFAULT_ANDROID_TEMPLATES["app/build.gradle"];
    const firstCoord = implLine.split("\n")[0].match(/['"]([^'"]+)['"]/)?.[1] || implLine.split("\n")[0];
    if (txt.includes(firstCoord)) return showToast("Library already added!", "info");
    txt = txt.includes("dependencies {") ? txt.replace("dependencies {", `dependencies {\n    ${implLine}`) : txt + `\ndependencies {\n    ${implLine}\n}\n`;
    try {
      await ghPutFileSafe(state.selectedGhRepo, gPath, txt, `Add ${lib.name}`, state.ghBranch || "main");
      state.ghGradleFileText = txt;
      const k = draftKey(gPath);
      delete state.ghDrafts[k]; delete state.ghDirtyMap[k];
      if (state.ghIdeActivePath === gPath) { state.ghIdeContent = txt; state.ghLastSavedContent = txt; state.ghIdeDirty = false; }
      showToast(`Added ${lib.name}!`, "success");
      render();
    } catch (e) { showToast(e.message, "error"); }
  };

  window.enableCloudReleaseSigning = async () => {
    const ksRaw = localStorage.getItem("wevlo_signing_key");
    if (!ksRaw) { state.ghKeystoreModalOpen = true; return render(); }
    const ks = JSON.parse(ksRaw), pass = prompt("Confirm Keystore Password to encrypt into GitHub Secrets:");
    if (!pass || pass.length < 6) return showToast("Password must be at least 6 characters!", "error");
    try {
      const pk = await ghFetch(`/repos/${state.selectedGhRepo}/actions/secrets/public-key`);
      await ghFetch(`/repos/${state.selectedGhRepo}/actions/secrets/WEVLO_KEY_PASS`, { method: "PUT", body: JSON.stringify({ encrypted_value: await encryptGithubSecret(pk.key, pass), key_id: pk.key_id }) });
      await ghFetch(`/repos/${state.selectedGhRepo}/actions/secrets/WEVLO_KEY_ALIAS`, { method: "PUT", body: JSON.stringify({ encrypted_value: await encryptGithubSecret(pk.key, ks.alias || "key0"), key_id: pk.key_id }) });
      localStorage.setItem("wevlo_cloud_signed_" + state.selectedGhRepo, "1");
      showToast("Cloud Release Signing enabled!", "success");
      render();
    } catch (e) { showToast(e.message, "error"); }
  };

  function updateXmlDomAndSync(mutator) {
    try {
      const doc = new DOMParser().parseFromString(state.ghIdeContent || "<LinearLayout/>", "text/xml");
      mutator(doc);
      const next = new XMLSerializer().serializeToString(doc);
      state.ghIdeContent = next;
      state.ghIdeDirty = true;
      const k = draftKey(state.ghIdeActivePath);
      state.ghDrafts[k] = next; state.ghDirtyMap[k] = true;
      render();
    } catch (e) { showToast(e.message, "error"); }
  }
  window.selectXmlWidget = (idx) => { state.xmlSelIdx = idx; render(); };
  window.addXmlWidget = (tag) => updateXmlDomAndSync((doc) => {
    const el = doc.createElement(tag);
    el.setAttribute("android:layout_width", tag === "ImageView" || tag === "ProgressBar" ? "80dp" : "match_parent");
    el.setAttribute("android:layout_height", tag === "ImageView" || tag === "ProgressBar" ? "80dp" : "wrap_content");
    if (tag !== "ProgressBar") el.setAttribute("android:text", tag === "Button" ? "New Button" : "New " + tag);
    doc.documentElement.appendChild(el);
  });
  window.moveXmlWidget = (idx, dir) => updateXmlDomAndSync((doc) => {
    const widgets = Array.from(doc.querySelectorAll(XML_WIDGET_SELECTOR));
    const cur = widgets[idx];
    const target = widgets[idx + dir];
    if (!cur || !target || cur.parentNode !== target.parentNode) return;
    if (dir < 0) cur.parentNode.insertBefore(cur, target);
    else cur.parentNode.insertBefore(cur, target.nextSibling);
    state.xmlSelIdx = idx + dir;
  });
  window.updateXmlWidgetProp = (idx, prop, val) => {
    const doc = new DOMParser().parseFromString(state.ghIdeContent, "text/xml");
    const widgets = Array.from(doc.querySelectorAll(XML_WIDGET_SELECTOR));
    if (widgets[idx]) {
      if (val === "") widgets[idx].removeAttribute("android:" + prop);
      else widgets[idx].setAttribute("android:" + prop, val);
      const next = new XMLSerializer().serializeToString(doc);
      state.ghIdeContent = next; state.ghIdeDirty = true;
      const k = draftKey(state.ghIdeActivePath);
      state.ghDrafts[k] = next; state.ghDirtyMap[k] = true;
      document.getElementById("saveDirtyDot")?.classList.remove("hidden");
    }
  };
  window.deleteXmlWidget = (idx) => updateXmlDomAndSync((doc) => {
    Array.from(doc.querySelectorAll(XML_WIDGET_SELECTOR))[idx]?.remove();
    state.xmlSelIdx = 0;
  });

  window.execTerminalInput = (forcedCmd = null) => {
    flushActiveCmDraft();
    const inp = document.getElementById("ghTermInput"), cmd = forcedCmd !== null ? forcedCmd : inp?.value || "";
    if (!cmd.trim()) return;
    if (inp && forcedCmd === null) inp.value = "";
    const activeFw = state.ghManualFw || detectFramework(state.ghTreeFiles || []);
    state.ghTerminalLines.push(`wevlo:~$ ${cmd}`);
    state.ghTerminalLines.push(...runTerminalCommand(cmd, {
      treeFiles: state.ghTreeFiles || [], activePath: state.ghIdeActivePath || "", activeContent: state.ghIdeContent || "", branch: state.ghBranch || "main", framework: activeFw,
      triggerBuild: () => window.startPersistentIdeBuild(), clearTerminal: () => { state.ghTerminalLines = []; }
    }));
    render();
  };

  window.confirmCreateGhNewProject = async () => {
    const rawName = document.getElementById("ghModalRepoName")?.value.trim();
    if (!rawName) return showToast("Please enter a repository name!", "error");
    if (!state.githubToken) return showToast("Please connect GitHub first!", "error");
    const name = sanitizeRepoName(rawName), lang = state.newRepoLang || "java";
    const slug = name.toLowerCase().replace(/[^a-z0-9]/g, "") || "app";
    const prefix = sanitizePackageName(state.profile?.pkgPrefix || "com.wevlo", "com.wevlo");
    const appName = document.getElementById("ghModalAppName")?.value.trim() || rawName;
    const rawPkg = document.getElementById("ghModalPkgName")?.value.trim() || `${prefix}.${slug}`;
    const packageName = sanitizePackageName(rawPkg, `${prefix}.${slug}`);
    const versionName = sanitizeVersionName(document.getElementById("ghModalVerName")?.value, "1.0.0");
    const versionCode = sanitizeVersionCode(document.getElementById("ghModalVerCode")?.value, 1);

    try {
      showToast(`Creating ${lang.toUpperCase()} project "${name}"...`, "info");
      const r = await ghFetch("/user/repos", { method: "POST", body: JSON.stringify({ name, private: state.newRepoPriv === "private", auto_init: true }) });
      await new Promise((res) => setTimeout(res, 800));
      state.ghBranch = r.default_branch || "main";
      state.selectedGhRepo = r.full_name;
      state._loadedIdeRepo = r.full_name;
      state.ghOpenTabs = []; state.ghIdeActivePath = ""; state.ghManualFw = lang; state.ghAutoSyncYaml = false;
      state.repoAppConfigs[r.full_name] = { appName, packageName, versionName, versionCode: String(versionCode), forceUpdate: false, loaded: true };
      if (state.newRepoStarter) {
        const starter = buildFrameworkStarter(lang, { appName, packageName, versionName, versionCode });
        const entries = Object.entries(starter);
        for (let i = 0; i < entries.length; i++) {
          const [p, c] = entries[i];
          showToast(`Creating files (${i + 1}/${entries.length})...`, "info");
          await ghPutFileSafe(r.full_name, p, c, `Init ${lang} ${p}`, state.ghBranch);
        }
        await ghPutFileSafe(r.full_name, ".github/workflows/wevlo-build.yml", generateWorkflowYaml(state.ghBranch, "assembleDebug", versionName, false, lang, packageName), `Add ${lang} workflow`, state.ghBranch);
      }
      state.ghNewProjModalOpen = false;
      persistGhSession();
      await loadGithubRepos();
      await window.openGhVsCodeIde(r.full_name, state.ghBranch);
    } catch (e) { showToast(e.message, "error"); }
  };

  window.uploadFilesToCurrentRepo = async (e, targetPrefix = "") => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    if (!state.githubToken || !state.selectedGhRepo) return showToast("Please select a GitHub repository first!", "error");
    const branch = state.ghBranch || "main";
    const cleanPrefix = targetPrefix ? targetPrefix.replace(/^\/+|\/+$/g, "") + "/" : "";
    state.ghImportMenuOpen = false; state.ghItemMenu = null;
    try {
      let lastPath = "";
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const rel = f.webkitRelativePath ? f.webkitRelativePath.split("/").slice(1).join("/") : f.name;
        const destPath = (cleanPrefix + (rel || f.name)).replace(/^\/+/, "");
        if (!destPath || destPath.startsWith(".git/")) continue;
        showToast(`Uploading (${i + 1}/${files.length}): ${f.name}`, "info");
        await ghPutFileSafe(state.selectedGhRepo, destPath, arrayBufferToBase64(await f.arrayBuffer()), `Upload ${destPath}`, branch, true);
        const parts = destPath.split("/");
        for (let d = 1; d < parts.length; d++) state.ghExpandedFolders[parts.slice(0, d).join("/")] = true;
        const k = draftKey(destPath);
        delete state.ghDrafts[k]; delete state.ghDirtyMap[k];
        lastPath = destPath;
      }
      showToast(`Uploaded ${files.length} file(s) to ${state.selectedGhRepo}!`, "success");
      if (state.ghIdeOpen) { await window.refreshGhTree(); if (lastPath) await window.openGhIdeFile(lastPath, false); }
      else { await window.openGhVsCodeIde(state.selectedGhRepo, branch); }
    } catch (err) { showToast("Upload error: " + err.message, "error"); }
  };

  function detectWrapperPrefix(paths = []) {
    const valid = paths.filter((p) => p && !p.startsWith("__MACOSX") && !p.startsWith(".git/"));
    if (valid.length === 0) return "";
    const firstSeg = valid[0].split("/")[0];
    if (!firstSeg || !valid.every((p) => p.startsWith(firstSeg + "/"))) return "";
    return firstSeg + "/";
  }

  function openSmartImportModal(entries, defaultNewName) {
    const wrapperPrefix = detectWrapperPrefix(entries.map((e) => e.path));
    const allRepos = state.githubRepos || [];
    state.ghPendingImport = { entries, wrapperPrefix };
    state.ghImportCfg = {
      targetMode: allRepos.length ? "existing" : "new",
      targetRepo: state.selectedGhRepo || allRepos[0]?.full_name || "",
      newRepoName: sanitizeRepoName(defaultNewName),
      newRepoPriv: "private",
      fileStrategy: "keep",
      preserveKeys: true,
      bumpVersion: true,
      stripWrapper: !!wrapperPrefix
    };
    state.ghImportMenuOpen = false;
    state.ghImportModalOpen = true;
    render();
  }

  window.handleImportFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    if (!state.githubToken) return showToast("Please connect GitHub first!", "error");
    try {
      const entries = [];
      for (const f of files) {
        const relPath = (f.webkitRelativePath || f.name).replace(/^\/+/, "");
        if (!relPath || relPath.startsWith("__MACOSX") || relPath.startsWith(".git/")) continue;
        entries.push({ path: relPath, base64: arrayBufferToBase64(await f.arrayBuffer()) });
      }
      if (!entries.length) return showToast("No valid files selected!", "error");
      const folderHint = files[0]?.webkitRelativePath ? files[0].webkitRelativePath.split("/")[0] : "imported-app";
      openSmartImportModal(entries, folderHint);
    } catch (err) { showToast("Import failed: " + err.message, "error"); }
  };

  window.handleImportZip = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!state.githubToken) return showToast("Please connect GitHub first!", "error");
    try {
      showToast("Reading ZIP archive...", "info");
      const JSZip = await ensureJSZip();
      const zip = await JSZip.loadAsync(file);
      const rawEntries = Object.values(zip.files).filter((z) => !z.dir && !z.name.startsWith("__MACOSX") && !z.name.startsWith(".git/"));
      if (!rawEntries.length) return showToast("ZIP file is empty!", "error");
      const entries = [];
      for (const entry of rawEntries) {
        entries.push({ path: entry.name.replace(/^\/+/, ""), base64: await entry.async("base64") });
      }
      openSmartImportModal(entries, file.name.replace(/\.zip$/i, ""));
    } catch (err) { showToast("ZIP import failed: " + err.message, "error"); }
  };

  window.confirmSmartImportDeploy = async () => {
    const pending = state.ghPendingImport, ic = state.ghImportCfg;
    if (!pending || !ic) return;
    if (!state.githubToken) return showToast("Please connect GitHub first!", "error");
    try {
      let repoFull = ic.targetRepo;
      let branch = "main";
      if (ic.targetMode === "new") {
        const repoName = sanitizeRepoName(ic.newRepoName);
        showToast(`Creating repository "${repoName}"...`, "info");
        const r = await ghFetch("/user/repos", { method: "POST", body: JSON.stringify({ name: repoName, private: ic.newRepoPriv === "private", auto_init: true }) });
        repoFull = r.full_name;
        branch = r.default_branch || "main";
        await new Promise((res) => setTimeout(res, 800));
      } else {
        const found = (state.githubRepos || []).find((r) => r.full_name === repoFull);
        branch = found?.default_branch || state.ghBranch || "main";
      }

      const normMap = new Map();
      for (const item of pending.entries) {
        let p = item.path;
        if (ic.stripWrapper && pending.wrapperPrefix && p.startsWith(pending.wrapperPrefix)) {
          p = p.slice(pending.wrapperPrefix.length);
        }
        p = p.replace(/^\/+/, "");
        if (!p || p.startsWith("__MACOSX/") || p.startsWith(".git/")) continue;
        normMap.set(p, item.base64);
      }

      let existingTree = [];
      if (ic.targetMode === "existing") {
        try {
          const tRes = await ghFetch(`/repos/${repoFull}/git/trees/${encodeURIComponent(branch)}?recursive=1`);
          existingTree = (tRes.tree || []).filter((t) => t.type === "blob");
        } catch {}
      }

      if (ic.targetMode === "existing" && ic.fileStrategy === "clean") {
        const toDelete = existingTree.filter((t) => {
          if (ic.preserveKeys && (t.path.startsWith("keystore/") || t.path.startsWith(".github/"))) return false;
          return !normMap.has(t.path);
        });
        for (let i = 0; i < toDelete.length; i++) {
          showToast(`Cleaning old files (${i + 1}/${toDelete.length}): ${toDelete[i].path}`, "info");
          try {
            await ghFetch(`/repos/${repoFull}/contents/${toDelete[i].path}`, {
              method: "DELETE",
              body: JSON.stringify({ message: `Clean ${toDelete[i].path}`, sha: toDelete[i].sha, branch })
            });
          } catch {}
        }
      }

      if (ic.preserveKeys && existingTree.some((t) => t.path === "keystore/wevlo_release.jks")) {
        normMap.delete("keystore/wevlo_release.jks");
      }

      if (ic.bumpVersion) {
        let remoteCode = 0, remoteName = "1.0.0", appName = repoFull.split("/")[1] || "WevloApp";
        if (ic.targetMode === "existing") {
          try {
            const rVj = JSON.parse(fromBase64Utf8((await ghFetch(`/repos/${repoFull}/contents/version.json?ref=${encodeURIComponent(branch)}`)).content || ""));
            remoteCode = parseInt(rVj.versionCode, 10) || 0;
            if (rVj.versionName) remoteName = rVj.versionName;
            if (rVj.appName) appName = rVj.appName;
          } catch {}
        }
        let inCode = 0;
        if (normMap.has("version.json")) {
          try {
            const inVj = JSON.parse(fromBase64Utf8(normMap.get("version.json")));
            inCode = parseInt(inVj.versionCode, 10) || 0;
            if (inVj.versionName && !remoteCode) remoteName = inVj.versionName;
            if (inVj.appName) appName = inVj.appName;
          } catch {}
        }
        const nextCode = Math.max(remoteCode, inCode, 1) + (remoteCode || inCode ? 1 : 0);
        const vp = remoteName.split(".");
        if ((remoteCode || inCode) && vp.length >= 3 && /^\d+$/.test(vp[2])) {
          vp[2] = String(parseInt(vp[2], 10) + 1);
          remoteName = vp.join(".");
        }
        normMap.set("version.json", toBase64Utf8(JSON.stringify({ versionCode: nextCode, versionName: remoteName, appName }, null, 2)));
      }

      const uploadList = Array.from(normMap.entries());
      for (let i = 0; i < uploadList.length; i++) {
        const [p, b64] = uploadList[i];
        showToast(`Deploying (${i + 1}/${uploadList.length}): ${p}`, "info");
        await ghPutFileSafe(repoFull, p, "__BASE64__:" + b64, `Deploy ${p}`, branch, true);
      }

      state.ghImportModalOpen = false;
      state.ghPendingImport = null;
      state.selectedGhRepo = repoFull;
      state._loadedIdeRepo = repoFull;
      state.ghBranch = branch;
      state.ghOpenTabs = [];
      state.ghIdeActivePath = "";
      persistGhSession();
      await loadGithubRepos();
      showToast(`✓ Deployed ${uploadList.length} file(s) to ${repoFull}!`, "success");
      await window.openGhVsCodeIde(repoFull, branch);
    } catch (err) {
      showToast("Deploy failed: " + err.message, "error");
    }
  };

  window.generateRandomKeyPass = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#";
    let p = "";
    for (let i = 0; i < 16; i++) p += chars[Math.floor(Math.random() * chars.length)];
    const inp = document.getElementById("ksPassInput");
    if (inp) inp.value = p;
  };
  window.confirmCreateKeystore = async () => {
    const name = document.getElementById("ksName")?.value.trim() || "Wevlo App", org = document.getElementById("ksOrg")?.value.trim() || "", country = document.getElementById("ksCountry")?.value.trim() || "US", years = document.getElementById("ksYears")?.value.trim() || "25", alias = document.getElementById("ksAlias")?.value.trim() || "key0", pass = document.getElementById("ksPassInput")?.value || "";
    if (pass.length < 6) return showToast("Password must be at least 6 characters!", "error");
    const kp = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
    localStorage.setItem("wevlo_signing_key", JSON.stringify({ name, org, country, years, alias, createdAt: new Date().toISOString(), jwk: await crypto.subtle.exportKey("jwk", kp.privateKey) }));
    state.ghKeystoreModalOpen = false;
    render();
    showToast(`Keystore "${alias}" created!`, "success");
  };

  window.toggleGhFolder = (path) => { flushActiveCmDraft(); state.ghExpandedFolders[path] = !state.ghExpandedFolders[path]; render(); };
  window.openGhNewFileModal = (prefix = "app/") => { state.ghNewFilePrefix = prefix; state.ghNewFileModalOpen = true; state.ghItemMenu = null; render(); };
  window.openGhItemMenu = (type, path) => { state.ghItemMenu = { type, path }; render(); };
  window.deleteGhRepoFile = async (path) => {
    state.ghItemMenu = null;
    if (!confirm(`Delete ${path}?`)) return;
    try {
      const br = state.ghBranch || "main";
      const fData = await ghFetch(`/repos/${state.selectedGhRepo}/contents/${path}?ref=${encodeURIComponent(br)}`);
      await ghFetch(`/repos/${state.selectedGhRepo}/contents/${path}`, { method: "DELETE", body: JSON.stringify({ message: `Delete ${path}`, sha: fData.sha, branch: br }) });
      const k = draftKey(path);
      delete state.ghDrafts[k]; delete state.ghDirtyMap[k];
      state.ghOpenTabs = state.ghOpenTabs.filter((t) => t !== path);
      if (state.ghIdeActivePath === path) state.ghIdeActivePath = state.ghOpenTabs[0] || "";
      await window.refreshGhTree();
      showToast(`Deleted ${path}`, "info");
    } catch (e) { showToast(e.message, "error"); }
  };
  window.createGhNewFileConfirm = async () => {
    const path = (document.getElementById("ghNewFilePathInput")?.value.trim() || "").replace(/^\/+/, "");
    if (!path || path.endsWith("/")) return showToast("Enter a valid file path!", "error");
    try {
      const def = DEFAULT_ANDROID_TEMPLATES[path] || DEFAULT_ANDROID_TEMPLATES[path.split("/").pop()] || "// Created with Wevlo Studio\n";
      await ghPutFileSafe(state.selectedGhRepo, path, def, `Create ${path}`, state.ghBranch || "main");
      state.ghNewFileModalOpen = false;
      const parts = path.split("/");
      for (let d = 1; d < parts.length; d++) state.ghExpandedFolders[parts.slice(0, d).join("/")] = true;
      await window.refreshGhTree();
      await window.openGhIdeFile(path);
    } catch (e) { showToast(e.message, "error"); }
  };

  window.refreshGhTree = async () => {
    if (!state.selectedGhRepo) return;
    state.ghTreeLoading = true; state.ghTreeError = ""; render();
    try {
      let br = state.ghBranch || "main";
      try {
        const res = await ghFetch(`/repos/${state.selectedGhRepo}/git/trees/${encodeURIComponent(br)}?recursive=1`);
        state.ghTreeFiles = (res.tree || []).filter((t) => t.type === "blob").slice(0, 500);
      } catch (firstErr) {
        try {
          const repoInfo = await ghFetch(`/repos/${state.selectedGhRepo}`);
          const realBr = repoInfo.default_branch || "main";
          if (realBr !== br) {
            state.ghBranch = realBr;
            const res2 = await ghFetch(`/repos/${state.selectedGhRepo}/git/trees/${encodeURIComponent(realBr)}?recursive=1`);
            state.ghTreeFiles = (res2.tree || []).filter((t) => t.type === "blob").slice(0, 500);
          } else throw firstErr;
        } catch (err2) {
          state.ghTreeFiles = [];
          state.ghTreeError = err2.message || "Repository may be empty.";
        }
      }
    } finally {
      state.ghTreeLoading = false;
      render();
    }
  };

  window.selectGhRepo = (fullName, defaultBranch = null) => {
    state.selectedGhRepo = fullName;
    if (defaultBranch) state.ghBranch = defaultBranch;
    else {
      const found = (state.githubRepos || []).find((r) => r.full_name === fullName);
      if (found?.default_branch) state.ghBranch = found.default_branch;
    }
    if (state._loadedIdeRepo !== fullName) { state.ghOpenTabs = []; state.ghIdeActivePath = ""; state.ghManualFw = null; state.ghTreeFiles = []; state.ghAiChatMsgs = []; }
    persistGhSession();
  };

  window.openGhVsCodeIde = async (forcedRepo = null, forcedBranch = null) => {
    if (!state.githubToken) return showToast("Please connect GitHub first!", "error");
    const repo = forcedRepo || document.getElementById("ghRepoSelect")?.value || state.selectedGhRepo;
    if (!repo) { state.ghNewProjModalOpen = true; return render(); }
    if (state._loadedIdeRepo !== repo) { state.ghOpenTabs = []; state.ghIdeActivePath = ""; state.ghManualFw = null; state.ghTreeFiles = []; state.ghAiChatMsgs = []; state._loadedIdeRepo = repo; }
    window.selectGhRepo(repo, forcedBranch);
    state.ghIdeOpen = true; state.ghNavMenuOpen = false; state.ghMobileTab = "files"; state.ghIdeDirty = false;
    persistGhSession();
    await window.refreshGhTree();
    window.loadRepoAppConfig(true).then(() => { if (state.ghMobileTab === "build") render(); });
    const list = state.ghTreeFiles || [];
    const targetFile = (state.ghIdeActivePath && list.find((f) => f.path === state.ghIdeActivePath)) || list.find((f) => f.path === "lib/main.dart" || f.path === "main.py" || f.path === "www/index.html" || f.path.endsWith("MainActivity.kt") || f.path.endsWith("MainActivity.java")) || list[0];
    if (targetFile) await window.openGhIdeFile(targetFile.path, false);
  };

  window.openGhIdeFile = async (path, switchToEditor = true, forceReload = false) => {
    flushActiveCmDraft();
    state.ghIdeActivePath = path;
    if (!state.ghOpenTabs.includes(path)) state.ghOpenTabs.push(path);
    const k = draftKey(path);
    if (switchToEditor) state.ghMobileTab = "editor";
    persistGhSession();
    if (!forceReload && state.ghDirtyMap[k] && state.ghDrafts[k] !== undefined) {
      state.ghIdeContent = state.ghDrafts[k]; state.ghIdeDirty = true; state.ghIdeFileLoading = false; render(); return;
    }
    state.ghIdeFileLoading = true; state.ghIdeDirty = false; render();
    try {
      const data = await ghFetch(`/repos/${state.selectedGhRepo}/contents/${path}?ref=${encodeURIComponent(state.ghBranch || "main")}`);
      state.ghIdeFileSha = data.sha;
      const cleanB64 = (data.content || "").replace(/\s/g, "");
      if (isImageFile(path)) {
        const ext = path.split(".").pop().toLowerCase();
        state.ghIdeContent = `data:image/${ext === "jpg" ? "jpeg" : ext};base64,${cleanB64}`;
      } else {
        const txt = fromBase64Utf8(cleanB64);
        state.ghIdeContent = txt; state.ghLastSavedContent = txt;
        delete state.ghDrafts[k]; delete state.ghDirtyMap[k];
      }
    } catch (e) { state.ghIdeContent = "// Error: " + e.message; }
    state.ghIdeFileLoading = false; render();
  };

  window.reloadGhIdeFileFromServer = async () => {
    if (!state.ghIdeActivePath) return;
    const k = draftKey(state.ghIdeActivePath);
    delete state.ghDrafts[k]; delete state.ghDirtyMap[k];
    await window.openGhIdeFile(state.ghIdeActivePath, true, true);
    showToast("Reloaded latest code from GitHub!", "info");
  };

  window.closeGhTab = (path) => {
    flushActiveCmDraft();
    state.ghOpenTabs = state.ghOpenTabs.filter((t) => t !== path);
    if (state.ghIdeActivePath === path) {
      state.ghIdeActivePath = state.ghOpenTabs[state.ghOpenTabs.length - 1] || "";
      if (state.ghIdeActivePath) window.openGhIdeFile(state.ghIdeActivePath, false);
    }
    persistGhSession(); render();
  };

  window.saveGhIdeFile = async () => {
    flushActiveCmDraft();
    if (!state.selectedGhRepo || !state.ghIdeActivePath || isImageFile(state.ghIdeActivePath)) return;
    try {
      const k = draftKey(state.ghIdeActivePath);
      const contentToSave = state.ghDrafts[k] !== undefined ? state.ghDrafts[k] : state.ghIdeContent;
      const res = await ghPutFileSafe(state.selectedGhRepo, state.ghIdeActivePath, contentToSave, `Update ${state.ghIdeActivePath}`, state.ghBranch || "main");
      state.ghIdeFileSha = res.content?.sha;
      state.ghIdeContent = contentToSave; state.ghLastSavedContent = contentToSave; state.ghIdeDirty = false;
      delete state.ghDrafts[k]; delete state.ghDirtyMap[k];
      if (state.activeBuild) { state.activeBuild.compilerErrors = []; saveActiveBuild(); }
      addLogcat("I", "GitCommit", `Committed ${state.ghIdeActivePath}`);
      render();
      showToast(`Saved ${state.ghIdeActivePath.split("/").pop()} to GitHub!`, "success");
    } catch (e) { showToast(e.message, "error"); }
  };

  window.insertGhSymbol = (sym) => {
    const cm = window.__wevloCM;
    if (!cm) return;
    cm.replaceSelection(sym === "TAB" ? "  " : sym); cm.focus();
  };
  window.switchGhIdeTab = (nextTab) => { flushActiveCmDraft(); state.ghMobileTab = nextTab; render(); };
  window.switchPageFromIde = (route) => { flushActiveCmDraft(); state.ghNavMenuOpen = false; state.ghIdeOpen = false; persistGhSession(); navigate(route); };
  window.saveGhToolbarBtn = async () => {
    flushActiveCmDraft();
    const dirtyPaths = getRepoDirtyPaths(state.selectedGhRepo);
    if (dirtyPaths.length > 0) {
      try {
        const n = await window.saveAllGhDirtyFiles();
        render(); showToast(`Saved ${n} file(s) to GitHub!`, "success");
      } catch (e) { showToast(e.message, "error"); }
    } else { await window.saveGhIdeFile(); }
  };
  window.showAndroidHints = showAndroidHints;
  window.exitGhIdeView = () => {
    flushActiveCmDraft();
    state.ghIdeOpen = false;
    render();
  };

  function renderSmartImportModalHtml() {
    if (!state.ghImportModalOpen || !state.ghPendingImport || !state.ghImportCfg) return "";
    const ic = state.ghImportCfg;
    const pending = state.ghPendingImport;
    const allRepos = state.githubRepos || [];
    return `
      <div onclick="if(event.target===this){state.ghImportModalOpen=false; state.ghPendingImport=null; render()}" class="fixed inset-0 z-[68] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
        <div class="surface-card w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-[30px] sm:rounded-[28px] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl animate-slide-up text-xs">
          <div class="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden"></div>
          <div class="flex justify-between items-center">
            <h3 class="text-base font-extrabold flex items-center gap-2"><i data-lucide="archive" class="w-5 h-5 text-violet-600"></i> Smart ZIP / Files Deploy</h3>
            <button onclick="state.ghImportModalOpen=false; state.ghPendingImport=null; render()" class="p-2 rounded-full hover:bg-violet-500/10"><i data-lucide="x" class="w-4 h-4"></i></button>
          </div>
          <p class="text-[11px] text-muted">মোট <b>${pending.entries.length}</b>টি ফাইল পাওয়া গেছে। কোথায় এবং কীভাবে আপলোড করবেন তা বেছে নিন:</p>
          <div class="space-y-2.5">
            <label class="font-bold text-muted">১. কোন Repository-তে আপলোড করবেন?</label>
            <div class="grid grid-cols-2 gap-2">
              <button type="button" ${allRepos.length ? "" : "disabled"} onclick="state.ghImportCfg.targetMode='existing'; render()" class="py-3 px-2 rounded-2xl border font-bold transition ${ic.targetMode === "existing" ? "border-violet-600 bg-violet-500/12 text-violet-700" : "border-soft text-muted"}">● Existing Repo</button>
              <button type="button" onclick="state.ghImportCfg.targetMode='new'; render()" class="py-3 px-2 rounded-2xl border font-bold transition ${ic.targetMode === "new" ? "border-violet-600 bg-violet-500/12 text-violet-700" : "border-soft text-muted"}">+ New Repo</button>
            </div>
            ${
              ic.targetMode === "existing"
                ? `<select onchange="state.ghImportCfg.targetRepo=this.value" class="studio-input w-full border border-soft rounded-2xl px-4 py-3 bg-transparent font-bold">${allRepos.map((r) => `<option value="${escapeAttr(r.full_name)}" ${ic.targetRepo === r.full_name ? "selected" : ""}>${escapeAttr(r.full_name)} (${escapeAttr(r.default_branch || "main")})</option>`).join("")}</select>`
                : `<div class="space-y-2.5">
                    <input value="${escapeAttr(ic.newRepoName)}" oninput="state.ghImportCfg.newRepoName=this.value" placeholder="New repository name" class="studio-input w-full border border-soft rounded-2xl px-4 py-3 bg-transparent font-bold" />
                    <div class="grid grid-cols-2 gap-2">
                      <button type="button" onclick="state.ghImportCfg.newRepoPriv='private'; render()" class="py-2.5 rounded-2xl border font-bold ${ic.newRepoPriv === "private" ? "border-violet-600 bg-violet-500/12" : "border-soft"}">🔒 Private</button>
                      <button type="button" onclick="state.ghImportCfg.newRepoPriv='public'; render()" class="py-2.5 rounded-2xl border font-bold ${ic.newRepoPriv === "public" ? "border-violet-600 bg-violet-500/12" : "border-soft"}">🌐 Public</button>
                    </div>
                  </div>`
            }
          </div>
          ${ic.targetMode === "existing" ? `
          <div class="space-y-2">
            <label class="font-bold text-muted">২. GitHub-এ থাকা আগের ফাইলগুলো কি রাখবেন?</label>
            <button type="button" onclick="state.ghImportCfg.fileStrategy='clean'; render()" class="w-full text-left p-3.5 rounded-2xl border transition ${ic.fileStrategy === "clean" ? "border-rose-500 bg-rose-500/10" : "border-soft"}">
              <div class="flex items-center justify-between gap-2"><b class="text-rose-600">🧹 না, আগের ফাইল Delete করে নতুন ZIP দাও</b><span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 shrink-0">Clean</span></div>
              <p class="text-[11px] text-muted mt-1">পুরোনো সব কোড GitHub থেকে ডিলিট হয়ে নতুন জিপের কোড ফ্রেশভাবে পুশ হবে।</p>
            </button>
            <button type="button" onclick="state.ghImportCfg.fileStrategy='keep'; render()" class="w-full text-left p-3.5 rounded-2xl border transition ${ic.fileStrategy === "keep" ? "border-violet-600 bg-violet-500/10" : "border-soft"}">
              <div class="flex items-center justify-between gap-2"><b class="text-violet-700">⚡ হ্যাঁ, আগের ফাইল রেখে শুধু Update করো</b><span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-700 shrink-0">Merge</span></div>
              <p class="text-[11px] text-muted mt-1">আগের সব ফাইল থাকবে, শুধু নতুন ZIP-এর ফাইলগুলো যুক্ত বা আপডেট হবে।</p>
            </button>
          </div>` : ""}
          <div class="space-y-2.5 pt-2 border-t border-soft">
            ${ic.targetMode === "existing" && ic.fileStrategy === "clean" ? `
            <label class="flex items-start gap-2.5 cursor-pointer">
              <input type="checkbox" ${ic.preserveKeys ? "checked" : ""} onchange="state.ghImportCfg.preserveKeys=this.checked" class="mt-0.5 accent-emerald-600 w-4 h-4 shrink-0" />
              <span><b>Keystore ও Workflow সংরক্ষণ করুন</b> — <code>keystore/</code> ও <code>.github/</code> সুরক্ষিত থাকবে।</span>
            </label>` : ""}
            <label class="flex items-start gap-2.5 cursor-pointer">
              <input type="checkbox" ${ic.bumpVersion ? "checked" : ""} onchange="state.ghImportCfg.bumpVersion=this.checked" class="mt-0.5 accent-violet-600 w-4 h-4 shrink-0" />
              <span><b>Auto-Increment Version (+1)</b> — স্বয়ংক্রিয়ভাবে <code>versionCode</code> ১ বাড়বে।</span>
            </label>
            ${pending.wrapperPrefix ? `
            <label class="flex items-start gap-2.5 cursor-pointer">
              <input type="checkbox" ${ic.stripWrapper ? "checked" : ""} onchange="state.ghImportCfg.stripWrapper=this.checked" class="mt-0.5 accent-violet-600 w-4 h-4 shrink-0" />
              <span>বাইরের ফোল্ডার (<code>${escapeAttr(pending.wrapperPrefix)}</code>) বাদ দিয়ে মূল ফাইল পুশ করুন।</span>
            </label>` : ""}
          </div>
          <div class="grid grid-cols-2 sm:flex gap-2.5 sm:justify-end pt-2">
            <button onclick="state.ghImportModalOpen=false; state.ghPendingImport=null; render()" class="py-3 px-4 rounded-2xl border border-soft font-bold">Cancel</button>
            <button onclick="confirmSmartImportDeploy()" class="btn-purple py-3 px-5 rounded-2xl font-bold">🚀 Deploy</button>
          </div>
        </div>
      </div>`;
  }
// === END: ide-editors.js — PART 3 OF 4 ===
  // === START: ide-editors.js — PART 4 OF 4 ===

  // ======================================================
  // STEP 3: Full-Screen Pro Mobile Multi-Language AIDE IDE
  // ======================================================
  if (state.ghIdeOpen && state.selectedGhRepo) {
    const files = state.ghTreeFiles || [];
    const activeFw = state.ghManualFw || detectFramework(files);
    const fwInfo = APP_FRAMEWORKS.find((f) => f.id === activeFw) || APP_FRAMEWORKS[0];
    const repoName = state.selectedGhRepo.split("/")[1];
    const activePath = state.ghIdeActivePath || "";
    const fileCode = state.ghIdeContent || "";
    const tab = state.ghMobileTab || "files";
    const treeRoot = buildNestedTree(files);
    const activeIsImg = isImageFile(activePath);
    const dirtyCount = getRepoDirtyPaths(state.selectedGhRepo).length;
    const appCfg = getRepoAppConfig(state.selectedGhRepo);
    const hasSavedRepoKeystore = files.some((f) => f.path === "keystore/wevlo_release.jks");

    const issues = analyzeProjectIssues({
      treeFiles: files,
      activePath: activeIsImg ? "" : activePath,
      activeContent: activeIsImg ? "" : fileCode,
      branch: state.ghBranch || "main",
      compilerErrors: state.activeBuild?.compilerErrors || [],
      framework: activeFw
    });
    const ab = state.activeBuild;
    const isXmlLayout = activePath.endsWith(".xml") && !activePath.endsWith("AndroidManifest.xml");
    const gradleTasks =
      activeFw === "flutter"
        ? [["assembleDebug", "Flutter Debug APK"], ["assembleRelease", "Flutter Release APK"], ["bundleRelease", "Flutter Play Store AAB"]]
        : activeFw === "python"
        ? [["assembleDebug", "Buildozer Python Debug APK"]]
        : [["assembleDebug", "APK • Debug (installable)"], ["assembleRelease", "APK • Release"], ["bundleRelease", "AAB • Release (Play Store)"], ["assembleRelease + bundleRelease", "APK + AAB • Release"]];
    const curTaskDesc = (gradleTasks.find(([t]) => t === state.ghGradleTask) || gradleTasks[0])[1];

    const anyModalOpen = state.ghWizardOpen || state.ghLibModalOpen || state.ghImportModalOpen || state.ghIconModalOpen || state.ghPermsModalOpen || state.ghCommitsModalOpen || state.ghBranchModalOpen;
    if (tab === "editor" && !activeIsImg && state.ghEditorView !== "visual" && !state.ghIdeFileLoading && !anyModalOpen) {
      const errLines = issues.filter((i) => i.file === activePath && i.line).map((i) => i.line);
      requestAnimationFrame(() => {
        mountCodeMirror({
          hostId: "ghCmHost",
          value: fileCode,
          filePath: activePath,
          errorLines: errLines,
          onChange: (val) => {
            state.ghIdeContent = val;
            const k = draftKey(activePath);
            state.ghDrafts[k] = val;
            state.ghDirtyMap[k] = true;
            if (!state.ghIdeDirty) {
              state.ghIdeDirty = true;
              document.getElementById("saveDirtyDot")?.classList.remove("hidden");
              document.getElementById("editorTabDot")?.classList.remove("hidden");
            }
          },
          onCursor: (ln, col) => {
            const el = document.getElementById("ghCursorInfo");
            if (el) el.textContent = `Ln ${ln}, Col ${col}`;
          }
        }).then((cm) => {
          if (cm && state.pendingJumpLine) {
            const target = Math.max(0, state.pendingJumpLine - 1);
            cm.setCursor(target, 0);
            cm.scrollIntoView({ line: target, ch: 0 }, 120);
            state.pendingJumpLine = null;
          }
        });
      });
    }

    const rawLogLines = (ab?.rawLogText || "").split("\n");
    const displayedLogText = state.ghLogErrorsOnly
      ? rawLogLines.filter((l) => /(error|failure|fatal|exception|execution failed|missing|could not|unable|##\[error\]|npm err)/i.test(l)).join("\n") || "No matching error lines found — switch to Full Log."
      : ab?.rawLogText || "";

    return `
      <div class="h-[100dvh] w-full flex flex-col bg-[#110f22] text-slate-100 overflow-hidden relative">
        <!-- Mobile Pro IDE Topbar -->
        <div class="bg-[#17142e] px-2.5 sm:px-4 h-14 flex items-center justify-between border-b border-[#2b264e] shrink-0 relative">
          <div class="flex items-center gap-1.5 min-w-0">
            <button onclick="exitGhIdeView()" title="Back to Repo List" class="p-2 rounded-xl hover:bg-white/10 active:scale-95 transition"><i data-lucide="arrow-left" class="w-5 h-5"></i></button>
            <button onclick="state.ghNavMenuOpen=!state.ghNavMenuOpen; render()" class="px-2.5 py-1.5 rounded-xl bg-[#27234a] text-[11px] font-bold text-purple-200 shrink-0 active:scale-95">⇄ Menu</button>
            <div class="min-w-0 pl-1">
              <p class="font-extrabold text-sm truncate max-w-[85px] sm:max-w-[160px]">${escapeAttr(repoName)}</p>
              <button onclick="openBranchModal()" class="text-[10px] text-purple-300 font-bold truncate hover:underline">${fwInfo.badge} • ⎇ ${escapeAttr(state.ghBranch || "main")} ▾</button>
            </div>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button onclick="state.ghInlineOpen=!state.ghInlineOpen; if(state.ghInlineOpen && state.ghMobileTab!=='editor') switchGhIdeTab('editor'); else render()" title="Cursor Inline Edit" class="px-2 py-1.5 rounded-xl text-[10px] font-extrabold shrink-0 ${state.ghInlineOpen ? "bg-violet-600 text-white" : "bg-[#27234a] text-sky-300"}">⌘K</button>
            <button onclick="switchGhIdeTab('ai')" title="Docked Cursor AI Tab" class="ai-pill px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold shrink-0">✨ AI</button>
            <button onclick="saveGhToolbarBtn()" title="Push Changes to GitHub" class="relative p-2.5 rounded-xl bg-[#27234a]/70 hover:bg-white/10 active:scale-95">
              <i data-lucide="save" class="w-4 h-4 text-slate-200"></i>
              <span id="saveDirtyDot" class="${dirtyCount > 0 || state.ghIdeDirty ? "" : "hidden"} absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-400 text-slate-950 text-[9px] font-extrabold flex items-center justify-center">${dirtyCount > 1 ? dirtyCount : ""}</span>
            </button>
            <button onclick="startPersistentIdeBuild(0)" class="btn-purple p-2.5 rounded-xl active:scale-95"><i data-lucide="play" class="w-4 h-4 fill-current"></i></button>
          </div>

          ${state.ghNavMenuOpen ? `<div class="absolute left-3 top-14 z-50 w-64 bg-[#1e1a3a] border border-[#3a3469] rounded-2xl shadow-2xl p-2 space-y-1 text-xs font-bold animate-slide-up max-h-[75vh] overflow-y-auto">
            <button onclick="state.ghNavMenuOpen=false; exportGhRepoAsZip('')" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10 text-emerald-300">📦 Export Full Repo (.zip)</button>
            <button onclick="state.ghNavMenuOpen=false; openIconStudioModal()" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10 text-purple-200">🎨 App Icon &amp; Splash Studio</button>
            <button onclick="state.ghNavMenuOpen=false; openPermsAdmobModal()" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10 text-amber-300">🛡 Permissions &amp; AdMob</button>
            <button onclick="state.ghNavMenuOpen=false; openCommitHistoryModal()" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10 text-sky-300">⏱ Commit History &amp; Rollback</button>
            <button onclick="state.ghNavMenuOpen=false; openBranchModal()" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10 text-purple-300">⎇ Branches (${escapeAttr(state.ghBranch || "main")})</button>
            ${activeFw === "java" || activeFw === "kotlin" ? `<button onclick="state.ghNavMenuOpen=false; openLibraryManager()" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10">📦 Gradle Libraries</button><button onclick="state.ghNavMenuOpen=false; state.ghWizardOpen=true; render()" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10">⚡ New Activity Wizard</button>` : ""}
            <div class="border-t border-[#342f61] my-1"></div>
            <button onclick="switchPageFromIde('#/')" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10">🏠 Dashboard</button>
            <button onclick="switchPageFromIde('#/ai')" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10 text-purple-300">✨ Cursor AI Studio</button>
            <button onclick="switchPageFromIde('#/builds')" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10">📦 Build History</button>
            <button onclick="switchPageFromIde('#/projects')" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10">📁 My Projects</button>
            <button onclick="switchPageFromIde('#/editor')" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10">💻 Web Editor</button>
            <button onclick="switchPageFromIde('#/web2app')" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10">🌐 Website to App</button>
            <button onclick="state.ghNavMenuOpen=false; exitGhIdeView()" class="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-white/10 text-purple-300">⚙ Change Repository</button>
          </div>` : ""}
        </div>

        ${state.ghAiLoading && ab?.status === "failed" ? `<div class="bg-rose-900/50 border-b border-rose-500/40 px-3.5 py-2 flex items-center gap-2 text-xs font-bold text-rose-200 shrink-0"><span class="spinner"></span> 🤖 Cursor AI is Auto-Fixing the build error &amp; will rebuild automatically...</div>` : ab && ab.status === "running" ? `<button onclick="switchGhIdeTab('output'); state.ghOutputSubTab='output'; render()" class="bg-purple-900/55 border-b border-purple-500/40 px-3.5 py-2 flex items-center justify-between text-xs shrink-0"><span class="flex items-center gap-2 font-bold text-purple-200"><span class="spinner"></span> <span id="buildStatusBannerText">${ab.autoHealAttempt ? `🤖 Auto-Heal #${ab.autoHealAttempt} • ` : ""}Building ${(ab.framework || "").toUpperCase()} (${ab.progress}%)...</span></span><span class="text-purple-300 underline font-bold">Output →</span></button>` : ""}

        <div class="flex-1 min-h-0 overflow-hidden flex flex-col">
          <!-- TAB 1: PROJECT FILES EXPLORER -->
          ${tab === "files" ? `<div class="flex-1 overflow-y-auto p-3.5 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <span class="font-extrabold text-base">Explorer</span>
              <div class="flex items-center gap-1.5">
                <button onclick="openCommitHistoryModal()" title="Commit History & Rollback" class="p-2 rounded-xl bg-[#1e1a3a] text-sky-300 hover:bg-white/10"><i data-lucide="history" class="w-4 h-4"></i></button>
                <label class="px-3 py-2 rounded-xl bg-emerald-600/25 border border-emerald-500/40 text-emerald-200 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 active:scale-95"><i data-lucide="archive" class="w-3.5 h-3.5"></i> ZIP<input type="file" accept=".zip" class="hidden" onchange="handleImportZip(event)" /></label>
                <label class="px-3 py-2 rounded-xl bg-violet-600/25 border border-violet-500/40 text-violet-200 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 active:scale-95"><i data-lucide="upload" class="w-3.5 h-3.5"></i> Upload<input type="file" multiple class="hidden" onchange="uploadFilesToCurrentRepo(event, '')" /></label>
                <button onclick="openGhNewFileModal('')" title="New File" class="p-2 rounded-xl bg-[#1e1a3a] hover:bg-white/10"><i data-lucide="file-plus" class="w-4 h-4"></i></button>
                <button onclick="refreshGhTree()" title="Refresh Files" class="p-2 rounded-xl bg-[#1e1a3a] hover:bg-white/10"><i data-lucide="refresh-cw" class="w-4 h-4"></i></button>
              </div>
            </div>
            <div class="bg-[#191632] border border-[#2d2854] rounded-2xl p-3.5 flex items-center justify-between gap-2">
              <div class="flex items-center gap-3 min-w-0">
                <span class="w-9 h-9 rounded-2xl bg-purple-600/30 text-purple-300 flex items-center justify-center shrink-0"><i data-lucide="github" class="w-4 h-4"></i></span>
                <div class="min-w-0">
                  <p class="font-extrabold text-sm truncate">${escapeAttr(repoName)}</p>
                  <p class="text-[11px] text-purple-300">${fwInfo.name} • ${files.length} files ${dirtyCount ? `• ${dirtyCount} unsaved` : ""}</p>
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button onclick="exportGhRepoAsZip('')" title="Export Full Repo as ZIP" class="border border-emerald-500/40 bg-emerald-600/25 text-emerald-200 px-3 py-2 rounded-xl text-xs font-bold">⬇ .ZIP</button>
                <a href="https://github.com/${escapeAttr(state.selectedGhRepo)}" target="_blank" class="border border-[#3a3469] bg-[#242047] px-3 py-2 rounded-xl text-xs font-bold">GitHub ↗</a>
              </div>
            </div>
            ${state.ghTreeLoading ? `<div class="py-12 text-center"><span class="spinner"></span></div>` : files.length === 0 ? `
              <div class="p-6 rounded-2xl border border-dashed border-[#342f61] text-center space-y-3">
                <p class="text-sm font-bold text-slate-200">No files found in "${escapeAttr(state.ghBranch)}"</p>
                <p class="text-xs text-slate-400">${escapeAttr(state.ghTreeError || "This repository is empty.")}</p>
                <div class="flex flex-wrap justify-center gap-2">
                  <label class="btn-purple px-4 py-2.5 rounded-2xl text-xs font-bold cursor-pointer">↑ Import ZIP<input type="file" accept=".zip" class="hidden" onchange="handleImportZip(event)" /></label>
                  <button onclick="openGhNewFileModal('')" class="px-4 py-2.5 rounded-2xl bg-[#242047] text-xs font-bold">+ Create File</button>
                  <button onclick="setupMissingFilesForLang('${activeFw}')" class="px-4 py-2.5 rounded-2xl bg-emerald-600/30 text-emerald-200 text-xs font-bold">⚡ Add ${fwInfo.name} Starter</button>
                </div>
              </div>` : `<div class="space-y-0.5 pb-4">${renderFolderTreeHtml(treeRoot, "", state.ghExpandedFolders, activePath, state.ghDirtyMap, state.selectedGhRepo)}</div>`}
          </div>` : ""}

          <!-- TAB 2: CODE & VISUAL XML EDITOR -->
          ${tab === "editor" ? `<div class="flex-1 flex flex-col min-h-0">
            <div class="bg-[#191632] px-2 pt-1.5 flex items-center justify-between border-b border-[#2b264e] shrink-0 gap-2">
              <div class="flex items-center gap-1 overflow-x-auto no-scrollbar">${(state.ghOpenTabs.length ? state.ghOpenTabs : [activePath].filter(Boolean)).map((tp) => {
                const isTabDirty = !!state.ghDirtyMap[draftKey(tp)];
                return `<div class="flex items-center gap-1.5 px-3 py-2 rounded-t-xl text-xs shrink-0 ${tp === activePath ? "bg-[#282a36] text-white font-bold border-t-2 border-purple-500" : "text-slate-400"}"><button data-path="${escapeAttr(tp)}" onclick="openGhIdeFile(this.dataset.path)" class="inline-flex items-center gap-1">${isTabDirty ? `<span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>` : ""}${escapeAttr(tp.split("/").pop())}</button><button data-path="${escapeAttr(tp)}" onclick="closeGhTab(this.dataset.path)" class="text-slate-500 ml-1 px-1">×</button></div>`;
              }).join("")}</div>
              ${activeIsImg ? "" : `<div class="flex items-center gap-1 pb-1 shrink-0">
                <button onclick="state.ghFindOpen=!state.ghFindOpen; render()" title="Find & Replace" class="px-2 py-1.5 rounded-lg ${state.ghFindOpen ? "bg-violet-600 text-white" : "bg-[#27234a] text-slate-200"} text-[10px] font-bold">🔍</button>
                <button onclick="cmToolbarAct('format')" title="Format Code" class="px-2 py-1.5 rounded-lg bg-[#27234a] text-[10px] font-bold text-emerald-300">✨Fmt</button>
                <button onclick="reloadGhIdeFileFromServer()" title="Reload fresh from GitHub" class="px-2 py-1.5 rounded-lg bg-[#27234a] text-[10px] font-bold text-sky-300">↻</button>
                ${isXmlLayout ? `<button onclick="state.ghEditorView=state.ghEditorView==='visual'?'code':'visual'; render()" class="px-2.5 py-1.5 rounded-lg text-[10px] font-bold ${state.ghEditorView === "visual" ? "btn-purple" : "bg-[#27234a] text-purple-300"}">${state.ghEditorView === "visual" ? "</>" : "🎨 UI"}</button>` : `<button data-path="${escapeAttr(activePath)}" onclick="showAndroidHints(window.__wevloCM, this.dataset.path)" class="px-2 py-1.5 rounded-lg bg-[#27234a] text-[10px] font-bold text-amber-300">💡</button>`}
                <button onclick="cmToolbarAct('all')" class="px-2 py-1.5 rounded-lg bg-[#27234a] text-[10px] font-bold text-slate-200">All</button>
                <button onclick="cmToolbarAct('clear')" class="px-2 py-1.5 rounded-lg bg-rose-500/20 text-[10px] font-bold text-rose-300">Clr</button>
                <button onclick="cmToolbarAct('paste')" class="px-2 py-1.5 rounded-lg bg-emerald-500/20 text-[10px] font-bold text-emerald-300">Paste</button>
                <button onclick="cmToolbarAct('copy')" class="px-2 py-1.5 rounded-lg bg-[#27234a] text-[10px] font-bold text-slate-200">Copy</button>
              </div>`}
            </div>

            ${state.ghInlineOpen && !activeIsImg ? `
            <div class="bg-[#1b1836] border-b border-violet-500/40 px-2.5 py-2 flex flex-wrap items-center gap-1.5 text-xs shrink-0">
              <input id="ghInlineInp" value="${escapeAttr(state.ghInlinePrompt || "")}" onkeydown="if(event.key==='Enter') runGhCursorInlineEdit()" placeholder="Cursor Edit: কী পরিবর্তন করবেন লিখুন..." class="bg-[#100e20] border border-violet-500/50 rounded-xl px-3 py-2 text-white flex-1 min-w-[150px]" />
              <button onclick="runGhCursorInlineEdit()" ${state.ghInlineBusy ? "disabled" : ""} class="ai-pill px-3.5 py-2 rounded-xl font-bold shrink-0">${state.ghInlineBusy ? "Editing..." : "✨ Apply"}</button>
              ${state.ghInlinePendingAccept ? `<button onclick="acceptGhInlineEdit()" class="px-3 py-2 rounded-xl bg-emerald-600 text-white font-bold">✓ Accept</button><button onclick="rejectGhInlineEdit()" class="px-3 py-2 rounded-xl bg-rose-600/80 text-white font-bold">↺ Undo</button>` : ""}
            </div>` : ""}

            ${state.ghFindOpen && !activeIsImg ? `
            <div class="cm-find-bar px-2.5 py-2 flex flex-wrap items-center gap-1.5 text-xs shrink-0">
              <input id="ghFindInput" placeholder="Find..." class="bg-[#121024] border border-[#342f61] rounded-lg px-2.5 py-1.5 text-white flex-1 min-w-[95px]" />
              <input id="ghReplaceInput" placeholder="Replace..." class="bg-[#121024] border border-[#342f61] rounded-lg px-2.5 py-1.5 text-white flex-1 min-w-[95px]" />
              <button onclick="ghFindNext()" class="px-2.5 py-1.5 rounded-lg bg-[#27234a] font-bold">Find</button>
              <button onclick="ghReplaceOne()" class="px-2.5 py-1.5 rounded-lg bg-violet-600 font-bold">Repl</button>
              <button onclick="ghReplaceAll()" class="px-2.5 py-1.5 rounded-lg bg-emerald-600/30 text-emerald-300 font-bold">All</button>
            </div>` : ""}

            ${!activePath
              ? `<div class="flex-1 flex flex-col items-center justify-center p-6 text-center text-xs text-slate-400 gap-3"><p>No file selected.</p><button onclick="switchGhIdeTab('files')" class="btn-purple px-5 py-2.5 rounded-2xl font-bold">Open Files Tab</button></div>`
              : state.ghIdeFileLoading
              ? `<div class="flex-1 flex items-center justify-center"><span class="spinner"></span></div>`
              : activeIsImg
              ? `<div class="flex-1 flex flex-col items-center justify-center p-6 bg-[#18162b] gap-3"><img src="${fileCode}" alt="${escapeAttr(activePath)}" class="max-w-[220px] max-h-[220px] rounded-2xl border border-[#322e4a] bg-white/5 p-3 object-contain" /><p class="text-xs text-slate-300 font-bold">${escapeAttr(activePath)}</p></div>`
              : state.ghEditorView === "visual" && isXmlLayout
              ? renderVisualXmlDesigner(fileCode, state.xmlSelIdx)
              : `<div id="ghCmHost" class="flex-1 min-h-0 overflow-hidden bg-[#282a36]"></div><div class="bg-[#1b1836] px-2 py-2 flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar border-t border-[#2b264e] shrink-0"><div class="flex gap-1.5"><button onclick="cmToolbarAct('undo')" class="px-3 h-10 rounded-xl bg-[#27234a] text-amber-300 text-sm font-bold shrink-0">↶</button><button onclick="cmToolbarAct('redo')" class="px-3 h-10 rounded-xl bg-[#27234a] text-amber-300 text-sm font-bold shrink-0">↷</button>${[["Tab", "TAB"], ["{ }", "{}"], ["( )", "()"], ["[ ]", "[]"], ['" "', '""'], ["< >", "<>"], [";", ";"]].map(([lbl, val]) => `<button onclick='insertGhSymbol(${JSON.stringify(val)})' class="px-3.5 h-10 rounded-xl bg-[#27234a] text-white font-mono text-xs font-bold shrink-0">${lbl}</button>`).join("")}</div><span id="ghCursorInfo" class="text-[10px] text-slate-400 px-2 shrink-0">Ln 1, Col 1</span></div>`}
          </div>` : ""}

          <!-- TAB 3 (NEW!): DOCKED CURSOR AI WORKSPACE RIGHT INSIDE GITHUB IDE -->
          ${tab === "ai" ? `<div class="flex-1 flex flex-col min-h-0 bg-[#0e0c1a]">
            <div class="bg-[#191632] px-3 py-2.5 border-b border-[#2b264e] flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="font-extrabold text-purple-200">⚡ Cursor IDE Agent</span>
                <span class="px-2 py-0.5 rounded-full bg-[#27234a] text-sky-300 font-mono truncate max-w-[130px]">📄 ${escapeAttr(activePath ? activePath.split("/").pop() : "Repo")}</span>
                <span class="px-2 py-0.5 rounded-full bg-[#27234a] text-slate-300">${files.length} files</span>
                ${ab?.status === "failed" ? `<span class="px-2 py-0.5 rounded-full bg-rose-600/30 text-rose-300 font-bold">🔴 Error Attached</span>` : ""}
              </div>
              <div class="flex items-center gap-1.5">
                <button onclick="state.ghAiAutopilot=!state.ghAiAutopilot; render()" class="px-2.5 py-1 rounded-xl font-bold border ${state.ghAiAutopilot ? "bg-emerald-600/25 border-emerald-500/40 text-emerald-300" : "bg-[#27234a] border-[#3a3469] text-slate-300"}">${state.ghAiAutopilot ? "🤖 Auto-Push: ON" : "Manual"}</button>
                <button onclick="state.ghAiChatMsgs=[]; render()" class="px-2.5 py-1 rounded-xl bg-[#27234a] text-slate-300 font-bold">Clear</button>
              </div>
            </div>

            <div id="ghDockedAiScroll" class="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
              ${state.ghAiChatMsgs.length === 0 ? `
                <div class="max-w-xl mx-auto p-4 rounded-3xl bg-[#191632] border border-[#2d2854] space-y-3">
                  <p class="font-extrabold text-sm text-purple-200">🤖 আমি আপনার পুরো রিপোজিটরি (${escapeAttr(repoName)}) দেখতে পাচ্ছি!</p>
                  <p class="text-[11px] text-slate-300 leading-relaxed">আপনি যা বদলাতে বা যোগ করতে চান লিখুন — Cursor AI নিজেই কোড এডিট করে সরাসরি GitHub-এ পুশ করে দেবে।</p>
                  <div class="flex flex-wrap gap-1.5">
                    ${ab?.status === "failed" ? `<button onclick="autoFixFailedBuildAndRebuild(false, 1)" class="ai-pill px-3.5 py-2 rounded-xl font-bold">🛠 Fix Build Error &amp; Rebuild</button>` : ""}
                    <button onclick="runGhDockedAiChat('Update workflow YAML to Node 24 actions (checkout@v6, setup-java@v5, setup-gradle@v6 with cache-disabled: true, upload-artifact@v6) and check Gradle config for errors.', true, 0)" class="px-3 py-2 rounded-xl bg-[#27234a] text-emerald-300 font-bold">⚡ Fix Node 24 Workflow &amp; Build</button>
                    <button onclick="runGhDockedAiChat('Improve the main UI screen to look modern Material 3 with clean colors and interactive cards.', false, 0)" class="px-3 py-2 rounded-xl bg-[#27234a] text-purple-200 font-bold">🎨 Redesign App UI</button>
                  </div>
                </div>` : state.ghAiChatMsgs.map((m, idx) => `
                <div class="max-w-3xl mx-auto flex flex-col ${m.role === "user" ? "items-end" : "items-start"} gap-1.5">
                  <div class="max-w-[92%] rounded-3xl px-4 py-2.5 leading-relaxed ${m.role === "user" ? "btn-purple text-white rounded-br-md" : m.isError ? "bg-rose-500/15 border border-rose-500/40 text-rose-200" : "bg-[#191632] border border-[#2d2854] text-slate-100 rounded-bl-md"}">
                    <div id="ghAiLiveMsg_${idx}" class="whitespace-pre-wrap break-words">${m.role === "user" ? escapeAttr(m.text) : formatAiMarkdownSafe(m.displayText || "Thinking...")}</div>
                    ${m.streaming ? `<div id="ghAiLiveFile_${idx}" class="${m.streamingFile ? "" : "hidden"} mt-2 px-2.5 py-1 rounded-xl bg-violet-600/25 text-purple-200 font-mono text-[10px] font-bold animate-pulse">${m.streamingFile ? `⚡ Updating ${escapeAttr(m.streamingFile)}...` : ""}</div>` : ""}
                    ${m.autoPushed ? `<div class="mt-1.5 text-[10px] text-emerald-300 font-bold">✓ Automatically pushed to GitHub!</div>` : ""}
                  </div>
                  ${(m.files || []).length && !m.streaming ? `
                    <div class="w-full max-w-[95%] bg-[#17142e] border border-violet-500/40 rounded-2xl p-3 space-y-2">
                      <div class="flex items-center justify-between">
                        <b class="text-purple-200">Changed Files (${m.files.length})</b>
                        <div class="flex gap-1.5">
                          <button onclick="pushGhAiMsgFiles(${idx}, false)" class="px-3 py-1 rounded-xl bg-[#27234a] text-purple-200 font-bold text-[11px]">⚡ Push</button>
                          <button onclick="pushGhAiMsgFiles(${idx}, true)" class="btn-purple px-3 py-1 rounded-xl font-bold text-[11px]">🚀 Push &amp; Build APK</button>
                        </div>
                      </div>
                      ${m.files.map((f) => `<div class="px-3 py-1.5 rounded-xl bg-[#100e20] flex items-center justify-between gap-2 font-mono text-[10.5px]"><button data-path="${escapeAttr(f.path)}" onclick="openGhIdeFile(this.dataset.path)" class="text-sky-300 truncate text-left hover:underline">${escapeAttr(f.path)}</button><span class="text-emerald-300 shrink-0">+${f.lines}</span></div>`).join("")}
                    </div>` : ""}
                </div>`).join("")}
            </div>

            <div class="bg-[#17142e] border-t border-[#2b264e] p-2.5 flex items-end gap-2 shrink-0">
              <textarea id="ghDockedAiInput" rows="1" onkeydown="if(event.key==='Enter' && !event.shiftKey){event.preventDefault(); runGhDockedAiChat();}" oninput="this.style.height='auto'; this.style.height=Math.min(this.scrollHeight, 100)+'px';" placeholder="Cursor AI-কে বলুন কোডে কী বদলাতে হবে বা কী বানাতে হবে..." class="flex-1 bg-[#100e20] border border-[#342f61] rounded-2xl px-3.5 py-2.5 text-xs text-white resize-none"></textarea>
              ${state.ghAiLoading
                ? `<button onclick="stopGhDockedAi()" class="bg-rose-600 text-white p-3 rounded-2xl shrink-0"><i data-lucide="square" class="w-4 h-4 fill-current"></i></button>`
                : `<button onclick="runGhDockedAiChat(null, false, 0)" class="ai-pill px-4 py-2.5 rounded-2xl font-bold text-xs shrink-0">✨ Send</button>`}
            </div>
          </div>` : ""}

          <!-- TAB 4: MOBILE BUILD & KEYSTORE HUB -->
          ${tab === "build" ? `<div class="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4">
            <div class="bg-[#191632] border border-[#2c2754] rounded-3xl p-4 space-y-3.5 text-xs">
              <div class="flex items-center justify-between gap-2">
                <div><p class="font-extrabold text-sm text-purple-200">📱 App Identity &amp; Version</p><p class="text-[10px] text-slate-400">Same Package ID + Higher VersionCode = Update</p></div>
                <button onclick="loadRepoAppConfig(false)" class="px-3 py-2 rounded-xl bg-[#242047] text-sky-300 font-bold shrink-0">🔄 Load</button>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div><label class="text-[11px] font-bold text-slate-300">App Name</label><input value="${escapeAttr(appCfg.appName)}" oninput="updateRepoAppConfigField('appName', this.value)" placeholder="My App" class="studio-input w-full mt-1 bg-[#121024] border border-[#342f61] rounded-2xl px-3.5 py-2.5 text-white font-semibold" /></div>
                <div><label class="text-[11px] font-bold text-slate-300">Package Name (Unique ID)</label><input value="${escapeAttr(appCfg.packageName)}" oninput="updateRepoAppConfigField('packageName', this.value)" placeholder="com.mycompany.myapp" class="studio-input w-full mt-1 bg-[#121024] border border-[#342f61] rounded-2xl px-3.5 py-2.5 text-white font-mono" /></div>
                <div class="grid grid-cols-2 gap-2 sm:col-span-2">
                  <div><label class="text-[11px] font-bold text-slate-300">Version Name</label><input value="${escapeAttr(appCfg.versionName)}" oninput="updateRepoAppConfigField('versionName', this.value)" placeholder="1.0.0" class="studio-input w-full mt-1 bg-[#121024] border border-[#342f61] rounded-2xl px-3.5 py-2.5 text-white font-mono" /></div>
                  <div><label class="text-[11px] font-bold text-slate-300">Version Code</label><input type="number" min="1" value="${escapeAttr(appCfg.versionCode)}" oninput="updateRepoAppConfigField('versionCode', this.value)" placeholder="1" class="studio-input w-full mt-1 bg-[#121024] border border-[#342f61] rounded-2xl px-3.5 py-2.5 text-white font-mono" /></div>
                </div>
              </div>
              <label class="flex items-center justify-between p-3 rounded-2xl bg-[#121024] border border-[#342f61] cursor-pointer">
                <div><b class="text-amber-300">Mandatory / Force Update</b><p class="text-[10px] text-slate-400">Hides "Later" button in app update dialog</p></div>
                <input type="checkbox" ${appCfg.forceUpdate ? "checked" : ""} onchange="updateRepoAppConfigField('forceUpdate', this.checked)" class="accent-amber-500 w-5 h-5" />
              </label>
              <button onclick="applyRepoAppConfig(false)" class="w-full py-3 rounded-2xl bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 font-bold hover:bg-emerald-600/40">✅ Apply &amp; Push Config to GitHub</button>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <button onclick="openIconStudioModal()" class="p-4 rounded-3xl bg-[#191632] border border-violet-500/40 text-left space-y-1 active:scale-[0.98] transition">
                <p class="font-extrabold text-sm text-purple-200">🎨 App Icon &amp; Splash Studio</p>
                <p class="text-[10px] text-slate-400">Upload 1 PNG → Auto-generate mipmap-* icons</p>
              </button>
              <button onclick="openPermsAdmobModal()" class="p-4 rounded-3xl bg-[#191632] border border-amber-500/40 text-left space-y-1 active:scale-[0.98] transition">
                <p class="font-extrabold text-sm text-amber-200">🛡 Permissions &amp; AdMob</p>
                <p class="text-[10px] text-slate-400">1-click Camera, GPS, Notify &amp; AdMob ID</p>
              </button>
            </div>

            <div class="bg-[#191632] border border-emerald-500/40 rounded-3xl p-4 space-y-3 text-xs">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <p class="font-extrabold text-sm text-emerald-300">🔐 Permanent App Keystore (.jks)</p>
                  <p class="text-[10px] text-slate-400">ফোন থেকে আগের অ্যাপ ডিলিট না করে আপডেট দিতে এটি সংরক্ষিত থাকে।</p>
                </div>
                <span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 ${hasSavedRepoKeystore ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"}">${hasSavedRepoKeystore ? "✓ SAVED" : "AUTO"}</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button onclick="downloadRepoKeystoreFile()" class="py-3 px-3 rounded-2xl bg-emerald-600/25 border border-emerald-500/40 text-emerald-200 font-bold active:scale-[0.98]">📥 Download Keystore (.jks)</button>
                <label class="py-3 px-3 rounded-2xl bg-[#242047] border border-[#3a3469] text-purple-200 font-bold text-center cursor-pointer active:scale-[0.98]">📤 Import Old Keystore (.jks)<input type="file" accept=".jks,.keystore" class="hidden" onchange="importRepoKeystoreFile(event)" /></label>
              </div>
            </div>

            <div class="bg-[#191632] border border-[#2c2754] rounded-3xl p-4 space-y-3 text-xs">
              <div><label class="font-bold text-slate-300">Project Language / Framework</label><select onchange="state.ghManualFw=this.value; render()" class="studio-input w-full mt-1.5 bg-[#121024] border border-[#342f61] rounded-2xl px-4 py-3 text-sm font-bold">${APP_FRAMEWORKS.map((fw) => `<option value="${fw.id}" ${activeFw === fw.id ? "selected" : ""}>${fw.badge} — ${fw.desc}</option>`).join("")}</select></div>
              ${issues.length ? `<button onclick="setupMissingFilesForLang('${activeFw}')" class="w-full py-3 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-200 font-bold">⚡ Auto-Setup Missing ${fwInfo.name} Files (${issues.length})</button>` : ""}
              <div class="grid grid-cols-3 gap-2"><button onclick="startPersistentIdeBuild(0)" class="btn-purple py-3 rounded-2xl font-bold">▶ Run</button><button onclick="startPersistentIdeBuild(0)" class="bg-[#231f42] border border-[#322d5c] py-3 rounded-2xl font-bold">🔨 Build</button><button onclick="state.activeBuild=null; localStorage.removeItem('wevlo_active_build'); render()" class="bg-[#231f42] border border-[#322d5c] py-3 rounded-2xl font-bold">🗑 Clean</button></div>
              <div><label class="font-bold text-slate-300">Build Task</label><button onclick="state.ghTaskPickerOpen=true; render()" class="studio-input w-full mt-1.5 bg-[#121024] border border-[#342f61] rounded-2xl px-4 py-3 text-sm font-semibold flex items-center justify-between"><span>🔨 ${escapeAttr(state.ghGradleTask)}</span><i data-lucide="chevron-down" class="w-4 h-4"></i></button><p class="text-[11px] text-slate-400 mt-1.5">${curTaskDesc}</p></div>
            </div>

            <div class="bg-[#191632] border border-[#2c2754] rounded-3xl px-4 divide-y divide-[#2b264e] text-xs">
              <label class="flex items-center justify-between py-3.5 cursor-pointer gap-3">
                <div><b class="text-purple-200">🤖 Cursor Auto-Heal Failed Builds</b><p class="text-[10px] text-slate-400">Any error? AI fixes code &amp; rebuilds automatically (up to 3x)</p></div>
                <input type="checkbox" ${state.ghAutoHealBuild ? "checked" : ""} onchange="state.ghAutoHealBuild=this.checked; localStorage.setItem('wevlo_gh_autoheal', this.checked?'1':'0')" class="accent-violet-500 w-5 h-5 shrink-0" />
              </label>
              <label class="flex items-center justify-between py-3.5 cursor-pointer gap-3">
                <div><b>Auto-increment Version Code (+1)</b><p class="text-[10px] text-slate-400">Next APK installs over old app seamlessly</p></div>
                <input type="checkbox" ${state.ghAutoBumpVersion ? "checked" : ""} onchange="state.ghAutoBumpVersion=this.checked" class="accent-emerald-500 w-5 h-5 shrink-0" />
              </label>
              <label class="flex items-center justify-between py-3.5 cursor-pointer gap-3">
                <div><b>Overwrite wevlo-build.yml on build</b><p class="text-[10px] text-slate-400">Keep OFF to preserve custom workflow edits</p></div>
                <input type="checkbox" ${state.ghAutoSyncYaml ? "checked" : ""} onchange="state.ghAutoSyncYaml=this.checked" class="accent-purple-600 w-5 h-5 shrink-0" />
              </label>
            </div>

            <button onclick="resetRepairWorkflowYaml()" class="w-full py-3 rounded-2xl bg-[#231f42] border border-[#322d5c] text-purple-200 text-xs font-bold">🔧 Update Workflow to Node 24 + Fixed Keystore</button>
            <button onclick="startPersistentIdeBuild(0)" class="w-full btn-purple py-4 rounded-2xl text-sm font-extrabold">🚀 Start ${fwInfo.badge} Build ${dirtyCount ? `(Push ${dirtyCount} Edited File${dirtyCount > 1 ? "s" : ""})` : ""}</button>
            <button onclick="enableCloudReleaseSigning()" class="w-full py-3.5 rounded-2xl border border-purple-500/40 bg-purple-900/20 text-purple-200 text-xs font-bold">${localStorage.getItem("wevlo_cloud_signed_" + state.selectedGhRepo) ? "✓ Cloud Keystore Signing Active" : "🔐 Setup Play Store Cloud Signing"}</button>
          </div>` : ""}

          <!-- TAB 5: OUTPUT / EXACT FAILED STEP LOG / TERMINAL / LOGCAT / PROBLEMS -->
          ${tab === "output" ? `<div class="flex-1 flex flex-col min-h-0">
            <div class="bg-[#191632] px-3 flex items-center gap-3 overflow-x-auto no-scrollbar border-b border-[#2b264e] text-xs font-bold shrink-0">
              <button onclick="state.ghOutputSubTab='terminal'; render()" class="py-3 shrink-0 ${state.ghOutputSubTab === "terminal" ? "text-white border-b-2 border-purple-500" : "text-slate-400"}">&gt;_ Terminal</button>
              <button onclick="state.ghOutputSubTab='output'; render()" class="py-3 shrink-0 ${state.ghOutputSubTab === "output" ? "text-white border-b-2 border-purple-500" : "text-slate-400"}">≡ Build Output &amp; Logs</button>
              <button onclick="state.ghOutputSubTab='logcat'; render()" class="py-3 shrink-0 ${state.ghOutputSubTab === "logcat" ? "text-white border-b-2 border-purple-500" : "text-slate-400"}">📱 Logcat</button>
              <button onclick="state.ghOutputSubTab='problems'; render()" class="py-3 shrink-0 ${state.ghOutputSubTab === "problems" ? "text-white border-b-2 border-purple-500" : "text-slate-400"}">ⓘ Problems (${issues.length})</button>
            </div>
            ${state.ghOutputSubTab === "terminal" ? `<div class="flex-1 flex flex-col min-h-0 p-3 font-mono text-xs"><div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-2 shrink-0">${["gradle check", "ls", "build", "clear", "help"].map((c) => `<button onclick="execTerminalInput('${c}')" class="px-3 py-1.5 rounded-xl bg-[#231f42] text-purple-300 shrink-0">${c}</button>`).join("")}</div><div class="flex-1 overflow-y-auto space-y-1 text-slate-200 bg-[#0d0c18] p-3 rounded-2xl border border-[#252142]">${state.ghTerminalLines.map((l) => `<div class="whitespace-pre-wrap">${l.replace(/</g, "&lt;")}</div>`).join("")}</div><div class="mt-2 flex gap-2 shrink-0"><input id="ghTermInput" onkeydown="if(event.key==='Enter') execTerminalInput()" placeholder="Type command..." class="flex-1 bg-[#1b1836] border border-[#342f61] rounded-2xl px-3.5 py-2.5 text-xs text-white" /><button onclick="execTerminalInput()" class="btn-purple px-5 rounded-2xl font-bold">Run</button></div></div>` : ""}
            ${state.ghOutputSubTab === "output" ? `<div class="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">${!ab ? `<div class="space-y-3"><p class="text-slate-400 font-mono">$ Ready — press Start Build or fetch last GitHub Actions log.</p><button onclick="fetchLatestBuildLogsNow()" class="px-4 py-2.5 rounded-xl bg-[#27234a] font-bold text-sky-300">↻ Fetch Last GitHub Run Logs</button></div>` : `<div class="bg-[#191632] border border-[#2f2a57] rounded-3xl p-4 space-y-3.5">
              <div class="flex flex-wrap justify-between items-center gap-2">
                <span class="font-extrabold text-sm">${ab.status === "running" ? "⏳ Building..." : ab.status === "success" ? "✓ Build Succeeded" : "✖ Build Failed"}</span>
                <div class="flex gap-1.5 flex-wrap">
                  <button onclick="fetchLatestBuildLogsNow()" title="Fetch Full GitHub Logs" class="bg-[#27234a] px-3 py-1.5 rounded-xl font-bold text-sky-300">↻ Logs</button>
                  ${ab.status === "success" ? `<button onclick="refreshBuildOutputs()" title="Check APK Download" class="bg-[#27234a] px-3 py-1.5 rounded-xl font-bold text-emerald-300">↻ APK</button>` : ""}
                  <button onclick="copyRawBuildLog()" class="bg-[#27234a] px-3 py-1.5 rounded-xl font-bold text-slate-200">Copy</button>
                  <button onclick="downloadBuildReportTxt()" class="bg-[#27234a] px-3 py-1.5 rounded-xl font-bold text-purple-300">⬇ .txt</button>
                </div>
              </div>
              <div class="w-full h-2.5 bg-[#121024] rounded-full overflow-hidden"><div class="h-full bg-purple-600 transition-all" style="width:${ab.progress}%"></div></div>
              ${ab.errorSummary || ab.status === "failed" ? `<div class="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-300 font-bold flex flex-col gap-2.5"><span>${escapeAttr(ab.errorSummary || "Build failed — see exact failed step log below.")}</span><div class="flex flex-wrap gap-2"><button onclick="autoFixFailedBuildAndRebuild(false, 1)" class="ai-pill py-2.5 px-4 rounded-xl text-xs font-extrabold">🤖 Cursor Auto-Fix &amp; Rebuild APK</button><button onclick="switchGhIdeTab('ai')" class="px-3.5 py-2.5 rounded-xl bg-[#27234a] text-purple-200 text-xs font-bold">💬 Discuss in AI Tab</button></div></div>` : ""}
              ${ab.apkUrl ? `<div class="flex gap-2"><button data-api="${escapeAttr(ab.apkApiUrl)}" data-name="${escapeAttr(ab.apkName)}" data-url="${escapeAttr(ab.apkUrl)}" onclick="downloadBuiltApkAsset(this.dataset.api, this.dataset.name, this.dataset.url)" class="flex-1 btn-purple py-3.5 rounded-2xl font-extrabold text-sm">⬇ Download ${escapeAttr(ab.apkName)} (${escapeAttr(ab.apkSize)})</button><button onclick="shareIdeApkQr()" class="px-4 py-3.5 rounded-2xl bg-[#27234a] text-purple-200 font-bold shrink-0">QR</button></div>` : ""}
              ${ab.artifactApiUrl ? `<button data-api="${escapeAttr(ab.artifactApiUrl)}" data-name="${escapeAttr(ab.artifactName)}" data-url="${escapeAttr(ab.runUrl || "")}" onclick="downloadArtifactApk(this.dataset.api, this.dataset.name, this.dataset.url)" class="w-full py-3 rounded-2xl font-bold bg-emerald-600 text-white">⬇ Download APK from Artifact (${escapeAttr(ab.artifactName)} • ${escapeAttr(ab.artifactSize)})</button>` : ""}
              ${ab.status === "success" && !ab.apkUrl && !ab.artifactApiUrl ? `<div class="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-200 space-y-2"><p class="font-bold">Build succeeded, but no APK Release or Artifact was found.</p><div class="flex flex-wrap gap-2"><button onclick="refreshBuildOutputs()" class="px-3.5 py-2 rounded-xl bg-[#27234a] font-bold text-sky-300">🔄 Refresh</button><button onclick="repairWorkflowAndRebuild()" class="btn-purple px-3.5 py-2 rounded-xl font-bold">🔧 Update wevlo-build.yml &amp; Rebuild</button></div></div>` : ""}

              ${(ab.compilerErrors || []).length ? `<div class="space-y-1.5 pt-2 border-t border-[#2b264e]"><p class="font-bold text-rose-300">Exact GitHub Errors &amp; Annotations (Tap to Jump):</p>${ab.compilerErrors.map((e) => `<button data-file="${escapeAttr(e.file)}" data-line="${e.line}" onclick="jumpToProblemLine(this.dataset.file, Number(this.dataset.line))" class="w-full text-left p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 font-mono text-[11px]"><b>${escapeAttr(e.file)}:${e.line}</b> — ${escapeAttr(e.message)}</button>`).join("")}</div>` : ""}

              ${ab.rawLogText ? `
              <div class="pt-2 border-t border-[#2b264e] space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-extrabold text-sky-300">📜 Failed Step Console Log</span>
                  <button onclick="state.ghLogErrorsOnly=!state.ghLogErrorsOnly; render()" class="px-2.5 py-1 rounded-lg text-[10px] font-bold ${state.ghLogErrorsOnly ? "bg-rose-600 text-white" : "bg-[#27234a] text-slate-200"}">${state.ghLogErrorsOnly ? "Showing Errors Only" : "Filter Errors Only"}</button>
                </div>
                <pre class="bg-[#0a0914] border border-[#2c2754] rounded-2xl p-3 font-mono text-[10.5px] leading-relaxed text-slate-200 max-h-72 overflow-auto whitespace-pre-wrap break-words">${escapeAttr(displayedLogText)}</pre>
              </div>` : ""}

              ${(ab.steps || []).length ? `<div class="space-y-1.5 pt-2 border-t border-[#2b264e]"><p class="font-bold text-slate-300 mb-1">GitHub Workflow Steps:</p>${ab.steps.map((s) => `<div class="flex justify-between font-mono text-[11px] py-0.5"><span class="truncate pr-2">${escapeAttr(s.name)}</span><span class="shrink-0 font-bold ${s.conclusion === "failure" ? "text-rose-400" : s.conclusion === "success" ? "text-emerald-400" : "text-amber-300"}">${escapeAttr(s.conclusion || s.status)}</span></div>`).join("")}</div>` : ""}
              ${ab.runUrl ? `<a href="${escapeAttr(ab.runUrl)}" target="_blank" class="inline-block text-purple-400 underline font-bold">Open on GitHub.com ↗</a>` : ""}
            </div>`}</div>` : ""}
            ${state.ghOutputSubTab === "logcat" ? `<div class="flex-1 flex flex-col min-h-0 p-3 space-y-2 text-xs"><div class="flex justify-between items-center"><span class="font-bold text-slate-400">Live Logcat</span><div class="flex gap-2"><button onclick="exportLogcatTxt()" class="px-3 py-1.5 rounded-xl bg-[#231f42] font-bold">Export .txt</button><button onclick="state.ghLogcat=[]; localStorage.removeItem('wevlo_logcat'); render()" class="px-3 py-1.5 rounded-xl bg-[#231f42] text-rose-400 font-bold">Clear</button></div></div><div class="flex-1 overflow-y-auto bg-[#0d0c18] border border-[#252142] rounded-2xl p-3 font-mono text-[11px] space-y-1">${state.ghLogcat.length === 0 ? `<p class="text-slate-500">No events yet.</p>` : state.ghLogcat.map((l) => `<div class="${l.level === "E" ? "text-rose-400" : l.level === "W" ? "text-amber-300" : "text-emerald-300"}">[${escapeAttr(l.time)}] ${escapeAttr(l.level)}/${escapeAttr(l.tag)}: ${escapeAttr(l.msg)}</div>`).join("")}</div></div>` : ""}
            ${state.ghOutputSubTab === "problems" ? `<div class="flex-1 overflow-y-auto p-4 space-y-2.5 text-xs">${issues.length === 0 ? `<p class="text-emerald-400 font-bold">✓ No problems found for ${fwInfo.name}.</p>` : `<div class="flex flex-wrap justify-end gap-2"><button onclick="autoFixFailedBuildAndRebuild(false, 1)" class="ai-pill px-4 py-2 rounded-xl font-bold">🤖 Auto-Fix &amp; Rebuild</button><button onclick="switchGhIdeTab('ai')" class="px-3.5 py-2 rounded-xl bg-[#27234a] text-purple-200 font-bold">✨ Open AI Tab</button></div>` + issues.map((p, idx) => `<div class="p-3.5 rounded-2xl border ${p.severity === "error" ? "bg-rose-500/10 border-rose-500/40" : "bg-amber-500/10 border-amber-500/40"} space-y-2"><div class="flex justify-between items-center"><b class="text-rose-300">${escapeAttr(p.file)}:${p.line || 1}</b><span class="uppercase text-[10px] font-extrabold">${escapeAttr(p.severity)}</span></div><p class="text-slate-200">${escapeAttr(p.message)}</p><div class="flex gap-2">${p.fixPath ? `<button onclick="autoFixProblem(${idx})" class="btn-purple px-4 py-2 rounded-xl text-[11px] font-bold">⚡ Auto-Fix</button>` : `<button data-file="${escapeAttr(p.file)}" data-line="${p.line || 1}" onclick="jumpToProblemLine(this.dataset.file, Number(this.dataset.line))" class="bg-[#27234a] px-4 py-2 rounded-xl text-[11px] font-bold text-purple-200">Go to Line →</button>`}</div></div>`).join("")}</div>` : ""}
          </div>` : ""}
        </div>

        <!-- 5-Tab Bottom IDE Bar (Files, Editor, ✨ AI, Build, Output) -->
        <div class="bg-[#17142e] border-t border-[#2b264e] px-1.5 py-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] grid grid-cols-5 gap-1 text-[10.5px] font-bold shrink-0">
          ${[["files", "folder", "Files"], ["editor", "code-2", "Editor"], ["ai", "sparkles", "AI"], ["build", "rocket", "Build"], ["output", "terminal", "Output"]].map(([id, ic, lbl]) => `<button onclick="switchGhIdeTab('${id}')" class="relative py-2 rounded-2xl flex flex-col items-center gap-0.5 transition ${tab === id ? (id === "ai" ? "ai-pill text-white" : "text-purple-300 bg-purple-600/20") : "text-slate-400"}"><i data-lucide="${ic}" class="w-4 h-4"></i>${id === "editor" ? `<span id="editorTabDot" class="${dirtyCount > 0 || state.ghIdeDirty ? "" : "hidden"} absolute top-1.5 right-[28%] w-2 h-2 rounded-full bg-amber-400"></span>` : ""}<span>${lbl}</span></button>`).join("")}
        </div>

        ${renderSmartImportModalHtml()}

        ${state.ghBranchModalOpen ? `<div onclick="if(event.target===this){state.ghBranchModalOpen=false; render()}" class="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-3"><div class="bg-[#1b1833] border border-[#342f61] w-full sm:max-w-md max-h-[82vh] overflow-y-auto rounded-t-[30px] sm:rounded-[26px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-3.5 animate-slide-up text-xs"><div class="w-10 h-1 bg-slate-600 rounded-full mx-auto sm:hidden"></div><div class="flex justify-between items-center"><h3 class="font-extrabold text-base">⎇ Switch or Create Branch</h3><button onclick="state.ghBranchModalOpen=false; render()" class="p-2 rounded-full bg-[#2a254d]"><i data-lucide="x" class="w-4 h-4"></i></button></div><div class="flex gap-2"><input id="ghNewBranchInp" placeholder="feature/new-ui" class="studio-input flex-1 bg-[#121024] border border-[#3b3569] rounded-2xl px-3.5 py-2 text-white" /><button onclick="createNewGhBranch()" class="btn-purple px-4 rounded-2xl font-bold">+ Create</button></div><div class="space-y-1.5">${(state.ghRepoBranches || []).map((b) => `<button data-br="${escapeAttr(b.name)}" onclick="switchGhBranch(this.dataset.br)" class="w-full text-left p-3 rounded-2xl flex justify-between items-center font-bold ${b.name === state.ghBranch ? "bg-violet-600/30 border border-violet-500 text-white" : "bg-[#121024] border border-[#2c2754] text-slate-200"}"><span>⎇ ${escapeAttr(b.name)}</span>${b.name === state.ghBranch ? `<span class="text-[10px] text-emerald-300">ACTIVE</span>` : ""}</button>`).join("")}</div></div></div>` : ""}

        ${state.ghCommitsModalOpen ? `<div onclick="if(event.target===this){state.ghCommitsModalOpen=false; render()}" class="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-3"><div class="bg-[#1b1833] border border-[#342f61] w-full sm:max-w-lg max-h-[85vh] overflow-y-auto rounded-t-[30px] sm:rounded-[26px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-3 animate-slide-up text-xs"><div class="w-10 h-1 bg-slate-600 rounded-full mx-auto sm:hidden"></div><div class="flex justify-between items-center"><h3 class="font-extrabold text-base">⏱ Commit History &amp; Rollback</h3><button onclick="state.ghCommitsModalOpen=false; render()" class="p-2 rounded-full bg-[#2a254d]"><i data-lucide="x" class="w-4 h-4"></i></button></div>${state.ghCommitsLoading ? `<div class="py-8 text-center"><span class="spinner"></span></div>` : state.ghCommitDetail ? `<div class="space-y-2.5"><button onclick="state.ghCommitDetail=null; render()" class="px-3 py-1.5 rounded-xl bg-[#27234a] font-bold">← All Commits</button><p class="font-bold text-purple-200">${escapeAttr(state.ghCommitDetail.commit?.message || "")}</p><div class="space-y-1.5">${(state.ghCommitDetail.files || []).map((f) => `<div class="p-3 rounded-2xl bg-[#121024] border border-[#2c2754] flex items-center justify-between gap-2"><span class="font-mono truncate">${escapeAttr(f.filename)}</span><button data-sha="${escapeAttr(state.ghCommitDetail.sha)}" data-path="${escapeAttr(f.filename)}" onclick="restoreFileFromCommit(this.dataset.sha, this.dataset.path)" class="btn-purple px-3 py-1.5 rounded-xl font-bold shrink-0">↺ Restore</button></div>`).join("")}</div></div>` : `<div class="space-y-2">${(state.ghCommitsList || []).map((c) => `<button data-sha="${escapeAttr(c.sha)}" onclick="inspectGhCommit(this.dataset.sha)" class="w-full text-left p-3 rounded-2xl bg-[#121024] border border-[#2c2754] hover:border-violet-500 space-y-1"><div class="flex justify-between"><b class="text-purple-300 font-mono">${escapeAttr(c.sha.slice(0, 7))}</b><span class="text-[10px] text-slate-400">${escapeAttr((c.commit?.author?.date || "").slice(0, 10))}</span></div><p class="font-semibold text-white truncate">${escapeAttr(c.commit?.message || "")}</p></button>`).join("")}</div>`}</div></div>` : ""}

        ${state.ghIconModalOpen ? `<div onclick="if(event.target===this){state.ghIconModalOpen=false; render()}" class="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-3"><div class="bg-[#1b1833] border border-[#342f61] w-full sm:max-w-md max-h-[88vh] overflow-y-auto rounded-t-[30px] sm:rounded-[26px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-3.5 animate-slide-up text-xs"><div class="w-10 h-1 bg-slate-600 rounded-full mx-auto sm:hidden"></div><div class="flex justify-between items-center"><h3 class="font-extrabold text-base">🎨 App Icon &amp; Splash Studio</h3><button onclick="state.ghIconModalOpen=false; render()" class="p-2 rounded-full bg-[#2a254d]"><i data-lucide="x" class="w-4 h-4"></i></button></div><p class="text-slate-300">১টি PNG/JPG লোগো সিলেক্ট করুন — সব <code>mipmap-*</code> সাইজের <code>ic_launcher.png</code> ও Splash তৈরি হয়ে GitHub-এ পুশ হবে।</p><label class="block w-full py-3.5 px-4 rounded-2xl border-2 border-dashed border-violet-500/50 text-center font-bold cursor-pointer bg-[#121024]">${state.iconStudioCfg?.previewUrl ? `<img src="${state.iconStudioCfg.previewUrl}" class="w-20 h-20 mx-auto rounded-2xl object-cover mb-2" style="background:${escapeAttr(state.iconStudioCfg.bgColor || "#ffffff")};padding:${Number(state.iconStudioCfg.paddingPct || 0)}px"/><span>Change Logo Image</span>` : "📷 Tap to Choose Logo (PNG/JPG)"}<input type="file" accept="image/*" class="hidden" onchange="onIconStudioFilePicked(event)" /></label><div class="grid grid-cols-2 gap-2.5"><div><label class="font-bold text-slate-300">Background Color</label><input type="color" value="${escapeAttr(state.iconStudioCfg?.bgColor || "#ffffff")}" onchange="state.iconStudioCfg.bgColor=this.value; render()" class="w-full h-11 mt-1 rounded-xl bg-[#121024] border border-[#342f61] p-1" /></div><div><label class="font-bold text-slate-300">Padding (${state.iconStudioCfg?.paddingPct ?? 8}%)</label><input type="range" min="0" max="25" value="${state.iconStudioCfg?.paddingPct ?? 8}" oninput="state.iconStudioCfg.paddingPct=this.value; render()" class="w-full mt-3 accent-violet-500" /></div></div><label class="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" ${state.iconStudioCfg?.includeSplash !== false ? "checked" : ""} onchange="state.iconStudioCfg.includeSplash=this.checked" class="accent-violet-500 w-4 h-4" /><span>Also generate Splash Logo &amp; XML</span></label><button onclick="uploadGeneratedIconPack()" class="w-full btn-purple py-3.5 rounded-2xl font-extrabold text-sm">🚀 Generate &amp; Push to GitHub</button></div></div>` : ""}

        ${state.ghPermsModalOpen ? `<div onclick="if(event.target===this){state.ghPermsModalOpen=false; render()}" class="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-3"><div class="bg-[#1b1833] border border-[#342f61] w-full sm:max-w-md max-h-[85vh] overflow-y-auto rounded-t-[30px] sm:rounded-[26px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-3 animate-slide-up text-xs"><div class="w-10 h-1 bg-slate-600 rounded-full mx-auto sm:hidden"></div><div class="flex justify-between items-center"><h3 class="font-extrabold text-base">🛡 Permissions &amp; AdMob</h3><button onclick="state.ghPermsModalOpen=false; render()" class="p-2 rounded-full bg-[#2a254d]"><i data-lucide="x" class="w-4 h-4"></i></button></div><div class="space-y-1.5">${ANDROID_PERMISSIONS.map((p) => `<label class="flex items-center justify-between p-3 rounded-2xl bg-[#121024] border border-[#2c2754] cursor-pointer"><div><b>${p.label}</b><p class="text-[10px] text-slate-400">${p.desc}</p></div><input type="checkbox" ${state.ghPermsSelection?.[p.id] ? "checked" : ""} onchange="state.ghPermsSelection['${p.id}']=this.checked" class="accent-violet-500 w-4 h-4" /></label>`).join("")}</div><div><label class="font-bold text-slate-300">Google AdMob App ID (Optional)</label><input id="ghAdmobIdInp" placeholder="ca-app-pub-3940256099942544~3347511713" class="studio-input w-full mt-1 bg-[#121024] border border-[#3b3569] rounded-2xl px-3.5 py-2 text-white font-mono" /></div><button onclick="applyPermsAndAdmobToRepo()" class="w-full btn-purple py-3.5 rounded-2xl font-bold">✅ Apply to Manifest &amp; Gradle</button></div></div>` : ""}

        ${state.ghWizardOpen ? `<div class="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-3"><div class="bg-[#1b1833] border border-[#342f61] w-full sm:max-w-md rounded-t-[30px] sm:rounded-[26px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-3.5 animate-slide-up text-xs"><div class="w-10 h-1 bg-slate-600 rounded-full mx-auto sm:hidden"></div><div class="flex justify-between items-center"><h3 class="font-extrabold text-base">⚡ New Activity Wizard</h3><button onclick="state.ghWizardOpen=false; render()" class="p-2 rounded-full bg-[#2a254d]"><i data-lucide="x" class="w-4 h-4"></i></button></div><div><label class="font-bold">Activity Name</label><input id="wizActName" placeholder="ProfileActivity" class="studio-input w-full mt-1 bg-[#121024] border border-[#3b3569] rounded-2xl px-3.5 py-2.5 text-white" /></div><div><label class="font-bold">Package Name</label><input id="wizPkgName" value="${escapeAttr(appCfg.packageName || "com.wevlo.app")}" class="studio-input w-full mt-1 bg-[#121024] border border-[#3b3569] rounded-2xl px-3.5 py-2.5 text-white" /></div><button onclick="confirmCreateActivityWizard()" class="w-full btn-purple py-3.5 rounded-2xl font-bold text-sm">Create Activity + XML</button></div></div>` : ""}
        ${state.ghLibModalOpen ? `<div class="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-3"><div class="bg-[#1b1833] border border-[#342f61] w-full sm:max-w-md max-h-[85vh] overflow-y-auto rounded-t-[30px] sm:rounded-[26px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-3 animate-slide-up text-xs"><div class="w-10 h-1 bg-slate-600 rounded-full mx-auto sm:hidden"></div><div class="flex justify-between items-center"><h3 class="font-extrabold text-base">📦 Gradle Library Manager</h3><button onclick="state.ghLibModalOpen=false; render()" class="p-2 rounded-full bg-[#2a254d]"><i data-lucide="x" class="w-4 h-4"></i></button></div>${ANDROID_LIBRARIES.map((lib) => { const coord = lib.impl.split("\n")[0].match(/['"]([^'"]+)['"]/)?.[1] || lib.impl.split("\n")[0]; const added = (state.ghGradleFileText || "").includes(coord); return `<div class="p-3.5 rounded-2xl bg-[#121024] border border-[#2c2754] flex items-center justify-between gap-2"><div><p class="font-bold text-white">${lib.name}</p><p class="text-[11px] text-slate-400">${lib.desc}</p></div><button onclick="addGradleLibrary('${lib.id}')" class="px-3.5 py-2 rounded-xl font-bold shrink-0 ${added ? "bg-emerald-500/20 text-emerald-300" : "btn-purple"}">${added ? "✓ Added" : "+ Add"}</button></div>`; }).join("")}</div></div>` : ""}
        ${state.ghItemMenu ? `<div onclick="if(event.target===this){state.ghItemMenu=null; render()}" class="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-3"><div class="bg-[#1b1833] border border-[#342f61] w-full sm:max-w-sm rounded-t-[30px] sm:rounded-[26px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-2 animate-slide-up text-xs font-bold"><div class="w-10 h-1 bg-slate-600 rounded-full mx-auto sm:hidden"></div><div class="flex justify-between items-center pb-1"><span class="truncate text-purple-300">${escapeAttr(state.ghItemMenu.path)}</span><button onclick="state.ghItemMenu=null; render()" class="p-2 rounded-full bg-[#2a254d]"><i data-lucide="x" class="w-4 h-4"></i></button></div>${state.ghItemMenu.type === "folder" ? `<button data-path="${escapeAttr(state.ghItemMenu.path)}" onclick="openGhNewFileModal(this.dataset.path + '/')" class="w-full text-left p-3.5 rounded-2xl bg-[#242047]">+ New file in this folder</button><label class="block w-full text-left p-3.5 rounded-2xl bg-[#242047] cursor-pointer">↑ Upload files into this folder<input type="file" multiple class="hidden" data-prefix="${escapeAttr(state.ghItemMenu.path)}" onchange="uploadFilesToCurrentRepo(event, this.dataset.prefix)" /></label><button data-path="${escapeAttr(state.ghItemMenu.path)}" onclick="state.ghItemMenu=null; exportGhRepoAsZip(this.dataset.path)" class="w-full text-left p-3.5 rounded-2xl bg-[#242047] text-emerald-300">📦 Export Folder (.zip)</button>` : `<button data-path="${escapeAttr(state.ghItemMenu.path)}" onclick="state.ghItemMenu=null; openGhIdeFile(this.dataset.path)" class="w-full text-left p-3.5 rounded-2xl bg-[#242047]">Open in Editor</button><button data-path="${escapeAttr(state.ghItemMenu.path)}" onclick="renameGhRepoFile(this.dataset.path)" class="w-full text-left p-3.5 rounded-2xl bg-[#242047]">✎ Rename / Move</button><button data-path="${escapeAttr(state.ghItemMenu.path)}" onclick="duplicateGhRepoFile(this.dataset.path)" class="w-full text-left p-3.5 rounded-2xl bg-[#242047]">⧉ Duplicate File</button><button data-path="${escapeAttr(state.ghItemMenu.path)}" onclick="downloadSingleGhFile(this.dataset.path)" class="w-full text-left p-3.5 rounded-2xl bg-[#242047] text-emerald-300">⬇ Download File</button><button data-path="${escapeAttr(state.ghItemMenu.path)}" onclick="deleteGhRepoFile(this.dataset.path)" class="w-full text-left p-3.5 rounded-2xl bg-rose-500/20 text-rose-300">Delete from GitHub</button>`}<button data-path="${escapeAttr(state.ghItemMenu.path)}" onclick="navigator.clipboard?.writeText(this.dataset.path); state.ghItemMenu=null; render(); showToast('Copied!','success')" class="w-full text-left p-3.5 rounded-2xl bg-[#242047]">Copy path</button></div></div>` : ""}
        ${state.ghTaskPickerOpen ? `<div onclick="if(event.target===this){state.ghTaskPickerOpen=false; render()}" class="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-3"><div class="bg-[#1c1936] border border-[#342f61] w-full sm:max-w-md rounded-t-[30px] sm:rounded-3xl p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-2 animate-slide-up"><div class="w-10 h-1 bg-slate-600 rounded-full mx-auto sm:hidden mb-2"></div>${gradleTasks.map(([t, d]) => `<button onclick="state.ghGradleTask='${t}'; state.ghTaskPickerOpen=false; render()" class="w-full text-left p-4 rounded-2xl ${state.ghGradleTask === t ? "bg-purple-600/30 border border-purple-500" : "hover:bg-white/5"}"><p class="font-extrabold text-sm text-white">${t}</p><p class="text-xs text-slate-400">${d}</p></button>`).join("")}</div></div>` : ""}
        ${state.ghNewFileModalOpen ? `<div class="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-3"><div class="bg-[#1b1833] border border-[#342f61] w-full sm:max-w-md rounded-t-[30px] sm:rounded-[26px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4 animate-slide-up"><div class="w-10 h-1 bg-slate-600 rounded-full mx-auto sm:hidden"></div><div class="flex justify-between items-center"><h3 class="font-extrabold text-lg text-white">New file</h3><button onclick="state.ghNewFileModalOpen=false; render()" class="w-8 h-8 rounded-full bg-[#2a254d] flex items-center justify-center"><i data-lucide="x" class="w-4 h-4"></i></button></div><div><label class="text-xs text-slate-400">File path (folders separated by /)</label><input id="ghNewFilePathInput" value="${escapeAttr(state.ghNewFilePrefix || "")}" placeholder="lib/screens/chat_screen.dart" class="studio-input w-full mt-1.5 bg-[#121024] border border-[#3b3569] rounded-2xl px-4 py-3 text-sm text-white focus:outline-none" /></div><div class="grid grid-cols-2 gap-3"><button onclick="state.ghNewFileModalOpen=false; render()" class="py-3 rounded-2xl bg-[#2a254d] font-bold text-sm">Cancel</button><button onclick="createGhNewFileConfirm()" class="py-3 rounded-2xl btn-purple font-bold text-sm">Create</button></div></div></div>` : ""}
      </div>`;
  }

  // ======================================================
  // STEP 1 & 2: Mobile-First Repository Hub + Smart Import Bottom Sheet
  // ======================================================
  const repos = (state.githubRepos || []).filter((r) => r.full_name.toLowerCase().includes((state.repoFilter || "").toLowerCase()));
  const selectedLang = state.newRepoLang || "java";
  const autoFilesList = Object.keys(FRAMEWORK_STARTERS[selectedLang] || {});
  const defaultPrefix = sanitizePackageName(state.profile?.pkgPrefix || "com.wevlo", "com.wevlo");

  return `
    <div class="max-w-5xl mx-auto space-y-4 relative">
      ${state.githubToken && state.selectedGhRepo ? `
      <div class="wevlo-card p-4 bg-violet-600/10 border-violet-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="min-w-0">
          <p class="text-[10px] font-extrabold text-violet-600 uppercase tracking-wider">Active Workspace Ready</p>
          <p class="font-extrabold text-sm truncate">${escapeAttr(state.selectedGhRepo)} <span class="text-xs text-muted">(${escapeAttr(state.ghBranch || "main")})</span></p>
        </div>
        <div class="grid grid-cols-2 sm:flex items-center gap-2">
          <label class="py-2.5 px-4 rounded-2xl border border-violet-500/40 text-violet-700 text-xs font-bold text-center cursor-pointer hover:bg-violet-500/10">↑ Upload<input type="file" multiple class="hidden" onchange="uploadFilesToCurrentRepo(event, '')" /></label>
          <button data-repo="${escapeAttr(state.selectedGhRepo)}" data-branch="${escapeAttr(state.ghBranch || "main")}" onclick="openGhVsCodeIde(this.dataset.repo, this.dataset.branch)" class="btn-purple px-5 py-2.5 rounded-2xl text-xs font-bold">⚡ Open IDE →</button>
        </div>
      </div>` : ""}

      <div class="wevlo-card p-3.5 flex items-center justify-between text-[11px] sm:text-xs font-bold">
        <div class="flex items-center gap-1.5 text-violet-700"><span class="w-6 h-6 rounded-full btn-purple flex items-center justify-center shrink-0">${state.githubToken ? "✓" : "1"}</span><span class="truncate">Connect</span></div>
        <div class="flex-1 h-0.5 bg-violet-500/20 mx-2"></div>
        <div class="flex items-center gap-1.5 ${state.githubToken ? "text-violet-700" : "text-muted"}"><span class="w-6 h-6 rounded-full ${state.githubToken ? "btn-purple" : "bg-slate-500/20 text-muted"} flex items-center justify-center shrink-0">2</span><span class="truncate">Repository</span></div>
        <div class="flex-1 h-0.5 bg-slate-500/20 mx-2"></div>
        <div class="flex items-center gap-1.5 text-muted"><span class="w-6 h-6 rounded-full bg-slate-500/20 text-muted flex items-center justify-center shrink-0">3</span><span class="truncate">Build APK</span></div>
      </div>

      <div class="space-y-2 text-xs">
        <p class="font-extrabold text-sm px-1">🚀 New Hello World App by Language</p>
        <div class="flex sm:grid sm:grid-cols-5 gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1">
          ${APP_FRAMEWORKS.map((fw) => `<button onclick="state.newRepoLang='${fw.id}'; state.ghNewProjModalOpen=true; render()" class="snap-start min-w-[140px] sm:min-w-0 wevlo-card wevlo-card-hover p-3.5 text-left transition shrink-0"><p class="font-extrabold text-sm">${fw.badge}</p><p class="text-[10px] text-muted mt-0.5">${fw.desc}</p></button>`).join("")}
        </div>
      </div>

      <div class="wevlo-card p-4 sm:p-5 space-y-3 text-xs">
        <div class="flex items-center justify-between">
          <h3 class="font-extrabold text-sm sm:text-base">1. GitHub Account</h3>
          <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${state.githubToken ? "bg-emerald-500/15 text-emerald-600" : "bg-violet-500/15 text-violet-700"}">${state.githubToken ? "CONNECTED" : "REQUIRED"}</span>
        </div>
        ${state.githubToken
          ? `<div class="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-3 flex justify-between items-center"><span class="font-bold text-emerald-700">✓ @${escapeAttr(state.githubUser?.login || "Connected")}</span><button onclick="confirmLogout()" class="surface-card border border-soft px-3.5 py-1.5 rounded-xl font-bold">Disconnect</button></div>`
          : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5"><button onclick="loginWithGithub()" class="btn-purple py-3 px-5 rounded-2xl font-bold">Connect GitHub Account</button><button onclick="openGhTokenModal()" class="surface-soft border border-soft py-3 px-4 rounded-2xl font-bold">Connect via Token</button></div>`}
      </div>

      <div class="wevlo-card p-4 sm:p-5 space-y-4 text-xs relative">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="font-extrabold text-sm sm:text-base">2. Repositories (${repos.length})</h3>
          <div class="flex items-center gap-1.5">
            <button onclick="loadGithubRepos().then(()=>render())" class="surface-soft border border-soft p-2.5 rounded-xl font-bold" title="Refresh"><i data-lucide="refresh-cw" class="w-4 h-4"></i></button>
            <button onclick="state.ghNewProjModalOpen=true; render()" class="btn-purple px-3.5 py-2.5 rounded-xl font-bold">+ New</button>
            <button onclick="state.ghImportMenuOpen=true; render()" class="surface-soft border border-violet-500/35 text-violet-700 px-3.5 py-2.5 rounded-xl font-bold">↑ Import ZIP</button>
          </div>
        </div>

        <input value="${escapeAttr(state.repoFilter || "")}" oninput="state.repoFilter=this.value; render()" placeholder="Search repositories..." class="studio-input w-full border border-soft rounded-2xl px-4 py-2.5 bg-transparent focus:outline-none focus:border-violet-500" />

        ${!state.githubToken ? `<p class="text-center text-muted py-6">Connect your GitHub account above to load your repositories.</p>` : repos.length === 0 ? `<div class="text-center py-8 space-y-3"><p class="text-muted">No matching repositories found.</p><button onclick="state.ghNewProjModalOpen=true; render()" class="btn-purple px-5 py-3 rounded-2xl font-bold">+ Create First Repository</button></div>` : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">${repos.map((r) => {
          const isSelected = state.selectedGhRepo === r.full_name;
          return `<button type="button" data-repo="${escapeAttr(r.full_name)}" data-branch="${escapeAttr(r.default_branch || "main")}" onclick="openGhVsCodeIde(this.dataset.repo, this.dataset.branch)" class="text-left p-3.5 rounded-2xl border transition flex items-center justify-between gap-2 wevlo-card-hover ${isSelected ? "border-violet-600 bg-violet-500/10" : "border-soft surface-soft"}"><div class="min-w-0"><p class="font-extrabold text-sm truncate">${escapeAttr(r.name)}</p><p class="text-[11px] text-muted truncate">${r.private ? "🔒 Private" : "🌐 Public"} • ${escapeAttr(r.default_branch || "main")} ${r.language ? "• " + escapeAttr(r.language) : ""}</p></div><span class="px-3 py-1.5 rounded-xl text-[11px] font-bold shrink-0 ${isSelected ? "btn-purple" : "bg-violet-500/12 text-violet-700"}">Open →</span></button>`;
        }).join("")}</div>`}

        <div class="pt-3 border-t border-soft flex flex-wrap items-center justify-between gap-2.5">
          <div class="flex items-center gap-2 flex-1 min-w-[180px]"><span class="text-muted font-bold">Branch:</span><input value="${escapeAttr(state.ghBranch || "main")}" oninput="state.ghBranch=this.value" placeholder="Branch" class="flex-1 border border-soft rounded-xl px-3 py-2 bg-transparent" /></div>
          <button onclick="state.ghKeystoreModalOpen=true; render()" class="text-violet-600 font-bold px-2 py-1.5">🔒 Create keystore</button>
        </div>
      </div>

      ${state.ghImportMenuOpen ? `
        <div onclick="if(event.target===this){state.ghImportMenuOpen=false; render()}" class="fixed inset-0 z-[60] bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
          <div class="surface-card w-full sm:max-w-sm rounded-t-[30px] sm:rounded-[26px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-2.5 shadow-2xl animate-slide-up text-xs">
            <div class="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden"></div>
            <div class="flex items-center justify-between pb-1">
              <h3 class="text-base font-extrabold">Upload / Import Code</h3>
              <button onclick="state.ghImportMenuOpen=false; render()" class="p-2 rounded-full hover:bg-violet-500/10"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            ${state.selectedGhRepo ? `<label class="flex items-center gap-3 p-3.5 rounded-2xl bg-violet-500/12 border border-violet-500/30 cursor-pointer"><i data-lucide="upload-cloud" class="w-5 h-5 text-violet-600 shrink-0"></i><div><p class="font-bold text-violet-700">Upload to ${escapeAttr(state.selectedGhRepo.split("/")[1])}</p><p class="text-[11px] text-muted">Add files directly to selected repo</p></div><input type="file" multiple class="hidden" onchange="uploadFilesToCurrentRepo(event, '')" /></label>` : ""}
            <label class="flex items-center gap-3 p-3.5 rounded-2xl surface-soft border border-soft cursor-pointer"><i data-lucide="archive" class="w-5 h-5 text-violet-600 shrink-0"></i><div><p class="font-bold text-sm">Import ZIP (Update or Clean Push)</p><p class="text-[11px] text-muted">Choose existing/new repo &amp; keep/delete old files</p></div><input type="file" accept=".zip" class="hidden" onchange="handleImportZip(event)" /></label>
            <label class="flex items-center gap-3 p-3.5 rounded-2xl surface-soft border border-soft cursor-pointer"><i data-lucide="file-plus" class="w-5 h-5 text-sky-600 shrink-0"></i><div><p class="font-bold text-sm">Import Files</p><p class="text-[11px] text-muted">Pick multiple files to push</p></div><input type="file" multiple class="hidden" onchange="handleImportFiles(event)" /></label>
            <label class="flex items-center gap-3 p-3.5 rounded-2xl surface-soft border border-soft cursor-pointer"><i data-lucide="folder-plus" class="w-5 h-5 text-emerald-600 shrink-0"></i><div><p class="font-bold text-sm">Import Project Folder</p><p class="text-[11px] text-muted">Upload an entire local folder</p></div><input type="file" webkitdirectory multiple class="hidden" onchange="handleImportFiles(event)" /></label>
          </div>
        </div>` : ""}

      ${renderSmartImportModalHtml()}

      ${state.ghNewProjModalOpen ? `<div onclick="if(event.target===this){state.ghNewProjModalOpen=false; render()}" class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-3">
        <div class="surface-card w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-[30px] sm:rounded-[28px] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-3.5 shadow-2xl animate-slide-up text-xs">
          <div class="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden"></div>
          <div class="flex justify-between items-center"><h3 class="text-lg font-extrabold flex items-center gap-2"><i data-lucide="github" class="w-5 h-5 text-violet-600"></i> New Project</h3><button onclick="state.ghNewProjModalOpen=false; render()" class="p-2 rounded-full hover:bg-violet-500/10"><i data-lucide="x" class="w-4 h-4"></i></button></div>
          <div><label class="font-bold text-muted">Select Language</label><div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mt-1.5">${APP_FRAMEWORKS.map((fw) => `<button type="button" onclick="state.newRepoLang='${fw.id}'; render()" class="p-2.5 rounded-xl border text-left font-bold ${selectedLang === fw.id ? "border-violet-600 bg-violet-500/12 text-violet-700" : "border-soft"}">${fw.badge}</button>`).join("")}</div></div>
          <div><label class="font-bold text-muted">Repository name</label><input id="ghModalRepoName" placeholder="my-${selectedLang}-app" oninput="const slug=this.value.toLowerCase().replace(/[^a-z0-9]/g,'')||'myapp'; const appI=document.getElementById('ghModalAppName'); const pkgI=document.getElementById('ghModalPkgName'); if(appI && !appI.dataset.edited) appI.value=this.value; if(pkgI && !pkgI.dataset.edited) pkgI.value='${defaultPrefix}.'+slug;" class="studio-input w-full mt-1 border border-soft rounded-2xl px-4 py-2.5 text-sm bg-transparent" /></div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div><label class="font-bold text-muted">App Name</label><input id="ghModalAppName" placeholder="My App" oninput="this.dataset.edited='1'" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent" /></div>
            <div><label class="font-bold text-muted">Package Name (Unique ID)</label><input id="ghModalPkgName" placeholder="${defaultPrefix}.myapp" oninput="this.dataset.edited='1'" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent font-mono" /></div>
            <div class="grid grid-cols-2 gap-2 sm:col-span-2">
              <div><label class="font-bold text-muted">Version Name</label><input id="ghModalVerName" value="1.0.0" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent font-mono" /></div>
              <div><label class="font-bold text-muted">Version Code</label><input id="ghModalVerCode" type="number" min="1" value="1" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent font-mono" /></div>
            </div>
          </div>
          <div class="p-3 rounded-2xl bg-violet-500/5 border border-soft space-y-1"><p class="font-bold text-violet-700">Optional Demo Starter Files (${autoFilesList.length}):</p><p class="text-[11px] text-muted font-mono break-all">${autoFilesList.join(", ")}, wevlo-build.yml</p></div>
          <div class="grid grid-cols-2 gap-2">
            <button onclick="state.newRepoPriv='private'; render()" class="p-3 rounded-2xl border font-bold ${state.newRepoPriv === "private" ? "border-violet-600 bg-violet-500/12 text-violet-700" : "border-soft"}">● Private</button>
            <button onclick="state.newRepoPriv='public'; render()" class="p-3 rounded-2xl border font-bold ${state.newRepoPriv === "public" ? "border-violet-600 bg-violet-500/12 text-violet-700" : "border-soft"}">○ Public</button>
          </div>
          <label class="flex items-start gap-2.5 p-3 rounded-2xl border border-soft cursor-pointer"><input type="checkbox" ${state.newRepoStarter ? "checked" : ""} onchange="state.newRepoStarter=this.checked" class="mt-0.5 accent-violet-600 w-4 h-4" /><div><b>Auto-setup Demo Hello World &amp; build workflow</b><p class="text-[11px] text-muted">Uncheck if you want an empty repo to upload your own code.</p></div></label>
          <div class="grid grid-cols-2 sm:flex gap-2.5 sm:justify-end"><button onclick="state.ghNewProjModalOpen=false; render()" class="px-5 py-3 rounded-2xl border border-soft font-bold">Cancel</button><button onclick="confirmCreateGhNewProject()" class="btn-purple px-5 py-3 rounded-2xl font-bold">+ Create &amp; open</button></div>
        </div>
      </div>` : ""}

      ${state.ghKeystoreModalOpen ? `<div onclick="if(event.target===this){state.ghKeystoreModalOpen=false; render()}" class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-3"><div class="surface-card w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-[30px] sm:rounded-[28px] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-3 shadow-2xl animate-slide-up text-xs"><div class="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden"></div><div class="flex justify-between items-center"><h3 class="text-lg font-extrabold flex items-center gap-2"><i data-lucide="lock" class="w-5 h-5 text-violet-600"></i> Create signing keystore</h3><button onclick="state.ghKeystoreModalOpen=false; render()" class="p-2 rounded-full hover:bg-violet-500/10"><i data-lucide="x" class="w-4 h-4"></i></button></div><p class="text-muted">A keystore signs your release APK / AAB. Created safely in your browser.</p><div><label class="font-bold">Name or app</label><input id="ksName" placeholder="My Android App" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent" /></div><div><label class="font-bold">Organization</label><input id="ksOrg" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent" /></div><div class="grid grid-cols-2 gap-2.5"><div><label class="font-bold">Country</label><input id="ksCountry" value="US" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent" /></div><div><label class="font-bold">Valid (years)</label><input id="ksYears" value="25" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent" /></div></div><div><label class="font-bold">Key alias</label><input id="ksAlias" value="key0" class="studio-input w-full mt-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent" /></div><div><label class="font-bold">Password</label><div class="flex gap-1.5 mt-1"><input id="ksPassInput" type="password" placeholder="Min 6 chars" class="studio-input flex-1 border border-soft rounded-2xl px-3.5 py-2.5 bg-transparent" /><button type="button" onclick="const i=document.getElementById('ksPassInput'); i.type=i.type==='password'?'text':'password'" class="px-3.5 border border-soft rounded-2xl">👁</button><button type="button" onclick="generateRandomKeyPass()" class="px-3.5 border border-soft rounded-2xl">↻</button></div></div><div class="grid grid-cols-2 sm:flex gap-2.5 sm:justify-end pt-2"><button onclick="state.ghKeystoreModalOpen=false; render()" class="px-5 py-3 rounded-2xl border border-soft font-bold">Cancel</button><button onclick="confirmCreateKeystore()" class="btn-purple px-5 py-3 rounded-2xl font-bold">🛡 Create keystore</button></div></div></div>` : ""}
    </div>`;
}
// === END: ide-editors.js — PART 4 OF 4 ===