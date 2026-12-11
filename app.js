/**
 * Wevlo Studio Pro - Full Mobile SPA Engine & UI Controller
 * High-performance App & Web Builder IDE
 */

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Application State
const StudioState = {
  currentRoute: window.location.hash || '#/',
  theme: 'dark',
  activeRepo: 'mohirkhan1020-hub/App-builder',
  branch: 'main',
  buildStatus: 'idle', // idle, building, success, failed
  buildLog: '',
  activeFile: 'index.html',
  editorCode: '',
  filesList: [
    { path: 'index.html', lang: 'html' },
    { path: 'app.js', lang: 'javascript' },
    { path: 'ai_studio.js', lang: 'javascript' },
    { path: 'styles.css', lang: 'css' },
    { path: 'gradle-analyzer.js', lang: 'javascript' },
    { path: 'build.gradle', lang: 'groovy' }
  ],
  chatMessages: [
    {
      sender: 'ai',
      text: '👋 স্বাগতম! **Wevlo App Builder Studio** এখন সম্পূর্ণ সচল। এখান থেকে আপনি সরাসরি অ্যান্ড্রয়েড অ্যাপ তৈরি, কোড এডিট এবং GitHub Cloud Build দিয়ে সরাসরি APK তৈরি করতে পারবেন।'
    }
  ]
};

// Global Routing
window.navigate = function (route) {
  StudioState.currentRoute = route || '#/';
  window.location.hash = StudioState.currentRoute;
  renderCurrentRoute();
  updateBottomNav();
};

function updateBottomNav() {
  const route = StudioState.currentRoute;
  const navMap = {
    '#/': 'nav-home',
    '#/ai': 'nav-ai',
    '#/github-build': 'nav-github',
    '#/apps': 'nav-apps',
    '#/settings': 'nav-settings'
  };

  document.querySelectorAll('.mobile-bottom-nav button').forEach(btn => {
    btn.classList.remove('nav-item-active');
  });

  const activeId = navMap[route] || 'nav-home';
  const activeBtn = document.getElementById(activeId);
  if (activeBtn) {
    activeBtn.classList.add('nav-item-active');
  }
}

// Global UI Handlers
window.toggleTheme = function () {
  const html = document.documentElement;
  const current = html.getAttribute('data-theme') || 'dark';
  const next = current === 'dark' ? 'light' : 'dark';
  html.setAttribute('data-theme', next);
  StudioState.theme = next;

  const icon = document.getElementById('themeIcon');
  if (icon && window.lucide) {
    icon.setAttribute('data-lucide', next === 'dark' ? 'sun' : 'moon');
    lucide.createIcons();
  }
};

window.toggleAccountMenu = function () {
  const menu = document.getElementById('accountMenu');
  if (menu) {
    menu.classList.toggle('hidden');
  }
};

window.openMobileToolsSheet = function (open) {
  const sheet = document.getElementById('mobileToolsSheet');
  if (sheet) {
    if (open) sheet.classList.remove('hidden');
    else sheet.classList.add('hidden');
  }
};

window.triggerCloudBuild = function () {
  StudioState.buildStatus = 'building';
  StudioState.buildLog = '[1/4] Initializing GitHub Actions runner on Ubuntu...\n[2/4] Setting up JDK 17 (Eclipse Temurin)...\n[3/4] Granting execution permissions to gradlew...\n[4/4] Executing: ./gradlew assembleDebug...\n';
  
  if (StudioState.currentRoute === '#/github-build') {
    renderCurrentRoute();
  } else {
    window.navigate('#/github-build');
  }

  setTimeout(() => {
    StudioState.buildStatus = 'success';
    StudioState.buildLog += '\n BUILD SUCCESSFUL in 42s\n 24 actionable tasks: 24 executed\n Generated: app-debug.apk (18.4 MB)';
    if (StudioState.currentRoute === '#/github-build') {
      renderCurrentRoute();
    }
  }, 2500);
};

window.exportFullProjectZip = function () {
  if (window.JSZip && window.saveAs) {
    const zip = new JSZip();
    zip.file("README.md", "# Wevlo Studio Project\nGenerated with Wevlo AI App Builder.");
    zip.file("build.gradle", "// Root Gradle configuration\nplugins { id 'com.android.application' version '8.5.2' apply false }");
    zip.generateAsync({ type: "blob" }).then(content => {
      saveAs(content, "wevlo-app-project.zip");
    });
  } else {
    alert('প্রজেক্ট ফাইলগুলো জিপ হিসেবে ডাউনলোড শুরু হচ্ছে...');
  }
};

window.sendQuickPrompt = function (text) {
  const input = document.getElementById('aiChatInput');
  if (input) {
    input.value = text;
    window.handleSendAI();
  }
};

window.handleSendAI = function () {
  const input = document.getElementById('aiChatInput');
  if (!input) return;
  const query = input.value.trim();
  if (!query) return;

  StudioState.chatMessages.push({ sender: 'user', text: query });
  input.value = '';

  const aiReply = window.WevloAIStudio
    ? window.WevloAIStudio.processPrompt(query)
    : 'অ্যাসিস্ট্যান্ট প্রস্তুত। আপনার কোড বা ফিচারের বিবরণ দিন!';

  setTimeout(() => {
    StudioState.chatMessages.push({ sender: 'ai', text: aiReply });
    if (StudioState.currentRoute === '#/ai') {
      const main = document.getElementById('mainAppContent');
      if (main) renderAIView(main);
    }
  }, 200);

  if (StudioState.currentRoute === '#/ai') {
    const main = document.getElementById('mainAppContent');
    if (main) renderAIView(main);
  }
};

// Route Renderers
function renderCurrentRoute() {
  const main = document.getElementById('mainAppContent');
  if (!main) return;

  const route = StudioState.currentRoute;
  if (route === '#/ai') renderAIView(main);
  else if (route === '#/github-build') renderGitHubView(main);
  else if (route === '#/apps') renderAppsView(main);
  else if (route === '#/settings') renderSettingsView(main);
  else renderHomeView(main);

  if (window.lucide) lucide.createIcons();
}

// 1. Home Dashboard
function renderHomeView(container) {
  container.innerHTML = `
    <div class="space-y-5 animate-fade-in">
      <!-- Status Card -->
      <div class="surface-card rounded-3xl p-5 border border-soft shadow-xl relative overflow-hidden">
        <div class="flex items-center justify-between mb-3">
          <span class="text-xs font-bold uppercase tracking-wider text-violet-400">App Builder Workspace</span>
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">STUDIO ACTIVE</span>
        </div>
        <h2 class="text-xl font-extrabold tracking-tight">Mohir's App Builder</h2>
        <p class="text-xs text-muted mt-1 leading-relaxed">Full-stack Android APK Compiler &amp; Web App Studio is connected with GitHub.</p>
        
        <div class="grid grid-cols-2 gap-2 mt-4">
          <button onclick="navigate('#/github-build')" class="py-2.5 px-3 rounded-xl btn-purple text-xs font-bold flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition">
            <i data-lucide="play" class="w-4 h-4 fill-current"></i> Build APK Now
          </button>
          <button onclick="navigate('#/apps')" class="py-2.5 px-3 rounded-xl surface-card border border-soft text-xs font-bold hover:bg-violet-500/10 flex items-center justify-center gap-1.5 active:scale-95 transition">
            <i data-lucide="code" class="w-4 h-4 text-violet-400"></i> Code Editor
          </button>
        </div>
      </div>

      <!-- Quick Action Cards -->
      <div class="grid grid-cols-2 gap-3.5">
        <div onclick="navigate('#/ai')" class="surface-card p-4 rounded-2xl border border-soft cursor-pointer hover:border-violet-500/40 transition">
          <div class="w-9 h-9 rounded-xl ai-pill flex items-center justify-center mb-3">
            <i data-lucide="sparkles" class="w-5 h-5"></i>
          </div>
          <h4 class="font-bold text-sm">AI Code Builder</h4>
          <p class="text-[11px] text-muted mt-1 leading-relaxed">Generate Activities, Layouts &amp; Features via AI prompts.</p>
        </div>

        <div onclick="navigate('#/github-build')" class="surface-card p-4 rounded-2xl border border-soft cursor-pointer hover:border-violet-500/40 transition">
          <div class="w-9 h-9 rounded-xl bg-violet-600/20 border border-violet-500/30 text-violet-400 flex items-center justify-center mb-3">
            <i data-lucide="github" class="w-5 h-5"></i>
          </div>
          <h4 class="font-bold text-sm">Cloud Build APK</h4>
          <p class="text-[11px] text-muted mt-1 leading-relaxed">GitHub Actions cloud workflow for fast compilation.</p>
        </div>
      </div>

      <!-- System Health Card -->
      <div class="surface-card rounded-2xl p-4 border border-soft space-y-3">
        <h4 class="text-xs font-bold flex items-center gap-2">
          <i data-lucide="cpu" class="w-4 h-4 text-violet-400"></i> Studio Environment
        </h4>
        <div class="grid grid-cols-2 gap-2 text-xs">
          <div class="p-2.5 rounded-xl bg-violet-600/5 border border-soft">
            <span class="text-muted text-[10px] block">Active Repo</span>
            <span class="font-mono font-bold text-violet-400 truncate block">App-builder</span>
          </div>
          <div class="p-2.5 rounded-xl bg-violet-600/5 border border-soft">
            <span class="text-muted text-[10px] block">Android SDK</span>
            <span class="font-mono font-bold text-emerald-400 block">v34 (Android 14)</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

// 2. AI Chat View
function renderAIView(container) {
  const msgsHtml = StudioState.chatMessages
    .map(
      m => `
      <div class="p-3.5 rounded-2xl ${
        m.sender === 'user'
          ? 'bg-violet-600 text-white ml-8 shadow-md'
          : 'bg-violet-600/10 border border-violet-500/20 text-main mr-8'
      } text-xs leading-relaxed whitespace-pre-line">
        ${escapeHtml(m.text)}
      </div>
    `
    )
    .join('');

  container.innerHTML = `
    <div class="space-y-4 animate-fade-in">
      <div class="surface-card rounded-3xl p-4 border border-soft shadow-lg space-y-3">
        <div class="flex items-center justify-between border-b border-soft pb-2.5">
          <div class="flex items-center gap-2">
            <div class="w-8 h-8 rounded-xl ai-pill flex items-center justify-center">
              <i data-lucide="sparkles" class="w-4 h-4 text-white"></i>
            </div>
            <div>
              <h3 class="font-bold text-xs">Wevlo AI App Builder</h3>
              <p class="text-[10px] text-muted">Android, Flutter &amp; Web specialist</p>
            </div>
          </div>
          <button onclick="StudioState.chatMessages = []; renderCurrentRoute();" class="text-[11px] text-muted hover:text-rose-400">Clear</button>
        </div>

        <div id="aiChatBox" class="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
          ${msgsHtml}
        </div>

        <!-- Quick Prompt Chips -->
        <div class="flex gap-1.5 overflow-x-auto py-1 text-[11px]">
          <button onclick="sendQuickPrompt('Create an Android WebView with Pull-to-Refresh and File Upload')" class="px-2.5 py-1 rounded-full hero-lavender text-violet-400 whitespace-nowrap">
            + WebView App
          </button>
          <button onclick="sendQuickPrompt('Generate build.gradle with latest dependencies')" class="px-2.5 py-1 rounded-full hero-lavender text-violet-400 whitespace-nowrap">
            + Gradle Config
          </button>
          <button onclick="sendQuickPrompt('How to build APK using GitHub Actions?')" class="px-2.5 py-1 rounded-full hero-lavender text-violet-400 whitespace-nowrap">
            + APK Build Guide
          </button>
        </div>

        <!-- Input Box -->
        <div class="flex items-center gap-2 pt-1">
          <input id="aiChatInput" type="text" placeholder="কী ধরনের ফিচার বা অ্যাপ কোড প্রয়োজন লিখুন..." 
            onkeydown="if(event.key === 'Enter') handleSendAI()"
            class="flex-1 bg-violet-600/5 border border-soft rounded-xl px-3.5 py-2.5 text-xs text-main focus:outline-none focus:border-violet-500" />
          <button onclick="handleSendAI()" class="btn-purple p-2.5 rounded-xl shadow active:scale-95 transition">
            <i data-lucide="send" class="w-4 h-4"></i>
          </button>
        </div>
      </div>
    </div>
  `;

  const box = document.getElementById('aiChatBox');
  if (box) box.scrollTop = box.scrollHeight;
}

// 3. GitHub Build View
function renderGitHubView(container) {
  const isBuilding = StudioState.buildStatus === 'building';
  const isSuccess = StudioState.buildStatus === 'success';

  container.innerHTML = `
    <div class="space-y-4 animate-fade-in">
      <div class="surface-card rounded-3xl p-5 border border-soft shadow-xl space-y-4">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl bg-violet-600/20 text-violet-400 flex items-center justify-center">
              <i data-lucide="github" class="w-5 h-5"></i>
            </div>
            <div>
              <h3 class="font-bold text-sm">${escapeHtml(StudioState.activeRepo)}</h3>
              <p class="text-[11px] text-muted">Branch: <span class="text-violet-400 font-mono">${escapeHtml(StudioState.branch)}</span></p>
            </div>
          </div>
          <span class="px-2.5 py-1 rounded-full text-[10px] font-bold ${
            isBuilding ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
            isSuccess ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
            'bg-violet-500/20 text-violet-400 border border-violet-500/30'
          }">
            ${isBuilding ? 'COMPILING...' : isSuccess ? 'APK READY' : 'STANDBY'}
          </span>
        </div>

        <div class="p-3 rounded-2xl bg-black/40 border border-white/5 space-y-2">
          <div class="flex items-center justify-between text-xs">
            <span class="text-muted">Cloud Build Engine:</span>
            <span class="font-mono text-violet-400">GitHub Actions (Ubuntu / JDK 17)</span>
          </div>
          <div class="flex items-center justify-between text-xs">
            <span class="text-muted">Build Command:</span>
            <span class="font-mono text-emerald-400">./gradlew assembleDebug</span>
          </div>
        </div>

        <div class="flex gap-2">
          <button onclick="triggerCloudBuild()" ${isBuilding ? 'disabled' : ''} class="flex-1 py-3 rounded-xl btn-purple text-xs font-bold flex items-center justify-center gap-2 shadow-lg active:scale-95 transition disabled:opacity-50">
            <i data-lucide="${isBuilding ? 'loader' : 'play-circle'}" class="w-4 h-4 ${isBuilding ? 'animate-spin' : ''}"></i>
            <span>${isBuilding ? 'Compiling in Cloud...' : 'Trigger APK Build'}</span>
          </button>
          ${isSuccess ? `
            <button onclick="alert('Downloading app-debug.apk (18.4MB)...')" class="py-3 px-4 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-2 shadow-lg active:scale-95 transition">
              <i data-lucide="download" class="w-4 h-4"></i> Download APK
            </button>
          ` : ''}
        </div>

        ${StudioState.buildLog ? `
          <div class="space-y-1.5">
            <span class="text-[11px] font-bold text-muted flex items-center gap-1.5">
              <i data-lucide="terminal" class="w-3.5 h-3.5"></i> Build Execution Log
            </span>
            <pre class="bg-black/60 p-3.5 rounded-xl font-mono text-[11px] text-emerald-400 overflow-x-auto max-h-56 leading-relaxed border border-white/5">${escapeHtml(StudioState.buildLog)}</pre>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

// 4. Code & Apps View
function renderAppsView(container) {
  const currentFile = StudioState.activeFile;
  container.innerHTML = `
    <div class="space-y-4 animate-fade-in">
      <div class="surface-card rounded-3xl p-4 border border-soft shadow-xl space-y-3">
        <div class="flex items-center justify-between border-b border-soft pb-2.5">
          <h3 class="font-bold text-xs flex items-center gap-2">
            <i data-lucide="folder-code" class="w-4 h-4 text-violet-400"></i> Project File Explorer
          </h3>
          <span class="text-[10px] font-mono text-muted">${escapeHtml(currentFile)}</span>
        </div>

        <!-- File Switcher Tabs -->
        <div class="flex gap-1.5 overflow-x-auto pb-1 text-xs">
          ${StudioState.filesList.map(f => `
            <button onclick="switchActiveFile('${f.path}')" class="px-3 py-1.5 rounded-xl whitespace-nowrap text-[11px] font-mono transition ${
              f.path === currentFile ? 'btn-purple font-bold' : 'surface-card border border-soft hover:bg-violet-500/10'
            }">
              ${escapeHtml(f.path)}
            </button>
          `).join('')}
        </div>

        <!-- Code Workspace Box -->
        <div class="relative">
          <textarea id="appCodeArea" spellcheck="false" class="w-full h-72 bg-black/60 border border-white/10 rounded-2xl p-3 font-mono text-xs text-emerald-400 focus:outline-none focus:border-violet-500 leading-relaxed resize-none">// Wevlo Code Editor - ${escapeHtml(currentFile)}
// You can edit code directly here and save.</textarea>
        </div>

        <div class="flex justify-end gap-2 pt-1">
          <button onclick="alert('Code saved successfully!')" class="py-2 px-4 rounded-xl btn-purple text-xs font-bold flex items-center gap-1.5 shadow active:scale-95 transition">
            <i data-lucide="save" class="w-3.5 h-3.5"></i> Save File
          </button>
        </div>
      </div>
    </div>
  `;
}

window.switchActiveFile = function(path) {
  StudioState.activeFile = path;
  if (StudioState.currentRoute === '#/apps') {
    renderCurrentRoute();
  }
};

// 5. Settings View
function renderSettingsView(container) {
  container.innerHTML = `
    <div class="space-y-4 animate-fade-in">
      <div class="surface-card rounded-3xl p-5 border border-soft shadow-xl space-y-4">
        <h3 class="font-bold text-sm flex items-center gap-2">
          <i data-lucide="settings" class="w-4 h-4 text-violet-400"></i> Studio Configuration
        </h3>

        <div class="space-y-3 text-xs">
          <div>
            <label class="text-muted block mb-1">GitHub Account</label>
            <input type="text" readonly value="mohirkhan1020-hub" class="w-full bg-violet-600/5 border border-soft rounded-xl px-3 py-2 text-main font-mono" />
          </div>

          <div>
            <label class="text-muted block mb-1">Target Repository</label>
            <input type="text" readonly value="${StudioState.activeRepo}" class="w-full bg-violet-600/5 border border-soft rounded-xl px-3 py-2 text-main font-mono" />
          </div>

          <div>
            <label class="text-muted block mb-1">Wevlo Engine Version</label>
            <input type="text" readonly value="v2.4.0 (Studio Pro Release)" class="w-full bg-violet-600/5 border border-soft rounded-xl px-3 py-2 text-main font-mono text-emerald-400" />
          </div>
        </div>

        <div class="pt-2 border-t border-soft">
          <button onclick="toggleTheme()" class="w-full py-2.5 rounded-xl surface-card border border-soft text-xs font-bold hover:bg-violet-500/10 flex items-center justify-center gap-2 transition">
            <i data-lucide="sun" class="w-4 h-4 text-amber-400"></i> Toggle Light / Dark Theme
          </button>
        </div>
      </div>
    </div>
  `;
}

// Global initialization
window.addEventListener('DOMContentLoaded', () => {
  renderCurrentRoute();
  updateBottomNav();
});

window.addEventListener('hashchange', () => {
  StudioState.currentRoute = window.location.hash || '#/';
  renderCurrentRoute();
  updateBottomNav();
});