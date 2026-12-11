// Wevlo Studio Pro - Code Completion & Highlighting Engine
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
    return window.CodeMirror;
  })();

  return cmLoadingPromise;
}

export function escapeHtmlSafe(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function replaceInEditor(query, replacement, showToast) {
  const cm = window.__wevloCM;
  if (!cm || !query) return;
  const val = cm.getValue();
  if (val.includes(query)) {
    cm.setValue(val.replaceAll(query, replacement || ""));
    showToast?.("Replaced matches!", "success");
  } else {
    showToast?.(`"${query}" not found!`, "info");
  }
}