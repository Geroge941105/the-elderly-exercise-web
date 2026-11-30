import {
  getProfile,
  getActiveStreakDays,
  getHighestAutoBadgeId,
  saveProfileLocal,
  syncProfileToCloud,
  updateAllProfileUI,
  escapeHtml,
  vibrateTap,
  getLocalDateStr
} from "./auth.js";
import {
  initAudioContext,
  prewarmSpeech,
  speakText,
  stopAllVoicePlayback,
  playRhythmTone,
  playBgmCurrentTrack,
  pauseBgm,
  stopBgmPreview,
  updateAudioControlsUI,
  getAudioState,
  setWorkoutAudioState,
  setBgmDucking,
  startSpeechKeepAlive,
  stopSpeechKeepAlive
} from "./audio.js";
import { drawAchievementBadge, setLatestBadgeMeta } from "./badge-canvas.js";

const CHAIR_SEAT_SVG = `
  <rect x="46" y="132" width="108" height="14" rx="5" fill="#64748B"/>
  <line x1="56" y1="146" x2="56" y2="192" stroke="#475569" stroke-width="10" stroke-linecap="round"/>
  <line x1="144" y1="146" x2="144" y2="192" stroke="#475569" stroke-width="10" stroke-linecap="round"/>
`;
const CHAIR_SIDE_SVG = `
  <rect x="20" y="102" width="12" height="86" rx="4" fill="#94A3B8"/>
  <line x1="20" y1="138" x2="56" y2="138" stroke="#94A3B8" stroke-width="9" stroke-linecap="round"/>
  <line x1="52" y1="138" x2="52" y2="188" stroke="#94A3B8" stroke-width="8" stroke-linecap="round"/>
`;
const CHAIR_BACK_PROFILE_SVG = `
  <line x1="30" y1="186" x2="184" y2="186" stroke="#CBD5E1" stroke-width="4" stroke-linecap="round"/>
  <line x1="80" y1="92" x2="72" y2="142" stroke="#475569" stroke-width="10" stroke-linecap="round"/>
  <line x1="34" y1="142" x2="74" y2="142" stroke="#475569" stroke-width="10" stroke-linecap="round"/>
  <line x1="40" y1="142" x2="36" y2="184" stroke="#64748B" stroke-width="7" stroke-linecap="round"/>
  <line x1="70" y1="142" x2="74" y2="184" stroke="#64748B" stroke-width="7" stroke-linecap="round"/>
`;
const CHAIR_SEAT_PROFILE_SVG = `
  <line x1="20" y1="186" x2="188" y2="186" stroke="#CBD5E1" stroke-width="4" stroke-linecap="round"/>
  <line x1="44" y1="84" x2="44" y2="138" stroke="#475569" stroke-width="10" stroke-linecap="round"/>
  <line x1="44" y1="138" x2="96" y2="138" stroke="#475569" stroke-width="10" stroke-linecap="round"/>
  <line x1="50" y1="138" x2="50" y2="184" stroke="#64748B" stroke-width="8" stroke-linecap="round"/>
  <line x1="88" y1="138" x2="88" y2="184" stroke="#64748B" stroke-width="8" stroke-linecap="round"/>
`;

const POSE_SVGS = {
  /* ===== 坐姿伸展系列（對應 images.png） ===== */
  seatedArmsDown: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<circle cx="100" cy="44" r="20" fill="#1D4ED8"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="80" x2="66" y2="122" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round"/><line x1="100" y1="80" x2="134" y2="122" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  seatedArmsUp: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M36 66 L36 28 M28 38 L36 26 L44 38" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M164 66 L164 28 M156 38 L164 26 L172 38" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="100" cy="48" r="19" fill="#15803D"/><line x1="100" y1="67" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><path d="M100 80 Q62 52 94 18" fill="none" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><path d="M100 80 Q138 52 106 18" fill="none" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  seatedArmsWide: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M52 58 L24 58 M32 50 L22 58 L32 66" fill="none" stroke="#B45309" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M148 58 L176 58 M168 50 L178 58 L168 66" fill="none" stroke="#B45309" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="100" cy="44" r="20" fill="#B45309"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="84" x2="36" y2="84" stroke="#B45309" stroke-width="12" stroke-linecap="round"/><line x1="100" y1="84" x2="164" y2="84" stroke="#B45309" stroke-width="12" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  seatedSideBendLeft: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M148 34 Q108 12 64 34 M74 22 L62 34 L77 38" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="84" cy="48" r="19" fill="#15803D"/><path d="M100 128 Q94 96 88 68" fill="none" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="90,82 64,102 82,122" fill="none" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path d="M94 82 Q132 42 74 24" fill="none" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  seatedSideBendRight: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M52 34 Q92 12 136 34 M126 22 L138 34 L123 38" fill="none" stroke="#B45309" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="116" cy="48" r="19" fill="#B45309"/><path d="M100 128 Q106 96 112 68" fill="none" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="110,82 136,102 118,122" fill="none" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path d="M106 82 Q68 42 126 24" fill="none" stroke="#B45309" stroke-width="12" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  seatedCombPrep: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<circle cx="100" cy="46" r="19" fill="#1D4ED8"/><line x1="100" y1="65" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="100,82 60,72 68,46" fill="none" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,82 140,72 132,46" fill="none" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  seatedCombHead: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M46 42 Q54 20 76 20" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round"/><path d="M154 42 Q146 20 124 20" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round"/></g><circle cx="100" cy="48" r="19" fill="#15803D"/><line x1="100" y1="67" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><path d="M100 82 Q52 54 90 28" fill="none" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><path d="M100 82 Q148 54 110 28" fill="none" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  seatedKneeLift: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M166 158 L166 120 M158 130 L166 118 L174 130" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="100" cy="44" r="20" fill="#1D4ED8"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="82" x2="62" y2="132" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><line x1="100" y1="82" x2="138" y2="132" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 136,108 144,160" fill="none" stroke="#15803D" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  seatedKneeLiftLeft: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M34 158 L34 120 M26 130 L34 118 L42 130" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="100" cy="44" r="20" fill="#1D4ED8"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="82" x2="62" y2="132" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><line x1="100" y1="82" x2="138" y2="132" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><polyline points="100,128 64,108 56,160" fill="none" stroke="#15803D" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  seatedTwistKneeRight: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M56 72 Q96 64 130 96 M116 96 L132 98 L128 82" fill="none" stroke="#B45309" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="106" cy="48" r="19" fill="#B45309"/><line x1="100" y1="128" x2="104" y2="68" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="102,80 126,104 110,114" fill="none" stroke="#B45309" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><polyline points="102,80 76,58 92,34" fill="none" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 134,108 138,162" fill="none" stroke="#15803D" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  seatedTwistKneeLeft: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M144 72 Q104 64 70 96 M84 96 L68 98 L72 82" fill="none" stroke="#B45309" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="94" cy="48" r="19" fill="#B45309"/><line x1="100" y1="128" x2="96" y2="68" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="98,80 74,104 90,114" fill="none" stroke="#B45309" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><polyline points="98,80 124,58 108,34" fill="none" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 66,108 62,162" fill="none" stroke="#15803D" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  seatedArmCircleUp: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M36 126 A22 22 0 1 1 56 96" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round"/><polyline points="48,88 58,96 46,102" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M164 126 A22 22 0 1 0 144 96" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round"/><polyline points="152,88 142,96 154,102" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="100" cy="44" r="19" fill="#15803D"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="82" x2="48" y2="106" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><line x1="100" y1="82" x2="152" y2="106" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  seatedArmCircleDown: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M44 92 A22 22 0 1 0 46 132" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round"/><polyline points="38,124 46,134 54,124" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M156 92 A22 22 0 1 1 154 132" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round"/><polyline points="162,124 154,134 146,124" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="100" cy="44" r="19" fill="#1D4ED8"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="82" x2="56" y2="124" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round"/><line x1="100" y1="82" x2="144" y2="124" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  /* ===== 站姿平衡與高齡防跌系列（對應 20230725144548-ioa4To9e.jpg） ===== */
  standArmsDown: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SIDE_SVG}<circle cx="114" cy="40" r="20" fill="#1D4ED8"/><line x1="114" y1="60" x2="114" y2="132" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="114" y1="78" x2="78" y2="126" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round"/><line x1="114" y1="78" x2="150" y2="126" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round"/><line x1="114" y1="132" x2="92" y2="186" stroke="#0F172A" stroke-width="13" stroke-linecap="round"/><line x1="114" y1="132" x2="136" y2="186" stroke="#0F172A" stroke-width="13" stroke-linecap="round"/></svg>`,
  standArmsUp: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SIDE_SVG}<g class="svg-arrow-pulse"><path d="M54 64 L54 28 M46 38 L54 26 L62 38" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M174 64 L174 28 M166 38 L174 26 L182 38" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="114" cy="40" r="20" fill="#15803D"/><line x1="114" y1="60" x2="114" y2="132" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="114" y1="78" x2="72" y2="28" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><line x1="114" y1="78" x2="156" y2="28" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><line x1="114" y1="132" x2="92" y2="186" stroke="#0F172A" stroke-width="13" stroke-linecap="round"/><line x1="114" y1="132" x2="136" y2="186" stroke="#0F172A" stroke-width="13" stroke-linecap="round"/></svg>`,
  standArmsWide: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SIDE_SVG}<g class="svg-arrow-pulse"><path d="M70 58 L44 58 M52 50 L42 58 L52 66" fill="none" stroke="#B45309" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M156 58 L182 58 M174 50 L184 58 L174 66" fill="none" stroke="#B45309" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="114" cy="40" r="20" fill="#B45309"/><line x1="114" y1="60" x2="114" y2="132" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="114" y1="80" x2="54" y2="80" stroke="#B45309" stroke-width="12" stroke-linecap="round"/><line x1="114" y1="80" x2="174" y2="80" stroke="#B45309" stroke-width="12" stroke-linecap="round"/><line x1="114" y1="132" x2="92" y2="186" stroke="#0F172A" stroke-width="13" stroke-linecap="round"/><line x1="114" y1="132" x2="136" y2="186" stroke="#0F172A" stroke-width="13" stroke-linecap="round"/></svg>`,
  standKneeLift: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SIDE_SVG}<g class="svg-arrow-pulse"><path d="M174 156 L174 120 M166 130 L174 118 L182 130" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="114" cy="40" r="20" fill="#1D4ED8"/><line x1="114" y1="60" x2="114" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="114" y1="78" x2="32" y2="104" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><line x1="114" y1="78" x2="152" y2="108" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><line x1="114" y1="128" x2="94" y2="186" stroke="#0F172A" stroke-width="13" stroke-linecap="round"/><polyline points="114,128 154,128 154,174" fill="none" stroke="#15803D" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  standChairReady: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_BACK_PROFILE_SVG}<circle cx="122" cy="42" r="19" fill="#1D4ED8"/><line x1="122" y1="61" x2="122" y2="124" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="122,76 102,94 80,92" fill="none" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><line x1="122" y1="124" x2="122" y2="178" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="124" y1="178" x2="96" y2="178" stroke="#0F172A" stroke-width="11" stroke-linecap="round"/></svg>`,
  standHeelRaise: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_BACK_PROFILE_SVG}<g class="svg-arrow-pulse"><path d="M164 176 L164 128 M155 140 L164 126 L173 140" fill="none" stroke="#DC2626" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="122" cy="30" r="19" fill="#15803D"/><line x1="122" y1="49" x2="122" y2="112" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="122,64 102,86 80,92" fill="none" stroke="#15803D" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><line x1="122" y1="112" x2="122" y2="162" stroke="#15803D" stroke-width="14" stroke-linecap="round"/><polyline points="122,162 110,178 96,178" fill="none" stroke="#15803D" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  standToeRaise: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_BACK_PROFILE_SVG}<g class="svg-arrow-pulse"><path d="M92 162 L92 126 M84 136 L92 124 L100 136" fill="none" stroke="#DC2626" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="122" cy="42" r="19" fill="#B45309"/><line x1="122" y1="61" x2="122" y2="124" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="122,76 102,94 80,92" fill="none" stroke="#B45309" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><line x1="122" y1="124" x2="122" y2="178" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="124" y1="178" x2="96" y2="162" stroke="#B45309" stroke-width="11" stroke-linecap="round"/></svg>`,

  /* ===== 居家彈力帶 6 大部位訓練（對應 scimgpqH61P.webp） ===== */
  bandDeltoidReady: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<circle cx="100" cy="44" r="19" fill="#1D4ED8"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="84" x2="72" y2="92" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round"/><line x1="100" y1="84" x2="128" y2="92" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round"/><line x1="68" y1="92" x2="132" y2="92" stroke="#DB2777" stroke-width="7" stroke-linecap="round"/><line x1="72" y1="92" x2="66" y2="126" stroke="#DB2777" stroke-width="5" stroke-linecap="round"/><line x1="128" y1="92" x2="134" y2="126" stroke="#DB2777" stroke-width="5" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  bandDeltoidPull: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M54 62 L24 62 M34 54 L22 62 L34 70" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M146 62 L176 62 M166 54 L178 62 L166 70" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="100" cy="44" r="19" fill="#15803D"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="84" x2="36" y2="86" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><line x1="100" y1="84" x2="164" y2="86" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><line x1="34" y1="86" x2="166" y2="86" stroke="#DB2777" stroke-width="7" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  bandBicepReady: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<polyline points="72,184 128,184" fill="none" stroke="#DB2777" stroke-width="6" stroke-linecap="round"/><line x1="72" y1="184" x2="64" y2="124" stroke="#DB2777" stroke-width="6" stroke-linecap="round"/><line x1="128" y1="184" x2="136" y2="124" stroke="#DB2777" stroke-width="6" stroke-linecap="round"/><circle cx="100" cy="44" r="19" fill="#1D4ED8"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="100,82 72,102 64,124" fill="none" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,82 128,102 136,124" fill="none" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  bandBicepCurl: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M38 112 L38 74 M30 84 L38 72 L46 84" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M162 112 L162 74 M154 84 L162 72 L170 84" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><polyline points="72,184 128,184" fill="none" stroke="#DB2777" stroke-width="6" stroke-linecap="round"/><line x1="72" y1="184" x2="68" y2="76" stroke="#DB2777" stroke-width="6" stroke-linecap="round"/><line x1="128" y1="184" x2="132" y2="76" stroke="#DB2777" stroke-width="6" stroke-linecap="round"/><circle cx="100" cy="44" r="19" fill="#15803D"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="100,82 72,110 68,76" fill="none" stroke="#15803D" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,82 128,110 132,76" fill="none" stroke="#15803D" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  bandTricepReady: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<line x1="80" y1="116" x2="124" y2="96" stroke="#DB2777" stroke-width="7" stroke-linecap="round"/><circle cx="100" cy="44" r="19" fill="#1D4ED8"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="100,82 74,102 82,116" fill="none" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,82 132,90 124,96" fill="none" stroke="#B45309" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  bandTricepExtend: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M138 66 L166 32 M152 34 L168 30 L166 46" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><line x1="82" y1="116" x2="152" y2="34" stroke="#DB2777" stroke-width="7" stroke-linecap="round"/><circle cx="100" cy="44" r="19" fill="#B45309"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="100,82 74,102 82,116" fill="none" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><line x1="100" y1="82" x2="152" y2="34" stroke="#B45309" stroke-width="12" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  bandQuadReady: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_PROFILE_SVG}<line x1="78" y1="116" x2="118" y2="178" stroke="#DB2777" stroke-width="6" stroke-linecap="round"/><circle cx="68" cy="48" r="18" fill="#1D4ED8"/><line x1="68" y1="66" x2="68" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="68,82 84,106 78,118" fill="none" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><polyline points="68,128 112,130 118,180" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  bandQuadKick: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_PROFILE_SVG}<g class="svg-arrow-pulse"><path d="M138 112 L176 112 M166 104 L178 112 L166 120" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><line x1="78" y1="116" x2="168" y2="134" stroke="#DB2777" stroke-width="6" stroke-linecap="round"/><circle cx="68" cy="48" r="18" fill="#15803D"/><line x1="68" y1="66" x2="68" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="68,82 84,106 78,118" fill="none" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><polyline points="68,128 106,132 106,180" fill="none" stroke="#94A3B8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><line x1="68" y1="128" x2="168" y2="134" stroke="#15803D" stroke-width="13" stroke-linecap="round"/></svg>`,
  bandCalfReady: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_PROFILE_SVG}<line x1="94" y1="106" x2="164" y2="152" stroke="#DB2777" stroke-width="6" stroke-linecap="round"/><circle cx="72" cy="48" r="18" fill="#1D4ED8"/><line x1="72" y1="66" x2="72" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="72,82 96,104 94,112" fill="none" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><line x1="72" y1="128" x2="158" y2="166" stroke="#0F172A" stroke-width="13" stroke-linecap="round"/><line x1="158" y1="166" x2="166" y2="146" stroke="#1D4ED8" stroke-width="10" stroke-linecap="round"/></svg>`,
  bandCalfPress: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_PROFILE_SVG}<g class="svg-arrow-pulse"><path d="M174 134 L174 170 M166 160 L174 172 L182 160" fill="none" stroke="#DC2626" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><line x1="94" y1="106" x2="176" y2="178" stroke="#DB2777" stroke-width="6" stroke-linecap="round"/><circle cx="72" cy="48" r="18" fill="#15803D"/><line x1="72" y1="66" x2="72" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="72,82 96,104 94,112" fill="none" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><line x1="72" y1="128" x2="158" y2="166" stroke="#0F172A" stroke-width="13" stroke-linecap="round"/><line x1="158" y1="166" x2="178" y2="178" stroke="#15803D" stroke-width="10" stroke-linecap="round"/></svg>`,
  bandGluteReady: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<circle cx="100" cy="44" r="19" fill="#1D4ED8"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="82" x2="78" y2="124" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><line x1="100" y1="82" x2="122" y2="124" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><polyline points="100,128 84,134 84,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 116,134 116,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><line x1="74" y1="142" x2="126" y2="142" stroke="#DB2777" stroke-width="8" stroke-linecap="round"/></svg>`,
  bandGluteOpen: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M52 152 L24 152 M34 144 L22 152 L34 160" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M148 152 L176 152 M166 144 L178 152 L166 160" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="100" cy="44" r="19" fill="#15803D"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="82" x2="66" y2="126" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><line x1="100" y1="82" x2="134" y2="126" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><polyline points="100,128 60,136 56,184" fill="none" stroke="#15803D" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 140,136 144,184" fill="none" stroke="#15803D" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><line x1="54" y1="142" x2="146" y2="142" stroke="#DB2777" stroke-width="8" stroke-linecap="round"/></svg>`,

  restRelax: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%"><circle cx="100" cy="100" r="76" fill="#DCFCE7" stroke="#15803D" stroke-width="6"/><text x="100" y="96" text-anchor="middle" font-size="34" font-weight="900" fill="#14532D">休息一下</text><text x="100" y="132" text-anchor="middle" font-size="22" font-weight="700" fill="#166534">慢慢深呼吸</text></svg>`
};

const DEFAULT_ROUTINES = {
  easy: {
    name: "簡單模式（5分鐘坐姿伸展）", minutes: 5, prepSec: 5, restSec: 8,
    steps: [
      { title: "第一組：往上伸懶腰", duration: 40, audioKey: "easy_1", instruction: "坐在穩固的椅子上，吸氣時雙手向上舉高伸懶腰，吐氣時放鬆放下。", frames: [{ label: "預備：坐姿雙手自然垂放", breath: "吸氣預備", svgKey: "seatedArmsDown" }, { label: "伸展：雙手往上伸懶腰", breath: "慢慢吐氣", svgKey: "seatedArmsUp" }] },
      { title: "第二組：左右彎個腰", duration: 40, audioKey: "easy_2", instruction: "一手輕扶腰部，另一手高舉過頭慢慢向側邊彎腰，左右交替伸展側腰。", frames: [{ label: "預備：坐正深呼吸", breath: "吸氣預備", svgKey: "seatedArmsDown" }, { label: "向左彎腰伸展", breath: "慢慢吐氣", svgKey: "seatedSideBendLeft" }, { label: "回正：放鬆肩膀", breath: "吸氣回正", svgKey: "seatedArmsDown" }, { label: "向右彎腰伸展", breath: "慢慢吐氣", svgKey: "seatedSideBendRight" }] },
      { title: "第三組：雙手梳梳頭", duration: 40, audioKey: "easy_3", instruction: "雙手抬起像梳頭一樣，從額頭輕輕往後梳過頭頂，活絡肩膀與上肢。", frames: [{ label: "預備：雙手抬至耳側", breath: "吸氣預備", svgKey: "seatedCombPrep" }, { label: "梳頭：雙手輕撫過頭頂", breath: "慢慢吐氣", svgKey: "seatedCombHead" }] },
      { title: "第四組：坐姿抬起腿", duration: 40, audioKey: "easy_4", instruction: "雙手輕扶椅面保持穩定，左右膝蓋輪流輕輕抬起再放下。", frames: [{ label: "預備：雙腳平放地面", breath: "吸氣預備", svgKey: "seatedArmsDown" }, { label: "抬起右腳膝蓋", breath: "慢慢吐氣", svgKey: "seatedKneeLift" }, { label: "雙腳放回地面", breath: "吸氣預備", svgKey: "seatedArmsDown" }, { label: "抬起左腳膝蓋", breath: "慢慢吐氣", svgKey: "seatedKneeLiftLeft" }] },
      { title: "第五組：轉體抬個腿", duration: 40, audioKey: "easy_5", instruction: "輕輕轉動上半身，用手肘靠近對側抬起的膝蓋，左右交替活動核心。", frames: [{ label: "預備：挺直背部", breath: "吸氣預備", svgKey: "seatedArmsDown" }, { label: "右轉抬左膝", breath: "慢慢吐氣", svgKey: "seatedTwistKneeLeft" }, { label: "回正深呼吸", breath: "吸氣回正", svgKey: "seatedArmsDown" }, { label: "左轉抬右膝", breath: "慢慢吐氣", svgKey: "seatedTwistKneeRight" }] },
      { title: "第六組：雙手畫圈圈", duration: 40, audioKey: "easy_6", instruction: "雙臂自然往兩側微張，跟著節拍輕輕畫大圈，放鬆肩關節。", frames: [{ label: "雙手向上畫圓", breath: "吸氣畫圓", svgKey: "seatedArmCircleUp" }, { label: "雙手向下畫圓", breath: "吐氣畫圓", svgKey: "seatedArmCircleDown" }] }
    ]
  },
  medium: {
    name: "中等模式（8分鐘站立防跌）", minutes: 8, prepSec: 5, restSec: 10,
    steps: [
      { title: "第一組：站姿雙臂向上伸展", duration: 80, audioKey: "med_1", instruction: "雙腳與肩同寬站穩在椅背旁，吸氣雙手向上延伸活動肩關節。", frames: [{ label: "預備：站姿雙手垂放", breath: "吸氣預備", svgKey: "standArmsDown" }, { label: "伸展：雙手向上延伸", breath: "慢慢吐氣", svgKey: "standArmsUp" }] },
      { title: "第二組：站姿平舉擴胸平衡", duration: 80, audioKey: "med_2", instruction: "雙臂向兩側平舉展開，保持呼吸順暢與身體穩定。", frames: [{ label: "預備：放鬆肩頸", breath: "吸氣預備", svgKey: "standArmsDown" }, { label: "平舉：雙手向兩側展開", breath: "慢慢吐氣", svgKey: "standArmsWide" }] },
      { title: "第三組：扶椅背踮腳尖運動", duration: 90, audioKey: "med_3", instruction: "雙手扶穩椅背，雙腳腳尖慢慢踮高，感受小腿出力再緩緩放下，強化防跌肌力。", frames: [{ label: "預備：雙手扶椅背站穩", breath: "吸氣預備", svgKey: "standChairReady" }, { label: "踮腳尖：腳跟慢慢踮高", breath: "慢慢吐氣", svgKey: "standHeelRaise" }] },
      { title: "第四組：扶椅背翹腳尖運動", duration: 90, audioKey: "med_4", instruction: "雙手扶穩椅背，腳跟踩穩地面，將雙腳腳尖向上翹高，訓練小腿前側預防絆倒。", frames: [{ label: "預備：雙腳平放地面", breath: "吸氣預備", svgKey: "standChairReady" }, { label: "翹腳尖：雙腳腳尖翹高", breath: "慢慢吐氣", svgKey: "standToeRaise" }] },
      { title: "第五組：扶椅原地高抬腿踏步", duration: 90, audioKey: "med_5", instruction: "單手扶穩椅背，跟著節拍慢慢原地抬膝踏步，注意安全。", frames: [{ label: "預備：雙腳站穩扶好椅背", breath: "吸氣預備", svgKey: "standArmsDown" }, { label: "踏步：膝蓋抬高踏步", breath: "慢慢吐氣", svgKey: "standKneeLift" }] }
    ]
  },
  band: {
    name: "彈力帶肌力模式（10分鐘穩糖訓練）", minutes: 10, prepSec: 6, restSec: 10,
    steps: [
      { title: "第一組：三角肌（水平拉開）", duration: 90, audioKey: "band_1", instruction: "坐姿雙手向前伸直握住彈力帶，吐氣時水平向兩邊拉開，注意高度不要高於肩膀。", frames: [{ label: "預備：雙手前伸握彈力帶", breath: "吸氣預備", svgKey: "bandDeltoidReady" }, { label: "拉開：水平向兩邊拉開", breath: "吐氣用力", svgKey: "bandDeltoidPull" }] },
      { title: "第二組：肱二頭肌（手臂彎舉）", duration: 90, audioKey: "band_2", instruction: "雙腳踩穩彈力帶，雙手放膝蓋兩側夾緊腋下，吐氣時手肘慢慢彎曲朝肩膀靠近。", frames: [{ label: "預備：雙腳踩帶、手放膝旁", breath: "吸氣預備", svgKey: "bandBicepReady" }, { label: "彎舉：拳頭朝肩膀靠近", breath: "吐氣用力", svgKey: "bandBicepCurl" }] },
      { title: "第三組：肱三頭肌（斜上拔劍）", duration: 90, audioKey: "band_3", instruction: "一手將彈力帶固定在腰部，另一手像拔劍一樣往斜上方拉直，保持不憋氣。", frames: [{ label: "預備：一手固定腰際", breath: "吸氣預備", svgKey: "bandTricepReady" }, { label: "拔劍：往斜上方拉開", breath: "吐氣用力", svgKey: "bandTricepExtend" }] },
      { title: "第四組：股四頭肌（單腳踢出）", duration: 90, audioKey: "band_4", instruction: "彈力帶踩在腳底、雙手抓穩固定於腰上，吐氣時將單腳慢慢向前踢出伸直。", frames: [{ label: "預備：腳底踩帶、手握腰際", breath: "吸氣預備", svgKey: "bandQuadReady" }, { label: "踢出：單腳慢慢向前伸直", breath: "吐氣用力", svgKey: "bandQuadKick" }] },
      { title: "第五組：小腿後肌群（腳踩煞車）", duration: 90, audioKey: "band_5", instruction: "坐椅子一半、彈力帶平整包覆前腳掌，吐氣時將前腳掌往地板方向壓下，像踩煞車。", frames: [{ label: "預備：彈力帶包覆前腳掌", breath: "吸氣預備", svgKey: "bandCalfReady" }, { label: "下壓：前腳掌像踩煞車", breath: "吐氣用力", svgKey: "bandCalfPress" }] },
      { title: "第六組：臀肌（大腿外展）", duration: 90, audioKey: "band_6", instruction: "彈力帶繞過大腿並交叉固定，保持身體挺直，吐氣時用臀部發力將大腿往外張開。", frames: [{ label: "預備：彈力帶繞大腿交叉", breath: "吸氣預備", svgKey: "bandGluteReady" }, { label: "張開：大腿往外推開", breath: "吐氣用力", svgKey: "bandGluteOpen" }] }
    ]
  },
  demo: {
    name: "展示體驗模式（三大類新動圖示範）", minutes: 0, prepSec: 3, restSec: 2,
    steps: [
      { title: "坐姿伸展：左右彎個腰", duration: 6, audioKey: "demo_1", instruction: "坐在椅子上，一手插腰、另一手高舉過頭左右彎腰伸展。", frames: [{ label: "動作一：向左彎腰", breath: "吸氣預備", svgKey: "seatedSideBendLeft" }, { label: "動作二：向右彎腰", breath: "慢慢吐氣", svgKey: "seatedSideBendRight" }] },
      { title: "站立防跌：扶椅背踮腳尖", duration: 4, audioKey: "demo_2", instruction: "雙手扶穩椅背，雙腳腳尖慢慢踮高再放下，強化小腿防跌。", frames: [{ label: "動作一：扶椅站穩", breath: "吸氣預備", svgKey: "standChairReady" }, { label: "動作二：踮高腳尖", breath: "慢慢吐氣", svgKey: "standHeelRaise" }] },
      { title: "彈力帶訓練：三角肌水平拉開", duration: 4, audioKey: "demo_3", instruction: "阿公阿嬤很棒喔，最後四秒鐘，雙手握彈力帶水平向兩邊拉開！", frames: [{ label: "動作一：雙手前握彈力帶", breath: "吸氣預備", svgKey: "bandDeltoidReady" }, { label: "動作二：水平向兩邊拉開", breath: "吐氣用力", svgKey: "bandDeltoidPull" }] }
    ]
  }
};

let ROUTINES = structuredClone(DEFAULT_ROUTINES);
let currentModeKey = null;
let currentRoutine = null;
let currentPhase = "idle";
let currentStepIdx = 0;

let phaseDurationMs = 0;
let phaseRemainingMs = 0;
let phaseEndTimestamp = 0;
let lastDisplayedSec = -1;
let totalRoutineSec = 0;
let completedPhaseSec = 0;
let lastBeatIdx = -1;
let tenSecWarned = false;
let tickInterval = null;

let isWorkoutActive = false;
let isPaused = false;
let wasPausedBeforeModal = false;
let wakeLockSentinel = null;

const callbacks = { onWorkoutStart: () => {} };
export function registerWorkoutCallbacks(cbs) { Object.assign(callbacks, cbs); }
export function isWorkoutInProgress() { return isWorkoutActive; }
export function isWorkoutPaused() { return isPaused; }

export async function loadExternalRoutines() {
  try {
    const res = await fetch(`./data/routines.json?t=${Date.now()}`);
    if (res.ok) {
      const data = await res.json();
      if (data && data.easy && data.medium) ROUTINES = { ...DEFAULT_ROUTINES, ...data };
    }
  } catch (e) {}
}

async function requestWakeLock() {
  if (!("wakeLock" in navigator)) return;
  try {
    wakeLockSentinel = await navigator.wakeLock.request("screen");
    document.getElementById("wakeLockBadge").classList.remove("hidden");
    wakeLockSentinel.addEventListener("release", () => document.getElementById("wakeLockBadge").classList.add("hidden"));
  } catch (e) {}
}

async function releaseWakeLock() {
  if (wakeLockSentinel) {
    try { await wakeLockSentinel.release(); } catch (e) {}
    wakeLockSentinel = null;
  }
  document.getElementById("wakeLockBadge").classList.add("hidden");
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && isWorkoutActive && !isPaused) requestWakeLock();
});

function renderFrameGraphic(frame) {
  if (frame.imgUrl) {
    return `<img src="${escapeHtml(frame.imgUrl)}" alt="${escapeHtml(frame.label || "運動示意圖")}" style="width:100%;height:100%;object-fit:contain;border-radius:10px;" />`;
  }
  return POSE_SVGS[frame.svgKey] || "";
}

function setBreathVisual(mode, text) {
  const pill = document.getElementById("breathPill");
  pill.classList.toggle("inhale", mode === "inhale");
  pill.classList.toggle("exhale", mode === "exhale");
  document.getElementById("breathText").textContent = text;
}

function renderExerciseFrame(step, frameIdx) {
  const frame = step.frames[frameIdx % step.frames.length];
  document.getElementById("poseFrameLabel").textContent = frame.label;
  document.getElementById("svgStage").innerHTML = renderFrameGraphic(frame);
  setBreathVisual(frameIdx % 2 === 0 ? "inhale" : "exhale", frame.breath || (frameIdx % 2 === 0 ? "吸氣預備" : "慢慢吐氣"));
}

function computeTotalSec(routine) {
  let total = routine.prepSec || 0;
  routine.steps.forEach((s, i) => {
    total += s.duration;
    if (i < routine.steps.length - 1) total += routine.restSec || 0;
  });
  return Math.max(1, total);
}

function updateTimerDisplay(secLeft) {
  const safe = Math.max(0, secLeft);
  const el = document.getElementById("timerText");
  el.textContent = `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
  el.className = `timer-display ${isPaused ? "paused" : ""} ${currentPhase === "prep" ? "phase-prep" : ""} ${currentPhase === "rest" ? "phase-rest" : ""}`;

  const elapsedNow = completedPhaseSec + (phaseDurationMs - phaseRemainingMs) / 1000;
  document.getElementById("progressBar").style.width = `${Math.min(100, Math.round((elapsedNow / totalRoutineSec) * 100))}%`;
}

function updatePauseUI() {
  const btn = document.getElementById("btnPauseResume");
  const banner = document.getElementById("pausedBanner");
  if (isPaused) {
    btn.textContent = "▶ 繼續";
    btn.classList.remove("btn-warning");
    btn.classList.add("btn-success");
    banner.classList.remove("hidden");
  } else {
    btn.textContent = "⏸ 暫停";
    btn.classList.remove("btn-success");
    btn.classList.add("btn-warning");
    banner.classList.add("hidden");
  }
}

export function startWorkout(modeKey) {
  vibrateTap(30);
  initAudioContext();
  prewarmSpeech();
  stopBgmPreview();
  if (tickInterval) { clearInterval(tickInterval); tickInterval = null; }

  currentModeKey = modeKey;
  currentRoutine = ROUTINES[modeKey];
  currentStepIdx = 0;
  completedPhaseSec = 0;
  totalRoutineSec = computeTotalSec(currentRoutine);
  isWorkoutActive = true;
  isPaused = false;
  setWorkoutAudioState({ active: true, paused: false });
  callbacks.onWorkoutStart();

  document.getElementById("workoutAudioDetails").open = window.innerWidth >= 768;
  updatePauseUI();
  document.getElementById("mainContainer").classList.add("workout-wide");
  document.getElementById("socialPausedBanner").classList.add("hidden");
  document.getElementById("viewSelect").classList.add("hidden");
  document.getElementById("viewComplete").classList.add("hidden");
  document.getElementById("viewActive").classList.remove("hidden");

  requestWakeLock();
  if (getAudioState().bgmEnabled) playBgmCurrentTrack(false);
  else updateAudioControlsUI();

  enterPrepPhase();
  tickInterval = setInterval(onTimerTick, 250);
  startSpeechKeepAlive();
}

function enterPrepPhase() {
  currentPhase = "prep";
  const prepSec = currentRoutine.prepSec || 5;
  phaseDurationMs = prepSec * 1000;
  phaseRemainingMs = phaseDurationMs;
  phaseEndTimestamp = Date.now() + phaseDurationMs;
  lastDisplayedSec = -1;
  lastBeatIdx = -1;

  const first = currentRoutine.steps[0];
  const badge = document.getElementById("stepCounter");
  badge.textContent = "⏳ 預備倒數";
  badge.className = "step-indicator phase-prep";
  document.getElementById("btnSkipPhase").textContent = "⏭ 立即開始";
  const isBandMode = currentModeKey === "band";
  document.getElementById("exerciseTitle").textContent = `即將開始：${first.title}`;
  document.getElementById("poseFrameLabel").textContent = isBandMode ? "請坐穩並準備好彈力帶" : "請先坐穩或扶好椅背";
  document.getElementById("svgStage").innerHTML = renderFrameGraphic(first.frames[0]);
  document.getElementById("instructionText").textContent = isBandMode
    ? "請準備好彈力帶，運動時記得「用力時吐氣、不憋氣」，倒數結束就開始囉！"
    : "請調整好呼吸與姿勢，倒數結束後就跟著圖示一起動！";

  setBreathVisual("inhale", "深呼吸預備");
  updateTimerDisplay(prepSec);
  speakText(
    isBandMode
      ? `準備開始${currentRoutine.name}，請坐穩並準備好彈力帶，記得用力時吐氣、不要憋氣喔。`
      : `準備開始${currentRoutine.name}，請先坐穩或扶好椅背。`
  );
}

function enterExercisePhase(idx) {
  currentPhase = "exercise";
  currentStepIdx = idx;
  const step = currentRoutine.steps[idx];

  phaseDurationMs = step.duration * 1000;
  phaseRemainingMs = phaseDurationMs;
  phaseEndTimestamp = Date.now() + phaseDurationMs;
  lastDisplayedSec = -1;
  lastBeatIdx = 0;
  tenSecWarned = false;

  const badge = document.getElementById("stepCounter");
  badge.textContent = `動作 ${idx + 1} / ${currentRoutine.steps.length}`;
  badge.className = "step-indicator";
  document.getElementById("btnSkipPhase").textContent = "⏭ 跳過此動作";
  document.getElementById("exerciseTitle").textContent = step.title;
  document.getElementById("instructionText").textContent = step.instruction;

  renderExerciseFrame(step, 0);
  updateTimerDisplay(step.duration);
  playRhythmTone(true);
  speakText(`${step.title}。${step.instruction}`, step.audioKey);
}

function enterRestPhase(nextIdx) {
  currentPhase = "rest";
  const restSec = currentRoutine.restSec || 10;
  const nextStep = currentRoutine.steps[nextIdx];

  phaseDurationMs = restSec * 1000;
  phaseRemainingMs = phaseDurationMs;
  phaseEndTimestamp = Date.now() + phaseDurationMs;
  lastDisplayedSec = -1;
  lastBeatIdx = -1;

  const badge = document.getElementById("stepCounter");
  badge.textContent = `☕ 組間喘息（下組：動作 ${nextIdx + 1}）`;
  badge.className = "step-indicator phase-rest";
  document.getElementById("btnSkipPhase").textContent = "▶ 跳過休息";
  document.getElementById("exerciseTitle").textContent = `下一個動作：${nextStep.title}`;
  document.getElementById("poseFrameLabel").textContent = "放鬆肩膀・慢慢深呼吸";
  document.getElementById("svgStage").innerHTML = POSE_SVGS.restRelax;
  document.getElementById("instructionText").textContent = `休息 ${restSec} 秒喘口氣，接下來要做「${nextStep.title}」。`;

  setBreathVisual("exhale", "放鬆休息");
  updateTimerDisplay(restSec);
  speakText(`做得很好！休息一下，下一個動作是${nextStep.title}`);
}

function advancePhase() {
  completedPhaseSec += phaseDurationMs / 1000;
  if (currentPhase === "prep") enterExercisePhase(0);
  else if (currentPhase === "exercise") {
    if (currentStepIdx + 1 < currentRoutine.steps.length) {
      if ((currentRoutine.restSec || 0) > 0) enterRestPhase(currentStepIdx + 1);
      else enterExercisePhase(currentStepIdx + 1);
    } else finishWorkout();
  } else if (currentPhase === "rest") enterExercisePhase(currentStepIdx + 1);
}

function onTimerTick() {
  if (isPaused || !isWorkoutActive) return;
  phaseRemainingMs = Math.max(0, phaseEndTimestamp - Date.now());
  const secLeft = Math.ceil(phaseRemainingMs / 1000);
  const elapsedPhaseMs = phaseDurationMs - phaseRemainingMs;

  if (secLeft !== lastDisplayedSec) {
    lastDisplayedSec = secLeft;
    updateTimerDisplay(secLeft);
    if (currentPhase === "prep" && secLeft > 0 && secLeft <= 3) playRhythmTone(true);
    if (currentPhase === "exercise" && secLeft === 10 && !tenSecWarned && phaseDurationMs > 12000) {
      tenSecWarned = true;
      speakText("阿公阿嬤很棒喔，剩下十秒鐘，加油！");
    }
  }

  if (currentPhase === "exercise") {
    const beatIdx = Math.floor(elapsedPhaseMs / 2000);
    if (beatIdx !== lastBeatIdx) {
      lastBeatIdx = beatIdx;
      const step = currentRoutine.steps[currentStepIdx];
      renderExerciseFrame(step, beatIdx % step.frames.length);
      playRhythmTone(beatIdx % 2 === 0);
    }
  }

  if (phaseRemainingMs <= 0) advancePhase();
}

export function skipCurrentPhase() {
  vibrateTap();
  if (!isWorkoutActive) return;
  if (isPaused) {
    isPaused = false;
    setWorkoutAudioState({ paused: false });
    updatePauseUI();
    if (getAudioState().bgmEnabled) playBgmCurrentTrack(false);
  }
  advancePhase();
}

export function repeatVoice() {
  vibrateTap();
  if (!currentRoutine || !isWorkoutActive) return;
  if (!getAudioState().voiceEnabled) {
    alert("目前「引導語音」已靜音，請先開啟語音喔！");
    return;
  }
  initAudioContext();
  if (currentPhase === "exercise") {
    const step = currentRoutine.steps[currentStepIdx];
    speakText(`${step.title}。${step.instruction}`, step.audioKey);
  } else if (currentPhase === "prep") {
    speakText("請先坐穩或扶好椅背，準備開始運動！");
  } else if (currentPhase === "rest") {
    speakText(`休息一下，下一個動作是：${currentRoutine.steps[currentStepIdx + 1].title}`);
  }
}

export function pauseWorkout(fromTabSwitch = false) {
  if (!isWorkoutActive || isPaused) return;
  isPaused = true;
  setWorkoutAudioState({ paused: true });
  phaseRemainingMs = Math.max(0, phaseEndTimestamp - Date.now());
  stopAllVoicePlayback();
  pauseBgm();
  releaseWakeLock();
  updatePauseUI();
  updateTimerDisplay(Math.ceil(phaseRemainingMs / 1000));
  if (fromTabSwitch) document.getElementById("socialPausedBanner").classList.remove("hidden");
}

export function resumeWorkout() {
  if (!isWorkoutActive || !isPaused) return;
  initAudioContext();
  isPaused = false;
  setWorkoutAudioState({ paused: false });
  phaseEndTimestamp = Date.now() + phaseRemainingMs;
  requestWakeLock();
  updatePauseUI();
  document.getElementById("socialPausedBanner").classList.add("hidden");
  if (getAudioState().bgmEnabled) playBgmCurrentTrack(false);
  speakText("繼續運動，加油！");
}

export function togglePause() {
  vibrateTap();
  if (!isWorkoutActive) return;
  if (isPaused) resumeWorkout();
  else pauseWorkout(false);
}

export function requestStopWorkout() {
  vibrateTap();
  if (!isWorkoutActive) return;
  wasPausedBeforeModal = isPaused;
  pauseWorkout(false);
  document.getElementById("confirmStopModal").classList.remove("hidden");
}

export function cancelStopWorkout() {
  vibrateTap();
  document.getElementById("confirmStopModal").classList.add("hidden");
  if (!wasPausedBeforeModal) resumeWorkout();
}

export function confirmStopWorkout() {
  vibrateTap(30);
  document.getElementById("confirmStopModal").classList.add("hidden");
  if (tickInterval) { clearInterval(tickInterval); tickInterval = null; }
  stopSpeechKeepAlive();
  isWorkoutActive = false;
  isPaused = false;
  currentPhase = "idle";
  setWorkoutAudioState({ active: false, paused: false });
  stopAllVoicePlayback();
  pauseBgm();
  releaseWakeLock();
  document.getElementById("socialPausedBanner").classList.add("hidden");
  resetToHome();
}

function finishWorkout() {
  if (tickInterval) { clearInterval(tickInterval); tickInterval = null; }
  stopSpeechKeepAlive();
  isWorkoutActive = false;
  isPaused = false;
  currentPhase = "idle";
  setWorkoutAudioState({ active: false, paused: false });
  setBgmDucking(false);
  pauseBgm();
  releaseWakeLock();
  document.getElementById("mainContainer").classList.remove("workout-wide");
  document.getElementById("socialPausedBanner").classList.add("hidden");

  const profile = getProfile();
  const todayStr = getLocalDateStr(0);
  const yesterdayStr = getLocalDateStr(-1);
  const todayDisplayStr = new Date().toLocaleDateString("zh-TW");
  const statusEl = document.getElementById("completeStatusText");

  let badgeStreakDays = Math.max(getActiveStreakDays(profile), 1);
  const earnedMinutes = currentRoutine.minutes || 0;
  const prevAutoId = getHighestAutoBadgeId(profile);

  if (currentModeKey === "demo") {
    statusEl.textContent = "展示體驗模式完成！此模式不會更動您的真實每日簽到天數與累計分鐘數。";
  } else {
    profile.totalMinutes = (profile.totalMinutes || 0) + earnedMinutes;
    profile.checkinDates = Array.from(new Set([...(profile.checkinDates || []), todayStr])).sort().slice(-60);

    if (profile.lastCheckinDate === todayStr) {
      badgeStreakDays = Math.max(profile.streakDays || 1, 1);
      statusEl.textContent = `今日已完成簽到！維持連續 ${badgeStreakDays} 天，累計運動增至 ${profile.totalMinutes} 分鐘！`;
    } else if (profile.lastCheckinDate === yesterdayStr) {
      badgeStreakDays = (profile.streakDays || 0) + 1;
      profile.streakDays = badgeStreakDays;
      profile.lastCheckinDate = todayStr;
      statusEl.textContent = `太棒了！連續運動已達 ${badgeStreakDays} 天，累計運動 ${profile.totalMinutes} 分鐘！`;
    } else {
      badgeStreakDays = 1;
      profile.streakDays = 1;
      profile.lastCheckinDate = todayStr;
      statusEl.textContent = `已記錄今日簽到並累計 ${profile.totalMinutes} 分鐘，開啟新的連續運動紀錄！`;
    }

    profile.maxStreakDays = Math.max(profile.maxStreakDays || 0, profile.streakDays || 0);
    const newAutoId = getHighestAutoBadgeId(profile);
    if (newAutoId !== prevAutoId) profile.equippedBadgeId = newAutoId;

    saveProfileLocal();
    syncProfileToCloud();
  }

  updateAllProfileUI();

  const meta = {
    streakDays: badgeStreakDays,
    routineName: currentRoutine.name,
    dateStr: todayDisplayStr,
    isDemo: currentModeKey === "demo",
    minutes: earnedMinutes
  };
  setLatestBadgeMeta(meta);

  document.getElementById("viewActive").classList.add("hidden");
  document.getElementById("viewComplete").classList.remove("hidden");

  speakText(`太棒了！${profile.name}恭喜完成今天的運動，您已經連續運動 ${badgeStreakDays} 天了！`);
  drawAchievementBadge(meta);
}

export function resetToHome() {
  document.getElementById("mainContainer").classList.remove("workout-wide");
  document.getElementById("viewSelect").classList.remove("hidden");
  document.getElementById("viewActive").classList.add("hidden");
  document.getElementById("viewComplete").classList.add("hidden");
  document.getElementById("progressBar").style.width = "0%";
  updateAudioControlsUI();
}