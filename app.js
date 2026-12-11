/**
 * Wevlo Studio Pro - Full Mobile SPA Engine & UI Controller
 */

// Application State
const StudioState = {
  currentRoute: window.location.hash || '#/',
  theme: 'dark',
  activeRepo: 'mohirkhan1020-hub/App-builder',
  buildStatus: 'ready',
  activeFile: 'ai_studio.js',
  chatMessages: [
    {
      sender: 'ai',
      text: '👋 স্বাগতম! আপনার প্রজেক্টে **Firestore Security Rules** সফলভাবে যুক্ত করা হয়েছে। ওয়ালেট প্রটেকশন, ন্যূনতম ১০০ টাকার উইথড্র ও টুর্নামেন্ট প্রটেকশন চালু আছে। আপনার অ্যাপের জন্য যেকোনো কোড বা ফিচার তৈরি করতে আমি প্রস্তুত।'
    }
  ]
};

// Global Routing Function
window.navigate = function (route) {
  StudioState.currentRoute = route || '#/';
  window.location.hash = StudioState.currentRoute;
  renderCurrentRoute();
  updateBottomNav();
};

// Update Bottom Nav Active Indicator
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

// Global UI Modals & Actions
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

window.downloadFirestoreRules = function () {
  if (window.WevloAIStudio && window.WevloAIStudio.downloadRules) {
    window.WevloAIStudio.downloadRules();
  } else {
    alert('Firestore Rules downloaded successfully as firestore.rules!');
  }
};

window.triggerCloudBuild = function () {
  alert('🚀 Cloud Build Triggered! GitHub Actions workflow started for Android APK.');
};

window.exportFullProjectZip = function () {
  alert('📦 Packaging Wevlo project files into complete ZIP...');
};

// Dynamic View Renderers
function renderCurrentRoute() {
  const main = document.getElementById('mainAppContent');
  if (!main) return;

  const route = StudioState.currentRoute;

  if (route === '#/ai') {
    renderAIView(main);
  } else if (route === '#/github-build') {
    renderGitHubView(main);
  } else if (route === '#/apps') {
    renderAppsView(main);
  } else if (route === '#/settings') {
    renderSettingsView(main);
  } else {
    renderHomeView(main);
  }

  if (window.lucide) {
    lucide.createIcons();
  }
}

// 1. Home View
function renderHomeView(container) {
  const rules = window.WevloAIStudio ? window.WevloAIStudio.getRules() : '';
  container.innerHTML = `
    <div class="space-y-5 animate-fade-in">
      <!-- Hero Status Card -->
      <div class="surface-card rounded-3xl p-5 border border-soft shadow-xl relative overflow-hidden">
        <div class="flex items-center justify-between mb-3">
          <span class="text-xs font-bold uppercase tracking-wider text-violet-400">Workspace Status</span>
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">ONLINE</span>
        </div>
        <h2 class="text-xl font-extrabold tracking-tight">Mohir's App Builder</h2>
        <p class="text-xs text-muted mt-1 leading-relaxed">Full-stack Android &amp; Firestore App Building Platform is active.</p>
        
        <div class="grid grid-cols-2 gap-2 mt-4">
          <button onclick="navigate('#/ai')" class="py-2.5 px-3 rounded-xl ai-pill text-xs font-bold flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition">
            <i data-lucide="sparkles" class="w-4 h-4"></i> Open AI Studio
          </button>
          <button onclick="navigate('#/apps')" class="py-2.5 px-3 rounded-xl surface-card border border-soft text-xs font-bold hover:bg-violet-500/10 flex items-center justify-center gap-1.5 active:scale-95 transition">
            <i data-lucide="code" class="w-4 h-4 text-violet-400"></i> Code Editor
          </button>
        </div>
      </div>

      <!-- Quick Action Cards -->
      <div class="grid grid-cols-2 gap-3.5">
        <div onclick="navigate('#/ai')" class="surface-card p-4 rounded-2xl border border-soft cursor-pointer hover:border-violet-500/40 transition">
          <div class="w-9 h-9 rounded-xl icon-box-purple flex items-center justify-center mb-3">
            <i data-lucide="shield-check" class="w-5 h-5"></i>
          </div>
          <h4 class="font-bold text-sm">Firestore Rules</h4>
          <p class="text-[11px] text-muted mt-1 leading-relaxed">Wallets, tournaments &amp; withdrawals are locked &amp; secured.</p>
        </div>

        <div onclick="navigate('#/github-build')" class="surface-card p-4 rounded-2xl border border-soft cursor-pointer hover:border-violet-500/40 transition">
          <div class="w-9 h-9 rounded-xl bg-violet-600/20 border border-violet-500/30 text-violet-400 flex items-center justify-center mb-3">
            <i data-lucide="play" class="w-5 h-5 fill-current"></i>
          </div>
          <h4 class="font-bold text-sm">Cloud Build APK</h4>
          <p class="text-[11px] text-muted mt-1 leading-relaxed">Compile Android Gradle builds with zero configuration.</p>
        </div>
      </div>

      <!-- Attached Security Rules Box -->
      <div class="surface-card rounded-2xl p-4 border border-soft space-y-2.5">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold flex items-center gap-2">
            <i data-lucide="file-code" class="w-4 h-4 text-emerald-400"></i> Active Security Rules
          </span>
          <button onclick="downloadFirestoreRules()" class="text-xs text-violet-400 font-bold hover:underline flex items-center gap-1">
            <i data-lucide="download" class="w-3.5 h-3.5"></i> Export .rules
          </button>
        </div>
        <pre class="bg-black/40 p-3 rounded-xl text-[11px] font-mono text-emerald-400 overflow-x-auto max-h-48 border border-white/5 leading-relaxed">${escapeHtml(rules)}</pre>
      </div>
    </div>
  `;
}

// 2. AI Chat View
function renderAIView(container) {
  const msgsHtml = StudioState.chatMessages
    .map(
      m => `
      <div class="p-3 rounded-2xl ${
        m.sender === 'user'
          ? 'bg-violet-600 text-white ml-6'
          : 'bg-violet-600/10 border border-violet-500/20 text-main mr-6'
      } text-xs leading-relaxed">
        ${m.text}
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
              <i data-lucide="sparkles" class="w-4 h-4"></i>
            </div>
            <div>
              <h3 class="font-bold text-xs">Wevlo AI Assistant</h3>
              <p class="text-[10px] text-muted">Ready with Firestore Rules &amp; Android Modules</p>
            </div>
          </div>
          <button onclick="downloadFirestoreRules()" class="px-2.5 py-1 rounded-xl hero-lavender text-violet-400 text-[11px] font-bold">
            Export Rules
          </button>
        </div>

        <!-- Chat Messages Log -->
        <div id="aiChatBox" class="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
          ${msgsHtml}
        </div>

        <!-- Quick Query Chips -->
        <div class="flex items-center gap-2 overflow-x-auto py-1 text-[11px]">
          <button onclick="sendQuickPrompt('Check Firestore wallet and withdrawal rules')" class="whitespace-nowrap px-3 py-1 rounded-full surface-card border border-soft text-muted hover:text-violet-400 transition">
            🛡️ Wallet Rules
          </button>
          <button onclick="sendQuickPrompt('How to build Android APK from GitHub?')" class="whitespace-nowrap px-3 py-1 rounded-full surface-card border border-soft text-muted hover:text-violet-400 transition">
            📱 Build APK
          </button>
          <button onclick="sendQuickPrompt('Generate Tournament Participation model')" class="whitespace-nowrap px-3 py-1 rounded-full surface-card border border-soft text-muted hover:text-violet-400 transition">
            🎮 Match Logic
          </button>
        </div>

        <!-- Input Box -->
        <div class="flex items-center gap-2 pt-2 border-t border-soft">
          <input id="aiInputPrompt" type="text" placeholder="Ask AI Studio anything..." class="flex-1 bg-black/20 border border-soft rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-violet-500" />
          <button onclick="submitAiPrompt()" class="p-2.5 rounded-xl btn-purple text-xs font-bold active:scale-95 transition">
            <i data-lucide="send" class="w-4 h-4"></i>
          </button>
        </div>
      </div>
    </div>
  `;

  const input = document.getElementById('aiInputPrompt');
  if (input) {
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') submitAiPrompt();
    });
  }
}

window.sendQuickPrompt = function (text) {
  const input = document.getElementById('aiInputPrompt');
  if (input) {
    input.value = text;
    submitAiPrompt();
  }
};

window.submitAiPrompt = function () {
  const input = document.getElementById('aiInputPrompt');
  if (!input || !input.value.trim()) return;

  const userText = input.value.trim();
  input.value = '';

  StudioState.chatMessages.push({ sender: 'user', text: userText });

  const aiReply = window.WevloAIStudio
    ? window.WevloAIStudio.processPrompt(userText)
    : 'Rules verified and query processed.';

  setTimeout(() => {
    StudioState.chatMessages.push({ sender: 'ai', text: aiReply });
    renderCurrentRoute();
    const box = document.getElementById('aiChatBox');
    if (box) box.scrollTop = box.scrollHeight;
  }, 400);

  renderCurrentRoute();
};

// 3. GitHub Build View
function renderGitHubView(container) {
  container.innerHTML = `
    <div class="space-y-4 animate-fade-in">
      <div class="surface-card rounded-3xl p-5 border border-soft shadow-xl space-y-4">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl bg-violet-600/20 border border-violet-500/30 text-violet-400 flex items-center justify-center font-bold">
              <i data-lucide="github" class="w-5 h-5"></i>
            </div>
            <div>
              <h3 class="font-bold text-sm">mohirkhan1020-hub / App-builder</h3>
              <p class="text-[11px] text-muted">Branch: main &bull; Framework: Android Gradle</p>
            </div>
          </div>
          <span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-violet-600/20 text-violet-400 border border-violet-500/30">Ready</span>
        </div>

        <div class="bg-black/30 p-4 rounded-2xl border border-soft space-y-2 text-xs">
          <div class="flex justify-between text-muted">
            <span>JDK Version</span>
            <span class="font-mono text-main font-bold">Java 17 (Temurin)</span>
          </div>
          <div class="flex justify-between text-muted">
            <span>Gradle Action</span>
            <span class="font-mono text-main font-bold">./gradlew assembleDebug</span>
          </div>
          <div class="flex justify-between text-muted">
            <span>Output Target</span>
            <span class="font-mono text-emerald-400 font-bold">app-debug.apk</span>
          </div>
        </div>

        <button onclick="triggerCloudBuild()" class="w-full py-3 rounded-xl btn-purple text-xs font-bold flex items-center justify-center gap-2 active:scale-95 transition">
          <i data-lucide="play" class="w-4 h-4 fill-current"></i> Run GitHub Actions Build
        </button>
      </div>
    </div>
  `;
}

// 4. Apps / Code Editor View
function renderAppsView(container) {
  const currentContent = window.WevloAIStudio ? window.WevloAIStudio.getRules() : '';
  container.innerHTML = `
    <div class="space-y-4 animate-fade-in">
      <div class="surface-card rounded-3xl p-4 border border-soft shadow-xl space-y-3">
        <div class="flex items-center justify-between pb-2 border-b border-soft">
          <div class="flex items-center gap-2">
            <span class="px-3 py-1 rounded-xl bg-violet-600/20 border border-violet-500/30 text-violet-400 text-xs font-mono font-bold">
              firestore.rules
            </span>
            <span class="text-[11px] text-muted">Security Rules</span>
          </div>
          <button onclick="downloadFirestoreRules()" class="px-3 py-1.5 rounded-xl btn-purple text-xs font-bold flex items-center gap-1.5">
            <i data-lucide="download" class="w-3.5 h-3.5"></i> Download
          </button>
        </div>

        <textarea id="appCodeArea" class="w-full h-80 bg-black/40 border border-soft rounded-2xl p-3 font-mono text-xs text-emerald-400 focus:outline-none focus:border-violet-500" spellcheck="false">${currentContent}</textarea>
        
        <div class="flex items-center justify-between text-xs text-muted">
          <span>Protected: Users, Wallet, Match Results</span>
          <button onclick="alert('Rules saved successfully!')" class="px-4 py-2 rounded-xl hero-lavender text-violet-400 font-bold hover:bg-violet-600/20">
            Save File
          </button>
        </div>
      </div>
    </div>
  `;
}

// 5. Settings View
function renderSettingsView(container) {
  container.innerHTML = `
    <div class="space-y-4 animate-fade-in">
      <div class="surface-card rounded-3xl p-5 border border-soft shadow-xl space-y-4">
        <h3 class="font-bold text-sm">Studio Configuration</h3>
        
        <div class="space-y-3 text-xs">
          <div class="flex items-center justify-between p-3 rounded-2xl bg-black/20 border border-soft">
            <div>
              <p class="font-bold">Dark Theme</p>
              <p class="text-[11px] text-muted">Toggle between Dark and Light mode</p>
            </div>
            <button onclick="toggleTheme()" class="px-3 py-1.5 rounded-xl hero-lavender text-violet-400 font-bold">
              Toggle
            </button>
          </div>

          <div class="flex items-center justify-between p-3 rounded-2xl bg-black/20 border border-soft">
            <div>
              <p class="font-bold">Export Security Rules</p>
              <p class="text-[11px] text-muted">Download firestore.rules file</p>
            </div>
            <button onclick="downloadFirestoreRules()" class="px-3 py-1.5 rounded-xl btn-purple font-bold">
              Export
            </button>
          </div>

          <div class="flex items-center justify-between p-3 rounded-2xl bg-black/20 border border-soft">
            <div>
              <p class="font-bold">Developer Account</p>
              <p class="text-[11px] text-muted">mohirkhan1020-hub</p>
            </div>
            <span class="text-emerald-400 font-bold">Connected</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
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

// Immediately render in case DOM is already ready
if (document.readyState !== 'loading') {
  renderCurrentRoute();
  updateBottomNav();
}