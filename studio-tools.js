// === START OF FILE: studio-tools.js ===
// QR Share, Canvas Android Icon/Splash Pack, Code Formatter, Privacy Gen & AI Engine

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

  // Center-crop square cover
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

    // Count braces ignoring quoted strings roughly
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
// 5. Client-Side AI Assistant (Gemini / OpenAI / Groq)
// ======================================================
export function getAiConfig() {
  try {
    return JSON.parse(localStorage.getItem("wevlo_ai_config") || "null") || {
      provider: "gemini",
      apiKey: "",
      model: "gemini-2.5-flash"
    };
  } catch {
    return { provider: "gemini", apiKey: "", model: "gemini-2.5-flash" };
  }
}

export function saveAiConfig(cfg) {
  localStorage.setItem("wevlo_ai_config", JSON.stringify(cfg));
}

export function extractCodeBlockFromAi(text = "") {
  const m = text.match(/```[a-zA-Z0-9_-]*\n([\s\S]*?)```/);
  return m ? m[1].trim() : "";
}

export async function callStudioAI(prompt, systemPrompt = "You are an expert Android, Flutter, Python, and Web developer inside Wevlo Studio. Keep explanations concise and provide clean working code inside a markdown code block when fixing or generating code.") {
  const cfg = getAiConfig();
  const apiKey = (cfg.apiKey || "").trim();
  if (!apiKey) {
    throw new Error("AI API Key সেট করা নেই! Settings → AI Assistant-এ গিয়ে আপনার Gemini/OpenAI/Groq API Key দিন।");
  }

  if (cfg.provider === "gemini") {
    const model = cfg.model || "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }]
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error?.message || `Gemini API Error (${res.status})`);
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join("\n") || "";
    if (!text) throw new Error("Empty response from Gemini");
    return text;
  }

  const endpoint =
    cfg.provider === "groq"
      ? "https://api.groq.com/openai/v1/chat/completions"
      : "https://api.openai.com/v1/chat/completions";
  const defaultModel = cfg.provider === "groq" ? "llama-3.3-70b-versatile" : "gpt-4o-mini";
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: cfg.model || defaultModel,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: prompt }
      ],
      temperature: 0.25
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error?.message || `AI API Error (${res.status})`);
  return data.choices?.[0]?.message?.content || "";
}
// === END OF FILE: studio-tools.js ===// Created with Wevlo Studio
