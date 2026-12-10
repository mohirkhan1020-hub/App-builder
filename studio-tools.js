// === START OF FILE: studio-tools.js — PART 1 OF 2 ===
// Pro Cursor-Grade AI Engine (32K Output + Anti-White-Screen Rules + Complete Code Enforcement)

let currentQrUrl = "";

export function createQrSvg(text, cellSize = 5) {
  if (!text) return "";
  if (typeof window.qrcode === "function") {
    try {
      const qr = window.qrcode(0, "M");
      qr.addData(text);
      qr.make();
      return qr.createSvgTag({ cellSize, margin: 2 });
    } catch {}
  }
  return `<div class="p-4 text-xs font-bold text-slate-600">QR library offline — copy the link below.</div>`;
}

export function openQrShareModal(url, title = "Scan to Download APK") {
  currentQrUrl = url || "";
  const modal = document.getElementById("qrShareModal");
  const titleEl = document.getElementById("qrModalTitle");
  const boxEl = document.getElementById("qrModalBox");
  const urlEl = document.getElementById("qrModalUrl");
  const openEl = document.getElementById("qrModalOpenLink");
  if (!modal || !boxEl) return;

  if (titleEl) titleEl.textContent = title;
  boxEl.innerHTML = createQrSvg(currentQrUrl, 5);
  if (urlEl) urlEl.textContent = currentQrUrl;
  if (openEl) openEl.href = currentQrUrl || "#";

  modal.classList.remove("hidden");
  modal.classList.add("flex");
  if (window.lucide) window.lucide.createIcons();
}

export function closeQrShareModal() {
  const modal = document.getElementById("qrShareModal");
  if (!modal) return;
  modal.classList.add("hidden");
  modal.classList.remove("flex");
}

export async function copyQrUrl() {
  if (!currentQrUrl) return;
  try {
    await navigator.clipboard.writeText(currentQrUrl);
    window.showToast?.("Link copied!", "success");
  } catch {
    window.showToast?.("Could not copy link!", "error");
  }
}

window.openQrShareModal = openQrShareModal;
window.closeQrShareModal = closeQrShareModal;
window.copyQrUrl = copyQrUrl;

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Invalid image file"));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

function renderCanvasPngBase64(img, size, { round = false, bgColor = "#ffffff", paddingPct = 0 } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  if (round) {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
  }

  if (bgColor && bgColor !== "transparent") {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, size, size);
  }

  const pad = Math.round((size * paddingPct) / 100);
  const drawSize = Math.max(1, size - pad * 2);
  const minDim = Math.min(img.width, img.height);
  const sx = (img.width - minDim) / 2;
  const sy = (img.height - minDim) / 2;
  ctx.drawImage(img, sx, sy, minDim, minDim, pad, pad, drawSize, drawSize);
  ctx.restore();

  return canvas.toDataURL("image/png").split(",")[1];
}

export async function generateAndroidIconPackFromImage(file, options = {}) {
  const { framework = "java", bgColor = "#ffffff", paddingPct = 8, includeSplash = true } = options;
  const img = await loadImageFromFile(file);

  const resBase = framework === "flutter" || framework === "capacitor" ? "android/app/src/main/res" : "app/src/main/res";
  const sizes = [
    ["mipmap-mdpi", 48],
    ["mipmap-hdpi", 72],
    ["mipmap-xhdpi", 96],
    ["mipmap-xxhdpi", 144],
    ["mipmap-xxxhdpi", 192]
  ];

  const files = {};
  for (const [folder, px] of sizes) {
    files[`${resBase}/${folder}/ic_launcher.png`] = {
      base64: renderCanvasPngBase64(img, px, { round: false, bgColor, paddingPct })
    };
    files[`${resBase}/${folder}/ic_launcher_round.png`] = {
      base64: renderCanvasPngBase64(img, px, { round: true, bgColor, paddingPct })
    };
  }

  if (includeSplash) {
    files[`${resBase}/drawable/splash_logo.png`] = {
      base64: renderCanvasPngBase64(img, 512, { round: false, bgColor: "transparent", paddingPct: 6 })
    };
    const splashXml = `<?xml version="1.0" encoding="utf-8"?>\n<layer-list xmlns:android="http://schemas.android.com/apk/res/android">\n    <item android:drawable="@android:color/white" />\n    <item android:gravity="center" android:width="140dp" android:height="140dp">\n        <bitmap android:gravity="fill" android:src="@drawable/splash_logo" />\n    </item>\n</layer-list>`;
    files[`${resBase}/drawable/splash_bg.xml`] = { text: splashXml };
  }

  return files;
}

export function generateSplashFiles(bgHex = "#7c3aed") {
  return {
    "app/src/main/res/drawable/splash_bg.xml": `<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android">\n    <solid android:color="${bgHex}" />\n</shape>`
  };
}

function formatXmlOrHtml(code) {
  const cleaned = String(code || "").replace(/>\s+</g, ">\n<").trim();
  const lines = cleaned.split("\n");
  let indent = 0;
  const out = [];
  const voidTags = /^<(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr|\?|!)/i;

  for (let raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (/^<\/[^>]+>/.test(line)) indent = Math.max(0, indent - 1);
    out.push("  ".repeat(indent) + line);
    const opens = /^<[^/!?][^>]*[^/]>$/.test(line) && !voidTags.test(line) && !/<\/[^>]+>$/.test(line);
    if (opens) indent++;
  }
  return out.join("\n") + "\n";
}

function formatBraceLanguage(code) {
  const lines = String(code || "").replace(/\r\n/g, "\n").split("\n");
  let indent = 0;
  const out = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      if (out.length && out[out.length - 1] !== "") out.push("");
      continue;
    }
    const startsClose = /^[}\])]/.test(line);
    if (startsClose) indent = Math.max(0, indent - 1);
    out.push("  ".repeat(indent) + line);

    const stripped = line.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, "");
    const openCount = (stripped.match(/[{[(]/g) || []).length;
    const closeCount = (stripped.match(/[}\])]/g) || []).length;
    indent = Math.max(0, indent + openCount - closeCount + (startsClose ? 1 : 0));
  }
  return out.join("\n").trimEnd() + "\n";
}

export function formatCodeByPath(code = "", filePath = "") {
  const ext = (filePath.split(".").pop() || "").toLowerCase();
  if (ext === "json") {
    try {
      return JSON.stringify(JSON.parse(code), null, 2) + "\n";
    } catch {
      return code;
    }
  }
  if (ext === "xml" || ext === "html" || ext === "htm" || ext === "svg") {
    return formatXmlOrHtml(code);
  }
  if (["js", "jsx", "ts", "css", "scss", "java", "kt", "kts", "dart", "gradle"].includes(ext)) {
    return formatBraceLanguage(code);
  }
  return code;
}

export function generatePrivacyPolicyText(cfg = {}) {
  const appName = cfg.appName || "My Android App";
  const devName = cfg.devName || "Wevlo Developer";
  const email = cfg.email || "support@example.com";
  const dateStr = cfg.date || new Date().toISOString().slice(0, 10);

  const perms = [];
  if (cfg.internet !== false) perms.push("• Internet Access: Used to load online content and check for app updates.");
  if (cfg.camera) perms.push("• Camera: Used only when you choose to take photos or scan QR codes inside the app.");
  if (cfg.location) perms.push("• Location: Used to provide location-based services when permission is granted.");
  if (cfg.storage) perms.push("• Storage / Media: Used to upload or save files selected by the user.");
  if (cfg.admob) perms.push("• Google AdMob: Third-party advertising services may use device identifiers to serve relevant ads.");
  if (cfg.firebase) perms.push("• Firebase Analytics / Auth: Used to improve app stability and support user authentication.");

  return `Privacy Policy for ${appName}
Effective Date: ${dateStr}

${devName} built the ${appName} app as a mobile application. This SERVICE is provided by ${devName} and is intended for use as is.

1. Information Collection and Use
We respect your privacy. ${appName} does not sell or rent your personal data to third parties.

2. App Permissions & Third-Party Services
${perms.length ? perms.join("\n") : "• This app does not collect sensitive personal information."}

3. Data Security
We value your trust in using our app and strive to use commercially acceptable means of protecting any data transmitted via HTTPS.

4. Children's Privacy
This app does not knowingly collect personally identifiable information from children under 13 years of age.

5. Changes to This Privacy Policy
We may update our Privacy Policy from time to time. Any changes will be posted on this page.

6. Contact Us
If you have any questions or suggestions about our Privacy Policy, do not hesitate to contact us at:
Email: ${email}
Developer: ${devName}
`;
}

export function generatePrivacyPolicyHtml(cfg = {}) {
  const txt = generatePrivacyPolicyText(cfg);
  const esc = txt.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");
  return `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>Privacy Policy — ${cfg.appName || "App"}</title>\n  <style>body{font-family:system-ui,sans-serif;max-width:760px;margin:32px auto;padding:0 18px;line-height:1.7;color:#1e293b;background:#f8fafc}.card{background:#fff;padding:28px;border-radius:18px;box-shadow:0 6px 24px rgba(15,23,42,.06)}</style>\n</head>\n<body>\n  <div class="card">${esc}</div>\n</body>\n</html>`;
}

export function stripAnsiCodes(str = "") {
  return String(str || "")
    .replace(/\x1B\[[0-9;]*[a-zA-Z]/g, "")
    .replace(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z\s?/gm, "");
}

export function extractImportantErrorLines(rawLog = "") {
  const clean = stripAnsiCodes(rawLog);
  const lines = clean.split("\n");
  const hits = [];
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (/(^|\s)(error:|e:|failure:|fatal|exception|execution failed|syntaxerror|could not find|unable to|missing|failed with exit code|##\[error\])/i.test(ln)) {
      hits.push(ln.trim());
    }
  }
  return Array.from(new Set(hits)).slice(0, 40);
}
// === END OF FILE: studio-tools.js — PART 1 OF 2 ===
// === START OF FILE: studio-tools.js — PART 2 OF 2 ===

// ======================================================
// Universal High-Speed AI Engine (2026 Models + 32K Output + Auto-Continue + Anti-White-Screen)
// ======================================================
export const AI_PROVIDERS = [
  {
    id: "gemini",
    name: "Google AI Studio (Gemini) — Pro Coding",
    defaultModel: "gemini-4-neon",
    models: [
      "gemini-4-neon",
      "gemini-4-hydrogen",
      "gemini-4-carbon",
      "gemini-3.8-flash",
      "gemini-3.5-flash-lite"
    ],
    keyHint: "AIzaSy...",
    keyUrl: "https://aistudio.google.com/apikey",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta"
  },
  {
    id: "groq",
    name: "Groq (Instant Low-Latency)",
    defaultModel: "llama-3.3-70b-versatile",
    models: ["llama-3.3-70b-versatile", "qwen-qwq-32b", "deepseek-r1-distill-llama-70b", "mixtral-8x7b-32768"],
    keyHint: "gsk_...",
    keyUrl: "https://console.groq.com/keys",
    baseUrl: "https://api.groq.com/openai/v1/chat/completions"
  },
  {
    id: "openrouter",
    name: "OpenRouter (Free & Paid Models)",
    defaultModel: "deepseek/deepseek-chat-v3-0324:free",
    models: [
      "deepseek/deepseek-chat-v3-0324:free",
      "qwen/qwen-2.5-coder-32b-instruct:free",
      "meta-llama/llama-3.3-70b-instruct:free",
      "google/gemini-4-neon",
      "google/gemini-4-hydrogen",
      "openai/gpt-4o-mini"
    ],
    keyHint: "sk-or-v1-...",
    keyUrl: "https://openrouter.ai/keys",
    baseUrl: "https://openrouter.ai/api/v1/chat/completions"
  },
  {
    id: "deepseek",
    name: "DeepSeek API (Direct)",
    defaultModel: "deepseek-chat",
    models: ["deepseek-chat", "deepseek-reasoner"],
    keyHint: "sk-...",
    keyUrl: "https://platform.deepseek.com/api_keys",
    baseUrl: "https://api.deepseek.com/v1/chat/completions"
  },
  {
    id: "openai",
    name: "OpenAI (GPT-4o / o3-mini)",
    defaultModel: "gpt-4o-mini",
    models: ["gpt-4o-mini", "gpt-4o", "o3-mini"],
    keyHint: "sk-proj-...",
    keyUrl: "https://platform.openai.com/api-keys",
    baseUrl: "https://api.openai.com/v1/chat/completions"
  },
  {
    id: "anthropic",
    name: "Anthropic Claude",
    defaultModel: "claude-3-5-sonnet-latest",
    models: ["claude-3-5-sonnet-latest", "claude-3-5-haiku-latest"],
    keyHint: "sk-ant-...",
    keyUrl: "https://console.anthropic.com/settings/keys",
    baseUrl: "https://api.anthropic.com/v1/messages"
  },
  {
    id: "custom",
    name: "Custom OpenAI-Compatible Endpoint",
    defaultModel: "gpt-4o-mini",
    models: [],
    keyHint: "Any Bearer key...",
    keyUrl: "",
    baseUrl: "https://api.together.xyz/v1/chat/completions"
  }
];

const DEPRECATED_MODELS = new Set(["gemini-1.5-flash", "gemini-1.5-pro", "gemini-2.0-flash", "gemini-2.5-flash", "gemini-2.5-pro"]);

export function getAiConfig() {
  try {
    const raw = JSON.parse(localStorage.getItem("wevlo_ai_config") || "null");
    if (raw && raw.provider) {
      if (raw.provider === "gemini" && (DEPRECATED_MODELS.has(raw.model) || !raw.model)) {
        raw.model = "gemini-4-neon";
      }
      return raw;
    }
  } catch {}
  return {
    provider: "gemini",
    apiKey: "",
    model: "gemini-4-neon",
    baseUrl: ""
  };
}

export function saveAiConfig(cfg) {
  if (cfg.provider === "gemini" && DEPRECATED_MODELS.has(cfg.model)) {
    cfg.model = "gemini-4-neon";
  }
  localStorage.setItem("wevlo_ai_config", JSON.stringify(cfg));
}

export function getCachedAiModels(providerId) {
  try {
    const list = JSON.parse(localStorage.getItem("wevlo_ai_models_" + providerId) || "null");
    if (Array.isArray(list) && list.length) return list;
  } catch {}
  const meta = AI_PROVIDERS.find((p) => p.id === providerId);
  return (meta?.models || []).map((id) => ({
    id,
    label: id,
    isFree: id.includes(":free") || providerId === "groq" || providerId === "gemini"
  }));
}

export function saveCachedAiModels(providerId, models) {
  try {
    localStorage.setItem("wevlo_ai_models_" + providerId, JSON.stringify(models));
  } catch {}
}

export async function fetchAvailableAiModels(overrideCfg = null) {
  const cfg = overrideCfg || getAiConfig();
  const providerId = cfg.provider || "gemini";
  const provMeta = AI_PROVIDERS.find((p) => p.id === providerId) || AI_PROVIDERS[0];
  const apiKey = (cfg.apiKey || "").trim();

  if (!apiKey && providerId !== "openrouter" && providerId !== "custom") {
    throw new Error("আগে API Key বসান!");
  }

  let list = [];

  if (providerId === "gemini") {
    const base = (cfg.baseUrl || provMeta.baseUrl).replace(/\/+$/, "");
    const res = await fetch(`${base}/models?pageSize=100`, {
      headers: { "x-goog-api-key": apiKey }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error?.message || `Failed to list Gemini models (${res.status})`);

    list = (data.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent"))
      .map((m) => {
        const id = (m.name || "").replace(/^models\//, "");
        return {
          id,
          label: m.displayName ? `${m.displayName} (${id})` : id,
          isFree: !/ultra|veo|imagen/i.test(id)
        };
      })
      .filter((m) => m.id && !DEPRECATED_MODELS.has(m.id) && !/imagen|veo|lyria|embedding|aqa|tts/i.test(m.id));
  } else if (providerId === "openrouter") {
    const res = await fetch("https://openrouter.ai/api/v1/models", {
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {}
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error?.message || `OpenRouter error (${res.status})`);
    list = (data.data || []).map((m) => {
      const isFree = m.id.endsWith(":free") || (Number(m.pricing?.prompt) === 0 && Number(m.pricing?.completion) === 0);
      return { id: m.id, label: m.name ? `${m.name} (${m.id})` : m.id, isFree };
    });
    list.sort((a, b) => Number(b.isFree) - Number(a.isFree));
  } else {
    let modelsUrl = (cfg.baseUrl || provMeta.baseUrl).trim().replace(/\/+$/, "");
    if (modelsUrl.endsWith("/chat/completions")) modelsUrl = modelsUrl.replace(/\/chat\/completions$/, "/models");
    else if (!modelsUrl.endsWith("/models")) modelsUrl += "/models";

    const res = await fetch(modelsUrl, {
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {}
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error?.message || data.message || `Failed to load models (${res.status})`);
    const rawArr = data.data || data.models || [];
    list = rawArr.map((m) => {
      const id = m.id || m.name || String(m);
      return {
        id,
        label: m.name && m.name !== id ? `${m.name} (${id})` : id,
        isFree: providerId === "groq" || id.includes(":free")
      };
    });
  }

  if (!list.length) throw new Error("No models returned by provider.");
  saveCachedAiModels(providerId, list);
  return list;
}

export function extractCodeBlockFromAi(text = "") {
  const m = text.match(/```[a-zA-Z0-9_-]*\n([\s\S]*?)```/);
  return m ? m[1].trim() : "";
}

export function extractMultiFilesFromAi(text = "") {
  const filesMap = new Map();

  const cleanFences = (raw) => {
    const trimmed = String(raw || "").trim();
    const fenceM = trimmed.match(/^```[a-zA-Z0-9_-]*\n([\s\S]*?)```$/);
    return fenceM ? fenceM[1].trim() : trimmed;
  };

  // 1. Complete ===FILE:...=== ... ===END_FILE=== blocks
  const tagRegex = /===FILE:\s*([^\n=]+?)===\s*\n([\s\S]*?)===END_FILE===/g;
  let match;
  let lastEndIdx = 0;
  while ((match = tagRegex.exec(text)) !== null) {
    const path = match[1].trim().replace(/^\/+/, "");
    const content = cleanFences(match[2]);
    if (path && content !== undefined) filesMap.set(path, content);
    lastEndIdx = tagRegex.lastIndex;
  }

  // 2. Recover trailing unclosed ===FILE: ...=== block if stream cut off before ===END_FILE===
  const tail = text.slice(lastEndIdx);
  const unclosedM = tail.match(/===FILE:\s*([^\n=]+?)===\s*\n([\s\S]+)$/);
  if (unclosedM) {
    const path = unclosedM[1].trim().replace(/^\/+/, "");
    const content = cleanFences(unclosedM[2].replace(/===END_FILE===\s*$/, ""));
    if (path && content.length > 5 && !filesMap.has(path)) {
      filesMap.set(path, content);
    }
  }

  // 3. Fallback markdown code fence parser
  if (filesMap.size === 0) {
    const blockRegex = /(?:^|\n)([^\n]*?)\n```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
    while ((match = blockRegex.exec("\n" + text)) !== null) {
      const prevLine = match[1].trim();
      const lang = (match[2] || "").toLowerCase();
      let code = match[3].trim();
      let path = "";

      const firstLine = code.split("\n")[0].trim();
      const inCommentM = firstLine.match(/^(?:\/\/|#|\/\*|<!--)\s*(?:file|path)?\s*:?\s*([a-zA-Z0-9_./-]+\.[a-zA-Z0-9]+)\s*(?:-->|\*\/)?$/i);
      if (inCommentM) {
        path = inCommentM[1];
        code = code.split("\n").slice(1).join("\n").trim();
      } else {
        const prevM = prevLine.match(/([a-zA-Z0-9_./-]+\.(?:html|css|js|ts|java|kt|kts|dart|py|xml|json|gradle|ya?ml|spec|md))/i);
        if (prevM) path = prevM[1];
      }

      if (!path && (lang === "html" || lang === "css" || lang === "js" || lang === "javascript")) {
        path = lang === "html" ? "index.html" : lang === "css" ? "styles.css" : "script.js";
      }
      if (path) filesMap.set(path.replace(/^\/+/, ""), code);
    }
  }

  return Array.from(filesMap.entries()).map(([path, content]) => ({
    path,
    content,
    lines: content ? content.split("\n").length : 0
  }));
}

export function parseAiAgentResponse(rawText = "") {
  const files = extractMultiFilesFromAi(rawText);
  let summaryText = String(rawText || "");

  summaryText = summaryText.replace(/===FILE:\s*[^\n=]+?===\s*\n[\s\S]*?===END_FILE===/g, "").trim();

  const partialIdx = summaryText.indexOf("===FILE:");
  const streamingFile = partialIdx >= 0 ? summaryText.slice(partialIdx).match(/===FILE:\s*([^\n=]+)/)?.[1]?.trim() : "";
  if (partialIdx >= 0) {
    summaryText = summaryText.slice(0, partialIdx).trim();
  }

  const wantsPreview = /===ACTION:\s*PREVIEW===/i.test(rawText);
  const wantsBuildApk = /===ACTION:\s*BUILD_APK===/i.test(rawText);
  summaryText = summaryText.replace(/===ACTION:\s*[A-Z_]+===/gi, "").trim();

  return {
    summaryText,
    files,
    streamingFile,
    wantsPreview,
    wantsBuildApk
  };
}

export function formatAiMarkdownSafe(text = "") {
  const esc = (s) =>
    String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  let html = esc(text);
  html = html.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_, _lang, code) => `<pre class="cursor-md-pre"><code>${code.trim()}</code></pre>`);
  html = html.replace(/^###\s+(.+)$/gm, `<h4 class="font-extrabold text-purple-300 text-xs mt-2 mb-1">$1</h4>`);
  html = html.replace(/^##\s+(.+)$/gm, `<h3 class="font-extrabold text-white text-sm mt-2 mb-1">$1</h3>`);
  html = html.replace(/\*\*([^*\n]+)\*\*/g, `<strong class="font-extrabold text-white">$1</strong>`);
  html = html.replace(/`([^`\n]+)`/g, `<code class="px-1.5 py-0.5 rounded bg-black/35 text-sky-300 font-mono text-[11px]">$1</code>`);
  html = html.replace(/^(?:•|-|\*)\s+(.+)$/gm, `<div class="flex items-start gap-1.5 my-0.5"><span class="text-violet-400">•</span><span>$1</span></div>`);
  return html;
}

export function getCursorSystemPrompt({ mode = "builder", fileContext = "" } = {}) {
  const baseRole = `You are a Principal Full-Stack & Android Mobile Engineer (identical in quality, completeness, and UI polish to top-tier AI coding assistants).
Reply in the exact language the user writes (Bengali, Banglish, or English).
NEVER generate half-baked skeletons, "// TODO", "// add rest here", or blank screens. Every single app you build MUST be 100% functional, visually rich, interactive, and bug-free on first launch.`;

  if (mode === "inline") {
    return `${baseRole}
MODE: INLINE FILE EDITOR (Cursor Ctrl+K).
Write a 1-line summary, then output the COMPLETE updated file inside a code block. Never leave placeholders.`;
  }

  if (mode === "chat") {
    return `${baseRole}
Answer clearly with working examples if helpful.`;
  }

  return `${baseRole}
MODE: PRODUCTION APP BUILDER & AUTONOMOUS CURSOR COMPOSER.

MANDATORY ANTI-WHITE-SCREEN & COMPLETENESS ENGINEERING RULES:
1. NEVER truncate files or use placeholders ("// ... existing code"). Output 100% complete files from top to bottom using:

===FILE: path/to/file.ext===
<complete working code without markdown backticks>
===END_FILE===

2. FOR WEB APPS (index.html, styles.css, script.js):
   - Deliver a rich, modern, mobile-responsive UI (clean gradients/cards, crisp typography, smooth transitions, icons/emojis, interactive controls).
   - Pre-populate realistic sample data or initial state on first load so the screen NEVER looks empty or blank.
   - Link files properly (<link rel="stylesheet" href="styles.css" /> in <head>, <script src="script.js"></script> at end of <body>).
   - Wrap localStorage calls in try/catch so it never crashes in sandboxed WebViews.
   - Ensure zero undefined variables or runtime JS errors.

3. FOR ANDROID JAVA / KOTLIN APPS (ZERO WHITE SCREEN GUARANTEE):
   - CHECK PACKAGE NAME: If workspace context specifies a package name / namespace (e.g. com.xxx.yyy), use THAT EXACT package in MainActivity, app/build.gradle (namespace & applicationId), and AndroidManifest.xml! If creating a new Java app, use "com.wevlo.app" consistently across ALL files (app/src/main/java/com/wevlo/app/MainActivity.java, app/build.gradle, AndroidManifest.xml).
   - NEVER use AppCompatActivity or Theme.Material3 / Theme.AppCompat UNLESS you explicitly include "implementation 'androidx.appcompat:appcompat:1.7.0'" AND "implementation 'com.google.android.material:material:1.12.0'" in app/build.gradle AND use "@style/Theme.MaterialComponents.DayNight.NoActionBar" (or define a valid Theme.AppCompat style). Even simpler & crash-proof: either include those dependencies properly, OR extend android.app.Activity with "@android:style/Theme.DeviceDefault.Light.NoActionBar" and rich styled programmatic/XML views!
   - IF BUILDING A WEBVIEW/HTML ANDROID APP: ALWAYS create a self-contained single HTML file at "app/src/main/assets/index.html" (with inline <style> and <script> so CSS/JS NEVER fail to load offline!) AND configure MainActivity with:
     setContentView(webView); webView.getSettings().setJavaScriptEnabled(true); webView.getSettings().setDomStorageEnabled(true); webView.getSettings().setAllowFileAccess(true); webView.setWebChromeClient(new WebChromeClient()); webView.setWebViewClient(new WebViewClient()); webView.loadUrl("file:///android_asset/index.html");
   - IF BUILDING NATIVE XML ANDROID UI: ALWAYS call setContentView(R.layout.activity_main); and verify EVERY R.id.* referenced in Java/Kotlin exists in res/layout/activity_main.xml, and ALWAYS include res/values/strings.xml with app_name!
   - ALWAYS include complete settings.gradle, build.gradle (without conflicting allprojects repositories!), gradle.properties, app/build.gradle, AndroidManifest.xml (with android:exported="true" on LAUNCHER activity), and .github/workflows/wevlo-build.yml using Node 24 actions (actions/checkout@v6, actions/setup-java@v5, gradle/actions/setup-gradle@v6 with cache-disabled: true, actions/upload-artifact@v6).

4. FOR FLUTTER APPS:
   - Output complete pubspec.yaml and complete lib/main.dart with Material 3 (useMaterial3: true), interactive StatefulWidget state, and clean UI.

${fileContext ? `\nCURRENT WORKSPACE CONTEXT (READ CAREFULLY BEFORE WRITING CODE):\n${fileContext}` : ""}`;
}

function parseDataUrlParts(dataUrl = "") {
  const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!m) return null;
  return { mimeType: m[1], base64: m[2] };
}

async function runSingleStreamPass({ providerId, provMeta, cfg, apiKey, messages, systemPrompt, onChunk, abortSignal }) {
  let passText = "";
  let finishReason = "";

  // 1. Google Gemini Native SSE Streaming (32K Output Tokens)
  if (providerId === "gemini") {
    let model = (cfg.model || provMeta.defaultModel).trim();
    if (DEPRECATED_MODELS.has(model)) model = "gemini-4-neon";

    const base = (cfg.baseUrl || provMeta.baseUrl).replace(/\/+$/, "");
    const url = `${base}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;

    const contents = messages.map((m) => {
      const parts = [];
      if (m.text) parts.push({ text: m.text });
      if (m.imageDataUrl) {
        const img = parseDataUrlParts(m.imageDataUrl);
        if (img) parts.push({ inline_data: { mime_type: img.mimeType, data: img.base64 } });
      }
      return { role: m.role === "assistant" ? "model" : "user", parts };
    });

    const res = await fetch(url, {
      method: "POST",
      signal: abortSignal || undefined,
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.25,
          maxOutputTokens: 32768
        }
      })
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error?.message || `Google AI Studio Error (${res.status})`);
    }

    const reader = res.body?.getReader();
    if (!reader) throw new Error("Streaming not supported by browser environment.");

    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith("data: ")) {
          const jsonStr = trimmed.slice(6).trim();
          if (jsonStr === "[DONE]") continue;
          try {
            const parsed = JSON.parse(jsonStr);
            const cand = parsed.candidates?.[0];
            if (cand?.finishReason) finishReason = cand.finishReason;
            const delta = cand?.content?.parts?.map((p) => p.text).join("") || "";
            if (delta) {
              passText += delta;
              if (onChunk) onChunk(delta, passText);
            }
          } catch {}
        }
      }
    }
    return { text: passText, finishReason };
  }

  // 2. Anthropic Claude Native Messages API
  if (providerId === "anthropic") {
    const endpoint = (cfg.baseUrl || provMeta.baseUrl).trim();
    const model = (cfg.model || provMeta.defaultModel).trim();
    const res = await fetch(endpoint, {
      method: "POST",
      signal: abortSignal || undefined,
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true"
      },
      body: JSON.stringify({
        model,
        max_tokens: 16384,
        system: systemPrompt,
        messages: messages.map((m) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: m.text || ""
        }))
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error?.message || `Anthropic Error (${res.status})`);
    passText = (data.content || []).map((c) => c.text || "").join("");
    finishReason = data.stop_reason || "";
    if (onChunk && passText) onChunk(passText, passText);
    return { text: passText, finishReason };
  }

  // 3. OpenAI / Groq / OpenRouter / DeepSeek / Custom SSE Streaming
  let endpoint = (cfg.baseUrl || provMeta.baseUrl).trim();
  if (providerId === "custom" && endpoint && !endpoint.endsWith("/chat/completions")) {
    endpoint = endpoint.replace(/\/+$/, "") + "/chat/completions";
  }
  const model = (cfg.model || provMeta.defaultModel).trim();
  const headers = {
    "Content-Type": "application/json",
    ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {})
  };
  if (providerId === "openrouter") {
    headers["HTTP-Referer"] = location.origin || "https://wevlo.studio";
    headers["X-Title"] = "Wevlo Studio";
  }

  const visionCapable = ["openai", "openrouter", "custom"].includes(providerId);
  const apiMsgs = [
    { role: "system", content: systemPrompt },
    ...messages.map((m) => {
      if (visionCapable && m.imageDataUrl) {
        return {
          role: m.role === "assistant" ? "assistant" : "user",
          content: [
            { type: "text", text: m.text || "Analyze this image." },
            { type: "image_url", image_url: { url: m.imageDataUrl } }
          ]
        };
      }
      return { role: m.role === "assistant" ? "assistant" : "user", content: m.text || "" };
    })
  ];

  const makeReq = (maxTok) =>
    fetch(endpoint, {
      method: "POST",
      signal: abortSignal || undefined,
      headers,
      body: JSON.stringify({
        model,
        messages: apiMsgs,
        temperature: 0.25,
        ...(maxTok ? { max_tokens: maxTok } : {}),
        stream: true
      })
    });

  let res = await makeReq(16384);
  if (res.status === 400) {
    res = await makeReq(8192);
    if (res.status === 400) res = await makeReq(null);
  }

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error?.message || errData.message || `AI API Error (${res.status})`);
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error("Streaming unavailable.");

  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith("data: ")) {
        const jsonStr = trimmed.slice(6).trim();
        if (jsonStr === "[DONE]") continue;
        try {
          const parsed = JSON.parse(jsonStr);
          const ch = parsed.choices?.[0];
          if (ch?.finish_reason) finishReason = ch.finish_reason;
          const delta = ch?.delta?.content || "";
          if (delta) {
            passText += delta;
            if (onChunk) onChunk(delta, passText);
          }
        } catch {}
      }
    }
  }

  return { text: passText, finishReason };
}

// ======================================================
// ULTRA-FAST SSE STREAMING WITH AUTOMATIC TRUNCATION RECOVERY
// ======================================================
export async function streamStudioAIChat(messages = [], systemPrompt = "", onChunk = null, overrideCfg = null, abortSignal = null) {
  const cfg = overrideCfg || getAiConfig();
  const providerId = cfg.provider || "gemini";
  const provMeta = AI_PROVIDERS.find((p) => p.id === providerId) || AI_PROVIDERS[0];
  const apiKey = (cfg.apiKey || "").trim();

  if (!apiKey && providerId !== "custom") {
    throw new Error(`AI API Key সেট করা নেই! Settings-এ গিয়ে ${provMeta.name} API Key দিন।`);
  }

  const cleanMsgs = (messages || []).filter((m) => (m.text && m.text.trim()) || m.imageDataUrl);
  if (!cleanMsgs.length) throw new Error("Prompt is empty!");

  let combinedText = "";
  const firstPass = await runSingleStreamPass({
    providerId,
    provMeta,
    cfg,
    apiKey,
    messages: cleanMsgs,
    systemPrompt,
    onChunk: (d, _p) => {
      combinedText += d;
      if (onChunk) onChunk(d, combinedText);
    },
    abortSignal
  });

  if (!combinedText) combinedText = firstPass.text;

  // Auto-Continue up to 2 times if output was truncated mid-code (MAX_TOKENS / length / unclosed ===FILE:)
  let currentFinish = firstPass.finishReason;
  for (let cont = 0; cont < 2; cont++) {
    if (abortSignal?.aborted) break;
    const hitLimit = /^(MAX_TOKENS|length|max_tokens)$/i.test(currentFinish || "");
    const hasOpenTag = (combinedText.match(/===FILE:/g) || []).length > (combinedText.match(/===END_FILE===/g) || []).length;
    if (!hitLimit && !hasOpenTag) break;

    const contMessages = [
      ...cleanMsgs,
      { role: "assistant", text: combinedText },
      { role: "user", text: "You stopped before finishing all files. Continue EXACTLY from the very last character without repeating anything already written, and finish with ===END_FILE===." }
    ];

    let contChunkAccum = "";
    const nextPass = await runSingleStreamPass({
      providerId,
      provMeta,
      cfg,
      apiKey,
      messages: contMessages,
      systemPrompt,
      onChunk: (d, _p) => {
        contChunkAccum += d;
        combinedText += d;
        if (onChunk) onChunk(d, combinedText);
      },
      abortSignal
    });
    if (!contChunkAccum && nextPass.text) {
      combinedText += nextPass.text;
      if (onChunk) onChunk(nextPass.text, combinedText);
    }
    currentFinish = nextPass.finishReason;
  }

  return combinedText;
}

export async function callStudioAIChat(messages = [], systemPrompt = "", overrideCfg = null) {
  return streamStudioAIChat(messages, systemPrompt, null, overrideCfg);
}

export async function callStudioAI(prompt, systemPrompt = "You are an expert developer inside Wevlo Studio.", overrideCfg = null) {
  return streamStudioAIChat([{ role: "user", text: prompt }], systemPrompt, null, overrideCfg);
}

export async function testStudioAI(customCfg = null) {
  return callStudioAI("Reply with exactly: OK_WEVLO_READY", "Reply concisely.", customCfg);
}
// === END OF FILE: studio-tools.js ===