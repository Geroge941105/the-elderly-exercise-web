import {
  addDoc,
  updateDoc,
  getDocs,
  doc,
  increment,
  query,
  orderBy,
  limit,
  startAfter,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import { db, postsCollection, ensureAnonymousAuth } from "./firebase-config.js?v=20261212";
import {
  getProfile,
  getEquippedBadge,
  getCardTierTheme,
  renderIdentityStripHtml,
  escapeHtml,
  vibrateTap,
  saveProfileLocal,
  syncProfileToCloud
} from "./auth.js?v=20261212";
import { initAudioContext, playRhythmTone, speakWithTTS, getAudioState } from "./audio.js?v=20261212";
import { getLatestBadgeMeta } from "./badge-canvas.js?v=20261212";

const WALL_PAGE_SIZE = 15;
const VALID_REACTION_TYPES = new Set(["like", "clap", "heart"]);
let wallFilter = "all";
let realtimePosts = [];
let extraOlderPosts = [];
let loadedPostsMap = new Map();
let lastRealtimeDocSnap = null;
let lastLoadedDocSnap = null;
let hasMorePosts = false;
let wallSubscribed = false;
let wallUnsubscribe = null;
let badgePublished = false;
let isFlushingQueue = false;
let queueBannerTimer = null;

const pendingReactions = new Set();
let userReactedMap = {};

function getReactionStorageKey(accountId = getProfile()?.accountId) {
  return accountId ? `usr_reacted_map_${accountId}` : "";
}

function getOfflineQueueStorageKey(accountId = getProfile()?.accountId) {
  return accountId ? `usr_offline_post_queue_${accountId}` : "";
}

function getCheeredHistoryStorageKey(accountId = getProfile()?.accountId) {
  return accountId ? `usr_cheered_history_${accountId}` : "";
}

function loadReactedMapForCurrentAccount() {
  const key = getReactionStorageKey();
  if (!key) {
    userReactedMap = {};
    return;
  }
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "{}");
    userReactedMap = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (e) {
    userReactedMap = {};
  }
}

function saveReactedMapForAccount(accountId, mapObj) {
  const key = getReactionStorageKey(accountId);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(mapObj));
  } catch (e) {}
}

function markCheerAwardedIfNew(accountId, postId, type) {
  const key = getCheeredHistoryStorageKey(accountId);
  if (!key) return false;
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "{}");
    const history = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const entryKey = `${postId}_${type}`;
    if (history[entryKey]) return false;
    history[entryKey] = true;
    localStorage.setItem(key, JSON.stringify(history));
    return true;
  } catch (e) {
    return false;
  }
}

const callbacks = { onSwitchTab: () => {} };
export function registerSocialCallbacks(cbs) { Object.assign(callbacks, cbs); }

export function resetSocialPublishFlag() {
  badgePublished = false;
  const btn = document.getElementById("btnPublish");
  if (btn) {
    btn.disabled = false;
    btn.textContent = "📢 一鍵發布到雲端動態牆";
  }
}

export function syncSocialForCurrentAccount() {
  loadReactedMapForCurrentAccount();
  wallFilter = "all";
  const fAll = document.getElementById("filterAll");
  const fMine = document.getElementById("filterMine");
  if (fAll) fAll.classList.add("active");
  if (fMine) fMine.classList.remove("active");
  renderSocialWall();
}

export function clearSocialSessionState() {
  if (wallUnsubscribe) {
    try {
      wallUnsubscribe();
    } catch (e) {}
    wallUnsubscribe = null;
  }
  wallSubscribed = false;
  realtimePosts = [];
  extraOlderPosts = [];
  loadedPostsMap.clear();
  lastRealtimeDocSnap = null;
  lastLoadedDocSnap = null;
  hasMorePosts = false;
  pendingReactions.clear();
  userReactedMap = {};
  isFlushingQueue = false;
  if (queueBannerTimer) {
    clearTimeout(queueBannerTimer);
    queueBannerTimer = null;
  }
  const statusEl = document.getElementById("cloudStatus");
  if (statusEl) {
    statusEl.className = "cloud-status";
    statusEl.textContent = "🔵 正在連線雲端動態牆...";
  }
  const feedEl = document.getElementById("feedContainer");
  if (feedEl) feedEl.innerHTML = "";
  const loadMoreWrap = document.getElementById("loadMoreWrapper");
  if (loadMoreWrap) loadMoreWrap.classList.add("hidden");
  resetSocialPublishFlag();
  setQueueBanner("");
}

function getOfflineQueue(queueKey = getOfflineQueueStorageKey()) {
  if (!queueKey) return [];
  try {
    const list = JSON.parse(localStorage.getItem(queueKey) || "[]");
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function saveOfflineQueue(list, queueKey = getOfflineQueueStorageKey()) {
  if (!queueKey) return;
  try {
    if (!Array.isArray(list) || list.length === 0) {
      localStorage.removeItem(queueKey);
    } else {
      localStorage.setItem(queueKey, JSON.stringify(list));
    }
  } catch (e) {}
}

export function migrateOfflineQueueAccount(oldAccountId, newAccountId) {
  if (!oldAccountId || !newAccountId || oldAccountId === newAccountId) return;
  const oldKey = getOfflineQueueStorageKey(oldAccountId);
  const newKey = getOfflineQueueStorageKey(newAccountId);
  const oldItems = getOfflineQueue(oldKey);
  if (oldItems.length > 0) {
    const existingNew = getOfflineQueue(newKey);
    const merged = [
      ...existingNew,
      ...oldItems.map((item) => ({ ...item, accountId: newAccountId }))
    ];
    saveOfflineQueue(merged, newKey);
    saveOfflineQueue([], oldKey);
  }
  const oldReactKey = getReactionStorageKey(oldAccountId);
  if (oldReactKey) {
    try {
      const oldReacts = JSON.parse(localStorage.getItem(oldReactKey) || "{}");
      if (oldReacts && typeof oldReacts === "object" && Object.keys(oldReacts).length > 0) {
        const newReactKey = getReactionStorageKey(newAccountId);
        const currentReacts = JSON.parse(localStorage.getItem(newReactKey) || "{}");
        localStorage.setItem(newReactKey, JSON.stringify({ ...oldReacts, ...currentReacts }));
        localStorage.removeItem(oldReactKey);
      }
    } catch (e) {}
  }
  loadReactedMapForCurrentAccount();
}

function setQueueBanner(msg = "") {
  const el = document.getElementById("queueBanner");
  if (!el) return;
  if (!msg) el.classList.add("hidden");
  else {
    el.textContent = msg;
    el.classList.remove("hidden");
  }
}

export async function flushOfflinePostQueue() {
  if (!navigator.onLine || isFlushingQueue) return;
  const profile = getProfile();
  if (!profile || !profile.accountId) return;
  const targetAccountId = profile.accountId;
  const queueKey = getOfflineQueueStorageKey(targetAccountId);
  const list = getOfflineQueue(queueKey);
  if (list.length === 0) return;

  isFlushingQueue = true;
  if (queueBannerTimer) {
    clearTimeout(queueBannerTimer);
    queueBannerTimer = null;
  }
  setQueueBanner(`☁️ 正在自動補發 ${list.length} 則離線運動紀錄...`);
  const remaining = [];
  let abortedForAccountChange = false;

  try {
    const user = await ensureAnonymousAuth();
    for (let i = 0; i < list.length; i++) {
      const current = getProfile();
      if (!navigator.onLine || !current || current.accountId !== targetAccountId) {
        remaining.push(...list.slice(i));
        abortedForAccountChange = true;
        break;
      }
      const item = list[i];
      const safeItem = {
        ...item,
        author: String(item.author || profile.name || "長青運動員").slice(0, 30),
        accountId: item.accountId || targetAccountId,
        summary: String(item.summary || "完成每日健康運動！").slice(0, 150)
      };
      try {
        await addDoc(postsCollection, { ...safeItem, authorUid: user.uid, createdAt: serverTimestamp() });
      } catch (e) {
        remaining.push(safeItem);
      }
    }
  } catch (e) {
    isFlushingQueue = false;
    setQueueBanner("");
    return;
  }

  saveOfflineQueue(remaining, queueKey);
  isFlushingQueue = false;
  const activeProfile = getProfile();
  if (abortedForAccountChange || !activeProfile || activeProfile.accountId !== targetAccountId) {
    setQueueBanner("");
    return;
  }
  if (remaining.length === 0) {
    setQueueBanner("✅ 離線運動紀錄已全部補發至雲端動態牆！");
    queueBannerTimer = setTimeout(() => {
      queueBannerTimer = null;
      setQueueBanner("");
    }, 4000);
  } else {
    setQueueBanner("");
  }
}

export async function publishToWall() {
  vibrateTap(30);
  if (badgePublished) {
    callbacks.onSwitchTab("social");
    return;
  }

  const profile = getProfile();
  if (!profile || !profile.accountId) return;
  const meta = getLatestBadgeMeta();
  const badge = getEquippedBadge(profile);
  const safeRoutine = String(meta.routineName || "每日健康運動").slice(0, 40);
  const safeDays = Math.max(1, Number(meta.streakDays) || 1);

  const payload = {
    author: String(profile.name || "長青運動員").slice(0, 30),
    publicTag: profile.publicTag,
    nickname: String(profile.nickname || "").slice(0, 12),
    badgeId: badge.id,
    badgeLabel: badge.label,
    badgeCssClass: badge.cssClass,
    accountId: profile.accountId,
    routineName: safeRoutine,
    streakDays: safeDays,
    dateStr: meta.dateStr,
    summary: `完成「${safeRoutine}」，達成連續運動 ${safeDays} 天！`.slice(0, 150),
    reactions: { like: 0, clap: 0, heart: 0 }
  };

  if (!navigator.onLine) {
    const queueKey = getOfflineQueueStorageKey(profile.accountId);
    const q = getOfflineQueue(queueKey);
    q.push(payload);
    saveOfflineQueue(q, queueKey);
    badgePublished = true;
    const btnOffline = document.getElementById("btnPublish");
    if (btnOffline) btnOffline.textContent = "📦 已暫存，連網後自動發布";
    alert("目前處於離線狀態，已將成就卡安全暫存！恢復連網後會自動補發到動態牆。");
    return;
  }

  const btn = document.getElementById("btnPublish");
  btn.disabled = true;
  btn.textContent = "⏳ 正在上傳至雲端動態牆...";

  try {
    const user = await ensureAnonymousAuth();
    await addDoc(postsCollection, { ...payload, authorUid: user.uid, createdAt: serverTimestamp() });
    badgePublished = true;
    btn.textContent = "✅ 已發布至雲端動態牆";
    callbacks.onSwitchTab("social");
  } catch (err) {
    console.error("發布失敗：", err);
    const msg =
      err && err.code === "permission-denied"
        ? "雲端寫入權限不足，請確認已啟用匿名登入並發布新版 Firestore 規則。"
        : "發布至雲端失敗，請檢查網路連線後再試一次。";
    alert(msg);
    btn.disabled = false;
    btn.textContent = "📢 一鍵發布到雲端動態牆";
  }
}

function formatTimestamp(ts) {
  if (!ts || typeof ts.toDate !== "function") return "剛剛";
  const d = ts.toDate();
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function getWallMedalSpec(post, days) {
  const badgeId = post.badgeId || "";
  if (badgeId === "minutes30") {
    return { cssClass: "tier-minutes", crest: "💎", stars: "✦ ✦ ✦", tierLabel: post.badgeLabel ? `${post.badgeLabel} ｜ 紫晶毅力獎章` : "⏱️ 毅力之星 ｜ 紫晶毅力獎章" };
  }
  if (badgeId === "kind5") {
    return { cssClass: "tier-kind", crest: "💖", stars: "♥ ♥ ♥", tierLabel: post.badgeLabel ? `${post.badgeLabel} ｜ 紅寶愛心獎章` : "❤️ 熱心鄰居 ｜ 紅寶愛心獎章" };
  }
  if (badgeId === "newbie" && days < 3) {
    return { cssClass: "tier-newbie", crest: "🌱", stars: "★", tierLabel: post.badgeLabel ? `${post.badgeLabel} ｜ 翡翠新芽獎章` : "🌱 新手報到 ｜ 翡翠新芽獎章" };
  }
  if (days >= 7 || badgeId === "master") {
    return { cssClass: "tier-master", crest: "👑", stars: "★★★", tierLabel: `${post.badgeLabel || "★★★ 健康達人"} ｜ 榮耀金牌` };
  }
  if (days >= 3 || badgeId === "steady") {
    return { cssClass: "tier-steady", crest: "🥈", stars: "★★", tierLabel: `${post.badgeLabel || "★★ 持之以恆"} ｜ 恆心銀牌` };
  }
  return { cssClass: "tier-starter", crest: "🥉", stars: "★", tierLabel: `${post.badgeLabel || "★ 活力起步"} ｜ 活力銅牌` };
}

function renderBadgeBlock(post) {
  if (
    typeof post.badgeImg === "string" &&
    /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(post.badgeImg)
  ) {
    return `<img class="post-badge-img" src="${escapeHtml(post.badgeImg)}" alt="數位成就徽章" />`;
  }
  const days = Number.isFinite(Number(post.streakDays)) ? Number(post.streakDays) : 1;
  const spec = getWallMedalSpec(post, days);
  const routine = escapeHtml(post.routineName || "每日健康運動");
  const dateStr = escapeHtml(post.dateStr || formatTimestamp(post.createdAt));

  return `
    <div class="css-badge-card ${spec.cssClass}">
      <div class="css-badge-top">★ 健康動一動｜榮譽運動獎章 ★</div>
      <div class="css-badge-body">
        <div class="css-badge-tier">${escapeHtml(spec.tierLabel)}</div>
        <div class="css-medal-wrap">
          <div class="css-medal-crest" aria-hidden="true">${spec.crest}</div>
          <div class="css-badge-circle">
            <span class="css-medal-stars">${spec.stars}</span>
            <span class="css-medal-days">${days} 天</span>
            <span class="css-medal-sub">連續達成</span>
          </div>
          <div class="css-medal-ribbon" aria-hidden="true"></div>
        </div>
        <div class="css-badge-stamp" aria-hidden="true">今日完賽<br/>✓</div>
        <div class="css-badge-plaque">
          <div class="css-badge-title">連續運動 ${days} 天達成！</div>
          <div class="css-badge-meta">${routine} ｜ ${dateStr}</div>
        </div>
      </div>
    </div>
  `;
}

export function setWallFilter(filterKey) {
  vibrateTap();
  wallFilter = filterKey;
  document.getElementById("filterAll").classList.toggle("active", filterKey === "all");
  document.getElementById("filterMine").classList.toggle("active", filterKey === "mine");
  renderSocialWall();
}

export function renderSocialWall() {
  const container = document.getElementById("feedContainer");
  container.innerHTML = "";
  loadedPostsMap.clear();

  const seen = new Set();
  const combined = [];
  for (const item of [...realtimePosts, ...extraOlderPosts]) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      combined.push(item);
      loadedPostsMap.set(item.id, item.data);
    }
  }

  const profile = getProfile();
  const filtered = combined.filter(({ data }) => {
    if (data.isDemo) return false;
    if (wallFilter === "mine" && profile) {
      if (data.accountId) return data.accountId === profile.accountId;
      return data.authorUid === profile.uid;
    }
    return true;
  });

  document.getElementById("loadMoreWrapper").classList.toggle("hidden", !hasMorePosts);

  if (filtered.length === 0) {
    const emptyText =
      wallFilter === "mine"
        ? "您目前還沒有發布過運動紀錄喔！完成一次運動就能一鍵發布！"
        : "目前這個分類還沒有動態喔！快去完成一次運動，搶先發布第一張成就卡吧！";
    container.innerHTML = `<div class="card empty-wall">${emptyText}</div>`;
    return;
  }

  filtered.forEach(({ id: postId, data: post }) => {
    const reactions = post.reactions || { like: 0, clap: 0, heart: 0 };
    const myReactions = userReactedMap[postId] || {};
    const fallbackTier = getCardTierTheme(post.streakDays || 1);

    const authorStrip = renderIdentityStripHtml({
      name: post.author || "長青運動員",
      publicTag: post.publicTag || post.pin4 || "",
      nickname: post.nickname || "",
      badgeLabel: post.badgeLabel || fallbackTier.label,
      badgeCssClass: post.badgeCssClass || (post.streakDays >= 7 ? "badge-master" : post.streakDays >= 3 ? "badge-steady" : "badge-starter")
    });

    const safePostId = escapeHtml(postId);
    const card = document.createElement("div");
    card.className = "post-card";
    card.innerHTML = `
      <div class="post-header">
        <div>${authorStrip}</div>
        <div class="post-header-right">
          <button type="button" class="read-aloud-btn" data-post-id="${safePostId}">🔊 唸給我聽</button>
          <span class="post-time">${formatTimestamp(post.createdAt)}</span>
        </div>
      </div>
      <p style="font-weight:700; margin-bottom:8px;">${escapeHtml(post.summary || "")}</p>
      ${renderBadgeBlock(post)}
      <div class="reaction-bar">
        <button type="button" class="react-btn ${myReactions.like ? "reacted" : ""}" data-post-id="${safePostId}" data-reaction="like">
          👍 真讚 (${Math.max(0, reactions.like || 0)})
        </button>
        <button type="button" class="react-btn ${myReactions.clap ? "reacted" : ""}" data-post-id="${safePostId}" data-reaction="clap">
          👏 好棒 (${Math.max(0, reactions.clap || 0)})
        </button>
        <button type="button" class="react-btn ${myReactions.heart ? "reacted" : ""}" data-post-id="${safePostId}" data-reaction="heart">
          ❤️ 加油 (${Math.max(0, reactions.heart || 0)})
        </button>
      </div>
    `;
    const readBtn = card.querySelector(".read-aloud-btn");
    if (readBtn) readBtn.addEventListener("click", () => readPostAloud(postId));
    card.querySelectorAll(".react-btn").forEach((btn) => {
      const rType = btn.dataset.reaction;
      btn.addEventListener("click", () => toggleReaction(postId, rType, btn));
    });
    container.appendChild(card);
  });
}

export function readPostAloud(postId) {
  vibrateTap();
  const post = loadedPostsMap.get(postId);
  if (!post) return;
  const r = post.reactions || { like: 0, clap: 0, heart: 0 };
  const totalCheers = Math.max(0, r.like || 0) + Math.max(0, r.clap || 0) + Math.max(0, r.heart || 0);
  const nickPart = post.nickname ? `，綽號${post.nickname}` : "";
  const vol = Math.max(getAudioState().userVoiceVol, 0.85);
  speakWithTTS(`${post.author || "長青運動員"}${nickPart}，${post.summary || "完成了每日運動"}。目前收到 ${totalCheers} 個加油鼓勵！`, vol);
}

export async function subscribeSocialWallOnce() {
  if (wallSubscribed) return;
  const statusEl = document.getElementById("cloudStatus");
  if (!navigator.onLine) {
    if (statusEl) {
      statusEl.className = "cloud-status error";
      statusEl.textContent = "🟡 目前處於離線狀態，恢復連線後將自動載入動態";
    }
    return;
  }

  wallSubscribed = true;

  try {
    await ensureAnonymousAuth();
  } catch (e) {
    wallSubscribed = false;
    return;
  }

  if (!wallSubscribed) return;

  const latestQuery = query(postsCollection, orderBy("createdAt", "desc"), limit(WALL_PAGE_SIZE));
  wallUnsubscribe = onSnapshot(
    latestQuery,
    (snapshot) => {
      const el = document.getElementById("cloudStatus");
      if (el) {
        el.className = "cloud-status";
        el.textContent = `🟢 雲端即時連線中（最新 ${snapshot.size} 則動態同步中）`;
      }

      realtimePosts = snapshot.docs.map((d) => ({ id: d.id, data: d.data() }));
      lastRealtimeDocSnap = snapshot.docs[snapshot.docs.length - 1] || null;
      if (extraOlderPosts.length === 0) {
        lastLoadedDocSnap = lastRealtimeDocSnap;
        hasMorePosts = snapshot.size === WALL_PAGE_SIZE;
      }
      renderSocialWall();
    },
    (error) => {
      console.error("Firestore 監聽錯誤：", error);
      if (error && error.code === "permission-denied") {
        wallSubscribed = false;
        wallUnsubscribe = null;
      }
      const el = document.getElementById("cloudStatus");
      if (el) {
        el.className = "cloud-status error";
        el.textContent =
          error && error.code === "permission-denied"
            ? "🔴 雲端權限不足，請確認已啟用匿名登入並發布新版 Firestore 規則"
            : "🔴 雲端連線異常，請檢查網路狀態或 Firebase 設定";
      }
    }
  );
}

export async function loadMorePosts() {
  vibrateTap();
  if (!lastLoadedDocSnap || !navigator.onLine) return;
  const btn = document.getElementById("btnLoadMore");
  if (!btn) return;
  btn.disabled = true;
  btn.textContent = "⏳ 正在載入更多動態...";
  try {
    await ensureAnonymousAuth();
    const nextQ = query(postsCollection, orderBy("createdAt", "desc"), startAfter(lastLoadedDocSnap), limit(WALL_PAGE_SIZE));
    const snap = await getDocs(nextQ);
    if (!wallSubscribed) return;
    extraOlderPosts = [...extraOlderPosts, ...snap.docs.map((d) => ({ id: d.id, data: d.data() }))];
    lastLoadedDocSnap = snap.docs[snap.docs.length - 1] || lastLoadedDocSnap;
    hasMorePosts = snap.size === WALL_PAGE_SIZE;
    renderSocialWall();
  } catch (err) {
    alert("載入更多動態失敗，請稍後再試。");
  } finally {
    btn.disabled = false;
    btn.textContent = "⬇️ 載入更多歷史動態";
  }
}

export async function toggleReaction(postId, type, btnEl) {
  vibrateTap();
  if (!VALID_REACTION_TYPES.has(type)) return;
  if (!navigator.onLine) {
    alert("目前處於離線狀態，恢復連網後即可為鄰居點選加油鼓勵！");
    return;
  }

  const profile = getProfile();
  if (!profile || !profile.accountId) return;
  const accountId = profile.accountId;

  const lockKey = `${accountId}_${postId}_${type}`;
  if (pendingReactions.has(lockKey)) return;

  pendingReactions.add(lockKey);
  if (btnEl) btnEl.disabled = true;

  if (!userReactedMap[postId] || typeof userReactedMap[postId] !== "object") {
    userReactedMap[postId] = {};
  }
  const already = !!userReactedMap[postId][type];
  const delta = already ? -1 : 1;

  userReactedMap[postId][type] = !already;
  saveReactedMapForAccount(accountId, userReactedMap);

  if (!already) {
    initAudioContext();
    playRhythmTone(true);
  }

  const applyPostDelta = (amount) => {
    const hit =
      realtimePosts.find((p) => p.id === postId) ||
      extraOlderPosts.find((p) => p.id === postId);
    if (!hit) return;
    if (!hit.data.reactions) hit.data.reactions = { like: 0, clap: 0, heart: 0 };
    hit.data.reactions[type] = Math.max(0, (hit.data.reactions[type] || 0) + amount);
  };

  applyPostDelta(delta);
  renderSocialWall();

  try {
    await ensureAnonymousAuth();
    await updateDoc(doc(db, "posts", postId), { [`reactions.${type}`]: increment(delta) });

    if (!already && markCheerAwardedIfNew(accountId, postId, type)) {
      const activeProfile = getProfile();
      if (activeProfile && activeProfile.accountId === accountId) {
        activeProfile.cheersGiven = (activeProfile.cheersGiven || 0) + 1;
        saveProfileLocal(true);
        syncProfileToCloud();
      }
    }
  } catch (err) {
    applyPostDelta(-delta);
    const activeProfile = getProfile();
    if (activeProfile && activeProfile.accountId === accountId) {
      if (!userReactedMap[postId]) userReactedMap[postId] = {};
      userReactedMap[postId][type] = already;
      saveReactedMapForAccount(accountId, userReactedMap);
      renderSocialWall();
    } else {
      try {
        const stored = JSON.parse(localStorage.getItem(getReactionStorageKey(accountId)) || "{}");
        if (stored && typeof stored === "object") {
          if (!stored[postId]) stored[postId] = {};
          stored[postId][type] = already;
          saveReactedMapForAccount(accountId, stored);
        }
      } catch (e) {}
    }
    alert("送出加油鼓勵失敗，請檢查網路連線後再試一次。");
  } finally {
    pendingReactions.delete(lockKey);
    if (btnEl && btnEl.isConnected) btnEl.disabled = false;
  }
}