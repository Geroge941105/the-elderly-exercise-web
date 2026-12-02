import {
  doc,
  getDoc,
  getDocs,
  setDoc,
  query,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { db, rosterCollection, ensureAnonymousAuth, resetAnonymousAuthSession } from "./firebase-config.js?v=20261212";

const VAULT_SALT = "usr_elderly_exercise_secret_v1";
const LOCK_KEY = "usr_auth_cooldown_v1";
const PROFILE_STORAGE_KEY = "usr_secure_profile_v2";
const SAFE_PIN_HINTS = new Set([
  "我的生日月日",
  "手機後四碼",
  "家裡門牌號碼",
  "重要紀念日",
  "家人或孫輩生日"
]);

function normalizeSafePinHint(val) {
  const s = String(val || "").trim();
  return SAFE_PIN_HINTS.has(s) ? s : "";
}

function formatDisplayedPinHint(rawHint) {
  const s = String(rawHint || "").trim();
  if (!s) return "";
  if (SAFE_PIN_HINTS.has(s)) return s;
  return "🔒（為保護隱私，系統已自動隱藏舊版含自訂／數字提示）";
}

function syncHintChipGroup(rowId, activeHint) {
  const normalized = normalizeSafePinHint(activeHint);
  document.querySelectorAll(`#${rowId} .preset-chip`).forEach((btn) => {
    const val = btn.dataset.hint ?? "";
    const isSel = val === normalized;
    btn.classList.toggle("selected", isSel);
    btn.setAttribute("aria-pressed", String(isSel));
  });
}

/* =========================================
   稱號徽章定義與共用輔助工具
   ========================================= */
export const TITLE_BADGES = [
  { id: "newbie", icon: "🌱", label: "🌱 新手報到", cssClass: "badge-newbie", condText: "完成報到即可獲得", canvasBg: "#ECFDF5", canvasStroke: "#059669", canvasText: "#065F46", isUnlocked: () => true },
  { id: "starter", icon: "🥉", label: "★ 活力起步", cssClass: "badge-starter", condText: "連續運動達 1 天", canvasBg: "#FFEDD5", canvasStroke: "#EA580C", canvasText: "#7C2D12", isUnlocked: (p) => (p.maxStreakDays || p.streakDays || 0) >= 1 },
  { id: "steady", icon: "🥈", label: "★★ 持之以恆", cssClass: "badge-steady", condText: "連續運動達 3 天", canvasBg: "#F1F5F9", canvasStroke: "#64748B", canvasText: "#0F172A", isUnlocked: (p) => (p.maxStreakDays || p.streakDays || 0) >= 3 },
  { id: "master", icon: "👑", label: "★★★ 健康達人", cssClass: "badge-master", condText: "連續運動達 7 天", canvasBg: "#FEF3C7", canvasStroke: "#D97706", canvasText: "#78350F", isUnlocked: (p) => (p.maxStreakDays || p.streakDays || 0) >= 7 },
  { id: "minutes30", icon: "💎", label: "⏱️ 毅力之星", cssClass: "badge-minutes", condText: "累計運動達 30 分鐘", canvasBg: "#F3E8FF", canvasStroke: "#9333EA", canvasText: "#4C1D95", isUnlocked: (p) => (p.totalMinutes || 0) >= 30 },
  { id: "kind5", icon: "💖", label: "❤️ 熱心鄰居", cssClass: "badge-kind", condText: "幫鄰居加油達 5 次", canvasBg: "#FFE4E6", canvasStroke: "#E11D48", canvasText: "#881337", isUnlocked: (p) => (p.cheersGiven || 0) >= 5 }
];

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function vibrateTap(ms = 20) {
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
}

export function getLocalDateStr(offsetDays = 0, baseDate = new Date()) {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function getBadgeById(id) {
  return TITLE_BADGES.find((b) => b.id === id) || TITLE_BADGES[0];
}

export function getHighestAutoBadgeId(profile) {
  if ((profile.maxStreakDays || profile.streakDays || 0) >= 7) return "master";
  if ((profile.maxStreakDays || profile.streakDays || 0) >= 3) return "steady";
  if ((profile.maxStreakDays || profile.streakDays || 0) >= 1) return "starter";
  return "newbie";
}

export function getEquippedBadge(profile) {
  if (!profile) return TITLE_BADGES[0];
  const chosen = getBadgeById(profile.equippedBadgeId);
  if (chosen && chosen.isUnlocked(profile)) return chosen;
  return getBadgeById(getHighestAutoBadgeId(profile));
}

export function getCardTierTheme(days) {
  const n = Number(days) || 1;
  if (n >= 7) return { cssClass: "tier-master", label: "★★★ 健康達人", border: "#78350F", bg: "#FFFBEB", header: "#B45309", circleFill: "#FEF3C7", circleStroke: "#D97706", numColor: "#78350F" };
  if (n >= 3) return { cssClass: "tier-steady", label: "★★ 持之以恆", border: "#14532D", bg: "#F8FAFC", header: "#15803D", circleFill: "#DCFCE7", circleStroke: "#15803D", numColor: "#14532D" };
  return { cssClass: "tier-starter", label: "★ 活力起步", border: "#1E3A8A", bg: "#F8FAFC", header: "#1D4ED8", circleFill: "#DBEAFE", circleStroke: "#1D4ED8", numColor: "#1E3A8A" };
}

export function getActiveStreakDays(profile) {
  if (!profile || !profile.lastCheckinDate) return 0;
  const today = getLocalDateStr(0);
  const yesterday = getLocalDateStr(-1);
  if (profile.lastCheckinDate !== today && profile.lastCheckinDate !== yesterday) return 0;
  return Math.max(0, Number(profile.streakDays) || 0);
}

export function renderIdentityStripHtml({ name, publicTag, nickname, badgeLabel, badgeCssClass }) {
  const safeName = escapeHtml(name || "長青運動員");
  const tagHtml = publicTag ? `<span class="id-pin">#${escapeHtml(publicTag)}</span>` : "";
  const nickHtml = nickname ? `<span class="nick-pill">${escapeHtml(nickname)}</span>` : "";
  const badgeHtml = badgeLabel ? `<span class="title-badge-pill ${escapeHtml(badgeCssClass || "badge-starter")}">${escapeHtml(badgeLabel)}</span>` : "";
  return `<span class="id-strip"><span class="id-name">${safeName}</span>${tagHtml}${nickHtml}${badgeHtml}</span>`;
}

/* =========================================
   SHA-256 單向雜湊（含非 HTTPS 區網測試備援）
   ========================================= */
function sha256Fallback(ascii) {
  const rightRotate = (v, a) => (v >>> a) | (v << (32 - a));
  const maxWord = Math.pow(2, 32);
  let result = "";
  const words = [];
  const bitLen = ascii.length * 8;
  const hash = [];
  const k = [];
  let primeCounter = 0;
  const isComposite = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  ascii += "\x80";
  while ((ascii.length % 64) - 56) ascii += "\x00";
  for (let i = 0; i < ascii.length; i++) {
    const j = ascii.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (bitLen / maxWord) | 0;
  words[words.length] = bitLen;
  for (let j = 0; j < words.length;) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15], w2 = w[i - 2];
      const a = hash[0], e = hash[4];
      const temp1 = hash[7] + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) + ((e & hash[5]) ^ (~e & hash[6])) + k[i] +
        (w[i] = i < 16 ? w[i] : (w[i - 16] + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) | 0);
      const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash.unshift((temp1 + temp2) | 0);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? "0" : "") + b.toString(16);
    }
  }
  return result;
}

async function computeVaultKey(name, secretPin4) {
  const plain = `${name}::${secretPin4}::${VAULT_SALT}`;
  if (window.crypto && window.crypto.subtle) {
    try {
      const buf = new TextEncoder().encode(plain);
      const hashBuf = await window.crypto.subtle.digest("SHA-256", buf);
      return Array.from(new Uint8Array(hashBuf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    } catch (e) {
      // 若受限行動 WebView 不允許 WebCrypto，自動改用相容備援雜湊
    }
  }
  return sha256Fallback(unescape(encodeURIComponent(plain)));
}

/* =========================================
   防暴力試碼冷卻機制（連錯 3 次鎖 30 秒）
   ========================================= */
function readCooldownState() {
  try {
    return JSON.parse(localStorage.getItem(LOCK_KEY) || '{"fails":0,"until":0}');
  } catch (e) {
    return { fails: 0, until: 0 };
  }
}

function getCooldownRemainingSec() {
  const st = readCooldownState();
  return Math.max(0, Math.ceil((st.until - Date.now()) / 1000));
}

function recordFailedGuess() {
  const st = readCooldownState();
  st.fails = (st.fails || 0) + 1;
  if (st.fails >= 3) {
    st.until = Date.now() + 30000;
    st.fails = 0;
  }
  localStorage.setItem(LOCK_KEY, JSON.stringify(st));
  return st;
}

function clearFailedGuesses() {
  localStorage.removeItem(LOCK_KEY);
}

/* =========================================
   狀態與回呼管理
   ========================================= */
let currentProfile = null;
let pendingName = "";
let pendingNickname = "";
let pendingPinHint = "";
let selectedAuthPinHint = "";
let selectedEditPinHint = "";
let pendingVaultKey = "";
let pendingRosterMatches = [];
let modalSelectedBadgeId = "newbie";
let pendingLogoutPromise = null;

const callbacks = {
  onEnterApp: () => {},
  onProfileEdited: () => {},
  onBeforeLogout: () => {},
  onAccountReconciled: () => {}
};

export function registerAuthCallbacks(cbs) {
  Object.assign(callbacks, cbs);
}

export function getProfile() {
  return currentProfile;
}

export function saveProfileLocal(markUpdated = false) {
  if (!currentProfile) return;
  if (markUpdated) currentProfile.localUpdatedAt = Date.now();
  localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(currentProfile));
}

function getTimestampMillis(ts) {
  if (!ts) return 0;
  if (typeof ts.toMillis === "function") return ts.toMillis();
  if (typeof ts.toDate === "function") return ts.toDate().getTime();
  if (typeof ts === "number") return ts;
  return 0;
}

function mergeCloudIntoProfile(cloud, { allowIdentityAdopt = false, additiveOfflineMinutes = false } = {}) {
  if (!currentProfile || !cloud || cloud.revoked) return;
  if (cloud.accountId && currentProfile.accountId && cloud.accountId !== currentProfile.accountId) {
    if (!allowIdentityAdopt) return;
    const oldAccountId = currentProfile.accountId;
    currentProfile.accountId = cloud.accountId;
    if (cloud.publicTag) currentProfile.publicTag = String(cloud.publicTag);
    if (oldAccountId !== currentProfile.accountId) {
      callbacks.onAccountReconciled(oldAccountId, currentProfile.accountId);
    }
  }

  const cloudMin = Number(cloud.totalMinutes) || 0;
  currentProfile.totalMinutes = additiveOfflineMinutes
    ? cloudMin + (Number(currentProfile.totalMinutes) || 0)
    : Math.max(Number(currentProfile.totalMinutes) || 0, cloudMin);
  currentProfile.maxStreakDays = Math.max(Number(currentProfile.maxStreakDays) || 0, Number(cloud.maxStreakDays) || 0);
  currentProfile.cheersGiven = Math.max(Number(currentProfile.cheersGiven) || 0, Number(cloud.cheersGiven) || 0);
  currentProfile.checkinDates = Array.from(
    new Set([...(currentProfile.checkinDates || []), ...(Array.isArray(cloud.checkinDates) ? cloud.checkinDates : [])])
  ).sort().slice(-60);

  if ((cloud.lastCheckinDate || "") > (currentProfile.lastCheckinDate || "")) {
    currentProfile.lastCheckinDate = cloud.lastCheckinDate;
    currentProfile.streakDays = Math.max(Number(cloud.streakDays) || 0, currentProfile.streakDays);
  } else if ((cloud.lastCheckinDate || "") === (currentProfile.lastCheckinDate || "")) {
    currentProfile.streakDays = Math.max(Number(cloud.streakDays) || 0, currentProfile.streakDays);
  }
  currentProfile.maxStreakDays = Math.max(currentProfile.maxStreakDays, currentProfile.streakDays);

  const cloudUpdatedMs = getTimestampMillis(cloud.updatedAt);
  const localMetaSeq = Number(currentProfile.metaSeq) || 0;
  const cloudMetaSeq = Number(cloud.metaSeq) || 0;
  const shouldAdoptMeta =
    allowIdentityAdopt ||
    cloudMetaSeq > localMetaSeq ||
    (cloudMetaSeq === localMetaSeq && cloudUpdatedMs > (Number(currentProfile.localUpdatedAt) || 0));

  if (shouldAdoptMeta) {
    if (cloudMetaSeq > localMetaSeq) currentProfile.metaSeq = cloudMetaSeq;
    if (cloud.nickname !== undefined && (!currentProfile.nickname || cloudMetaSeq > localMetaSeq || allowIdentityAdopt)) {
      currentProfile.nickname = cloud.nickname || "";
    }
    if (cloud.pinHint !== undefined && (!currentProfile.pinHint || cloudMetaSeq > localMetaSeq || allowIdentityAdopt)) {
      currentProfile.pinHint = normalizeSafePinHint(cloud.pinHint);
    }
    if (cloud.equippedBadgeId) {
      currentProfile.equippedBadgeId = cloud.equippedBadgeId;
    }
  }
}

export async function syncProfileToCloud() {
  if (!currentProfile || !navigator.onLine) return;
  try {
    if (pendingLogoutPromise) await pendingLogoutPromise;
    const user = await ensureAnonymousAuth();
    if (!currentProfile) return;
    currentProfile.uid = user.uid;

    // 若是離線建立的新帳號首次連網，先查核雲端是否已有同密碼帳號或同名編號，避免覆蓋他人資料
    if (currentProfile.needsCloudReconcile) {
      let existingVault = null;
      if (currentProfile.vaultKey) {
        const vSnap = await getDoc(doc(db, "recovery_vault", currentProfile.vaultKey));
        if (vSnap.exists() && !vSnap.data().revoked) {
          existingVault = vSnap.data();
        }
      }
      if (existingVault) {
        mergeCloudIntoProfile(existingVault, { allowIdentityAdopt: true, additiveOfflineMinutes: true });
      } else {
        const rosterSnap = await getDocs(query(rosterCollection, where("name", "==", currentProfile.name)));
        const matches = deduplicateRosterByAccount(rosterSnap.docs.map((d) => d.data()));
        const collision = matches.some(
          (m) => m.publicTag === currentProfile.publicTag && m.accountId !== currentProfile.accountId
        );
        if (collision || matches.length > 0) {
          currentProfile.publicTag = allocateNextPublicTag(
            matches.filter((m) => m.accountId !== currentProfile.accountId)
          );
        }
      }
      currentProfile.needsCloudReconcile = false;
      updateAllProfileUI();
    }

    saveProfileLocal();
    const badge = getEquippedBadge(currentProfile);

    // 1. 私人完整檔案（僅本人 uid 可讀寫）
    await setDoc(doc(db, "profiles", user.uid), {
      uid: user.uid,
      accountId: currentProfile.accountId,
      vaultKey: currentProfile.vaultKey,
      name: currentProfile.name,
      publicTag: currentProfile.publicTag,
      nickname: currentProfile.nickname || "",
      pinHint: normalizeSafePinHint(currentProfile.pinHint),
      equippedBadgeId: currentProfile.equippedBadgeId || "newbie",
      metaSeq: currentProfile.metaSeq || 1,
      streakDays: currentProfile.streakDays || 0,
      maxStreakDays: currentProfile.maxStreakDays || 0,
      lastCheckinDate: currentProfile.lastCheckinDate || "",
      totalMinutes: currentProfile.totalMinutes || 0,
      checkinDates: (currentProfile.checkinDates || []).slice(-60),
      cheersGiven: currentProfile.cheersGiven || 0,
      updatedAt: serverTimestamp()
    }, { merge: true });

    // 2. 公開名冊（完全不含密碼與雜湊，僅含安全提示語）
    await setDoc(doc(db, "public_roster", user.uid), {
      uid: user.uid,
      accountId: currentProfile.accountId,
      name: currentProfile.name,
      publicTag: currentProfile.publicTag,
      nickname: currentProfile.nickname || "",
      pinHint: normalizeSafePinHint(currentProfile.pinHint),
      badgeLabel: badge.label,
      badgeCssClass: badge.cssClass,
      totalMinutes: currentProfile.totalMinutes || 0,
      updatedAt: serverTimestamp()
    }, { merge: true });

    // 3. 換手機私密保險箱（不可 list 掃描；不使用 merge 以清除任何舊狀態）
    if (currentProfile.vaultKey) {
      await setDoc(doc(db, "recovery_vault", currentProfile.vaultKey), {
        ownerUid: user.uid,
        accountId: currentProfile.accountId,
        name: currentProfile.name,
        publicTag: currentProfile.publicTag,
        nickname: currentProfile.nickname || "",
        pinHint: normalizeSafePinHint(currentProfile.pinHint),
        equippedBadgeId: currentProfile.equippedBadgeId || "newbie",
        metaSeq: currentProfile.metaSeq || 1,
        streakDays: currentProfile.streakDays || 0,
        maxStreakDays: currentProfile.maxStreakDays || 0,
        lastCheckinDate: currentProfile.lastCheckinDate || "",
        totalMinutes: currentProfile.totalMinutes || 0,
        checkinDates: (currentProfile.checkinDates || []).slice(-60),
        cheersGiven: currentProfile.cheersGiven || 0,
        revoked: false,
        updatedAt: serverTimestamp()
      });
    }
  } catch (err) {
    console.warn("雲端檔案同步失敗（請確認已啟用匿名登入與 Firestore 規則）：", err);
  }
}

/* =========================================
   報到登入 UI 與防冒用驗證流程
   ========================================= */
function sanitizeName(str) {
  return String(str).trim().replace(/[\/\.\#\$\[\]\s]/g, "");
}

function formatAuthConnectionError(err) {
  const code = err && err.code ? String(err.code) : "";
  if (code === "auth/operation-not-allowed") {
    return "Firebase 尚未啟用「匿名登入（Anonymous）」，請先到 Firebase Console → Authentication 開啟。";
  }
  if (code === "auth/network-request-failed" || code === "unavailable" || code === "deadline-exceeded") {
    return `無法連上雲端伺服器（可能是 LINE 內建瀏覽器限制、VPN／廣告阻擋或手機時間未自動對時）。建議改用 Chrome／Safari 開啟，或切換行動網路／Wi-Fi 後再試。[代碼：${code}]`;
  }
  if (code === "auth/too-many-requests") {
    return `同一網路短時間內報到過多次，系統暫時限流保護中。請稍候 1 分鐘，或切換 4G／5G 行動網路再試。[代碼：${code}]`;
  }
  if (code === "auth/unauthorized-domain") {
    return `目前網址尚未加入 Firebase 授權網域清單，請通知管理者於控制台新增此網域。[代碼：${code}]`;
  }
  if (code === "auth/web-storage-unsupported") {
    return `目前瀏覽器封鎖了網站儲存空間（例如無痕／封鎖所有 Cookie），請改用一般 Chrome 或 Safari 開啟。[代碼：${code}]`;
  }
  if (code === "permission-denied") {
    return `雲端安全驗證被拒絕，請確認已套用新版 Firestore 規則，或檢查手機日期時間是否設定正確。[代碼：${code}]`;
  }
  return code
    ? `安全連線失敗，請確認網路狀態、手機時間或改用 Chrome／Safari 開啟後再試。[代碼：${code}]`
    : "安全連線失敗，請確認網路狀態，並確認已啟用 Firebase 匿名登入與新版 Firestore 規則。";
}

function showAuthError(msg) {
  const box = document.getElementById("authErrorBox");
  if (!msg) {
    box.classList.add("hidden");
    box.textContent = "";
  } else {
    box.textContent = msg;
    box.classList.remove("hidden");
    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

function normalizePinInput(rawValue) {
  return String(rawValue || "")
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .trim();
}

function toggleInputPinVisibility(inputId, btnId) {
  vibrateTap();
  const input = document.getElementById(inputId);
  const btn = document.getElementById(btnId);
  if (!input || !btn) return;
  const shouldShow = input.type === "password" || input.classList.contains("pin-masked");
  input.type = shouldShow ? "text" : "password";
  input.classList.toggle("pin-masked", !shouldShow);
  btn.textContent = shouldShow ? "🙈 隱藏" : "👁️ 顯示";
}

function resetInputPinMask(inputId, btnId) {
  const input = document.getElementById(inputId);
  const btn = document.getElementById(btnId);
  if (input) {
    input.type = "password";
    input.classList.add("pin-masked");
  }
  if (btn) btn.textContent = "👁️ 顯示";
}

export function togglePinVisibility() {
  toggleInputPinVisibility("authPinInput", "btnTogglePinVis");
}

export function toggleCollisionPinVisibility() {
  toggleInputPinVisibility("collisionPinInput", "btnToggleCollisionPinVis");
}

export function pickAuthNickname(nick) {
  vibrateTap();
  document.getElementById("authNicknameInput").value = nick;
  syncAuthChipHighlight();
}

export function pickAuthPinHint(hint) {
  vibrateTap();
  selectedAuthPinHint = normalizeSafePinHint(hint);
  syncHintChipGroup("authPinHintPresetRow", selectedAuthPinHint);
}

export function pickEditPinHint(hint) {
  vibrateTap();
  selectedEditPinHint = normalizeSafePinHint(hint);
  syncHintChipGroup("editPinHintPresetRow", selectedEditPinHint);
}

export function toggleNewPinVisibility() {
  toggleInputPinVisibility("editNewPinInput", "btnToggleNewPinVis");
}

export function syncAuthChipHighlight() {
  const val = document.getElementById("authNicknameInput").value.trim();
  document.querySelectorAll("#authPresetRow .preset-chip").forEach((btn) => {
    btn.classList.toggle("selected", val !== "" && btn.textContent.includes(val));
  });
}

function allocateNextPublicTag(existingMatches) {
  const used = new Set(existingMatches.map((m) => parseInt(m.publicTag, 10)).filter(Number.isFinite));
  let num = 1;
  while (used.has(num)) num++;
  return String(num).padStart(2, "0");
}

function deduplicateRosterByAccount(docs) {
  const map = new Map();
  docs.forEach((d) => {
    if (!d || d.revoked) return;
    const key = d.accountId || d.uid;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, d);
      return;
    }
    const existingTs = getTimestampMillis(existing.updatedAt);
    const nextTs = getTimestampMillis(d.updatedAt);
    const existingMin = Number(existing.totalMinutes) || 0;
    const nextMin = Number(d.totalMinutes) || 0;
    if (nextTs > existingTs || (nextTs === existingTs && nextMin > existingMin)) {
      map.set(key, d);
    }
  });
  return Array.from(map.values());
}

export async function submitAuthGate() {
  vibrateTap(25);
  showAuthError("");
  document.getElementById("collisionPanel").classList.add("hidden");

  const waitSec = getCooldownRemainingSec();
  if (waitSec > 0) {
    showAuthError(`密碼嘗試次數過多，為保護鄰居資料請稍候 ${waitSec} 秒再試。`);
    return;
  }

  const name = sanitizeName(document.getElementById("authNameInput").value).slice(0, 10);
  const nickname = document.getElementById("authNicknameInput").value.trim().slice(0, 8);
  const normalizedPin = normalizePinInput(document.getElementById("authPinInput").value);
  const pinHint = normalizeSafePinHint(selectedAuthPinHint);

  if (name.length < 1) {
    showAuthError("請先輸入您的名稱（至少 1 個字）才能進入喔！");
    return;
  }
  if (!/^\d{4}$/.test(normalizedPin)) {
    showAuthError("請設定剛好 4 個數字（0-9）的「私密通關密碼」，保護您的運動紀錄不被他人冒用。");
    return;
  }

  const btn = document.getElementById("btnAuthSubmit");
  btn.disabled = true;
  btn.textContent = "⏳ 正在安全核對身分...";

  pendingName = name;
  pendingNickname = nickname;
  pendingPinHint = pinHint;
  pendingVaultKey = await computeVaultKey(name, normalizedPin);
  pendingRosterMatches = [];

  try {
    if (pendingLogoutPromise) await pendingLogoutPromise;

    if (!navigator.onLine) {
      await finishNewRegistration(name, nickname, pendingVaultKey, "01", "offline_local", pinHint, true);
      return;
    }

    const user = await ensureAnonymousAuth();

    // 同步並行查詢私密保險箱與公開名冊，大幅減少手機版驗證等待與卡頓感
    const [vaultSnap, rosterSnap] = await Promise.all([
      getDoc(doc(db, "recovery_vault", pendingVaultKey)),
      getDocs(query(rosterCollection, where("name", "==", name)))
    ]);

    if (vaultSnap.exists() && !vaultSnap.data().revoked) {
      clearFailedGuesses();
      const recovered = vaultSnap.data();
      recovered.pinHint = normalizeSafePinHint(recovered.pinHint);
      if (nickname && !recovered.nickname) recovered.nickname = nickname;
      if (pinHint && !recovered.pinHint) recovered.pinHint = pinHint;
      enterAppWithProfile({ ...recovered, uid: user.uid, vaultKey: pendingVaultKey });
      syncProfileToCloud();
      return;
    }

    const matches = deduplicateRosterByAccount(rosterSnap.docs.map((d) => d.data()));
    if (matches.length === 0) {
      clearFailedGuesses();
      await finishNewRegistration(name, nickname, pendingVaultKey, "01", user.uid, pinHint, false);
    } else {
      // 有同名但密碼不符：展開二選一分流面板，不洩漏任何私密資訊（僅顯示白名單安全提示類別，並遮罩任何舊版數字提示）
      pendingRosterMatches = matches;
      const listEl = document.getElementById("collisionList");
      listEl.innerHTML = pendingRosterMatches
        .slice(0, 5)
        .map((p) => {
          const safeHint = formatDisplayedPinHint(p.pinHint);
          const hintLine = safeHint ? `<div class="collision-hint">💡 密碼提示：${escapeHtml(safeHint)}</div>` : "";
          return `<div class="collision-item">${renderIdentityStripHtml({
            name: p.name,
            publicTag: p.publicTag,
            nickname: p.nickname,
            badgeLabel: p.badgeLabel,
            badgeCssClass: p.badgeCssClass
          })}（累計 ${p.totalMinutes || 0} 分鐘）${hintLine}</div>`;
        })
        .join("");

      const colPanel = document.getElementById("collisionPanel");
      const colInput = document.getElementById("collisionPinInput");
      if (colInput) colInput.value = "";
      resetInputPinMask("collisionPinInput", "btnToggleCollisionPinVis");
      colPanel.classList.remove("hidden");
      requestAnimationFrame(() => colPanel.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    }
  } catch (err) {
    console.error("報到失敗：", err);
    showAuthError(formatAuthConnectionError(err));
  } finally {
    btn.disabled = false;
    btn.textContent = "✅ 報到並進入運動平台";
  }
}

export async function claimExistingProfile() {
  vibrateTap();
  showAuthError("");

  const waitSec = getCooldownRemainingSec();
  if (waitSec > 0) {
    showAuthError(`密碼錯誤次數過多，請稍候 ${waitSec} 秒後再重新驗證。`);
    return;
  }

  const retryPin = normalizePinInput(document.getElementById("collisionPinInput").value);
  if (!/^\d{4}$/.test(retryPin)) {
    showAuthError("請輸入 4 個數字（0-9）的私密通關密碼進行驗證。");
    return;
  }
  if (!navigator.onLine) {
    showAuthError("目前處於離線狀態，恢復連線後即可驗證找回雲端資料。");
    return;
  }

  const btn = document.getElementById("btnClaimExisting");
  btn.disabled = true;
  btn.textContent = "⏳ 驗證中...";

  try {
    if (pendingLogoutPromise) await pendingLogoutPromise;
    const user = await ensureAnonymousAuth();
    const key = await computeVaultKey(pendingName, retryPin);
    const snap = await getDoc(doc(db, "recovery_vault", key));

    if (snap.exists() && !snap.data().revoked) {
      clearFailedGuesses();
      enterAppWithProfile({ ...snap.data(), uid: user.uid, vaultKey: key });
      syncProfileToCloud();
    } else {
      const st = recordFailedGuess();
      if (st.until > Date.now()) {
        showAuthError("連續驗證失敗 3 次，為保護他人帳號安全，已暫時鎖定 30 秒。若您是新鄰居，請點下方「選項 B」。");
      } else {
        showAuthError(`私密 4 碼密碼不正確（剩餘 ${3 - st.fails} 次機會）。若您是第一次使用，請按下方「選項 B」建立新資料！`);
      }
    }
  } catch (err) {
    console.error("驗證找回失敗：", err);
    showAuthError(formatAuthConnectionError(err));
  } finally {
    btn.disabled = false;
    btn.textContent = "🔑 驗證找回";
  }
}

export async function createDistinctProfile() {
  vibrateTap(25);
  showAuthError("");
  if (!navigator.onLine) {
    showAuthError("目前處於離線狀態，恢復連線後即可建立新的同名資料。");
    return;
  }
  const btn = document.getElementById("btnCreateDistinct");
  btn.disabled = true;
  btn.textContent = "⏳ 建立新資料中...";

  try {
    if (pendingLogoutPromise) await pendingLogoutPromise;
    const user = await ensureAnonymousAuth();
    // 雙重確認此密碼組合未被搶先建立，絕不覆蓋他人資料
    const [checkSnap, rosterSnap] = await Promise.all([
      getDoc(doc(db, "recovery_vault", pendingVaultKey)),
      getDocs(query(rosterCollection, where("name", "==", pendingName)))
    ]);
    if (checkSnap.exists() && !checkSnap.data().revoked) {
      showAuthError("這組 4 碼密碼已被同名鄰居使用，請回到上方改設另一組 4 個數字！");
      return;
    }

    const latestMatches = deduplicateRosterByAccount(rosterSnap.docs.map((d) => d.data()));
    const nextTag = allocateNextPublicTag(latestMatches.length > 0 ? latestMatches : pendingRosterMatches);
    clearFailedGuesses();
    await finishNewRegistration(pendingName, pendingNickname, pendingVaultKey, nextTag, user.uid, pendingPinHint, false);
    alert(`歡迎加入！系統已配發公開區分編號「#${nextTag}」供鄰居辨識同名，您的私密 4 碼通關密碼已安全加密。`);
  } catch (err) {
    console.error("建立同名新資料失敗：", err);
    showAuthError(formatAuthConnectionError(err));
  } finally {
    btn.disabled = false;
    btn.textContent = "✨ 選項 B：我是另一位同名鄰居（使用剛輸入的密碼建立全新資料）";
  }
}

async function finishNewRegistration(name, nickname, vaultKey, publicTag, uid, pinHint = "", needsCloudReconcile = false) {
  const accountId = "acc_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const profile = {
    uid,
    accountId,
    vaultKey,
    name,
    publicTag,
    nickname: nickname || "",
    pinHint: pinHint || "",
    equippedBadgeId: "newbie",
    streakDays: 0,
    maxStreakDays: 0,
    lastCheckinDate: "",
    totalMinutes: 0,
    checkinDates: [],
    cheersGiven: 0,
    needsCloudReconcile
  };
  enterAppWithProfile(profile);
  await syncProfileToCloud();
}

function enterAppWithProfile(profile) {
  currentProfile = {
    uid: profile.uid || "",
    accountId: profile.accountId || profile.uid || "acc_local",
    vaultKey: profile.vaultKey || "",
    name: profile.name,
    publicTag: String(profile.publicTag || "01"),
    nickname: profile.nickname || "",
    pinHint: normalizeSafePinHint(profile.pinHint),
    equippedBadgeId: profile.equippedBadgeId || getHighestAutoBadgeId(profile),
    metaSeq: Number(profile.metaSeq) || 1,
    streakDays: Number(profile.streakDays) || 0,
    maxStreakDays: Math.max(Number(profile.maxStreakDays) || 0, Number(profile.streakDays) || 0),
    lastCheckinDate: profile.lastCheckinDate || "",
    totalMinutes: Number(profile.totalMinutes) || 0,
    checkinDates: Array.isArray(profile.checkinDates) ? profile.checkinDates : [],
    cheersGiven: Number(profile.cheersGiven) || 0,
    needsCloudReconcile: Boolean(profile.needsCloudReconcile),
    localUpdatedAt: Number(profile.localUpdatedAt) || Date.now()
  };

  saveProfileLocal();
  document.getElementById("authGate").classList.add("hidden");
  document.getElementById("appShell").classList.remove("hidden");
  updateAllProfileUI();
  callbacks.onEnterApp();
}

/* =========================================
   頁首身分列、本週日曆與個人檔案彈窗
   ========================================= */
export function updateAllProfileUI() {
  if (!currentProfile) return;
  const badge = getEquippedBadge(currentProfile);
  const activeStreak = getActiveStreakDays(currentProfile);

  const idHtml = renderIdentityStripHtml({
    name: currentProfile.name,
    publicTag: currentProfile.publicTag,
    nickname: currentProfile.nickname,
    badgeLabel: badge.label,
    badgeCssClass: badge.cssClass
  });

  document.getElementById("headerUserBar").innerHTML = idHtml;
  document.getElementById("completeIdentityStrip").innerHTML = idHtml;
  document.getElementById("headerStreak").textContent = `🔥 連續運動：${activeStreak} 天`;
  document.getElementById("headerMinutes").textContent = `⏱️ 累計運動：${currentProfile.totalMinutes || 0} 分鐘`;
  updateTimeGreeting(currentProfile.name);
  renderWeeklyCalendar(currentProfile.checkinDates || []);
}

function updateTimeGreeting(name) {
  const el = document.getElementById("greetingText");
  if (!el) return;
  const hr = new Date().getHours();
  let prefix = "☀️ 早安";
  if (hr >= 12 && hr < 18) prefix = "🌤️ 午安";
  else if (hr >= 18 || hr < 5) prefix = "🌙 晚安";
  el.textContent = `${prefix}，${name || "長青夥伴"}！今天一起輕鬆動一動吧`;
}

function renderWeeklyCalendar(checkinDates) {
  const grid = document.getElementById("weekGrid");
  const today = new Date();
  const todayStr = getLocalDateStr(0, today);
  const diffToMonday = today.getDay() === 0 ? -6 : 1 - today.getDay();
  const labels = ["一", "二", "三", "四", "五", "六", "日"];
  const dateSet = new Set(checkinDates);

  let completedThisWeek = 0;
  grid.innerHTML = "";
  for (let i = 0; i < 7; i++) {
    const dStr = getLocalDateStr(diffToMonday + i, today);
    const isDone = dateSet.has(dStr);
    const isToday = dStr === todayStr;
    if (isDone) completedThisWeek++;

    const cell = document.createElement("div");
    cell.className = `week-day ${isDone ? "done" : ""} ${isToday ? "today" : ""}`;
    cell.innerHTML = `<span>週${labels[i]}</span><div class="week-dot">${isDone ? "✓" : "·"}</div>`;
    grid.appendChild(cell);
  }
  document.getElementById("weeklyCountText").textContent = `本週已完成 ${completedThisWeek} 天`;
}

export function openProfileModal() {
  vibrateTap();
  if (!currentProfile) return;
  modalSelectedBadgeId = getEquippedBadge(currentProfile).id;
  document.getElementById("editNicknameInput").value = currentProfile.nickname || "";
  selectedEditPinHint = normalizeSafePinHint(currentProfile.pinHint);
  syncHintChipGroup("editPinHintPresetRow", selectedEditPinHint);
  const newPinInput = document.getElementById("editNewPinInput");
  if (newPinInput) newPinInput.value = "";
  resetInputPinMask("editNewPinInput", "btnToggleNewPinVis");
  const resetMsg = document.getElementById("pinResetMsg");
  if (resetMsg) {
    resetMsg.classList.add("hidden");
    resetMsg.textContent = "";
  }
  const resetDetails = document.getElementById("pinResetDetails");
  if (resetDetails) resetDetails.open = false;
  renderProfileModalContent();
  document.getElementById("profileModal").classList.remove("hidden");
}

function showPinResetMsg(msg, isError = false) {
  const el = document.getElementById("pinResetMsg");
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle("error", isError);
  el.classList.remove("hidden");
}

export async function updatePinAndHint() {
  vibrateTap(25);
  if (!currentProfile) return;
  const hint = normalizeSafePinHint(selectedEditPinHint);
  const rawNewPin = normalizePinInput(document.getElementById("editNewPinInput")?.value || "");

  if (rawNewPin.length > 0 && !/^\d{4}$/.test(rawNewPin)) {
    showPinResetMsg("新密碼必須是剛好 4 個數字（若只想改提示類別請留空）。", true);
    return;
  }
  if (rawNewPin.length === 4 && !navigator.onLine) {
    showPinResetMsg("變更 4 碼通關密碼需要連網以驗證並保護雲端帳號，請先恢復連線後再試。", true);
    return;
  }

  const btn = document.getElementById("btnUpdatePin");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "⏳ 正在安全更新...";
  }

  try {
    const oldVaultKey = currentProfile.vaultKey || "";
    let user = null;
    if (rawNewPin.length === 4) {
      const newVaultKey = await computeVaultKey(currentProfile.name, rawNewPin);
      if (navigator.onLine) {
        user = await ensureAnonymousAuth();
        if (newVaultKey !== oldVaultKey) {
          const clashSnap = await getDoc(doc(db, "recovery_vault", newVaultKey));
          if (clashSnap.exists() && !clashSnap.data().revoked && clashSnap.data().accountId !== currentProfile.accountId) {
            showPinResetMsg("這組 4 碼已被同名鄰居使用，請換另一組 4 個數字！", true);
            return;
          }
        }
      }
      currentProfile.vaultKey = newVaultKey;
    }

    currentProfile.pinHint = hint;
    currentProfile.metaSeq = (Number(currentProfile.metaSeq) || 1) + 1;
    saveProfileLocal(true);
    await syncProfileToCloud();

    // 以合法更新標記作廢舊保險箱雜湊（遵守 Firestore allow delete: if false 規則）
    if (navigator.onLine && rawNewPin.length === 4 && oldVaultKey && oldVaultKey !== currentProfile.vaultKey) {
      const activeUser = user || (await ensureAnonymousAuth());
      await setDoc(doc(db, "recovery_vault", oldVaultKey), {
        ownerUid: activeUser.uid,
        accountId: currentProfile.accountId,
        name: currentProfile.name,
        revoked: true,
        revokedAt: serverTimestamp()
      }).catch(() => {});
    }

    const newPinInput = document.getElementById("editNewPinInput");
    if (newPinInput) newPinInput.value = "";
    resetInputPinMask("editNewPinInput", "btnToggleNewPinVis");
    showPinResetMsg(rawNewPin.length === 4 ? "✅ 新的 4 碼通關密碼與提示語已更新並同步至雲端！" : "✅ 密碼小提示已更新並同步至雲端！", false);
  } catch (err) {
    showPinResetMsg("雲端同步發生錯誤，請確認網路連線後再試一次。", true);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "🔐 儲存新密碼與提示語";
    }
  }
}

export function setEditNickname(val) {
  vibrateTap();
  document.getElementById("editNicknameInput").value = val;
  renderProfileModalPreview();
}

function renderProfileModalPreview() {
  if (!currentProfile) return;
  const nick = document.getElementById("editNicknameInput").value.trim().slice(0, 8);
  const badge = getBadgeById(modalSelectedBadgeId);
  document.getElementById("modalProfilePreview").innerHTML = renderIdentityStripHtml({
    name: currentProfile.name,
    publicTag: currentProfile.publicTag,
    nickname: nick,
    badgeLabel: badge.label,
    badgeCssClass: badge.cssClass
  });
}

function renderProfileModalContent() {
  renderProfileModalPreview();
  const grid = document.getElementById("badgePickerGrid");
  grid.innerHTML = "";
  TITLE_BADGES.forEach((b) => {
    const unlocked = b.isUnlocked(currentProfile);
    const equipped = modalSelectedBadgeId === b.id;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `badge-pick-btn ${equipped ? "equipped" : ""} ${unlocked ? "" : "locked"}`;
    btn.disabled = !unlocked;
    btn.onclick = () => {
      vibrateTap();
      modalSelectedBadgeId = b.id;
      renderProfileModalContent();
    };
    btn.innerHTML = `
      <span class="badge-medallion ${b.cssClass}" aria-hidden="true">${b.icon || "🏅"}</span>
      <span class="title-badge-pill ${b.cssClass}">${b.label}</span>
      <span class="badge-pick-cond">${unlocked ? (equipped ? "✅ 配戴中" : "點選配戴") : "🔒 " + b.condText}</span>
    `;
    grid.appendChild(btn);
  });
}

document.getElementById("editNicknameInput").addEventListener("input", renderProfileModalPreview);

["authNameInput", "authPinInput"].forEach((id) => {
  const el = document.getElementById(id);
  if (el) {
    el.addEventListener("input", () => {
      document.getElementById("collisionPanel")?.classList.add("hidden");
      showAuthError("");
    });
  }
});

["authNameInput", "authPinInput"].forEach((id) => {
  const el = document.getElementById(id);
  if (el) {
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submitAuthGate();
      }
    });
  }
});

const collisionPinEl = document.getElementById("collisionPinInput");
if (collisionPinEl) {
  collisionPinEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      claimExistingProfile();
    }
  });
}

export async function saveProfileEdits() {
  vibrateTap();
  if (!currentProfile) return;
  currentProfile.nickname = document.getElementById("editNicknameInput").value.trim().slice(0, 8);
  currentProfile.equippedBadgeId = modalSelectedBadgeId;
  currentProfile.metaSeq = (Number(currentProfile.metaSeq) || 1) + 1;
  saveProfileLocal(true);
  updateAllProfileUI();
  callbacks.onProfileEdited();
  closeProfileModal();
  await syncProfileToCloud();
}

export function closeProfileModal() {
  document.getElementById("profileModal").classList.add("hidden");
}

export function logoutToAuthGate() {
  vibrateTap();
  callbacks.onBeforeLogout();
  closeProfileModal();
  localStorage.removeItem(PROFILE_STORAGE_KEY);
  currentProfile = null;
  pendingName = "";
  pendingNickname = "";
  pendingPinHint = "";
  selectedAuthPinHint = "";
  selectedEditPinHint = "";
  pendingVaultKey = "";
  pendingRosterMatches = [];
  document.getElementById("appShell").classList.add("hidden");
  document.getElementById("collisionPanel").classList.add("hidden");
  document.getElementById("authNameInput").value = "";
  document.getElementById("authNicknameInput").value = "";
  document.getElementById("authPinInput").value = "";
  document.getElementById("collisionPinInput").value = "";
  syncHintChipGroup("authPinHintPresetRow", "");
  resetInputPinMask("authPinInput", "btnTogglePinVis");
  resetInputPinMask("collisionPinInput", "btnToggleCollisionPinVis");
  syncAuthChipHighlight();
  showAuthError("");
  document.getElementById("authGate").classList.remove("hidden");
  pendingLogoutPromise = resetAnonymousAuthSession().finally(() => {
    pendingLogoutPromise = null;
  });
}

export async function bootAuth() {
  try {
    const saved = JSON.parse(localStorage.getItem(PROFILE_STORAGE_KEY) || "null");
    if (saved && saved.name && saved.publicTag) {
      if (navigator.onLine) {
        const user = await ensureAnonymousAuth().catch(() => null);
        if (user) saved.uid = user.uid;
      }
      enterAppWithProfile(saved);

      // 背景從私人檔案與私密保險箱同步最新進度（支援跨裝置進度合併並核對 accountId）
      if (navigator.onLine && currentProfile) {
        if (currentProfile.needsCloudReconcile) {
          await syncProfileToCloud();
        } else {
          const queries = [];
          if (currentProfile.uid && currentProfile.uid !== "offline_local") {
            queries.push(getDoc(doc(db, "profiles", currentProfile.uid)).catch(() => null));
          } else {
            queries.push(Promise.resolve(null));
          }
          if (currentProfile.vaultKey) {
            queries.push(getDoc(doc(db, "recovery_vault", currentProfile.vaultKey)).catch(() => null));
          } else {
            queries.push(Promise.resolve(null));
          }
          const [profSnap, vaultSnap] = await Promise.all(queries);
          let updatedFromCloud = false;
          [profSnap, vaultSnap].forEach((snap) => {
            if (snap && snap.exists()) {
              mergeCloudIntoProfile(snap.data(), { allowIdentityAdopt: false, additiveOfflineMinutes: false });
              updatedFromCloud = true;
            }
          });
          if (updatedFromCloud && currentProfile) {
            saveProfileLocal();
            updateAllProfileUI();
          }
        }
      }
      return;
    }
  } catch (e) {}

  document.getElementById("authGate").classList.remove("hidden");
  if (navigator.onLine) ensureAnonymousAuth().catch(() => {});
}