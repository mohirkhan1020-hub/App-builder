// === START OF FILE: firebase-sync.js ===
// Firestore Cloud Sync + Pro Android WebView Java Source Generator

import {
  getFirestore,
  doc,
  getDoc,
  setDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ======================================================
// 1. Firebase Firestore Cloud Sync
// ======================================================
export async function syncWorkspaceToCloud(fbApp, user, state) {
  if (!fbApp || !user) throw new Error("Sign in with Google or Email first!");
  const db = getFirestore(fbApp);
  const payload = {
    updatedAt: new Date().toISOString(),
    profile: state.profile || {},
    projects: (state.projects || []).slice(0, 40),
    buildHistory: (state.buildHistory || []).slice(0, 25),
    web2app: state.web2app || {}
  };
  await setDoc(doc(db, "wevlo_studios", user.uid), payload, { merge: true });
  return payload.updatedAt;
}

export async function pullWorkspaceFromCloud(fbApp, user) {
  if (!fbApp || !user) throw new Error("Sign in with Google or Email first!");
  const db = getFirestore(fbApp);
  const snap = await getDoc(doc(db, "wevlo_studios", user.uid));
  if (!snap.exists()) return null;
  return snap.data();
}

// ======================================================
// 2. Pro Android WebView Java Generator (No External Dependencies)
// ======================================================
export function generateProWebViewJavaSource(opts = {}) {
  const {
    mode = "url", // "url" or "html"
    url = "https://example.com",
    htmlBase64 = "",
    appName = "My App",
    jsEnabled = true,
    domStorage = true,
    fileUpload = true,
    downloadMgr = true,
    offlinePage = true,
    pullRefresh = true,
    externalLinks = true,
    bottomNav = false,
    runtimePerms = []
  } = opts;

  const safeUrl = (url || "https://example.com").replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  const safeApp = (appName || "My App").replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  const permsJavaArr = runtimePerms.map((p) => `"${p}"`).join(", ");

  const loadCode =
    mode === "html"
      ? `String html = new String(Base64.decode("${htmlBase64}", Base64.DEFAULT), StandardCharsets.UTF_8);
        wv.loadDataWithBaseURL("https://wevlo.local/", html, "text/html", "UTF-8", null);`
      : `wv.loadUrl(HOME_URL);`;

  const offlineHtml = `<html><body style=\\"margin:0;display:grid;place-items:center;height:100vh;font-family:sans-serif;background:#f8fafc;color:#0f172a;text-align:center;padding:24px\\"><div><div style=\\"font-size:48px\\">📡</div><h2 style=\\"margin:8px 0\\">No Internet Connection</h2><p style=\\"color:#64748b;font-size:14px\\">Please check your Wi-Fi or mobile data and try again.</p><button onclick=\\"history.back()\\" style=\\"margin-top:14px;padding:12px 24px;border:none;border-radius:99px;background:#7c3aed;color:#fff;font-weight:bold;font-size:14px\\">Retry</button></div></body></html>`;

  return `import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private static final String HOME_URL = "${safeUrl}";
    private static final int FILE_CHOOSER_REQ = 1001;
    private WebView wv;
    private ValueCallback<Uri[]> fileCallback;
    private float startY = 0;
    private long lastBackPress = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setLayoutParams(new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        wv = new WebView(this);
        LinearLayout.LayoutParams wvParams = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f);
        wv.setLayoutParams(wvParams);

        WebSettings s = wv.getSettings();
        s.setJavaScriptEnabled(${!!jsEnabled});
        s.setDomStorageEnabled(${!!domStorage});
        s.setAllowFileAccess(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);

        wv.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (Build.VERSION.SDK_INT >= 21 && request != null && request.getUrl() != null) {
                    return handleCustomUrl(request.getUrl().toString());
                }
                return false;
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleCustomUrl(url);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                ${offlinePage ? `if (Build.VERSION.SDK_INT >= 23 && req != null && req.isForMainFrame()) {
                    view.loadDataWithBaseURL(null, "${offlineHtml}", "text/html", "UTF-8", null);
                }` : ""}
            }
        });

        wv.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
                ${fileUpload ? `if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = filePathCallback;
                try {
                    Intent i = fileChooserParams.createIntent();
                    startActivityForResult(i, FILE_CHOOSER_REQ);
                    return true;
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }` : `return super.onShowFileChooser(webView, filePathCallback, fileChooserParams);`}
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                callback.invoke(origin, true, false);
            }

            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                if (Build.VERSION.SDK_INT >= 21) {
                    runOnUiThread(() -> request.grant(request.getResources()));
                }
            }
        });

        ${downloadMgr ? `wv.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
            try {
                DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
                req.setMimeType(mimeType);
                String fname = URLUtil.guessFileName(url, contentDisposition, mimeType);
                req.setTitle(fname);
                req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fname);
                DownloadManager dm = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                if (dm != null) dm.enqueue(req);
                Toast.makeText(MainActivity.this, "Downloading " + fname, Toast.LENGTH_SHORT).show();
            } catch (Exception e) {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
            }
        });` : ""}

        ${pullRefresh ? `wv.setOnTouchListener((v, event) -> {
            if (event.getAction() == MotionEvent.ACTION_DOWN) startY = event.getY();
            else if (event.getAction() == MotionEvent.ACTION_UP) {
                if (wv.getScrollY() == 0 && (event.getY() - startY) > 260) {
                    wv.reload();
                    Toast.makeText(MainActivity.this, "Refreshing...", Toast.LENGTH_SHORT).show();
                }
            }
            return false;
        });` : ""}

        root.addView(wv);
        ${bottomNav ? `root.addView(buildBottomNavBar());` : ""}
        setContentView(root);

        ${permsJavaArr ? `requestAppPermissions(new String[]{${permsJavaArr}});` : ""}
        ${loadCode}
    }

    private boolean handleCustomUrl(String url) {
        if (url == null) return false;
        ${externalLinks ? `String low = url.toLowerCase();
        if (!low.startsWith("http://") && !low.startsWith("https://") && !low.startsWith("file://") && !low.startsWith("about:") && !low.startsWith("data:")
            || low.contains("wa.me/") || low.contains("api.whatsapp.com") || low.contains("t.me/") || low.contains("play.google.com")) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                return true;
            } catch (Exception ignored) {}
        }` : ""}
        return false;
    }

    ${bottomNav ? `private LinearLayout buildBottomNavBar() {
        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setBackgroundColor(Color.parseColor("#17142E"));
        bar.setPadding(12, 16, 12, 16);
        String[] labels = {"← Back", "⌂ Home", "↻ Reload", "↗ Share"};
        for (int i = 0; i < labels.length; i++) {
            final int idx = i;
            Button btn = new Button(this);
            btn.setText(labels[i]);
            btn.setTextColor(Color.WHITE);
            btn.setBackgroundColor(Color.TRANSPARENT);
            btn.setTextSize(12f);
            btn.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            btn.setOnClickListener(v -> {
                if (idx == 0 && wv.canGoBack()) wv.goBack();
                else if (idx == 1) wv.loadUrl(HOME_URL);
                else if (idx == 2) wv.reload();
                else if (idx == 3) {
                    Intent sh = new Intent(Intent.ACTION_SEND);
                    sh.setType("text/plain");
                    sh.putExtra(Intent.EXTRA_TEXT, wv.getUrl() != null ? wv.getUrl() : "${safeApp}");
                    startActivity(Intent.createChooser(sh, "Share"));
                }
            });
            bar.addView(btn);
        }
        return bar;
    }` : ""}

    private void requestAppPermissions(String[] perms) {
        if (Build.VERSION.SDK_INT >= 23) {
            java.util.List<String> needed = new java.util.ArrayList<>();
            for (String p : perms) {
                if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) needed.add(p);
            }
            if (!needed.isEmpty()) requestPermissions(needed.toArray(new String[0]), 2001);
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQ && fileCallback != null) {
            Uri[] results = (Build.VERSION.SDK_INT >= 21) ? WebChromeClient.FileChooserParams.parseResult(resultCode, data) : null;
            fileCallback.onReceiveValue(results);
            fileCallback = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (wv != null && wv.canGoBack()) {
            wv.goBack();
            return;
        }
        long now = System.currentTimeMillis();
        if (now - lastBackPress < 1800) {
            super.onBackPressed();
        } else {
            lastBackPress = now;
            Toast.makeText(this, "Press back again to exit", Toast.LENGTH_SHORT).show();
        }
    }
}
`;
}
// === END OF FILE: firebase-sync.js ===// Created with Wevlo Studio
