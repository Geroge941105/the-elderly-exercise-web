import { vibrateTap } from "./auth.js?v=20261215";

function clamp01(num) {
  return Number.isFinite(num) ? Math.min(1, Math.max(0, num)) : 0.5;
}

let voiceEnabled = localStorage.getItem("usr_voice_enabled") !== "false";
let userVoiceVol = clamp01(parseFloat(localStorage.getItem("usr_voice_vol") ?? "0.9"));
let speechRate = localStorage.getItem("usr_speech_rate") === "slow" ? 0.76 : 0.92;

let workoutState = { active: false, paused: false };

let sharedAudioCtx = null;
let audioUnlocked = false;
let voicePreviewTimer = null;

// 防止長時運動後半段語音被垃圾回收或吞音，並支援播放中即時同步新音量
let activeUtterances = [];
let activeUtterance = null;
let activeSpeechText = "";
let activeSpeechCharIndex = 0;
let activeSpeechForceVol = null;
let lastSpokenVol = null;
let speakDelayTimer = null;
let speechKeepAliveTimer = null;
let zhTwVoice = null;

export function getAudioState() {
  return { voiceEnabled, userVoiceVol, speechRate };
}

export function setWorkoutAudioState(state) {
  workoutState = { ...workoutState, ...state };
}

/* =========================================
   Web Audio API 音訊初始化（節拍提示音）
   ========================================= */
export function initAudioContext() {
  try {
    if (!sharedAudioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx && sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }
    if (sharedAudioCtx && !audioUnlocked) {
      const buf = sharedAudioCtx.createBuffer(1, 1, 22050);
      const src = sharedAudioCtx.createBufferSource();
      src.buffer = buf;
      src.connect(sharedAudioCtx.destination);
      src.start(0);
      audioUnlocked = true;
    }
  } catch (e) {}
  return sharedAudioCtx;
}

function getVolLevelText(pct) {
  if (pct <= 0) return "0% 靜音";
  if (pct <= 35) return `${pct}% 小聲`;
  if (pct <= 75) return `${pct}% 適中`;
  return `${pct}% 大聲`;
}

function paintSlider(slider, pct, color) {
  slider.value = pct;
  slider.style.background = `linear-gradient(to right, ${color} 0%, ${color} ${pct}%, #CBD5E1 ${pct}%, #CBD5E1 100%)`;
}

export function updateAudioControlsUI() {
  const vPct = voiceEnabled ? Math.round(userVoiceVol * 100) : 0;

  document.querySelectorAll("[data-voice-toggle]").forEach((btn) => {
    btn.textContent = voiceEnabled ? "🔊 引導語音：開啟" : "🔇 引導語音：靜音";
    btn.classList.toggle("on", voiceEnabled);
    btn.classList.toggle("off", !voiceEnabled);
  });

  document.querySelectorAll("[data-voice-slider]").forEach((s) => paintSlider(s, vPct, "#1D4ED8"));
  document.querySelectorAll("[data-voice-label]").forEach((el) => (el.textContent = getVolLevelText(vPct)));
}

function applyVoiceVolumePct(val, withDebouncePreview = false) {
  const pct = Number.isFinite(parseInt(val, 10)) ? Math.min(100, Math.max(0, parseInt(val, 10))) : 90;
  if (pct <= 0) {
    voiceEnabled = false;
    userVoiceVol = 0;
    if (voicePreviewTimer) { clearTimeout(voicePreviewTimer); voicePreviewTimer = null; }
    stopAllVoicePlayback();
  } else {
    voiceEnabled = true;
    userVoiceVol = clamp01(pct / 100);
  }
  localStorage.setItem("usr_voice_enabled", String(voiceEnabled));
  localStorage.setItem("usr_voice_vol", String(userVoiceVol));
  updateAudioControlsUI();

  if (withDebouncePreview && voiceEnabled && userVoiceVol > 0) {
    if (voicePreviewTimer) clearTimeout(voicePreviewTimer);
    voicePreviewTimer = setTimeout(() => {
      voicePreviewTimer = null;
      syncActiveSpeechVolume();
    }, 110);
  }
}

export function syncActiveSpeechVolume() {
  if (voicePreviewTimer) {
    clearTimeout(voicePreviewTimer);
    voicePreviewTimer = null;
  }
  if (!voiceEnabled || userVoiceVol <= 0) return;
  initAudioContext();

  // 若目前正有語音在唸且音量有變化，立即打斷並從當前字元位置無縫改用新音量接續（不額外插播「音量 XX%」）
  if (isVoiceCurrentlySpeaking() && activeSpeechText && activeSpeechForceVol === null) {
    if (lastSpokenVol !== null && Math.abs(lastSpokenVol - userVoiceVol) < 0.005) return;
    const fullText = activeSpeechText;
    const offset = activeSpeechCharIndex;
    const rawRem =
      offset > 0 && offset < fullText.length - 1
        ? fullText.slice(offset).replace(/^[，。、；：\s]+/, "")
        : fullText;
    const resumeText = rawRem.length >= 2 ? rawRem : fullText;
    speakWithTTS(resumeText, null, { interrupt: true });
    return;
  }

  // 若當下沒有語音正在唸，直接播放依新音量調整的提示音回饋
  playRhythmTone(true);
}

export function onVoiceSliderInput(val) {
  applyVoiceVolumePct(val, true);
}

export function scheduleVoicePreview() {
  syncActiveSpeechVolume();
}

export function stepVoiceVolume(deltaPct) {
  vibrateTap();
  const base = voiceEnabled ? Math.round(userVoiceVol * 100) : 0;
  applyVoiceVolumePct(base + deltaPct, false);
  if (voiceEnabled && userVoiceVol > 0) {
    syncActiveSpeechVolume();
  }
}

export function toggleVoice() {
  vibrateTap();
  voiceEnabled = !voiceEnabled;
  if (voiceEnabled && userVoiceVol === 0) {
    userVoiceVol = 0.8;
    localStorage.setItem("usr_voice_vol", "0.8");
  }
  localStorage.setItem("usr_voice_enabled", String(voiceEnabled));
  if (voicePreviewTimer) { clearTimeout(voicePreviewTimer); voicePreviewTimer = null; }
  updateAudioControlsUI();
  if (voiceEnabled) {
    initAudioContext();
    playRhythmTone(true);
  } else {
    stopAllVoicePlayback();
  }
}

export function applySpeechRateUI() {
  const btn = document.getElementById("btnRateToggle");
  if (btn) btn.textContent = speechRate < 0.85 ? "🗣️ 語速：慢速" : "🗣️ 語速：標準";
}

export function toggleSpeechRate() {
  vibrateTap();
  speechRate = speechRate < 0.85 ? 0.92 : 0.76;
  localStorage.setItem("usr_speech_rate", speechRate < 0.85 ? "slow" : "normal");
  applySpeechRateUI();
  speakText(speechRate < 0.85 ? "已切換為慢速語音" : "已切換為標準語音");
}

/* =========================================
   防失聲 Web Speech API 與節拍提示音
   ========================================= */
function loadZhTwVoice() {
  if (!("speechSynthesis" in window)) return;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return;
  zhTwVoice =
    voices.find((v) => v.lang === "zh-TW") ||
    voices.find((v) => v.lang.toLowerCase().includes("zh-tw")) ||
    voices.find((v) => v.lang.toLowerCase().startsWith("zh")) ||
    null;
}
if ("speechSynthesis" in window) {
  loadZhTwVoice();
  window.speechSynthesis.onvoiceschanged = loadZhTwVoice;
}

export function isVoiceCurrentlySpeaking() {
  const ttsBusy = "speechSynthesis" in window && (window.speechSynthesis.speaking || window.speechSynthesis.pending);
  return Boolean(ttsBusy || speakDelayTimer !== null);
}

export function startSpeechKeepAlive() {
  stopSpeechKeepAlive();
  speechKeepAliveTimer = setInterval(() => {
    if (!workoutState.active || workoutState.paused) return;
    if (voiceEnabled && "speechSynthesis" in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
  }, 5000);
}

export function stopSpeechKeepAlive() {
  if (speechKeepAliveTimer) { clearInterval(speechKeepAliveTimer); speechKeepAliveTimer = null; }
}

export function stopAllVoicePlayback() {
  if (speakDelayTimer) { clearTimeout(speakDelayTimer); speakDelayTimer = null; }
  if (voicePreviewTimer) { clearTimeout(voicePreviewTimer); voicePreviewTimer = null; }
  activeUtterance = null;
  activeSpeechText = "";
  activeSpeechCharIndex = 0;
  activeSpeechForceVol = null;
  lastSpokenVol = null;
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  activeUtterances = [];
}

export function prewarmSpeech() {
  if (!voiceEnabled || !("speechSynthesis" in window)) return;
  try {
    loadZhTwVoice();
    if (window.speechSynthesis.paused) window.speechSynthesis.resume();
  } catch (e) {}
}

export function speakText(text, _audioKey = null, options = {}) {
  if (!voiceEnabled || userVoiceVol <= 0) return;
  speakWithTTS(text, null, options);
}

function speakUtteranceNow(text, vol) {
  try {
    if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "zh-TW";
    if (!zhTwVoice) loadZhTwVoice();
    if (zhTwVoice) u.voice = zhTwVoice;
    u.rate = speechRate;
    u.pitch = 1.05;
    u.volume = clamp01(vol);

    activeUtterance = u;
    activeSpeechText = String(text || "");
    activeSpeechCharIndex = 0;
    lastSpokenVol = clamp01(vol);

    u.onboundary = (e) => {
      if (activeUtterance === u && typeof e.charIndex === "number" && e.charIndex > activeSpeechCharIndex) {
        activeSpeechCharIndex = e.charIndex;
      }
    };

    const cleanup = () => {
      activeUtterances = activeUtterances.filter((x) => x !== u);
      if (activeUtterance === u) {
        activeUtterance = null;
        activeSpeechText = "";
        activeSpeechCharIndex = 0;
        activeSpeechForceVol = null;
        lastSpokenVol = null;
      }
    };
    u.onend = cleanup;
    u.onerror = cleanup;

    activeUtterances.push(u);
    window.speechSynthesis.speak(u);
  } catch (e) {}
}

export function speakWithTTS(text, forceVol = null, options = {}) {
  const { interrupt = true } = options;
  const vol = forceVol !== null ? forceVol : userVoiceVol;
  if (vol <= 0 || !("speechSynthesis" in window)) return;
  if (forceVol === null && !voiceEnabled) return;
  if (!interrupt && isVoiceCurrentlySpeaking()) return;

  try {
    if (speakDelayTimer) { clearTimeout(speakDelayTimer); speakDelayTimer = null; }
    if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    const nextText = String(text || "");
    const wasBusy = window.speechSynthesis.speaking || window.speechSynthesis.pending;
    if (interrupt && wasBusy) {
      activeUtterance = null;
      activeSpeechText = nextText;
      activeSpeechCharIndex = 0;
      activeSpeechForceVol = forceVol;
      window.speechSynthesis.cancel();
      speakDelayTimer = setTimeout(() => {
        speakDelayTimer = null;
        speakUtteranceNow(nextText, vol);
      }, 55);
      return;
    }

    activeSpeechForceVol = forceVol;
    // 未被打斷時於點擊同一事件迴圈內同步呼叫 speak()，保留 iOS Safari／LINE 內建瀏覽器手勢解鎖
    speakUtteranceNow(nextText, vol);
  } catch (e) {}
}

export function playRhythmTone(isAccent = true) {
  if (!voiceEnabled || userVoiceVol <= 0) return;
  const ctx = initAudioContext();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(isAccent ? 560 : 420, ctx.currentTime);
    const scaled = Math.pow(clamp01(userVoiceVol), 1.35);
    const peak = (isAccent ? 0.13 : 0.065) * scaled;
    gain.gain.setValueAtTime(Math.max(0.001, peak), ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.14);
  } catch (e) {}
}
