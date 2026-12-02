import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, signInAnonymously, signOut } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { getFirestore, collection } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyB9CiaiOOq1Gj3wLQTmEnMTX37UVJAkhbg",
  authDomain: "the-elderly-exercise-web.firebaseapp.com",
  projectId: "the-elderly-exercise-web",
  storageBucket: "the-elderly-exercise-web.firebasestorage.app",
  messagingSenderId: "168007642323",
  appId: "1:168007642323:web:21a2ba1ded75f76bacb826",
  measurementId: "G-CWY4VZPWH8"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export const postsCollection = collection(db, "posts");
export const profilesCollection = collection(db, "profiles");
export const rosterCollection = collection(db, "public_roster");
export const vaultCollection = collection(db, "recovery_vault");

let authPromise = null;

/** 確保目前瀏覽器已取得無法偽造的 Firebase Anonymous Auth UID */
export async function ensureAnonymousAuth() {
  if (auth.currentUser) return auth.currentUser;
  if (!authPromise) {
    authPromise = signInAnonymously(auth)
      .then((cred) => cred.user)
      .catch((err) => {
        authPromise = null;
        throw err;
      });
  }
  return authPromise;
}

/** 登出匿名身分並重置快取 Promise，讓同裝置下一位登入者取得全新獨立 UID */
export async function resetAnonymousAuthSession() {
  authPromise = null;
  if (auth.currentUser) {
    try {
      await signOut(auth);
    } catch (e) {
      // 離線或工作階段已失效時靜默忽略
    }
  }
}
