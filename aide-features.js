// === START: aide-features.js — PART 1 OF 2 ===
// AIDE Advanced Engine (Java, Kotlin, Dart/Flutter, Python, JS, XML, YAML, Markdown + Find/Replace + Format)

import { formatCodeByPath } from "./studio-tools.js";

let cmLoadingPromise = null;
export async function ensureCodeMirror() {
  if (window.CodeMirror && window.CodeMirror.modes?.clike) return window.CodeMirror;
  if (cmLoadingPromise) return cmLoadingPromise;

  const base = "https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.20";
  const addCss = (href) => {
    if (document.querySelector(`link[href="${href}"]`)) return;
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = href;
    document.head.appendChild(l);
  };
  const addJs = (src, optional = false) =>
    new Promise((res, rej) => {
      if (document.querySelector(`script[src="${src}"]`)) return res();
      const s = document.createElement("script");
      s.src = src;
      s.onload = res;
      s.onerror = optional ? res : rej;
      document.head.appendChild(s);
    });

  cmLoadingPromise = (async () => {
    addCss(`${base}/codemirror.min.css`);
    addCss(`${base}/theme/dracula.min.css`);
    addCss(`${base}/addon/hint/show-hint.min.css`);
    await addJs(`${base}/codemirror.min.js`);
    await addJs(`${base}/mode/clike/clike.min.js`);
    await addJs(`${base}/mode/xml/xml.min.js`);
    await addJs(`${base}/mode/groovy/groovy.min.js`);
    await addJs(`${base}/mode/javascript/javascript.min.js`);
    await addJs(`${base}/mode/css/css.min.js`);
    await addJs(`${base}/mode/htmlmixed/htmlmixed.min.js`);
    await addJs(`${base}/mode/dart/dart.min.js`, true);
    await addJs(`${base}/mode/python/python.min.js`, true);
    await addJs(`${base}/mode/yaml/yaml.min.js`, true);
    await addJs(`${base}/mode/markdown/markdown.min.js`, true);
    await addJs(`${base}/mode/properties/properties.min.js`, true);
    await addJs(`${base}/addon/edit/closebrackets.min.js`);
    await addJs(`${base}/addon/edit/matchbrackets.min.js`);
    await addJs(`${base}/addon/hint/show-hint.min.js`);
    await addJs(`${base}/addon/search/searchcursor.min.js`, true);
    return window.CodeMirror;
  })();

  return cmLoadingPromise;
}

const HINTS_BY_TYPE = {
  java: [
    "Activity",
    "onCreate(Bundle savedInstanceState)",
    "setContentView(R.layout.activity_main);",
    "Toast.makeText(this, \"\", Toast.LENGTH_SHORT).show();",
    "Intent",
    "WebView",
    "LinearLayout",
    "TextView",
    "Button"
  ],
  kt: [
    "override fun onCreate(savedInstanceState: Bundle?)",
    "setContentView(R.layout.activity_main)",
    "Toast.makeText(this, \"\", Toast.LENGTH_SHORT).show()",
    "val layout = LinearLayout(this)",
    "Button(this).apply { }"
  ],
  dart: [
    "StatelessWidget",
    "StatefulWidget",
    "Scaffold(",
    "AppBar(title: const Text(''))",
    "Center(child: )",
    "ElevatedButton(onPressed: () {}, child: const Text(''))",
    "setState(() {})",
    "Column(children: [])"
  ],
  py: [
    "from kivy.app import App",
    "from kivy.uix.button import Button",
    "from kivy.uix.label import Label",
    "from kivy.uix.boxlayout import BoxLayout",
    "def build(self):"
  ],
  xml: [
    "android:layout_width=\"match_parent\"",
    "android:layout_height=\"wrap_content\"",
    "android:orientation=\"vertical\"",
    "android:text=\"\"",
    "android:background=\"#6D28D9\"",
    "<TextView",
    "<Button",
    "<EditText",
    "<androidx.cardview.widget.CardView"
  ],
  gradle: [
    "implementation 'androidx.appcompat:appcompat:1.7.0'",
    "implementation 'com.google.android.material:material:1.12.0'",
    "compileSdk 34",
    "minSdk 24",
    "targetSdk 34"
  ],
  html: [
    "<!DOCTYPE html>",
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />",
    "<link rel=\"stylesheet\" href=\"\" />",
    "<script src=\"\"></script>"
  ],
  css: [
    "display: flex;",
    "justify-content: center;",
    "align-items: center;",
    "border-radius: 16px;",
    "background-color: #6d28d9;"
  ],
  js: [
    "document.getElementById(\"\")",
    "addEventListener(\"click\", () => {})",
    "console.log()",
    "fetch(\"\")"
  ],
  yml: [
    "name: Build",
    "on:",
    "  workflow_dispatch:",
    "permissions:",
    "  contents: write",
    "jobs:",
    "  build:",
    "    runs-on: ubuntu-latest",
    "    steps:",
    "      - uses: actions/checkout@v4"
  ]
};

export function escapeHtmlSafe(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function mountCodeMirror({ hostId, value, filePath, errorLines = [], onChange, onCursor }) {
  const host = document.getElementById(hostId);
  if (!host) return null;
  const CM = await ensureCodeMirror();
  const latestHost = document.getElementById(hostId);
  if (!latestHost) return null;

  const mode =
    filePath.endsWith(".java")
      ? "text/x-java"
      : filePath.endsWith(".kt") || filePath.endsWith(".kts")
      ? "text/x-kotlin"
      : filePath.endsWith(".dart")
      ? "application/dart"
      : filePath.endsWith(".py")
      ? "text/x-python"
      : filePath.endsWith(".yaml") || filePath.endsWith(".yml")
      ? "text/x-yaml"
      : filePath.endsWith(".md")
      ? "text/x-markdown"
      : filePath.endsWith(".properties") || filePath.endsWith(".spec")
      ? "text/x-properties"
      : filePath.endsWith(".json")
      ? "application/json"
      : filePath.endsWith(".xml")
      ? "application/xml"
      : filePath.endsWith(".gradle")
      ? "text/x-groovy"
      : filePath.endsWith(".css")
      ? "text/css"
      : filePath.endsWith(".js")
      ? "text/javascript"
      : "htmlmixed";

  const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;

  latestHost.innerHTML = "";
  const cm = CM(latestHost, {
    value: value || "",
    mode,
    theme: "dracula",
    lineNumbers: true,
    inputStyle: isTouch ? "contenteditable" : "textarea",
    spellcheck: false,
    autocorrect: false,
    autocapitalize: false,
    autoCloseBrackets: true,
    matchBrackets: true,
    lineWrapping: false,
    tabSize: 2,
    indentUnit: 2,
    extraKeys: { "Ctrl-Space": (editor) => showAndroidHints(editor, filePath) }
  });

  cm.setSize("100%", "100%");
  cm.on("change", () => onChange(cm.getValue()));
  cm.on("cursorActivity", () => {
    const cur = cm.getCursor();
    if (onCursor) onCursor(cur.line + 1, cur.ch + 1);
  });

  errorLines.forEach((ln) => {
    if (ln > 0 && ln <= cm.lineCount()) {
      cm.addLineClass(ln - 1, "background", "bg-rose-500/20");
    }
  });

  setTimeout(() => cm.refresh(), 60);
  window.__wevloCM = cm;
  window.__wevloCMPath = filePath;
  window.__wevloCMHostId = hostId;
  return cm;
}

export async function runEditorToolbarAction(action, showToast) {
  const cm = window.__wevloCM;
  if (!cm) return;
  if (action === "all") {
    cm.execCommand("selectAll");
    cm.focus();
  } else if (action === "clear") {
    cm.setValue("");
    cm.focus();
    showToast?.("Editor cleared!", "info");
  } else if (action === "copy") {
    const txt = cm.getSelection() || cm.getValue();
    try {
      await navigator.clipboard.writeText(txt);
      showToast?.("Code copied!", "success");
    } catch {
      showToast?.("Clipboard permission denied!", "error");
    }
  } else if (action === "paste") {
    try {
      const txt = await navigator.clipboard.readText();
      if (!txt) return showToast?.("Clipboard is empty!", "error");
      cm.replaceSelection(txt);
      cm.focus();
      showToast?.("Code pasted!", "success");
    } catch {
      showToast?.("Clipboard blocked by browser. Use keyboard paste.", "error");
    }
  } else if (action === "undo") {
    cm.undo();
    cm.focus();
  } else if (action === "redo") {
    cm.redo();
    cm.focus();
  } else if (action === "format") {
    const cur = cm.getCursor();
    const formatted = formatCodeByPath(cm.getValue(), window.__wevloCMPath || "");
    cm.setValue(formatted);
    cm.setCursor(Math.min(cur.line, cm.lineCount() - 1), cur.ch);
    cm.focus();
    showToast?.("Code formatted!", "success");
  }
}

export function findNextInEditor(query, showToast) {
  const cm = window.__wevloCM;
  if (!cm || !query) return;
  const from = cm.getCursor("to");
  let cursor = cm.getSearchCursor ? cm.getSearchCursor(query, from, { caseFold: true }) : null;
  if (cursor && cursor.findNext()) {
    cm.setSelection(cursor.from(), cursor.to());
    cm.scrollIntoView({ from: cursor.from(), to: cursor.to() }, 100);
    return true;
  }
  if (cursor) {
    cursor = cm.getSearchCursor(query, { line: 0, ch: 0 }, { caseFold: true });
    if (cursor.findNext()) {
      cm.setSelection(cursor.from(), cursor.to());
      cm.scrollIntoView({ from: cursor.from(), to: cursor.to() }, 100);
      return true;
    }
  }
  showToast?.(`"${query}" not found!`, "info");
  return false;
}

export function replaceInEditor(query, replacement = "", replaceAll = false, showToast) {
  const cm = window.__wevloCM;
  if (!cm || !query) return;
  if (replaceAll) {
    const val = cm.getValue();
    const esc = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(esc, "gi");
    const count = (val.match(regex) || []).length;
    if (!count) return showToast?.(`"${query}" not found!`, "info");
    cm.setValue(val.replace(regex, replacement));
    showToast?.(`Replaced ${count} match(es)!`, "success");
    return;
  }
  const sel = cm.getSelection();
  if (sel && sel.toLowerCase() === query.toLowerCase()) {
    cm.replaceSelection(replacement);
    findNextInEditor(query, showToast);
  } else if (findNextInEditor(query, showToast)) {
    cm.replaceSelection(replacement);
    findNextInEditor(query, showToast);
  }
}

export function showAndroidHints(cm, filePath) {
  const CM = window.CodeMirror;
  if (!CM || !cm) return;
  const cur = cm.getCursor();
  const token = cm.getTokenAt(cur);
  const word = token.string.trim();
  const ext = (filePath || "").split(".").pop();
  const pool = HINTS_BY_TYPE[ext === "yaml" ? "yml" : ext === "kts" ? "kt" : ext] || HINTS_BY_TYPE.java;
  const matches = word ? pool.filter((h) => h.toLowerCase().includes(word.toLowerCase())) : pool;
  CM.showHint(
    cm,
    () => ({
      list: matches.length ? matches : pool,
      from: CM.Pos(cur.line, token.start),
      to: CM.Pos(cur.line, token.end)
    }),
    { completeSingle: false }
  );
}
// === END: aide-features.js — PART 1 OF 2 ===// Created with Wevlo Studio
// === START: aide-features.js — PART 2 OF 2 ===

export const XML_WIDGET_SELECTOR = "TextView, Button, EditText, ImageView, Switch, CheckBox, ProgressBar";

export function renderVisualXmlDesigner(xmlStr, selectedIdx = 0) {
  let doc;
  try {
    doc = new DOMParser().parseFromString(xmlStr || "<LinearLayout/>", "text/xml");
    if (doc.querySelector("parsererror")) throw new Error();
  } catch {
    return `<div class="p-6 text-center text-rose-400 text-xs font-bold">Invalid XML syntax — fix tags in Code view first.</div>`;
  }

  const widgets = Array.from(doc.querySelectorAll(XML_WIDGET_SELECTOR));
  const attr = (el, name, def = "") => el.getAttribute("android:" + name) || def;
  const safeIdx = Math.min(Math.max(0, selectedIdx), Math.max(0, widgets.length - 1));
  const sel = widgets[safeIdx] || null;

  const previewHtml = widgets.length
    ? widgets
        .map((w, idx) => {
          const tag = w.tagName;
          const txt = escapeHtmlSafe(attr(w, "text", tag));
          const color = escapeHtmlSafe(attr(w, "textColor", tag === "Button" ? "#FFFFFF" : "#0F172A"));
          const bg = escapeHtmlSafe(attr(w, "background", tag === "Button" ? "#6D28D9" : "transparent"));
          const sizeRaw = attr(w, "textSize", tag === "Button" ? "13sp" : "14sp");
          const pxSize = Math.min(30, Math.max(10, parseInt(sizeRaw, 10) || 14));
          const padRaw = attr(w, "padding", "");
          const padPx = padRaw ? Math.min(28, parseInt(padRaw, 10) || 0) : 0;
          const ring = idx === safeIdx ? "ring-2 ring-amber-400" : "";
          const styleStr = `color:${color};font-size:${pxSize}px;${bg !== "transparent" ? `background:${bg};` : ""}${padPx ? `padding:${padPx}px;` : ""}`;

          if (tag === "Button") {
            return `<button onclick="selectXmlWidget(${idx})" style="background:${bg === "transparent" ? "#6D28D9" : bg};color:${color};font-size:${pxSize}px;" class="w-full py-2.5 px-4 rounded-xl font-bold shadow ${ring}">${txt}</button>`;
          }
          if (tag === "EditText") {
            return `<div onclick="selectXmlWidget(${idx})" style="${styleStr}" class="w-full border border-slate-300 bg-white rounded-xl px-3 py-2 text-slate-400 text-left ${ring}">${txt || "Input..."}</div>`;
          }
          if (tag === "ImageView") {
            return `<div onclick="selectXmlWidget(${idx})" class="w-20 h-20 mx-auto rounded-2xl bg-purple-100 text-purple-600 flex items-center justify-center text-xs font-bold ${ring}">IMG</div>`;
          }
          if (tag === "Switch" || tag === "CheckBox") {
            return `<div onclick="selectXmlWidget(${idx})" style="${styleStr}" class="w-full flex items-center justify-between px-2 py-1.5 rounded-xl bg-white/80 border border-slate-200 ${ring}"><span class="font-semibold">${txt}</span><span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-600 text-white">${tag === "Switch" ? "ON" : "✓"}</span></div>`;
          }
          if (tag === "ProgressBar") {
            return `<div onclick="selectXmlWidget(${idx})" class="w-8 h-8 mx-auto rounded-full border-4 border-purple-200 border-t-purple-600 animate-spin ${ring}"></div>`;
          }
          return `<p onclick="selectXmlWidget(${idx})" style="${styleStr}" class="font-bold py-1 px-2 rounded ${ring}">${txt}</p>`;
        })
        .join("")
    : `<p class="text-xs text-slate-400">No widgets yet — tap "+ Add" above!</p>`;

  return `
    <div class="flex-1 overflow-y-auto p-3 space-y-3 bg-[#121024]">
      <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        ${["TextView", "Button", "EditText", "ImageView", "Switch", "CheckBox", "ProgressBar"]
          .map((t) => `<button onclick="addXmlWidget('${t}')" class="px-3 py-1.5 rounded-xl bg-[#242047] hover:bg-purple-600 text-xs font-bold text-purple-200 shrink-0">+ ${t}</button>`)
          .join("")}
      </div>
      <div class="bg-[#1b1836] rounded-3xl p-4 flex justify-center border border-[#2d2854]">
        <div class="w-[240px] min-h-[300px] bg-[#f8f7fc] text-slate-900 rounded-[28px] border-[6px] border-slate-950 shadow-2xl overflow-hidden flex flex-col">
          <div class="bg-purple-700 text-white text-[11px] font-bold px-4 py-2 flex justify-between items-center">
            <span>Android Layout</span>
            <span class="text-[9px] opacity-80">${widgets.length} views</span>
          </div>
          <div class="flex-1 p-4 flex flex-col justify-center items-center gap-3 overflow-y-auto">${previewHtml}</div>
        </div>
      </div>
      ${
        sel
          ? `<div class="bg-[#191632] border border-[#2f2a57] rounded-2xl p-3.5 space-y-3 text-xs">
              <div class="flex justify-between items-center gap-2">
                <b class="text-purple-300">&lt;${sel.tagName}&gt;</b>
                <div class="flex items-center gap-1.5">
                  <button onclick="moveXmlWidget(${safeIdx}, -1)" title="Move Up" class="px-2 py-1 rounded-lg bg-[#27234a] text-slate-200 font-bold">↑</button>
                  <button onclick="moveXmlWidget(${safeIdx}, 1)" title="Move Down" class="px-2 py-1 rounded-lg bg-[#27234a] text-slate-200 font-bold">↓</button>
                  <button onclick="deleteXmlWidget(${safeIdx})" class="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 font-bold">Remove</button>
                </div>
              </div>
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="text-slate-400">Text</label>
                  <input value="${escapeHtmlSafe(attr(sel, "text"))}" oninput="updateXmlWidgetProp(${safeIdx},'text',this.value)" class="w-full mt-1 bg-[#121024] border border-[#342f61] rounded-lg px-2.5 py-1.5 text-white" />
                </div>
                <div>
                  <label class="text-slate-400">ID (e.g. @+id/btn1)</label>
                  <input value="${escapeHtmlSafe(attr(sel, "id"))}" oninput="updateXmlWidgetProp(${safeIdx},'id',this.value)" placeholder="@+id/view1" class="w-full mt-1 bg-[#121024] border border-[#342f61] rounded-lg px-2.5 py-1.5 text-white font-mono" />
                </div>
                <div>
                  <label class="text-slate-400">Text Color</label>
                  <input value="${escapeHtmlSafe(attr(sel, "textColor", sel.tagName === "Button" ? "#FFFFFF" : "#0F172A"))}" oninput="updateXmlWidgetProp(${safeIdx},'textColor',this.value)" class="w-full mt-1 bg-[#121024] border border-[#342f61] rounded-lg px-2.5 py-1.5 text-white font-mono" />
                </div>
                <div>
                  <label class="text-slate-400">Background</label>
                  <input value="${escapeHtmlSafe(attr(sel, "background", sel.tagName === "Button" ? "#6D28D9" : ""))}" oninput="updateXmlWidgetProp(${safeIdx},'background',this.value)" placeholder="#6D28D9" class="w-full mt-1 bg-[#121024] border border-[#342f61] rounded-lg px-2.5 py-1.5 text-white font-mono" />
                </div>
                <div>
                  <label class="text-slate-400">Text Size</label>
                  <input value="${escapeHtmlSafe(attr(sel, "textSize", "15sp"))}" oninput="updateXmlWidgetProp(${safeIdx},'textSize',this.value)" placeholder="16sp" class="w-full mt-1 bg-[#121024] border border-[#342f61] rounded-lg px-2.5 py-1.5 text-white font-mono" />
                </div>
                <div>
                  <label class="text-slate-400">Padding</label>
                  <input value="${escapeHtmlSafe(attr(sel, "padding", "8dp"))}" oninput="updateXmlWidgetProp(${safeIdx},'padding',this.value)" placeholder="12dp" class="w-full mt-1 bg-[#121024] border border-[#342f61] rounded-lg px-2.5 py-1.5 text-white font-mono" />
                </div>
              </div>
            </div>`
          : ""
      }
    </div>`;
}

export async function encryptGithubSecret(publicKeyB64, secretValue) {
  if (!window.sodium) {
    await new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/libsodium-wrappers@0.7.15/dist/browsers/sodium.min.js";
      s.onload = res;
      s.onerror = rej;
      document.head.appendChild(s);
    });
  }
  await window.sodium.ready;
  const binKey = window.sodium.from_base64(publicKeyB64, window.sodium.base64_variants.ORIGINAL);
  const binSec = window.sodium.from_string(secretValue);
  return window.sodium.to_base64(window.sodium.crypto_box_seal(binSec, binKey), window.sodium.base64_variants.ORIGINAL);
}
// === END: aide-features.js — PART 2 OF 2 ===