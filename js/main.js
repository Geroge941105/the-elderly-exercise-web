import {
  registerAuthCallbacks,
  getProfile,
  syncProfileToCloud,
  vibrateTap,
  togglePinVisibility,
  toggleCollisionPinVisibility,
  toggleNewPinVisibility,
  pickAuthNickname,
  pickAuthPinHint,
  pickEditPinHint,
  syncAuthChipHighlight,
  submitAuthGate,
  claimExistingProfile,
  createDistinctProfile,
  openProfileModal,
  setEditNickname,
  saveProfileEdits,
  updatePinAndHint,
  closeProfileModal,
  logoutToAuthGate,
  bootAuth
} from "./auth.js?v=20261214";

import {
  updateAudioControlsUI,
  applySpeechRateUI,
  toggleSpeechRate,
  toggleVoice,
  onVoiceSliderInput,
  stepVoiceVolume,
  scheduleVoicePreview
} from "./audio.js?v=20261214";

import { drawAchievementBadge, getLatestBadgeMeta, shareBadge, downloadBadge } from "./badge-canvas.js?v=20261214";

import {
  registerWorkoutCallbacks,
  isWorkoutInProgress,
  isWorkoutPaused,
  startWorkout,
  repeatVoice,
  skipCurrentPhase,
  togglePause,
  pauseWorkout,
  requestStopWorkout,
  cancelStopWorkout,
  confirmStopWorkout,
  resetToHome,
  renderExercisePreviews
} from "./workout.js?v=20261214";

import {
  registerSocialCallbacks,
  subscribeSocialWallOnce,
  publishToWall,
  setWallFilter,
  syncSocialForCurrentAccount,
  clearSocialSessionState,
  migrateOfflineQueueAccount,
  readPostAloud,
  loadMorePosts,
  toggleReaction,
  flushOfflinePostQueue,
  resetSocialPublishFlag
} from "./social.js?v=20261214";

/* =========================================
   字體大小無障礙切換與離線／PWA 狀態
   ========================================= */
let isLargeFont = localStorage.getItem("usr_large_font") === "true";

function applyFontUI() {
  document.documentElement.classList.toggle("large-font", isLargeFont);
  document.getElementById("btnFontToggle").textContent = isLargeFont ? "🔍 字體：特大" : "🔍 字體：標準";
}

function toggleFontSize() {
  vibrateTap();
  isLargeFont = !isLargeFont;
  localStorage.setItem("usr_large_font", String(isLargeFont));
  applyFontUI();
}

function updateOnlineStatus() {
  document.getElementById("offlineBanner").classList.toggle("hidden", navigator.onLine);
  if (navigator.onLine) {
    Promise.resolve(syncProfileToCloud()).then(() => {
      flushOfflinePostQueue();
      if (document.getElementById("sectionSocial").classList.contains("active")) {
        subscribeSocialWallOnce();
      }
    });
  }
}

function switchTab(tabName) {
  vibrateTap();
  if (tabName === "social" && isWorkoutInProgress() && !isWorkoutPaused()) {
    pauseWorkout(true);
  }
  if (tabName === "exercise") {
    document.getElementById("socialPausedBanner").classList.add("hidden");
  } else if (tabName === "social") {
    subscribeSocialWallOnce();
  }

  document.getElementById("tabExercise").classList.toggle("active", tabName === "exercise");
  document.getElementById("tabSocial").classList.toggle("active", tabName === "social");
  document.getElementById("sectionExercise").classList.toggle("active", tabName === "exercise");
  document.getElementById("sectionSocial").classList.toggle("active", tabName === "social");
  const isActiveMode = tabName === "exercise" && isWorkoutInProgress();
  document.getElementById("mainContainer").classList.toggle("workout-wide", isActiveMode);
  document.body.classList.toggle("workout-mode", isActiveMode);
}

/* =========================================
   模組間事件串接（避免循環依賴）
   ========================================= */
registerAuthCallbacks({
  onEnterApp: () => {
    syncSocialForCurrentAccount();
    subscribeSocialWallOnce();
    if (!getProfile()?.needsCloudReconcile) {
      flushOfflinePostQueue();
    }
  },
  onProfileEdited: () => {
    if (!document.getElementById("viewComplete").classList.contains("hidden") && getLatestBadgeMeta().minutes > 0) {
      drawAchievementBadge();
    }
  },
  onBeforeLogout: () => {
    if (isWorkoutInProgress()) confirmStopWorkout();
    resetToHome();
    switchTab("exercise");
    clearSocialSessionState();
  },
  onAccountReconciled: (oldAccountId, newAccountId) => {
    migrateOfflineQueueAccount(oldAccountId, newAccountId);
    flushOfflinePostQueue();
  }
});

registerWorkoutCallbacks({
  onWorkoutStart: () => {
    resetSocialPublishFlag();
  }
});

registerSocialCallbacks({
  onSwitchTab: switchTab
});

// 綁定全域函式供 HTML 按鈕呼叫
Object.assign(window, {
  togglePinVisibility,
  toggleCollisionPinVisibility,
  toggleNewPinVisibility,
  pickAuthNickname,
  pickAuthPinHint,
  pickEditPinHint,
  syncAuthChipHighlight,
  submitAuthGate,
  claimExistingProfile,
  createDistinctProfile,
  openProfileModal,
  setEditNickname,
  saveProfileEdits,
  updatePinAndHint,
  closeProfileModal,
  logoutToAuthGate,
  switchTab,
  toggleFontSize,
  toggleSpeechRate,
  toggleVoice,
  onVoiceSliderInput,
  stepVoiceVolume,
  scheduleVoicePreview,
  startWorkout,
  repeatVoice,
  skipCurrentPhase,
  togglePause,
  requestStopWorkout,
  cancelStopWorkout,
  confirmStopWorkout,
  resetToHome,
  publishToWall,
  shareBadge,
  downloadBadge,
  setWallFilter,
  readPostAloud,
  loadMorePosts,
  toggleReaction
});

/* =========================================
   初始化啟動
   ========================================= */
applyFontUI();
applySpeechRateUI();
updateAudioControlsUI();
renderExercisePreviews();

window.addEventListener("online", updateOnlineStatus);
window.addEventListener("offline", updateOnlineStatus);
updateOnlineStatus();

// 手機虛擬鍵盤彈出時，自動將輸入框平滑捲動至可視中央，避免擋住姓名／綽號欄位與下方送出鈕
document.addEventListener("focusin", (e) => {
  const el = e.target;
  if (!el || el.tagName !== "INPUT" || window.innerWidth > 768) return;
  if (el.type === "range" || el.type === "checkbox" || el.type === "radio") return;
  setTimeout(() => {
    try { el.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (err) {}
  }, 280);
});

bootAuth();