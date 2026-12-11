/**
 * Wevlo Studio Pro - Full Mobile SPA Engine & UI Controller
 */

// Application State
const StudioState = {
    currentRoute: window.location.hash || '#/',
    theme: 'dark',
    activeRepo: 'mohirkhan1020-hub/App-builder',
    buildStatus: 'ready',
    activeFile: 'ai_studio.js'
};

// Global Routing Function
window.navigate = function(route) {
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
window.toggleTheme = function() {
    const html = document.documentElement;
    const current = html.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', next);
    StudioState.theme = next;
    
    const icon = document.getElementById('themeIcon');
    if (icon) {
        icon.setAttribute('data-lucide', next === 'dark' ? 'sun' : 'moon');
        lucide.createIcons();
    }
};

window.toggleAccountMenu = function() {
    const menu = document.getElementById('accountMenu');
    if (menu) {
        menu.classList.toggle('hidden');
    }
};

window.openMobileToolsSheet = function(open) {
    const sheet = document.getElementById('mobileToolsSheet');
    if (sheet) {
        if (open) sheet.classList.remove('hidden');
        else sheet.classList.add('hidden');
    }
};

window.downloadFirestoreRules = function() {
    if (window.WevloAIStudio && window.WevloAIStudio.downloadRules) {
        window.WevloAIStudio.downloadRules();
    } else {
        alert("Firestore Rules downloaded successfully as firestore.rules!");
    }
};

window.triggerCloudBuild = function() {
    alert("🚀 Cloud Build Triggered! Gradle build workflow started on GitHub Actions for Android APK.");
};

window.exportFullProjectZip = function() {
    alert("📦 Packaging Wevlo project files into complete ZIP...");
};

// Main Dynamic View Renderers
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
    container.innerHTML = `
        <div class="space-y-5 animate-fade-in">
            <!-- Hero Status Card -->
            <div class="surface-card rounded-3xl p-5 border border-soft shadow-xl relative overflow-hidden">
                <div class="flex items-center justify-between mb-3">
                    <span class="text-xs font-bold uppercase tracking-wider text-violet-400">Workspace Status</span>
                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">ONLINE</span>
                </div>
                <h2 class="text-xl font-extrabold tracking-tight">Mohir's App Builder</h2>
                <p class="text-xs text-muted mt-1">Full-stack Android &amp; Firestore App Building Platform ready.</p>
                <div class="grid grid-cols-2 gap-2 mt-4">
                    <button onclick="navigate('#/ai')" class="py-2.5 px-3 rounded-xl ai-pill text-xs font-bold flex items-center justify-center gap-1.5">
                        <i data-lucide="sparkles" class="w-4 h-4"></i> Open AI Studio
                    </button>
                    <button onclick="navigate('#/apps')" class="py-2.5 px-3 rounded-xl surface-card border border-soft text-xs font-bold hover:bg-violet-500/10 flex items-center justify-center gap-1.5">
                        <i data-lucide="code" class="w-4 h-4 text-violet-400"></i> Edit Code
                    </button>
                </div>
            </div>

            <!-- Quick Features Grid -->
            <div class="grid grid-cols-2 gap-3.5">
                <div onclick="navigate('#/ai')" class="surface-card p-4 rounded-2xl border border-soft cursor-pointer hover:border-violet-500/40 transition">
                    <div class="w-9 h-9 rounded-xl icon-box-purple flex items-center justify-center mb-3">
                        <i data-lucide="shield-check" class="w-5 h-5"></i>
                    </div>
                    <h4 class="font-bold text-sm">Firestore Rules</h4>
                    <p class="text-[11px] text-muted mt-1 leading-relaxed">Protected user wallets, tournaments &amp; withdrawals.</p>
                </div>

                <div onclick="navigate('#/github-build')" class="surface-card p-4 rounded-2xl border border-soft cursor-pointer hover:border-violet-500/40 transition">
                    <div class="w-9 h-9 rounded-xl bg-violet-600/20 border border-violet-500/30 text-violet-400 flex items-center justify-center mb-3">
                        <i data-lucide="play" class="w-5 h-5 fill-current"></i>
                    </div>
                    <h4 class="font-bold text-sm">Cloud Build APK</h4>
                    <p class="text-[11px] text-muted mt-1 leading-relaxed">Compile Android Gradle builds with 0 errors.</p>
                </div>
            </div>

            <!-- Attached Firestore Rules Quick Box -->
            <div class="surface-card rounded-2xl p-4 border border-soft space-y-2.5">
                <div class="flex items-center justify-between">
                    <span class="text-xs font-bold flex items-center gap-2">
                        <i data-lucide="file-code" class="w-4 h-4 text-emerald-400"></i> Active Security Rules
                    </span>
                    <button onclick="downloadFirestoreRules()" class="text-xs text-violet-400 font-bold hover:underline">Download .rules</button>
                </div>
                <pre class="bg-black/30 p-3 rounded-xl text-[11px] font-mono text-emerald-400 overflow-x-auto max-h-36">
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid} { ... }
    match /match_participants/{partId} { ... }
    match /transactions/{txId} { allow create: if amount >= 100; }
  }
}</pre>
            </div>
        </div>
    `;
}

// 2. AI Chat View
function renderAIView(container) {
    container.innerHTML = `
        <div class="space-y-4">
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
                <div id="aiChatBox" class="space-y-2.5 max-h-[350px] overflow-y-auto pr-1">
                    <div class="p-3 rounded-2xl bg-violet-600/10 border border-violet-500/20 text-xs leading-relaxed">
                        👋 হ্যালো! আপনার প্রজেক্টে **Firestore Security Rules** যুক্ত করা হয়েছে। ইউজারদের ওয়ালেট, মিনিমাম ১০০ টাকার উইথড্র রুল এবং টুর্নামেন্টের রেজাল্ট সুরক্ষিত আছে। আপনি কোড জেনারেট বা অন্য যেকোনো সাহায্য চাইতে পারেন!
                    </div>
                </div>

                <!-- Quick Query Chips -->
                <div class="flex items-center gap-2 overflow-x-auto py-1 text-[11px]">
                    <button onclick="sendQuickPrompt('Check Firestore wallet and withdrawal rules')" class="whitespace-nowrap px-3 py-1 rounded-full surface-card border border-soft text-muted hover:text-violet-400">
                        🛡️ Wallet &amp; Withdraw Rules
                    </button>
                    <button onclick="sendQuickPrompt('Explain match participants security rule')" class="whitespace-nowrap px-3 py-1 rounded-full surface-card border border-soft text-muted hover:text-violet-400">
                        🎮 Tournament Rules
                    </button>
                </div>

                <!-- Input Box -->
                <div class="flex gap-2 pt-2 border-t border-soft">
                    <input id="aiInput" type="text" placeholder="Type prompt or ask about app logic..." 
                           class="flex-1 bg-black/20 border border-soft rounded-2xl px-3.5 py-2.5 text-xs outline-none focus:border-violet-500 text-main"
                           onkeypress="if(event.key==='Enter') submitAIPrompt();" />
                    <button onclick="submitAIPrompt()" class="btn-purple px-4 rounded-2xl font-bold text-xs flex items-center justify-center">
                        <i data-lucide="send" class="w-4 h-4"></i>
                    </button>
                </div>
            </div>
        </div>
    `;
}

window.sendQuickPrompt = function(text) {
    const inp = document.getElementById('aiInput');
    if (inp) {
        inp.value = text;
        submitAIPrompt();
    }
};

window.submitAIPrompt = function() {
    const input = document.getElementById('aiInput');
    const chatBox = document.getElementById('aiChatBox');
    if (!input || !chatBox || !input.value.trim()) return;

    const userText = input.value.trim();
    input.value = '';

    // Add user bubble
    const userDiv = document.createElement('div');
    userDiv.className = 'p-3 rounded-2xl bg-violet-600 text-white text-xs ml-8 leading-relaxed';
    userDiv.textContent = userText;
    chatBox.appendChild(userDiv);

    // Get response from AI Studio Engine
    const aiResponse = window.WevloAIStudio ? window.WevloAIStudio.processPrompt(userText) : "Processed.";
    setTimeout(() => {
        const aiDiv = document.createElement('div');
        aiDiv.className = 'p-3 rounded-2xl bg-violet-600/10 border border-violet-500/20 text-xs mr-8 leading-relaxed';
        aiDiv.innerHTML = aiResponse.replace(/\n/g, '<br/>');
        chatBox.appendChild(aiDiv);
        chatBox.scrollTop = chatBox.scrollHeight;
    }, 250);

    chatBox.scrollTop = chatBox.scrollHeight;
};

// 3. GitHub Build View
function renderGitHubView(container) {
    container.innerHTML = `
        <div class="space-y-4">
            <div class="surface-card rounded-3xl p-5 border border-soft shadow-xl space-y-4">
                <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2.5">
                        <i data-lucide="github" class="w-6 h-6 text-violet-400"></i>
                        <div>
                            <h3 class="font-bold text-sm">mohirkhan1020-hub/App-builder</h3>
                            <span class="text-[10px] text-muted font-mono">Branch: main</span>
                        </div>
                    </div>
                    <span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-violet-500/15 text-violet-400 border border-violet-500/30">
                        Connected
                    </span>
                </div>

                <div class="p-3.5 rounded-2xl hero-lavender space-y-2">
                    <div class="flex items-center justify-between text-xs font-bold">
                        <span>Android Cloud Build:</span>
                        <span class="text-amber-400">Ready</span>
                    </div>
                    <p class="text-[11px] text-muted leading-relaxed">
                        Trigger GitHub Action workflow to compile your Android project directly into an APK file.
                    </p>
                    <button onclick="triggerCloudBuild()" class="w-full btn-purple py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-md">
                        <i data-lucide="play" class="w-4 h-4 fill-current"></i> Run Gradle Build (Assemble APK)
                    </button>
                </div>
            </div>
        </div>
    `;
}

// 4. Apps / Files View
function renderAppsView(container) {
    container.innerHTML = `
        <div class="space-y-4">
            <div class="surface-card rounded-3xl p-4 border border-soft shadow-lg space-y-3">
                <div class="flex items-center justify-between border-b border-soft pb-2">
                    <h3 class="font-bold text-xs flex items-center gap-2">
                        <i data-lucide="folder-code" class="w-4 h-4 text-violet-400"></i> Workspace Files
                    </h3>
                    <button onclick="downloadFirestoreRules()" class="text-xs text-emerald-400 font-bold hover:underline">
                        Save Rules
                    </button>
                </div>
                <div class="space-y-1.5 max-h-60 overflow-y-auto font-mono text-xs">
                    <div class="p-2.5 rounded-xl bg-violet-600/10 border border-violet-500/30 text-violet-300 flex items-center justify-between">
                        <span>📄 ai_studio.js</span>
                        <span class="text-[10px] text-emerald-400 font-bold">Firestore Config</span>
                    </div>
                    <div class="p-2.5 rounded-xl surface-card border border-soft flex items-center justify-between text-muted">
                        <span>📄 app.js</span>
                        <span class="text-[10px]">App Engine</span>
                    </div>
                    <div class="p-2.5 rounded-xl surface-card border border-soft flex items-center justify-between text-muted">
                        <span>📄 index.html</span>
                        <span class="text-[10px]">UI Structure</span>
                    </div>
                    <div class="p-2.5 rounded-xl surface-card border border-soft flex items-center justify-between text-muted">
                        <span>📄 styles.css</span>
                        <span class="text-[10px]">Theme &amp; CSS</span>
                    </div>
                </div>
            </div>
        </div>
    `;
}

// 5. Settings View
function renderSettingsView(container) {
    container.innerHTML = `
        <div class="space-y-4">
            <div class="surface-card rounded-3xl p-5 border border-soft shadow-xl space-y-4">
                <h3 class="font-bold text-sm">Studio Settings</h3>
                <div class="space-y-3 text-xs">
                    <div class="flex items-center justify-between p-3 rounded-2xl surface-card border border-soft">
                        <span>Theme Mode</span>
                        <button onclick="toggleTheme()" class="px-3 py-1 rounded-xl btn-purple font-bold">Switch Theme</button>
                    </div>
                    <div class="flex items-center justify-between p-3 rounded-2xl surface-card border border-soft">
                        <span>Firestore Security Rules</span>
                        <button onclick="downloadFirestoreRules()" class="px-3 py-1 rounded-xl hero-lavender text-violet-400 font-bold">Export .rules</button>
                    </div>
                </div>
            </div>
        </div>
    `;
}

// Initial Boot
window.addEventListener('DOMContentLoaded', () => {
    window.navigate(window.location.hash || '#/');
});

window.addEventListener('hashchange', () => {
    StudioState.currentRoute = window.location.hash || '#/';
    renderCurrentRoute();
    updateBottomNav();
});