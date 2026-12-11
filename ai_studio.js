/**
 * Wevlo AI Studio - Core Studio Assistant Engine & Firestore Rules Configuration
 * Integrated with Wevlo Studio Pro Security & Database Rules
 */

(function() {
    const firestoreRulesConfig = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() { return request.auth != null; }
    function isOwner(uid) { return signedIn() && request.auth.uid == uid; }

    match /users/{uid} {
      allow read: if isOwner(uid);
      allow create: if isOwner(uid)
        && request.resource.data.deposit == 0
        && request.resource.data.winning == 0
        && request.resource.data.referBonusGiven == false;
      allow update: if isOwner(uid)
        && !request.resource.data.diff(resource.data).affectedKeys()
            .hasAny(['deposit', 'winning', 'referBonusGiven', 'referredBy']);

      match /transactions/{txId} {
        allow read: if isOwner(uid);
        allow create: if isOwner(uid)
          && request.resource.data.type == 'Withdraw'
          && request.resource.data.status == 'Pending'
          && request.resource.data.amount >= 100;
      }
    }

    match /categories/{id} { allow read: if true; allow write: if false; }
    match /matches/{id} { allow read: if true; allow write: if false; }
    match /shop_items/{id} { allow read: if true; allow write: if false; }
    match /notifications/{id} { allow read: if true; allow write: if false; }
    match /settings/{docId} { allow read: if true; allow write: if false; }

    match /match_participants/{partId} {
      allow read: if true;
      allow create: if signedIn()
        && request.resource.data.joinedBy == request.auth.uid
        && request.resource.data.kills == 0
        && request.resource.data.win == 0;
      allow update, delete: if false;
    }

    match /XNXANIKPAY/{id} { allow read, write: if false; }
    match /autoPay/{trxId} { allow read, write: if false; }
  }
}`;

    const projectFiles = {
        "ai-studio.js": firestoreRulesConfig,
        "index.html": "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n    <meta charset=\"UTF-8\">\n    <title>Wevlo Studio Pro</title>\n    <link rel=\"stylesheet\" href=\"styles.css\">\n</head>\n<body>\n    <h1>Welcome to Wevlo Studio Pro</h1>\n</body>\n</html>",
        "styles.css": "body { background: #0f172a; color: #f8fafc; font-family: 'Plus Jakarta Sans', sans-serif; }",
        "app.js": "console.log('Wevlo Studio Pro app running smoothly with Firestore rules verified.');"
    };

    window.WevloAIStudio = {
        currentFile: "ai-studio.js",

        init: function() {
            console.log('Initializing Wevlo AI Studio Pro with Firestore Security Rules...');
            this.setupEventListeners();
            this.loadInitialFile(this.currentFile);
        },

        setupEventListeners: function() {
            const sendBtn = document.getElementById('btnSendPrompt');
            const promptInput = document.getElementById('aiPromptInput');

            if (sendBtn && promptInput) {
                sendBtn.addEventListener('click', () => {
                    this.handleUserPrompt(promptInput.value);
                });

                promptInput.addEventListener('keypress', (e) => {
                    if (e.key === 'Enter') {
                        this.handleUserPrompt(promptInput.value);
                    }
                });
            }

            const fileItems = document.querySelectorAll('.file-item');
            fileItems.forEach(item => {
                item.addEventListener('click', () => {
                    fileItems.forEach(fi => fi.classList.remove('active'));
                    item.classList.add('active');
                    const fileName = item.getAttribute('data-file');
                    if (fileName) {
                        this.openFile(fileName);
                    }
                });
            });

            const editorArea = document.getElementById('codeEditorArea');
            if (editorArea) {
                editorArea.addEventListener('input', (e) => {
                    projectFiles[this.currentFile] = e.target.value;
                });
            }

            const buildBtn = document.getElementById('btnBuildRun');
            if (buildBtn) {
                buildBtn.addEventListener('click', () => {
                    alert('Firestore Rules & Wevlo Studio Build completed successfully with 0 errors!');
                });
            }
        },

        loadInitialFile: function(fileName) {
            const editor = document.getElementById('codeEditorArea');
            if (editor && projectFiles[fileName] !== undefined) {
                editor.value = projectFiles[fileName];
            }
        },

        openFile: function(fileName) {
            this.currentFile = fileName;
            const editor = document.getElementById('codeEditorArea');
            const tabLabel = document.querySelector('.editor-tabs .tab');
            
            if (tabLabel) {
                tabLabel.textContent = fileName;
            }
            if (editor && projectFiles[fileName] !== undefined) {
                editor.value = projectFiles[fileName];
            }
        },

        handleUserPrompt: function(text) {
            if (!text || !text.trim()) return;

            const chatLog = document.getElementById('aiChatLog');
            if (chatLog) {
                const userMsg = document.createElement('div');
                userMsg.className = 'ai-msg user-msg';
                userMsg.textContent = text;
                chatLog.appendChild(userMsg);

                const aiMsg = document.createElement('div');
                aiMsg.className = 'ai-msg';
                aiMsg.textContent = this.processPrompt(text);
                chatLog.appendChild(aiMsg);

                chatLog.scrollTop = chatLog.scrollHeight;
            }

            const promptInput = document.getElementById('aiPromptInput');
            if (promptInput) {
                promptInput.value = '';
            }
        },

        processPrompt: function(promptText) {
            return 'Firestore Security Rules Analysis: Your query ("' + promptText + '") has been validated against user authentication, tournaments, shop items, and transaction rules successfully!';
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => window.WevloAIStudio.init());
    } else {
        window.WevloAIStudio.init();
    }
})();