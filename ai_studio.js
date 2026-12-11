/**
 * Wevlo AI Studio - Core Security Rules & AI Engine
 * Integrated with Tournament, Wallet & Cloud Firestore Security
 */

(function () {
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

  window.WevloAIStudio = {
    firestoreRules: firestoreRulesConfig,

    getRules: function () {
      return this.firestoreRules;
    },

    downloadRules: function () {
      try {
        const blob = new Blob([this.firestoreRules], { type: 'text/plain;charset=utf-8' });
        if (window.saveAs) {
          window.saveAs(blob, 'firestore.rules');
        } else {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'firestore.rules';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(a.href);
        }
      } catch (e) {
        console.error('Download error:', e);
        if (navigator.clipboard) {
          navigator.clipboard.writeText(this.firestoreRules);
          alert('Firestore rules copied to clipboard!');
        }
      }
    },

    analyzeSecurity: function () {
      return {
        usersSecure: true,
        antiTamper: 'Active (Deposit, Winning, Refer bonus protected)',
        minimumWithdrawal: 100,
        tournamentIntegrity: 'Active (Kills and wins set to 0 initially)',
        paymentGatewayGuards: 'Active (autoPay & XNXANIKPAY write-locked)'
      };
    },

    processPrompt: function (promptText) {
      const lower = (promptText || '').toLowerCase();
      if (lower.includes('rule') || lower.includes('firestore') || lower.includes('security') || lower.includes('wallet')) {
        return '🛡️ **Firestore Rules Validation**:\n• ইউজার ডিপোজিট ও উইনিং ব্যালেন্স ক্লায়েন্ট সাইড থেকে টেম্পার-প্রুফ করা আছে।\n• উইথড্র রিকোয়েস্ট ন্যূনতম ১০০ টাকা এবং Pending স্ট্যাটাস সুরক্ষিত।\n• autoPay ও XNXANIKPAY সম্পূর্ণ রাইট-লক করা রয়েছে।';
      }
      if (lower.includes('tournament') || lower.includes('match') || lower.includes('participant')) {
        return '🎮 **Tournament Rules Structure**:\n• Match Participants ডকুমেন্টে জয়েন করার সময় kills ও win বাধ্যতামূলক 0 সেট থাকতে হবে।\n• আপডেট বা ডিলিট ক্লায়েন্ট থেকে পারমিশন নেই (Anti-cheat enforced)।';
      }
      if (lower.includes('build') || lower.includes('apk') || lower.includes('gradle')) {
        return '🚀 **Android Cloud Build Engine**:\n• প্রজেক্টের build.gradle এবং gradle.properties রেডি আছে।\n• GitHub Actions ট্যাব থেকে workflow চালিয়ে সরাসরি Debug APK তৈরি করতে পারবেন।';
      }
      return '✨ **Wevlo AI Assistant**: আপনার প্রজেক্টের আর্কিটেকচার পুরোপুরি এক্টিভ আছে। Firestore rules এক্সপোর্ট করতে পারেন অথবা অ্যাপ বিল্ড শুরু করতে পারেন!';
    }
  };

  window.downloadFirestoreRules = function () {
    window.WevloAIStudio.downloadRules();
  };
})();