// === START OF FILE: studio-tools.js ===
// Multi-Turn AI Chat + Vision + Multi-File App Builder Parser + Auto Model Discovery

// ======================================================
// 1. QR Code Share Modal Helpers
// ======================================================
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

// ======================================================
// 2. Canvas App Icon (mipmap-*) & Splash Generator
// ======================================================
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

// ======================================================
// 3. Lightweight Code Formatter / Beautifier
// ======================================================
function formatXmlOrHtml(code) {
  const cleaned = String(code || "")
    .replace(/>\s+</g, ">\n<")
    .trim();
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

// ======================================================
// 4. Play Store Privacy Policy Generator
// ======================================================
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

// ======================================================
// 5. GitHub Log Cleaner & Error Highlighting Helper
// ======================================================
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

// ======================================================
// 6. Universal AI Engine + Multi-Turn Chat + Multi-File Parser
// ======================================================
export const AI_PROVIDERS = [
  {
    id: "gemini",
    name: "Google AI Studio (Gemini) — Free & Paid",
    defaultModel: "gemini-3.5-flash-lite",
    models: ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.1-pro-preview"],
    keyHint: "AQ.Ab8R... or AIzaSy...",
    keyUrl: "https://aistudio.google.com/apikey",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta"
  },
  {
    id: "openrouter",
    name: "OpenRouter (Free & Paid Models)",
    defaultModel: "deepseek/deepseek-chat-v3-0324:free",
    models: [
      "deepseek/deepseek-chat-v3-0324:free",
      "qwen/qwen-2.5-coder-32b-instruct:free",
      "meta-llama/llama-3.3-70b-instruct:free",
      "google/gemini-3.5-flash-lite",
      "anthropic/claude-3.5-sonnet",
      "openai/gpt-4o"
    ],
    keyHint: "sk-or-v1-...",
    keyUrl: "https://openrouter.ai/keys",
    baseUrl: "https://openrouter.ai/api/v1/chat/completions"
  },
  {
    id: "groq",
    name: "Groq (Ultra-Fast Free & Paid)",
    defaultModel: "llama-3.3-70b-versatile",
    models: ["llama-3.3-70b-versatile", "qwen-qwq-32b", "deepseek-r1-distill-llama-70b", "mixtral-8x7b-32768"],
    keyHint: "gsk_...",
    keyUrl: "https://console.groq.com/keys",
    baseUrl: "https://api.groq.com/openai/v1/chat/completions"
  },
  {
    id: "deepseek",
    name: "DeepSeek API (Paid / Low-Cost)",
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
    models: ["gpt-4o-mini", "gpt-4o", "o3-mini", "gpt-4.1-mini"],
    keyHint: "sk-proj-...",
    keyUrl: "https://platform.openai.com/api-keys",
    baseUrl: "https://api.openai.com/v1/chat/completions"
  },
  {
    id: "anthropic",
    name: "Anthropic Claude",
    defaultModel: "claude-3-5-sonnet-latest",
    models: ["claude-3-5-sonnet-latest", "claude-3-5-haiku-latest", "claude-3-7-sonnet-latest"],
    keyHint: "sk-ant-...",
    keyUrl: "https://console.anthropic.com/settings/keys",
    baseUrl: "https://api.anthropic.com/v1/messages"
  },
  {
    id: "huggingface",
    name: "HuggingFace Inference (Free & Paid)",
    defaultModel: "Qwen/Qwen2.5-Coder-32B-Instruct",
    models: ["Qwen/Qwen2.5-Coder-32B-Instruct", "meta-llama/Llama-3.3-70B-Instruct", "deepseek-ai/DeepSeek-V3"],
    keyHint: "hf_...",
    keyUrl: "https://huggingface.co/settings/tokens",
    baseUrl: "https://router.huggingface.co/v1/chat/completions"
  },
  {
    id: "mistral",
    name: "Mistral / Codestral",
    defaultModel: "codestral-latest",
    models: ["codestral-latest", "mistral-small-latest", "mistral-large-latest"],
    keyHint: "Mistral API key...",
    keyUrl: "https://console.mistral.ai/api-keys/",
    baseUrl: "https://api.mistral.ai/v1/chat/completions"
  },
  {
    id: "custom",
    name: "Custom OpenAI-Compatible API (Any AI)",
    defaultModel: "gpt-4o-mini",
    models: [],
    keyHint: "Any Bearer API key...",
    keyUrl: "",
    baseUrl: "https://api.together.xyz/v1/chat/completions"
  }
];

export function getAiConfig() {
  try {
    const raw = JSON.parse(localStorage.getItem("wevlo_ai_config") || "null");
    if (raw && raw.provider) return raw;
  } catch {}
  return {
    provider: "gemini",
    apiKey: "",
    model: "gemini-3.5-flash-lite",
    baseUrl: ""
  };
}

export function saveAiConfig(cfg) {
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
      .filter((m) => m.id && !/imagen|veo|lyria|embedding|aqa|tts/i.test(m.id));
  } else if (providerId === "openrouter") {
    const res = await fetch("https://openrouter.ai/api/v1/models", {
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {}
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error?.message || `OpenRouter error (${res.status})`);
    list = (data.data || []).map((m) => {
      const p0 = Number(m.pricing?.prompt);
      const c0 = Number(m.pricing?.completion);
      const isFree = m.id.endsWith(":free") || (p0 === 0 && c0 === 0);
      return {
        id: m.id,
        label: m.name ? `${m.name} (${m.id})` : m.id,
        isFree
      };
    });
    list.sort((a, b) => Number(b.isFree) - Number(a.isFree));
  } else if (providerId === "anthropic") {
    const res = await fetch("https://api.anthropic.com/v1/models", {
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true"
      }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error?.message || `Anthropic error (${res.status})`);
    list = (data.data || []).map((m) => ({
      id: m.id,
      label: m.display_name ? `${m.display_name} (${m.id})` : m.id,
      isFree: false
    }));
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
        isFree: providerId === "groq" || providerId === "huggingface" || id.includes(":free")
      };
    });
  }

  if (!list.length) throw new Error("No chat models returned by this provider.");
  saveCachedAiModels(providerId, list);
  return list;
}

export function extractCodeBlockFromAi(text = "") {
  const m = text.match(/```[a-zA-Z0-9_-]*\n([\s\S]*?)```/);
  return m ? m[1].trim() : "";
}

// Parse multi-file output from AI (supports ===FILE: path=== ... ===END_FILE=== AND fenced code blocks with file comments/headings)
export function extractMultiFilesFromAi(text = "") {
  const filesMap = new Map();

  const cleanCodeFences = (raw) => {
    const trimmed = raw.trim();
    const fenceM = trimmed.match(/^```[a-zA-Z0-9_-]*\n([\s\S]*?)```$/);
    return fenceM ? fenceM[1].trim() : trimmed;
  };

  // 1. Primary strict multi-file markers: ===FILE: path=== ... ===END_FILE===
  const tagRegex = /===FILE:\s*([^\n=]+?)===\s*\n([\s\S]*?)===END_FILE===/g;
  let match;
  while ((match = tagRegex.exec(text)) !== null) {
    const path = match[1].trim().replace(/^\/+/, "");
    const content = cleanCodeFences(match[2]);
    if (path && content !== undefined) filesMap.set(path, content);
  }

  // 2. Fallback: Markdown code fences with file path hints inside first line or right before block
  if (filesMap.size === 0) {
    const blockRegex = /(?:^|\n)([^\n]*?)\n```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
    while ((match = blockRegex.exec("\n" + text)) !== null) {
      const prevLine = match[1].trim();
      const lang = (match[2] || "").toLowerCase();
      let code = match[3].trim();
      let path = "";

      // Check first line inside code block: // file: ..., <!-- file: ... -->, # file: ...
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

  return Array.from(filesMap.entries()).map(([path, content]) => ({ path, content }));
}

function parseDataUrlParts(dataUrl = "") {
  const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!m) return null;
  return { mimeType: m[1], base64: m[2] };
}

export async function callStudioAIChat(
  messages = [],
  systemPrompt = "You are an expert AI assistant and Full-Stack Mobile/Web App Builder inside Wevlo Studio.",
  overrideCfg = null
) {
  const cfg = overrideCfg || getAiConfig();
  const providerId = cfg.provider || "gemini";
  const provMeta = AI_PROVIDERS.find((p) => p.id === providerId) || AI_PROVIDERS[0];
  const apiKey = (cfg.apiKey || "").trim();

  if (!apiKey && providerId !== "custom") {
    throw new Error(`AI API Key সেট করা নেই! Settings → AI Assistant-এ গিয়ে আপনার ${provMeta.name} API Key দিন।`);
  }

  const cleanMsgs = (messages || []).filter((m) => (m.text && m.text.trim()) || m.imageDataUrl);
  if (!cleanMsgs.length) throw new Error("Prompt is empty!");

  // 1. Google AI Studio (Gemini Multi-Turn + Vision)
  if (providerId === "gemini") {
    const model = (cfg.model || provMeta.defaultModel).trim();
    const base = (cfg.baseUrl || provMeta.baseUrl).replace(/\/+$/, "");
    const url = `${base}/models/${encodeURIComponent(model)}:generateContent`;

    const contents = cleanMsgs.map((m) => {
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
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error?.message || `Google AI Studio Error (${res.status})`);
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join("\n") || "";
    if (!text) throw new Error("Empty response from Google AI Studio");
    return text;
  }

  // 2. Anthropic Claude Multi-Turn + Vision
  if (providerId === "anthropic") {
    const endpoint = (cfg.baseUrl || provMeta.baseUrl).trim();
    const model = (cfg.model || provMeta.defaultModel).trim();
    const anthropicMsgs = cleanMsgs.map((m) => {
      if (m.imageDataUrl) {
        const img = parseDataUrlParts(m.imageDataUrl);
        if (img) {
          return {
            role: m.role === "assistant" ? "assistant" : "user",
            content: [
              { type: "image", source: { type: "base64", media_type: img.mimeType, data: img.base64 } },
              { type: "text", text: m.text || "Analyze this image." }
            ]
          };
        }
      }
      return { role: m.role === "assistant" ? "assistant" : "user", content: m.text };
    });

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true"
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        system: systemPrompt,
        messages: anthropicMsgs
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error?.message || `Anthropic API Error (${res.status})`);
    return data.content?.map((c) => c.text).join("\n") || "";
  }

  // 3. OpenRouter / Groq / DeepSeek / OpenAI / HuggingFace / Mistral / Custom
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

  const visionCapable = ["openai", "openrouter", "custom", "mistral"].includes(providerId);
  const apiMsgs = [
    { role: "system", content: systemPrompt },
    ...cleanMsgs.map((m) => {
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

  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      messages: apiMsgs,
      temperature: 0.3
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error?.message || data.message || `AI API Error (${res.status})`);
  const out = data.choices?.[0]?.message?.content;
  if (!out) throw new Error("Empty response from AI provider");
  return out;
}

export async function callStudioAI(
  prompt,
  systemPrompt = "You are an expert Android, Flutter, Python, and Web developer inside Wevlo Studio. Explain clearly and provide clean, complete working code inside a markdown code block when fixing or generating code.",
  overrideCfg = null
) {
  return callStudioAIChat([{ role: "user", text: prompt }], systemPrompt, overrideCfg);
}

export async function testStudioAI(customCfg = null) {
  return callStudioAI("Reply with exactly: OK_WEVLO_READY", "Reply concisely.", customCfg);
}
// === END OF FILE: studio-tools.js ===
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
// === END: ai-studio.js — PART 1 OF 2 ===