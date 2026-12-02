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
} from "./auth.js?v=20261212";
import {
  initAudioContext,
  prewarmSpeech,
  speakText,
  stopAllVoicePlayback,
  playRhythmTone,
  updateAudioControlsUI,
  getAudioState,
  setWorkoutAudioState,
  startSpeechKeepAlive,
  stopSpeechKeepAlive
} from "./audio.js?v=20261212";
import { drawAchievementBadge, setLatestBadgeMeta, launchCelebrationFireworks } from "./badge-canvas.js?v=20261212";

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
const CHAIR_HOLD_SVG = `
  <line x1="20" y1="186" x2="184" y2="186" stroke="#CBD5E1" stroke-width="4" stroke-linecap="round"/>
  <line x1="68" y1="98" x2="64" y2="142" stroke="#475569" stroke-width="9" stroke-linecap="round"/>
  <line x1="30" y1="142" x2="64" y2="142" stroke="#475569" stroke-width="9" stroke-linecap="round"/>
  <line x1="34" y1="142" x2="32" y2="184" stroke="#64748B" stroke-width="7" stroke-linecap="round"/>
  <line x1="60" y1="142" x2="64" y2="184" stroke="#64748B" stroke-width="7" stroke-linecap="round"/>
`;
const CHAIR_BACK_PROFILE_SVG = `
  <line x1="24" y1="186" x2="184" y2="186" stroke="#CBD5E1" stroke-width="4" stroke-linecap="round"/>
  <line x1="86" y1="92" x2="80" y2="142" stroke="#475569" stroke-width="9" stroke-linecap="round"/>
  <line x1="40" y1="142" x2="80" y2="142" stroke="#475569" stroke-width="9" stroke-linecap="round"/>
  <line x1="46" y1="142" x2="42" y2="184" stroke="#64748B" stroke-width="7" stroke-linecap="round"/>
  <line x1="76" y1="142" x2="80" y2="184" stroke="#64748B" stroke-width="7" stroke-linecap="round"/>
`;
const CHAIR_SEAT_PROFILE_SVG = `
  <line x1="20" y1="186" x2="188" y2="186" stroke="#CBD5E1" stroke-width="4" stroke-linecap="round"/>
  <line x1="44" y1="84" x2="44" y2="138" stroke="#475569" stroke-width="9" stroke-linecap="round"/>
  <line x1="44" y1="138" x2="94" y2="138" stroke="#475569" stroke-width="9" stroke-linecap="round"/>
  <line x1="50" y1="138" x2="50" y2="184" stroke="#64748B" stroke-width="7" stroke-linecap="round"/>
  <line x1="86" y1="138" x2="86" y2="184" stroke="#64748B" stroke-width="7" stroke-linecap="round"/>
`;

const POSE_SVGS = {
  /* ===== 坐姿伸展系列（對應 images.png，含手肘與膝蓋關節標記） ===== */
  seatedArmsDown: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<circle cx="100" cy="44" r="20" fill="#1D4ED8"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="80" x2="66" y2="122" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round"/><line x1="100" y1="80" x2="134" y2="122" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="83" cy="101" r="3.2" fill="#EFF6FF"/><circle cx="117" cy="101" r="3.2" fill="#EFF6FF"/><circle cx="74" cy="132" r="3.2" fill="#E2E8F0"/><circle cx="126" cy="132" r="3.2" fill="#E2E8F0"/></svg>`,
  seatedArmsUp: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M36 66 L36 28 M28 38 L36 26 L44 38" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M164 66 L164 28 M156 38 L164 26 L172 38" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="100" cy="48" r="19" fill="#15803D"/><line x1="100" y1="67" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><path d="M100 80 Q62 52 94 18" fill="none" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><path d="M100 80 Q138 52 106 18" fill="none" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="80" cy="51" r="3.2" fill="#DCFCE7"/><circle cx="120" cy="51" r="3.2" fill="#DCFCE7"/><circle cx="74" cy="132" r="3.2" fill="#E2E8F0"/><circle cx="126" cy="132" r="3.2" fill="#E2E8F0"/></svg>`,
  seatedArmsWide: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M52 58 L24 58 M32 50 L22 58 L32 66" fill="none" stroke="#B45309" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M148 58 L176 58 M168 50 L178 58 L168 66" fill="none" stroke="#B45309" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="100" cy="44" r="20" fill="#B45309"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="84" x2="36" y2="84" stroke="#B45309" stroke-width="12" stroke-linecap="round"/><line x1="100" y1="84" x2="164" y2="84" stroke="#B45309" stroke-width="12" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="68" cy="84" r="3.2" fill="#FEF3C7"/><circle cx="132" cy="84" r="3.2" fill="#FEF3C7"/><circle cx="74" cy="132" r="3.2" fill="#E2E8F0"/><circle cx="126" cy="132" r="3.2" fill="#E2E8F0"/></svg>`,
  seatedSideBendLeft: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M148 34 Q108 12 64 34 M74 22 L62 34 L77 38" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="84" cy="48" r="19" fill="#15803D"/><path d="M100 128 Q94 96 88 68" fill="none" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="90,82 64,102 82,122" fill="none" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path d="M94 82 Q132 42 74 24" fill="none" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="64" cy="102" r="3" fill="#EFF6FF"/><circle cx="108" cy="48" r="3.2" fill="#DCFCE7"/><circle cx="74" cy="132" r="3.2" fill="#E2E8F0"/><circle cx="126" cy="132" r="3.2" fill="#E2E8F0"/></svg>`,
  seatedSideBendRight: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M52 34 Q92 12 136 34 M126 22 L138 34 L123 38" fill="none" stroke="#B45309" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="116" cy="48" r="19" fill="#B45309"/><path d="M100 128 Q106 96 112 68" fill="none" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="110,82 136,102 118,122" fill="none" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path d="M106 82 Q68 42 126 24" fill="none" stroke="#B45309" stroke-width="12" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="136" cy="102" r="3" fill="#EFF6FF"/><circle cx="92" cy="48" r="3.2" fill="#FEF3C7"/><circle cx="74" cy="132" r="3.2" fill="#E2E8F0"/><circle cx="126" cy="132" r="3.2" fill="#E2E8F0"/></svg>`,
  seatedCombPrep: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<circle cx="100" cy="46" r="19" fill="#1D4ED8"/><line x1="100" y1="65" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="100,82 60,72 68,46" fill="none" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,82 140,72 132,46" fill="none" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="60" cy="72" r="3.2" fill="#EFF6FF"/><circle cx="140" cy="72" r="3.2" fill="#EFF6FF"/><circle cx="74" cy="132" r="3.2" fill="#E2E8F0"/><circle cx="126" cy="132" r="3.2" fill="#E2E8F0"/></svg>`,
  seatedCombHead: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M46 42 Q54 20 76 20" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round"/><path d="M154 42 Q146 20 124 20" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round"/></g><circle cx="100" cy="48" r="19" fill="#15803D"/><line x1="100" y1="67" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><path d="M100 82 Q52 54 90 28" fill="none" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><path d="M100 82 Q148 54 110 28" fill="none" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="74" cy="55" r="3.2" fill="#DCFCE7"/><circle cx="126" cy="55" r="3.2" fill="#DCFCE7"/><circle cx="74" cy="132" r="3.2" fill="#E2E8F0"/><circle cx="126" cy="132" r="3.2" fill="#E2E8F0"/></svg>`,
  seatedKneeLift: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M166 158 L166 120 M158 130 L166 118 L174 130" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="100" cy="44" r="20" fill="#1D4ED8"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="82" x2="62" y2="132" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><line x1="100" y1="82" x2="138" y2="132" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 136,108 144,160" fill="none" stroke="#15803D" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="81" cy="107" r="3" fill="#EFF6FF"/><circle cx="119" cy="107" r="3" fill="#EFF6FF"/><circle cx="74" cy="132" r="3.2" fill="#E2E8F0"/><circle cx="136" cy="108" r="3.4" fill="#DCFCE7"/></svg>`,
  seatedKneeLiftLeft: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M34 158 L34 120 M26 130 L34 118 L42 130" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="100" cy="44" r="20" fill="#1D4ED8"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="82" x2="62" y2="132" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><line x1="100" y1="82" x2="138" y2="132" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><polyline points="100,128 64,108 56,160" fill="none" stroke="#15803D" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="81" cy="107" r="3" fill="#EFF6FF"/><circle cx="119" cy="107" r="3" fill="#EFF6FF"/><circle cx="64" cy="108" r="3.4" fill="#DCFCE7"/><circle cx="126" cy="132" r="3.2" fill="#E2E8F0"/></svg>`,
  seatedTwistKneeRight: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M56 72 Q96 64 130 96 M116 96 L132 98 L128 82" fill="none" stroke="#B45309" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="106" cy="48" r="19" fill="#B45309"/><line x1="100" y1="128" x2="104" y2="68" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="102,80 126,104 110,114" fill="none" stroke="#B45309" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><polyline points="102,80 76,58 92,34" fill="none" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 134,108 138,162" fill="none" stroke="#15803D" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="126" cy="104" r="3.2" fill="#FEF3C7"/><circle cx="76" cy="58" r="3" fill="#EFF6FF"/><circle cx="74" cy="132" r="3.2" fill="#E2E8F0"/><circle cx="134" cy="108" r="3.4" fill="#DCFCE7"/></svg>`,
  seatedTwistKneeLeft: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M144 72 Q104 64 70 96 M84 96 L68 98 L72 82" fill="none" stroke="#B45309" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="94" cy="48" r="19" fill="#B45309"/><line x1="100" y1="128" x2="96" y2="68" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="98,80 74,104 90,114" fill="none" stroke="#B45309" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><polyline points="98,80 124,58 108,34" fill="none" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 66,108 62,162" fill="none" stroke="#15803D" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="74" cy="104" r="3.2" fill="#FEF3C7"/><circle cx="124" cy="58" r="3" fill="#EFF6FF"/><circle cx="66" cy="108" r="3.4" fill="#DCFCE7"/><circle cx="126" cy="132" r="3.2" fill="#E2E8F0"/></svg>`,
  seatedArmCircleUp: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M36 122 A18 18 0 1 1 36 86" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round"/><polygon points="36,78 46,87 34,94" fill="#DB2777"/><path d="M164 122 A18 18 0 1 0 164 86" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round"/><polygon points="164,78 154,87 166,94" fill="#DB2777"/></g><circle cx="100" cy="44" r="19" fill="#15803D"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="82" x2="56" y2="96" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><line x1="100" y1="82" x2="144" y2="96" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="78" cy="89" r="3.2" fill="#DCFCE7"/><circle cx="122" cy="89" r="3.2" fill="#DCFCE7"/><circle cx="74" cy="132" r="3.2" fill="#E2E8F0"/><circle cx="126" cy="132" r="3.2" fill="#E2E8F0"/></svg>`,
  seatedArmCircleDown: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M36 86 A18 18 0 1 0 36 122" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round"/><polygon points="36,130 46,121 34,114" fill="#DB2777"/><path d="M164 86 A18 18 0 1 1 164 122" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round"/><polygon points="164,130 154,121 166,114" fill="#DB2777"/></g><circle cx="100" cy="44" r="19" fill="#1D4ED8"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="82" x2="58" y2="116" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round"/><line x1="100" y1="82" x2="142" y2="116" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="79" cy="99" r="3.2" fill="#EFF6FF"/><circle cx="121" cy="99" r="3.2" fill="#EFF6FF"/><circle cx="74" cy="132" r="3.2" fill="#E2E8F0"/><circle cx="126" cy="132" r="3.2" fill="#E2E8F0"/></svg>`,

  /* ===== 站姿平衡與高齡防跌系列（對應 20230725144548-ioa4To9e.jpg，含手肘與膝蓋關節標記） ===== */
  standArmsDown: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SIDE_SVG}<circle cx="114" cy="34" r="17" fill="#1D4ED8"/><line x1="114" y1="51" x2="114" y2="114" stroke="#0F172A" stroke-width="13" stroke-linecap="round"/><line x1="114" y1="66" x2="80" y2="110" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><line x1="114" y1="66" x2="148" y2="110" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><line x1="114" y1="114" x2="96" y2="184" stroke="#0F172A" stroke-width="12" stroke-linecap="round"/><line x1="114" y1="114" x2="132" y2="184" stroke="#0F172A" stroke-width="12" stroke-linecap="round"/><circle cx="97" cy="88" r="3" fill="#EFF6FF"/><circle cx="131" cy="88" r="3" fill="#EFF6FF"/><circle cx="105" cy="149" r="3" fill="#E2E8F0"/><circle cx="123" cy="149" r="3" fill="#E2E8F0"/></svg>`,
  standArmsUp: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SIDE_SVG}<g class="svg-arrow-pulse"><path d="M56 62 L56 26 M48 36 L56 24 L64 36" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M172 62 L172 26 M164 36 L172 24 L180 36" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="114" cy="34" r="17" fill="#15803D"/><line x1="114" y1="51" x2="114" y2="114" stroke="#0F172A" stroke-width="13" stroke-linecap="round"/><line x1="114" y1="66" x2="76" y2="24" stroke="#15803D" stroke-width="11" stroke-linecap="round"/><line x1="114" y1="66" x2="152" y2="24" stroke="#15803D" stroke-width="11" stroke-linecap="round"/><line x1="114" y1="114" x2="96" y2="184" stroke="#0F172A" stroke-width="12" stroke-linecap="round"/><line x1="114" y1="114" x2="132" y2="184" stroke="#0F172A" stroke-width="12" stroke-linecap="round"/><circle cx="95" cy="45" r="3" fill="#DCFCE7"/><circle cx="133" cy="45" r="3" fill="#DCFCE7"/><circle cx="105" cy="149" r="3" fill="#E2E8F0"/><circle cx="123" cy="149" r="3" fill="#E2E8F0"/></svg>`,
  standArmsWide: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SIDE_SVG}<g class="svg-arrow-pulse"><path d="M70 52 L44 52 M52 44 L42 52 L52 60" fill="none" stroke="#B45309" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M156 52 L182 52 M174 44 L184 52 L174 60" fill="none" stroke="#B45309" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="114" cy="34" r="17" fill="#B45309"/><line x1="114" y1="51" x2="114" y2="114" stroke="#0F172A" stroke-width="13" stroke-linecap="round"/><line x1="114" y1="70" x2="56" y2="70" stroke="#B45309" stroke-width="11" stroke-linecap="round"/><line x1="114" y1="70" x2="172" y2="70" stroke="#B45309" stroke-width="11" stroke-linecap="round"/><line x1="114" y1="114" x2="96" y2="184" stroke="#0F172A" stroke-width="12" stroke-linecap="round"/><line x1="114" y1="114" x2="132" y2="184" stroke="#0F172A" stroke-width="12" stroke-linecap="round"/><circle cx="85" cy="70" r="3" fill="#FEF3C7"/><circle cx="143" cy="70" r="3" fill="#FEF3C7"/><circle cx="105" cy="149" r="3" fill="#E2E8F0"/><circle cx="123" cy="149" r="3" fill="#E2E8F0"/></svg>`,
  standHoldChairReady: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_HOLD_SVG}<circle cx="118" cy="34" r="17" fill="#1D4ED8"/><line x1="118" y1="51" x2="118" y2="114" stroke="#0F172A" stroke-width="13" stroke-linecap="round"/><polyline points="118,68 94,90 68,98" fill="none" stroke="#1D4ED8" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round"/><polyline points="118,68 142,92 132,112" fill="none" stroke="#1D4ED8" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round"/><line x1="118" y1="114" x2="102" y2="184" stroke="#0F172A" stroke-width="12" stroke-linecap="round"/><line x1="118" y1="114" x2="134" y2="184" stroke="#0F172A" stroke-width="12" stroke-linecap="round"/><circle cx="94" cy="90" r="3" fill="#EFF6FF"/><circle cx="142" cy="92" r="3" fill="#EFF6FF"/><circle cx="110" cy="149" r="3" fill="#E2E8F0"/><circle cx="126" cy="149" r="3" fill="#E2E8F0"/></svg>`,
  standKneeLift: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_HOLD_SVG}<g class="svg-arrow-pulse"><path d="M176 150 L176 114 M168 124 L176 112 L184 124" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="118" cy="34" r="17" fill="#15803D"/><line x1="118" y1="51" x2="118" y2="114" stroke="#0F172A" stroke-width="13" stroke-linecap="round"/><polyline points="118,68 94,90 68,98" fill="none" stroke="#1D4ED8" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round"/><polyline points="118,68 142,92 132,112" fill="none" stroke="#1D4ED8" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round"/><line x1="118" y1="114" x2="102" y2="184" stroke="#0F172A" stroke-width="12" stroke-linecap="round"/><polyline points="118,114 152,110 152,158" fill="none" stroke="#15803D" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><circle cx="94" cy="90" r="3" fill="#EFF6FF"/><circle cx="142" cy="92" r="3" fill="#EFF6FF"/><circle cx="110" cy="149" r="3" fill="#E2E8F0"/><circle cx="152" cy="110" r="3.2" fill="#DCFCE7"/></svg>`,
  standKneeLiftLeft: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_HOLD_SVG}<g class="svg-arrow-pulse"><path d="M82 146 L82 114 M75 123 L82 112 L89 123" fill="none" stroke="#15803D" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="118" cy="34" r="17" fill="#15803D"/><line x1="118" y1="51" x2="118" y2="114" stroke="#0F172A" stroke-width="13" stroke-linecap="round"/><polyline points="118,68 94,90 68,98" fill="none" stroke="#1D4ED8" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round"/><polyline points="118,68 142,92 132,112" fill="none" stroke="#1D4ED8" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round"/><line x1="118" y1="114" x2="134" y2="184" stroke="#0F172A" stroke-width="12" stroke-linecap="round"/><polyline points="118,114 96,110 96,158" fill="none" stroke="#15803D" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><circle cx="94" cy="90" r="3" fill="#EFF6FF"/><circle cx="142" cy="92" r="3" fill="#EFF6FF"/><circle cx="126" cy="149" r="3" fill="#E2E8F0"/><circle cx="96" cy="110" r="3.2" fill="#DCFCE7"/></svg>`,
  /* ===== 站姿防跌側面（清楚呈現面向、臀部、大腿、膝蓋、小腿與鞋型） ===== */
  standChairReady: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_BACK_PROFILE_SVG}
    <!-- 頭部與面向左的側臉輪廓 -->
    <circle cx="130" cy="30" r="14" fill="#1D4ED8"/>
    <path d="M117 28 L112 32 L117 35 Z" fill="#1D4ED8"/>
    <!-- 上身軀幹與臀部輪廓 -->
    <path d="M123 46 C121 62 121 80 123 94 L138 94 C140 80 140 60 136 46 Z" fill="#0F172A"/>
    <path d="M122 92 L139 92 C143 102 142 114 137 120 L122 120 C120 110 120 100 122 92 Z" fill="#334155"/>
    <!-- 手臂扶椅背（含肩與手肘） -->
    <polyline points="128,56 112,84 86,92" fill="none" stroke="#1D4ED8" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="112" cy="84" r="3.5" fill="#EFF6FF"/>
    <!-- 大腿、膝蓋關節與小腿肚輪廓 -->
    <path d="M123 118 L136 118 L134 146 L124 146 Z" fill="#0F172A"/>
    <circle cx="129" cy="146" r="6" fill="#0F172A"/>
    <circle cx="128" cy="146" r="2.6" fill="#E2E8F0"/>
    <path d="M125 147 L134 147 C137 156 136 167 132 177 L125 177 C124 167 124 156 125 147 Z" fill="#0F172A"/>
    <!-- 自然鞋型（平踩地面） -->
    <path d="M125 175 L133 175 L134 183 L112 183 C109 183 109 178 114 177 L124 175 Z" fill="#1E293B"/>
  </svg>`,
  standHeelRaise: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_BACK_PROFILE_SVG}
    <g class="svg-arrow-pulse"><path d="M162 178 L162 132 M154 143 L162 130 L170 143" fill="none" stroke="#DC2626" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>
    <!-- 頭部（身體整體上提 9px） -->
    <circle cx="130" cy="21" r="14" fill="#15803D"/>
    <path d="M117 19 L112 23 L117 26 Z" fill="#15803D"/>
    <!-- 上身軀幹與臀部輪廓 -->
    <path d="M123 37 C121 53 121 71 123 85 L138 85 C140 71 140 51 136 37 Z" fill="#0F172A"/>
    <path d="M122 83 L139 83 C143 93 142 105 137 111 L122 111 C120 101 120 91 122 83 Z" fill="#334155"/>
    <!-- 手臂扶椅背 -->
    <polyline points="128,47 112,77 86,92" fill="none" stroke="#15803D" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="112" cy="77" r="3.5" fill="#DCFCE7"/>
    <!-- 大腿、膝蓋與用力小腿（亮綠強調） -->
    <path d="M123 109 L136 109 L134 137 L124 137 Z" fill="#15803D"/>
    <circle cx="129" cy="137" r="6" fill="#15803D"/>
    <circle cx="128" cy="137" r="2.6" fill="#DCFCE7"/>
    <path d="M125 138 L134 138 C137 147 136 158 132 167 L125 167 C124 158 124 147 125 138 Z" fill="#15803D"/>
    <!-- 踮腳尖鞋型：腳跟離地高舉、前腳掌穩踩地面 -->
    <path d="M125 166 L133 166 L134 172 L121 183 L111 183 C108 183 108 178 113 177 L120 175 Z" fill="#14532D"/>
    <line x1="126" y1="183" x2="138" y2="183" stroke="#15803D" stroke-width="2.5" stroke-dasharray="3 3"/>
  </svg>`,
  standToeRaise: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_BACK_PROFILE_SVG}
    <g class="svg-arrow-pulse"><path d="M104 166 L104 128 M96 139 L104 126 L112 139" fill="none" stroke="#DC2626" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>
    <!-- 頭部 -->
    <circle cx="130" cy="30" r="14" fill="#B45309"/>
    <path d="M117 28 L112 32 L117 35 Z" fill="#B45309"/>
    <!-- 上身軀幹與臀部輪廓 -->
    <path d="M123 46 C121 62 121 80 123 94 L138 94 C140 80 140 60 136 46 Z" fill="#0F172A"/>
    <path d="M122 92 L139 92 C143 102 142 114 137 120 L122 120 C120 110 120 100 122 92 Z" fill="#334155"/>
    <!-- 手臂扶椅背 -->
    <polyline points="128,56 112,84 86,92" fill="none" stroke="#B45309" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="112" cy="84" r="3.5" fill="#FEF3C7"/>
    <!-- 大腿、膝蓋與小腿 -->
    <path d="M123 118 L136 118 L134 146 L124 146 Z" fill="#0F172A"/>
    <circle cx="129" cy="146" r="6" fill="#0F172A"/>
    <circle cx="128" cy="146" r="2.6" fill="#E2E8F0"/>
    <path d="M125 147 L134 147 C137 156 136 167 132 177 L125 177 C124 167 124 156 125 147 Z" fill="#0F172A"/>
    <!-- 翹腳尖鞋型：腳跟穩踩地面、前腳掌明顯翹高 -->
    <path d="M125 175 L133 175 L134 183 L124 183 L111 174 C108 172 110 167 115 169 L124 174 Z" fill="#B45309"/>
  </svg>`,

  /* ===== 居家彈力帶 6 大部位訓練（對應 scimgpqH61P.webp，含手肘與膝蓋關節標記） ===== */
  bandDeltoidReady: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<circle cx="100" cy="44" r="19" fill="#1D4ED8"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="84" x2="72" y2="92" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round"/><line x1="100" y1="84" x2="128" y2="92" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round"/><line x1="68" y1="92" x2="132" y2="92" stroke="#DB2777" stroke-width="7" stroke-linecap="round"/><line x1="72" y1="92" x2="66" y2="126" stroke="#DB2777" stroke-width="5" stroke-linecap="round"/><line x1="128" y1="92" x2="134" y2="126" stroke="#DB2777" stroke-width="5" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="86" cy="88" r="3" fill="#EFF6FF"/><circle cx="114" cy="88" r="3" fill="#EFF6FF"/><circle cx="74" cy="132" r="3.2" fill="#E2E8F0"/><circle cx="126" cy="132" r="3.2" fill="#E2E8F0"/></svg>`,
  bandDeltoidPull: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M54 62 L24 62 M34 54 L22 62 L34 70" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M146 62 L176 62 M166 54 L178 62 L166 70" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="100" cy="44" r="19" fill="#15803D"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="84" x2="36" y2="86" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><line x1="100" y1="84" x2="164" y2="86" stroke="#15803D" stroke-width="12" stroke-linecap="round"/><line x1="34" y1="86" x2="166" y2="86" stroke="#DB2777" stroke-width="7" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="68" cy="85" r="3.2" fill="#DCFCE7" stroke="#15803D" stroke-width="1.5"/><circle cx="132" cy="85" r="3.2" fill="#DCFCE7" stroke="#15803D" stroke-width="1.5"/><circle cx="74" cy="132" r="3.2" fill="#E2E8F0"/><circle cx="126" cy="132" r="3.2" fill="#E2E8F0"/></svg>`,
  bandBicepReady: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<polyline points="72,184 128,184" fill="none" stroke="#DB2777" stroke-width="6" stroke-linecap="round"/><line x1="72" y1="184" x2="64" y2="124" stroke="#DB2777" stroke-width="6" stroke-linecap="round"/><line x1="128" y1="184" x2="136" y2="124" stroke="#DB2777" stroke-width="6" stroke-linecap="round"/><circle cx="100" cy="44" r="19" fill="#1D4ED8"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="100,82 72,102 64,124" fill="none" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,82 128,102 136,124" fill="none" stroke="#1D4ED8" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="72" cy="102" r="3.2" fill="#EFF6FF"/><circle cx="128" cy="102" r="3.2" fill="#EFF6FF"/><circle cx="74" cy="132" r="3.2" fill="#E2E8F0"/><circle cx="126" cy="132" r="3.2" fill="#E2E8F0"/></svg>`,
  bandBicepCurl: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M38 112 L38 74 M30 84 L38 72 L46 84" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M162 112 L162 74 M154 84 L162 72 L170 84" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><polyline points="72,184 128,184" fill="none" stroke="#DB2777" stroke-width="6" stroke-linecap="round"/><line x1="72" y1="184" x2="68" y2="76" stroke="#DB2777" stroke-width="6" stroke-linecap="round"/><line x1="128" y1="184" x2="132" y2="76" stroke="#DB2777" stroke-width="6" stroke-linecap="round"/><circle cx="100" cy="44" r="19" fill="#15803D"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="100,82 72,110 68,76" fill="none" stroke="#15803D" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,82 128,110 132,76" fill="none" stroke="#15803D" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="72" cy="110" r="3.2" fill="#DCFCE7"/><circle cx="128" cy="110" r="3.2" fill="#DCFCE7"/><circle cx="74" cy="132" r="3.2" fill="#E2E8F0"/><circle cx="126" cy="132" r="3.2" fill="#E2E8F0"/></svg>`,
  bandTricepReady: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<line x1="80" y1="116" x2="124" y2="96" stroke="#DB2777" stroke-width="7" stroke-linecap="round"/><circle cx="100" cy="44" r="19" fill="#1D4ED8"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="100,82 74,102 82,116" fill="none" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,82 132,90 124,96" fill="none" stroke="#B45309" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="74" cy="102" r="3" fill="#EFF6FF"/><circle cx="132" cy="90" r="3.2" fill="#FEF3C7"/><circle cx="74" cy="132" r="3.2" fill="#E2E8F0"/><circle cx="126" cy="132" r="3.2" fill="#E2E8F0"/></svg>`,
  bandTricepExtend: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M138 66 L166 32 M152 34 L168 30 L166 46" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><line x1="82" y1="116" x2="152" y2="34" stroke="#DB2777" stroke-width="7" stroke-linecap="round"/><circle cx="100" cy="44" r="19" fill="#B45309"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><polyline points="100,82 74,102 82,116" fill="none" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><line x1="100" y1="82" x2="152" y2="34" stroke="#B45309" stroke-width="12" stroke-linecap="round"/><polyline points="100,128 74,132 74,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 126,132 126,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="74" cy="102" r="3" fill="#EFF6FF"/><circle cx="126" cy="58" r="3.2" fill="#FEF3C7"/><circle cx="74" cy="132" r="3.2" fill="#E2E8F0"/><circle cx="126" cy="132" r="3.2" fill="#E2E8F0"/></svg>`,
  /* ===== 彈力帶側面坐姿（清楚呈現臀部坐姿、大腿、膝蓋關節、小腿與鞋型） ===== */
  bandQuadReady: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_PROFILE_SVG}
    <!-- 頭部面向右 -->
    <circle cx="64" cy="46" r="14" fill="#1D4ED8"/>
    <path d="M77 44 L82 48 L77 51 Z" fill="#1D4ED8"/>
    <!-- 上身軀幹與臀部（坐於椅面） -->
    <path d="M56 62 L71 62 L73 116 L55 116 Z" fill="#0F172A"/>
    <path d="M54 114 L75 114 L75 133 L58 133 C53 133 52 124 54 114 Z" fill="#334155"/>
    <!-- 大腿、膝蓋關節與小腿 -->
    <path d="M68 119 L112 122 L112 134 L68 134 Z" fill="#0F172A"/>
    <circle cx="112" cy="128" r="6.5" fill="#0F172A"/>
    <circle cx="112" cy="128" r="2.8" fill="#E2E8F0"/>
    <path d="M107 130 L116 130 C115 148 114 164 113 176 L106 176 C105 162 106 146 107 130 Z" fill="#0F172A"/>
    <!-- 鞋型平踩地面 -->
    <path d="M106 175 L114 175 L126 178 C129 179 129 183 125 183 L105 183 Z" fill="#1E293B"/>
    <!-- 彈力帶（踩於腳底、手握於腰際） -->
    <line x1="78" y1="108" x2="118" y2="181" stroke="#DB2777" stroke-width="5" stroke-linecap="round"/>
    <!-- 手臂握帶固定腰部 -->
    <polyline points="64,74 78,96 78,108" fill="none" stroke="#1D4ED8" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="78" cy="96" r="3" fill="#EFF6FF"/>
  </svg>`,
  bandQuadKick: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_PROFILE_SVG}
    <g class="svg-arrow-pulse"><path d="M136 104 L174 104 M164 96 L176 104 L164 112" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>
    <!-- 頭部面向右 -->
    <circle cx="64" cy="46" r="14" fill="#15803D"/>
    <path d="M77 44 L82 48 L77 51 Z" fill="#15803D"/>
    <!-- 支撐腳（後側淺灰，區分左右腳） -->
    <path d="M68 122 L106 125 L106 135 L68 135 Z" fill="#94A3B8"/>
    <path d="M101 132 L109 132 L108 177 L101 177 Z" fill="#94A3B8"/>
    <path d="M101 176 L108 176 L119 179 C121 180 121 183 118 183 L100 183 Z" fill="#64748B"/>
    <!-- 上身軀幹與臀部 -->
    <path d="M56 62 L71 62 L73 116 L55 116 Z" fill="#0F172A"/>
    <path d="M54 114 L75 114 L75 133 L58 133 C53 133 52 124 54 114 Z" fill="#334155"/>
    <!-- 踢出腿（大腿→清晰膝關節→小腿伸直） -->
    <path d="M68 119 L114 122 L114 134 L68 134 Z" fill="#15803D"/>
    <circle cx="114" cy="128" r="6.5" fill="#15803D"/>
    <circle cx="114" cy="128" r="2.8" fill="#DCFCE7"/>
    <path d="M114 123 L158 126 L158 135 L114 134 Z" fill="#15803D"/>
    <!-- 勾起鞋型 -->
    <path d="M156 125 L163 125 L166 113 C167 110 162 109 160 113 L156 124 Z" fill="#14532D"/>
    <!-- 彈力帶拉緊 -->
    <line x1="78" y1="108" x2="162" y2="125" stroke="#DB2777" stroke-width="5" stroke-linecap="round"/>
    <!-- 手臂固定腰際 -->
    <polyline points="64,74 78,96 78,108" fill="none" stroke="#1D4ED8" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="78" cy="96" r="3" fill="#EFF6FF"/>
  </svg>`,
  bandCalfReady: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_PROFILE_SVG}
    <!-- 頭部面向右（坐椅前半段） -->
    <circle cx="72" cy="46" r="14" fill="#1D4ED8"/>
    <path d="M85 44 L90 48 L85 51 Z" fill="#1D4ED8"/>
    <!-- 上身軀幹與臀部 -->
    <path d="M64 62 L79 62 L81 116 L63 116 Z" fill="#0F172A"/>
    <path d="M62 114 L83 114 L83 133 L66 133 C61 133 60 124 62 114 Z" fill="#334155"/>
    <!-- 大腿→膝蓋關節→斜伸小腿 -->
    <path d="M76 120 L118 138 L114 149 L74 133 Z" fill="#0F172A"/>
    <circle cx="116" cy="143" r="6" fill="#0F172A"/>
    <circle cx="116" cy="143" r="2.6" fill="#E2E8F0"/>
    <path d="M117 140 L154 162 L150 170 L113 148 Z" fill="#0F172A"/>
    <!-- 腳踝勾起（前腳掌朝上預備） -->
    <path d="M150 162 L157 166 L163 153 C164 150 160 148 157 151 L150 162 Z" fill="#1D4ED8"/>
    <!-- 彈力帶包覆前腳掌 -->
    <line x1="92" y1="104" x2="160" y2="154" stroke="#DB2777" stroke-width="5" stroke-linecap="round"/>
    <!-- 手臂拉住彈力帶 -->
    <polyline points="72,74 90,96 92,104" fill="none" stroke="#1D4ED8" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="90" cy="96" r="3" fill="#EFF6FF"/>
  </svg>`,
  bandCalfPress: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_PROFILE_SVG}
    <g class="svg-arrow-pulse"><path d="M172 132 L172 166 M164 156 L172 168 L180 156" fill="none" stroke="#DC2626" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>
    <!-- 頭部面向右 -->
    <circle cx="72" cy="46" r="14" fill="#15803D"/>
    <path d="M85 44 L90 48 L85 51 Z" fill="#15803D"/>
    <!-- 上身軀幹與臀部 -->
    <path d="M64 62 L79 62 L81 116 L63 116 Z" fill="#0F172A"/>
    <path d="M62 114 L83 114 L83 133 L66 133 C61 133 60 124 62 114 Z" fill="#334155"/>
    <!-- 大腿→膝蓋關節→斜伸小腿 -->
    <path d="M76 120 L118 138 L114 149 L74 133 Z" fill="#0F172A"/>
    <circle cx="116" cy="143" r="6" fill="#0F172A"/>
    <circle cx="116" cy="143" r="2.6" fill="#E2E8F0"/>
    <path d="M117 140 L154 162 L150 170 L113 148 Z" fill="#15803D"/>
    <!-- 腳踝下壓踩煞車（前腳掌朝地板壓下） -->
    <path d="M150 163 L156 167 L170 176 C172 178 169 182 165 180 L149 170 Z" fill="#14532D"/>
    <!-- 彈力帶繃緊 -->
    <line x1="92" y1="104" x2="167" y2="176" stroke="#DB2777" stroke-width="5" stroke-linecap="round"/>
    <!-- 手臂拉住彈力帶 -->
    <polyline points="72,74 90,96 92,104" fill="none" stroke="#1D4ED8" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="90" cy="96" r="3" fill="#EFF6FF"/>
  </svg>`,
  bandGluteReady: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<circle cx="100" cy="44" r="19" fill="#1D4ED8"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="82" x2="78" y2="124" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><line x1="100" y1="82" x2="122" y2="124" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><polyline points="100,128 84,134 84,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 116,134 116,184" fill="none" stroke="#0F172A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><line x1="74" y1="142" x2="126" y2="142" stroke="#DB2777" stroke-width="8" stroke-linecap="round"/><circle cx="89" cy="103" r="3" fill="#EFF6FF"/><circle cx="111" cy="103" r="3" fill="#EFF6FF"/><circle cx="84" cy="134" r="3.2" fill="#E2E8F0"/><circle cx="116" cy="134" r="3.2" fill="#E2E8F0"/></svg>`,
  bandGluteOpen: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%">${CHAIR_SEAT_SVG}<g class="svg-arrow-pulse"><path d="M52 152 L24 152 M34 144 L22 152 L34 160" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M148 152 L176 152 M166 144 L178 152 L166 160" fill="none" stroke="#DB2777" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="100" cy="44" r="19" fill="#15803D"/><line x1="100" y1="64" x2="100" y2="128" stroke="#0F172A" stroke-width="14" stroke-linecap="round"/><line x1="100" y1="82" x2="66" y2="126" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><line x1="100" y1="82" x2="134" y2="126" stroke="#1D4ED8" stroke-width="11" stroke-linecap="round"/><polyline points="100,128 60,136 56,184" fill="none" stroke="#15803D" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="100,128 140,136 144,184" fill="none" stroke="#15803D" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><line x1="54" y1="142" x2="146" y2="142" stroke="#DB2777" stroke-width="8" stroke-linecap="round"/><circle cx="83" cy="104" r="3" fill="#EFF6FF"/><circle cx="117" cy="104" r="3" fill="#EFF6FF"/><circle cx="60" cy="136" r="3.4" fill="#DCFCE7"/><circle cx="140" cy="136" r="3.4" fill="#DCFCE7"/></svg>`,

  restRelax: `<svg class="svg-frame-enter" viewBox="0 0 200 200" width="100%" height="100%"><circle cx="100" cy="100" r="76" fill="#DCFCE7" stroke="#15803D" stroke-width="6"/><text x="100" y="96" text-anchor="middle" font-size="34" font-weight="900" fill="#14532D">休息一下</text><text x="100" y="132" text-anchor="middle" font-size="22" font-weight="700" fill="#166534">慢慢深呼吸</text></svg>`
};

const DEFAULT_ROUTINES = {
  easy: {
    name: "簡單模式（5分鐘坐姿伸展）", minutes: 5, prepSec: 8, restSec: 8,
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
    name: "中等模式（8分鐘站立防跌）", minutes: 8, prepSec: 8, restSec: 10,
    steps: [
      { title: "第一組：站姿雙臂向上伸展", duration: 80, audioKey: "med_1", instruction: "雙腳與肩同寬站穩在椅背旁，吸氣雙手向上延伸活動肩關節。", frames: [{ label: "預備：站姿雙手垂放", breath: "吸氣預備", svgKey: "standArmsDown" }, { label: "伸展：雙手向上延伸", breath: "慢慢吐氣", svgKey: "standArmsUp" }] },
      { title: "第二組：站姿平舉擴胸平衡", duration: 80, audioKey: "med_2", instruction: "雙臂向兩側平舉展開，保持呼吸順暢與身體穩定。", frames: [{ label: "預備：放鬆肩頸", breath: "吸氣預備", svgKey: "standArmsDown" }, { label: "平舉：雙手向兩側展開", breath: "慢慢吐氣", svgKey: "standArmsWide" }] },
      { title: "第三組：扶椅背踮腳尖運動", duration: 90, audioKey: "med_3", instruction: "雙手扶穩椅背，雙腳腳尖慢慢踮高，感受小腿出力再緩緩放下，強化防跌肌力。", frames: [{ label: "預備：雙手扶椅背站穩", breath: "吸氣預備", svgKey: "standChairReady" }, { label: "踮腳尖：腳跟慢慢踮高", breath: "慢慢吐氣", svgKey: "standHeelRaise" }] },
      { title: "第四組：扶椅背翹腳尖運動", duration: 90, audioKey: "med_4", instruction: "雙手扶穩椅背，腳跟踩穩地面，將雙腳腳尖向上翹高，訓練小腿前側預防絆倒。", frames: [{ label: "預備：雙腳平放地面", breath: "吸氣預備", svgKey: "standChairReady" }, { label: "翹腳尖：雙腳腳尖翹高", breath: "慢慢吐氣", svgKey: "standToeRaise" }] },
      { title: "第五組：扶椅原地高抬腿踏步", duration: 90, audioKey: "med_5", instruction: "單手持續扶穩椅背，左右腳輪流慢慢抬膝踏步，注意安全。", frames: [{ label: "預備：單手扶穩椅背", breath: "吸氣預備", svgKey: "standHoldChairReady" }, { label: "踏步：抬起右膝", breath: "慢慢吐氣", svgKey: "standKneeLift" }, { label: "回正：雙腳站穩", breath: "吸氣預備", svgKey: "standHoldChairReady" }, { label: "踏步：抬起左膝", breath: "慢慢吐氣", svgKey: "standKneeLiftLeft" }] }
    ]
  },
  band: {
    name: "彈力帶肌力模式（10分鐘穩糖訓練）", minutes: 10, prepSec: 9, restSec: 10,
    steps: [
      { title: "第一組：三角肌（水平拉開）", duration: 90, audioKey: "band_1", instruction: "坐姿雙手向前伸直握住彈力帶，吐氣時水平向兩邊拉開，注意高度不要高於肩膀。", frames: [{ label: "預備：雙手前伸握彈力帶", breath: "吸氣預備", svgKey: "bandDeltoidReady" }, { label: "拉開：水平向兩邊拉開", breath: "吐氣用力", svgKey: "bandDeltoidPull" }] },
      { title: "第二組：肱二頭肌（手臂彎舉）", duration: 90, audioKey: "band_2", instruction: "雙腳踩穩彈力帶，雙手放膝蓋兩側夾緊腋下，吐氣時手肘慢慢彎曲朝肩膀靠近。", frames: [{ label: "預備：雙腳踩帶、手放膝旁", breath: "吸氣預備", svgKey: "bandBicepReady" }, { label: "彎舉：拳頭朝肩膀靠近", breath: "吐氣用力", svgKey: "bandBicepCurl" }] },
      { title: "第三組：肱三頭肌（斜上拔劍）", duration: 90, audioKey: "band_3", instruction: "一手將彈力帶固定在腰部，另一手像拔劍一樣往斜上方拉直，保持不憋氣。", frames: [{ label: "預備：一手固定腰際", breath: "吸氣預備", svgKey: "bandTricepReady" }, { label: "拔劍：往斜上方拉開", breath: "吐氣用力", svgKey: "bandTricepExtend" }] },
      { title: "第四組：股四頭肌（單腳踢出）", duration: 90, audioKey: "band_4", instruction: "彈力帶踩在腳底、雙手抓穩固定於腰上，吐氣時將單腳慢慢向前踢出伸直。", frames: [{ label: "預備：腳底踩帶、手握腰際", breath: "吸氣預備", svgKey: "bandQuadReady" }, { label: "踢出：單腳慢慢向前伸直", breath: "吐氣用力", svgKey: "bandQuadKick" }] },
      { title: "第五組：小腿後肌群（腳踩煞車）", duration: 90, audioKey: "band_5", instruction: "坐椅子一半、彈力帶平整包覆前腳掌，吐氣時將前腳掌往地板方向壓下，像踩煞車。", frames: [{ label: "預備：彈力帶包覆前腳掌", breath: "吸氣預備", svgKey: "bandCalfReady" }, { label: "下壓：前腳掌像踩煞車", breath: "吐氣用力", svgKey: "bandCalfPress" }] },
      { title: "第六組：臀肌（大腿外展）", duration: 90, audioKey: "band_6", instruction: "彈力帶繞過大腿並交叉固定，保持身體挺直，吐氣時用臀部發力將大腿往外張開。", frames: [{ label: "預備：彈力帶繞大腿交叉", breath: "吸氣預備", svgKey: "bandGluteReady" }, { label: "張開：大腿往外推開", breath: "吐氣用力", svgKey: "bandGluteOpen" }] }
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
let actualExerciseSec = 0;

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
  if (tickInterval) { clearInterval(tickInterval); tickInterval = null; }

  currentModeKey = modeKey;
  currentRoutine = ROUTINES[modeKey];
  currentStepIdx = 0;
  completedPhaseSec = 0;
  actualExerciseSec = 0;
  totalRoutineSec = computeTotalSec(currentRoutine);
  isWorkoutActive = true;
  isPaused = false;
  setWorkoutAudioState({ active: true, paused: false });
  callbacks.onWorkoutStart();

  document.getElementById("workoutAudioDetails").open = window.innerWidth >= 768 && window.innerHeight >= 820;
  updatePauseUI();
  document.getElementById("mainContainer").classList.add("workout-wide");
  document.body.classList.add("workout-mode");
  document.getElementById("socialPausedBanner").classList.add("hidden");
  document.getElementById("viewSelect").classList.add("hidden");
  document.getElementById("viewComplete").classList.add("hidden");
  document.getElementById("viewActive").classList.remove("hidden");
  try { window.scrollTo(0, 0); } catch (e) {}

  requestWakeLock();
  updateAudioControlsUI();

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
  let prepSpeech = "準備開始坐姿伸展運動，請先坐穩椅子喔！";
  if (isBandMode) {
    prepSpeech = "準備開始彈力帶肌力訓練，請坐穩並拿好彈力帶，用力時記得吐氣、不要憋氣喔！";
  } else if (currentModeKey === "medium") {
    prepSpeech = "準備開始站立防跌運動，請站穩並扶好椅背喔！";
  }
  speakText(prepSpeech);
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

function advancePhase(isSkipped = false) {
  if (currentPhase === "exercise") {
    const remainingNow = isPaused ? phaseRemainingMs : Math.max(0, phaseEndTimestamp - Date.now());
    const actualSpentSec = Math.max(0, (phaseDurationMs - remainingNow) / 1000);
    // 手動跳過且該動作做不到 15 秒時，不計入實際運動時間，避免慢速連點跳過也累計分鐘數
    if (!isSkipped || actualSpentSec >= 15) {
      actualExerciseSec += actualSpentSec;
    }
  }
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
      speakText("很棒喔，剩下十秒鐘，加油！", null, { interrupt: false });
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
    requestWakeLock();
    updatePauseUI();
  }
  advancePhase(true);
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
    speakText(
      currentModeKey === "band"
        ? "請坐穩並拿好彈力帶，用力時記得吐氣、不要憋氣喔！"
        : "請先坐穩或扶好椅背，準備開始運動！"
    );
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
  releaseWakeLock();
  document.getElementById("mainContainer").classList.remove("workout-wide");
  document.body.classList.remove("workout-mode");
  document.getElementById("socialPausedBanner").classList.add("hidden");

  const profile = getProfile();
  if (!profile) {
    resetToHome();
    return;
  }
  const todayStr = getLocalDateStr(0);
  const yesterdayStr = getLocalDateStr(-1);
  const todayDisplayStr = new Date().toLocaleDateString("zh-TW");
  const statusEl = document.getElementById("completeStatusText");

  let badgeStreakDays = Math.max(getActiveStreakDays(profile), 1);
  // 依實際完成的運動秒數換算分鐘數（若全部跳過、實際運動不足 30 秒則不計入累計時間）
  const earnedMinutes = actualExerciseSec < 30
    ? 0
    : Math.min(currentRoutine.minutes || 1, Math.max(1, Math.round(actualExerciseSec / 60)));
  const prevAutoId = getHighestAutoBadgeId(profile);

  const heroEl = document.querySelector("#viewComplete .complete-hero");
  const heroTitleEl = heroEl ? heroEl.querySelector("h2") : null;
  const publishBtn = document.getElementById("btnPublish");
  const badgeWrap = document.getElementById("completeBadgeWrap");
  const idWrap = document.getElementById("completeIdentityWrap");
  const shareRow = document.getElementById("completeShareRow");

  if (earnedMinutes <= 0) {
    if (heroEl) heroEl.classList.add("is-warning");
    if (heroTitleEl) heroTitleEl.textContent = "⚠️ 本次多數動作已跳過，未計入時間";
    statusEl.classList.add("is-warning");
    statusEl.textContent = "提醒您：實際運動不足 30 秒，本次不計入累計分鐘與簽到天數喔！下次跟著節拍多動一下就能累積紀錄！";
    if (badgeWrap) badgeWrap.classList.add("hidden");
    if (idWrap) idWrap.classList.add("hidden");
    if (shareRow) shareRow.classList.add("hidden");
    if (publishBtn) {
      publishBtn.disabled = true;
      publishBtn.textContent = "⚠️ 本次未達標，無法發布動態牆";
    }
  } else {
    if (heroEl) heroEl.classList.remove("is-warning");
    if (heroTitleEl) heroTitleEl.textContent = "🎉 恭喜完成今日運動！✨";
    statusEl.classList.remove("is-warning");
    if (badgeWrap) badgeWrap.classList.remove("hidden");
    if (idWrap) idWrap.classList.remove("hidden");
    if (shareRow) shareRow.classList.remove("hidden");
    if (publishBtn) {
      publishBtn.disabled = false;
      publishBtn.textContent = "📢 一鍵發布到雲端動態牆";
    }
    profile.totalMinutes = (profile.totalMinutes || 0) + earnedMinutes;
    profile.checkinDates = Array.from(new Set([...(profile.checkinDates || []), todayStr])).sort().slice(-60);

    if (profile.lastCheckinDate === todayStr) {
      badgeStreakDays = Math.max(profile.streakDays || 1, 1);
      statusEl.textContent = `今日已完成簽到！本次實際運動 ${earnedMinutes} 分鐘，維持連續 ${badgeStreakDays} 天，累計增至 ${profile.totalMinutes} 分鐘！`;
    } else if (profile.lastCheckinDate === yesterdayStr) {
      badgeStreakDays = (profile.streakDays || 0) + 1;
      profile.streakDays = badgeStreakDays;
      profile.lastCheckinDate = todayStr;
      statusEl.textContent = `太棒了！本次實際運動 ${earnedMinutes} 分鐘，連續運動已達 ${badgeStreakDays} 天，累計 ${profile.totalMinutes} 分鐘！`;
    } else {
      badgeStreakDays = 1;
      profile.streakDays = 1;
      profile.lastCheckinDate = todayStr;
      statusEl.textContent = `已記錄今日簽到（實際運動 ${earnedMinutes} 分鐘，累計 ${profile.totalMinutes} 分鐘），開啟新的連續運動紀錄！`;
    }

    profile.maxStreakDays = Math.max(profile.maxStreakDays || 0, profile.streakDays || 0);
    const newAutoId = getHighestAutoBadgeId(profile);
    if (newAutoId !== prevAutoId) {
      profile.equippedBadgeId = newAutoId;
      profile.metaSeq = (Number(profile.metaSeq) || 1) + 1;
    }

    saveProfileLocal(true);
    syncProfileToCloud();
  }

  updateAllProfileUI();

  const meta = {
    streakDays: badgeStreakDays,
    routineName: currentRoutine.name,
    dateStr: todayDisplayStr,
    minutes: earnedMinutes
  };
  setLatestBadgeMeta(meta);

  document.getElementById("viewActive").classList.add("hidden");
  document.getElementById("viewComplete").classList.remove("hidden");

  if (earnedMinutes <= 0) {
    playRhythmTone(false);
    speakText("提醒您，這次多數動作都跳過了，實際運動不足三十秒，所以沒有計入累計時間喔！下次跟著畫面多動一下吧！");
  } else {
    speakText(`太棒了！${profile.name}恭喜完成今天的運動，您已經連續運動 ${badgeStreakDays} 天了！`);
    drawAchievementBadge(meta);
    launchCelebrationFireworks(3000);
  }
}

export function resetToHome() {
  document.getElementById("mainContainer").classList.remove("workout-wide");
  document.body.classList.remove("workout-mode");
  document.getElementById("viewSelect").classList.remove("hidden");
  document.getElementById("viewActive").classList.add("hidden");
  document.getElementById("viewComplete").classList.add("hidden");
  document.getElementById("progressBar").style.width = "0%";
  updateAudioControlsUI();
}

export function renderExercisePreviews() {
  const container = document.getElementById("exercisePreviewContent");
  if (!container) return;

  const sections = [
    { key: "easy", title: "🪑 簡單模式（坐姿 6 招，免器材）", accentClass: "preview-easy" },
    { key: "medium", title: "🧍 中等模式（站立防跌 5 招，需穩固椅背）", accentClass: "preview-medium" },
    { key: "band", title: "🎗️ 彈力帶肌力模式（控糖 6 部位，需彈力帶＋穩固椅子）", accentClass: "preview-band" }
  ];

  container.innerHTML = sections
    .map((sec) => {
      const routine = ROUTINES[sec.key];
      if (!routine || !Array.isArray(routine.steps)) return "";
      const cardsHtml = routine.steps
        .map((step, idx) => {
          const previewFrame = step.frames[1] || step.frames[0];
          const svgHtml = (previewFrame && POSE_SVGS[previewFrame.svgKey]) || "";
          const cleanName = String(step.title || "").replace(/^第[一二三四五六七八九十\d]+組[：:]\s*/, "");
          return `
            <div class="preview-pose-card ${sec.accentClass}">
              <div class="preview-pose-svg" aria-hidden="true">${svgHtml}</div>
              <div class="preview-pose-name">${idx + 1}. ${escapeHtml(cleanName)}</div>
            </div>
          `;
        })
        .join("");

      return `
        <div class="preview-group">
          <div class="preview-group-title">${sec.title}</div>
          <div class="preview-card-grid">${cardsHtml}</div>
        </div>
      `;
    })
    .join("");
}