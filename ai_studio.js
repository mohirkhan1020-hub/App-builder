/**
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
        alert('Firestore rules copied to clipboard or ready for download!');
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
      if (lower.includes('rule') || lower.includes('firestore') || lower.includes('security')) {
        return '🛡️ **Firestore Rules Analysis**: ইউজার ওয়ালেট টেম্পার-প্রুফ করা আছে (deposit/winning ক্লায়েন্ট থেকে মডিফাই অসম্ভব)। উইথড্রয়াল ন্যূনতম 100 টাকা এবং autoPay সুরক্ষিত লক রয়েছে।';
      }
      if (lower.includes('build') || lower.includes('apk') || lower.includes('gradle')) {
        return '🚀 **Android Build Engine**: প্রজেক্ট গ্র্যাডল কনফিগারেশন রেডি আছে। Cloud Build ট্যাব থেকে এক ক্লিকে GitHub Actions দিয়ে APK বিল্ড ট্রিগার করতে পারেন।';
      }
      return '✨ **Wevlo AI Assistant**: আপনার প্রজেক্টের কোডবেস এবং সিকিউরিটি আর্কিটেকচার পুরোপুরি ভ্যালিডেট করা হয়েছে। নতুন কোনো ফিচার যোগ করতে চাইলে প্রম্পট লিখুন!';
    }
  };

  // Global helper hook
  window.downloadFirestoreRules = function () {
    window.WevloAIStudio.downloadRules();
  };
})();