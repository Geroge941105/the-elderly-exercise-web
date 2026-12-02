import { getProfile, getEquippedBadge, getCardTierTheme, vibrateTap } from "./auth.js?v=20261208";

let latestBadgeDataUrl = "";
let latestBadgeMeta = { streakDays: 1, routineName: "", dateStr: "", minutes: 0 };

const DAILY_QUOTES = [
  "今日筋骨活絡，元氣滿分！",
  "天天動一動，健康最輕鬆！",
  "持之以恆，就是最棒的養生秘訣！",
  "每一步伸展，都讓身體更輕盈！",
  "活力滿滿，今天也為自己掌聲鼓勵！",
  "穩定練習，平衡力與體力天天進步！"
];

export function getLatestBadgeMeta() {
  return latestBadgeMeta;
}

export function setLatestBadgeMeta(meta) {
  latestBadgeMeta = { ...meta };
}

function getRoutineIcon(routineName = "") {
  if (routineName.includes("彈力帶")) return "🎗️";
  if (routineName.includes("站立") || routineName.includes("防跌") || routineName.includes("中等")) return "🧍";
  return "🪑";
}

function pickDailyQuote(streakDays, dateStr) {
  let hash = Number(streakDays) || 1;
  const s = String(dateStr || "");
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) % 997;
  return DAILY_QUOTES[Math.abs(hash) % DAILY_QUOTES.length];
}

function getMedalPalette(days, equippedBadgeId = "") {
  // 非特定天數的專屬榮譽稱號：配戴「新手報到」、「毅力之星」或「熱心鄰居」時，呈現專屬寶石金屬獎章！
  if (equippedBadgeId === "newbie" && (Number(days) || 1) < 3) {
    return {
      tierTitle: "翡翠新芽獎章",
      crestType: "diamond",
      stars: "★",
      bgTop: "#064E3B",
      bgMid: "#115E59",
      bgBottom: "#042F2E",
      rayColor: "rgba(167, 243, 208, 0.13)",
      glowColor: "rgba(52, 211, 153, 0.38)",
      frameOuter: "#10B981",
      frameInner: "rgba(167, 243, 208, 0.52)",
      ribbonMain: "#059669",
      ribbonDark: "#065F46",
      ribbonTrim: "#FDE047",
      metalLight: "#ECFDF5",
      metalMid: "#10B981",
      metalDark: "#065F46",
      faceTop: "#ECFDF5",
      faceBottom: "#A7F3D0",
      faceBorder: "#059669",
      numColor: "#064E3B",
      laurelLight: "#A7F3D0",
      laurelDark: "#10B981",
      sparkleColors: ["#D1FAE5", "#FDE047", "#FFFFFF", "#6EE7B7"],
      plaqueBg: "#F6FEF9",
      plaqueBorder: "#10B981",
      plaqueText: "#065F46",
      stampColor: "#DC2626"
    };
  }
  if (equippedBadgeId === "minutes30") {
    return {
      tierTitle: "紫晶毅力獎章",
      crestType: "star",
      stars: "✦ ✦ ✦",
      bgTop: "#241142",
      bgMid: "#3F1D6B",
      bgBottom: "#170A2B",
      rayColor: "rgba(216, 180, 254, 0.14)",
      glowColor: "rgba(192, 132, 252, 0.42)",
      frameOuter: "#A855F7",
      frameInner: "rgba(233, 213, 255, 0.55)",
      ribbonMain: "#7C3AED",
      ribbonDark: "#5B21B6",
      ribbonTrim: "#FDE047",
      metalLight: "#F5F3FF",
      metalMid: "#A855F7",
      metalDark: "#581C87",
      faceTop: "#FAF5FF",
      faceBottom: "#E9D5FF",
      faceBorder: "#7E22CE",
      numColor: "#4C1D95",
      laurelLight: "#E9D5FF",
      laurelDark: "#A855F7",
      sparkleColors: ["#F3E8FF", "#FDE047", "#FFFFFF", "#C084FC"],
      plaqueBg: "#FDFBFF",
      plaqueBorder: "#A855F7",
      plaqueText: "#5B21B6",
      stampColor: "#DC2626"
    };
  }
  if (equippedBadgeId === "kind5") {
    return {
      tierTitle: "紅寶愛心獎章",
      crestType: "heart",
      stars: "♥ ♥ ♥",
      bgTop: "#4C0519",
      bgMid: "#881337",
      bgBottom: "#310412",
      rayColor: "rgba(253, 164, 175, 0.14)",
      glowColor: "rgba(251, 113, 133, 0.42)",
      frameOuter: "#F43F5E",
      frameInner: "rgba(254, 205, 211, 0.55)",
      ribbonMain: "#E11D48",
      ribbonDark: "#9F1239",
      ribbonTrim: "#FDE047",
      metalLight: "#FFF1F2",
      metalMid: "#FB7185",
      metalDark: "#9F1239",
      faceTop: "#FFF1F2",
      faceBottom: "#FECDD3",
      faceBorder: "#BE123C",
      numColor: "#881337",
      laurelLight: "#FECDD3",
      laurelDark: "#F43F5E",
      sparkleColors: ["#FFE4E6", "#FDE047", "#FFFFFF", "#FDA4AF"],
      plaqueBg: "#FFF9FA",
      plaqueBorder: "#F43F5E",
      plaqueText: "#9F1239",
      stampColor: "#DC2626"
    };
  }

  const n = Number(days) || 1;
  if (n >= 7) {
    // 榮耀金牌：深酒紅絨布背景 ＋ 24K 黃金獎牌 ＋ 金色光芒
    return {
      tierTitle: "榮耀金牌",
      crestType: "crown",
      stars: "★★★",
      bgTop: "#4A0E17",
      bgMid: "#7A1624",
      bgBottom: "#350810",
      rayColor: "rgba(253, 224, 71, 0.13)",
      glowColor: "rgba(251, 191, 36, 0.42)",
      frameOuter: "#F59E0B",
      frameInner: "rgba(253, 224, 71, 0.55)",
      ribbonMain: "#DC2626",
      ribbonDark: "#991B1B",
      ribbonTrim: "#FDE047",
      metalLight: "#FEF9C3",
      metalMid: "#F59E0B",
      metalDark: "#92400E",
      faceTop: "#FFFBEB",
      faceBottom: "#FDE68A",
      faceBorder: "#B45309",
      numColor: "#78350F",
      laurelLight: "#FDE047",
      laurelDark: "#D97706",
      sparkleColors: ["#FEF08A", "#FBBF24", "#FFFFFF", "#FCA5A5"],
      plaqueBg: "#FFFDF7",
      plaqueBorder: "#F59E0B",
      plaqueText: "#78350F",
      stampColor: "#DC2626"
    };
  }
  if (n >= 3) {
    // 恆心銀牌：皇家深藍絨布背景 ＋ 亮銀白金獎牌 ＋ 銀白光芒
    return {
      tierTitle: "恆心銀牌",
      crestType: "diamond",
      stars: "★★",
      bgTop: "#0F2244",
      bgMid: "#1B3B6F",
      bgBottom: "#0B1933",
      rayColor: "rgba(226, 232, 240, 0.12)",
      glowColor: "rgba(186, 230, 253, 0.36)",
      frameOuter: "#CBD5E1",
      frameInner: "rgba(226, 232, 240, 0.5)",
      ribbonMain: "#2563EB",
      ribbonDark: "#1E3A8A",
      ribbonTrim: "#E2E8F0",
      metalLight: "#FFFFFF",
      metalMid: "#CBD5E1",
      metalDark: "#475569",
      faceTop: "#FFFFFF",
      faceBottom: "#E2E8F0",
      faceBorder: "#64748B",
      numColor: "#0F172A",
      laurelLight: "#F1F5F9",
      laurelDark: "#94A3B8",
      sparkleColors: ["#FFFFFF", "#BAE6FD", "#E2E8F0", "#FDE68A"],
      plaqueBg: "#F8FAFC",
      plaqueBorder: "#94A3B8",
      plaqueText: "#1E3A8A",
      stampColor: "#DC2626"
    };
  }
  // 活力銅牌：深可可暖棕絨布背景 ＋ 亮銅獎牌 ＋ 暖銅光芒
  return {
    tierTitle: "活力銅牌",
    crestType: "star",
    stars: "★",
    bgTop: "#3B1E12",
    bgMid: "#5C311E",
    bgBottom: "#29140B",
    rayColor: "rgba(253, 186, 116, 0.13)",
    glowColor: "rgba(251, 146, 60, 0.34)",
    frameOuter: "#EA580C",
    frameInner: "rgba(253, 186, 116, 0.5)",
    ribbonMain: "#0F766E",
    ribbonDark: "#115E59",
    ribbonTrim: "#FDBA74",
    metalLight: "#FFEDD5",
    metalMid: "#EA580C",
    metalDark: "#7C2D12",
    faceTop: "#FFF7ED",
    faceBottom: "#FED7AA",
    faceBorder: "#C2410C",
    numColor: "#7C2D12",
    laurelLight: "#FDBA74",
    laurelDark: "#C2410C",
    sparkleColors: ["#FED7AA", "#FDBA74", "#FFFFFF", "#FDE047"],
    plaqueBg: "#FFFBF5",
    plaqueBorder: "#EA580C",
    plaqueText: "#9A3412",
    stampColor: "#DC2626"
  };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
}

function drawRoundedPill(ctx, x, y, w, h, r, fill, stroke) {
  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function drawSunburst(ctx, cx, cy, maxR, rayCount, color) {
  ctx.save();
  ctx.fillStyle = color;
  const step = (Math.PI * 2) / rayCount;
  for (let i = 0; i < rayCount; i++) {
    const a1 = i * step;
    const a2 = a1 + step * 0.42;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, maxR, a1, a2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawFourPointStar(ctx, x, y, r, color, alpha = 0.9) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.32;
    const ang = (i * Math.PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawLaurelSide(ctx, cx, cy, radius, side, pal) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(side, 1);

  const grad = ctx.createLinearGradient(0, -radius, 0, radius);
  grad.addColorStop(0, pal.laurelLight);
  grad.addColorStop(1, pal.laurelDark);

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0.68 * Math.PI, 1.28 * Math.PI);
  ctx.strokeStyle = grad;
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.stroke();

  const leafAngles = [0.76 * Math.PI, 0.88 * Math.PI, 1.0 * Math.PI, 1.12 * Math.PI, 1.24 * Math.PI];
  ctx.fillStyle = grad;
  leafAngles.forEach((ang, idx) => {
    const lx = Math.cos(ang) * radius;
    const ly = Math.sin(ang) * radius;
    const size = 10.5 - idx * 0.55;

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang + 0.58);
    ctx.beginPath();
    ctx.ellipse(size * 0.72, 0, size, size * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang - 0.58);
    ctx.beginPath();
    ctx.ellipse(-size * 0.7, 0, size * 0.9, size * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  ctx.restore();
}

function drawRibbonTails(ctx, cx, cy, pal) {
  ctx.save();
  // 左側絲絨緞帶
  ctx.beginPath();
  ctx.moveTo(cx - 46, cy + 44);
  ctx.lineTo(cx - 72, cy + 104);
  ctx.lineTo(cx - 44, cy + 92);
  ctx.lineTo(cx - 24, cy + 112);
  ctx.lineTo(cx - 8, cy + 58);
  ctx.closePath();
  ctx.fillStyle = pal.ribbonDark;
  ctx.fill();
  ctx.strokeStyle = pal.ribbonTrim;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // 右側絲絨緞帶
  ctx.beginPath();
  ctx.moveTo(cx + 46, cy + 44);
  ctx.lineTo(cx + 72, cy + 104);
  ctx.lineTo(cx + 44, cy + 92);
  ctx.lineTo(cx + 24, cy + 112);
  ctx.lineTo(cx + 8, cy + 58);
  ctx.closePath();
  ctx.fillStyle = pal.ribbonMain;
  ctx.fill();
  ctx.strokeStyle = pal.ribbonTrim;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();
}

function drawTopCrest(ctx, cx, cy, pal) {
  ctx.save();
  ctx.translate(cx, cy);
  const g = ctx.createLinearGradient(-18, -14, 18, 10);
  g.addColorStop(0, pal.metalLight);
  g.addColorStop(0.5, pal.metalMid);
  g.addColorStop(1, pal.metalDark);
  ctx.fillStyle = g;
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 1.8;

  if (pal.crestType === "crown") {
    ctx.beginPath();
    ctx.moveTo(-17, 6);
    ctx.lineTo(-20, -9);
    ctx.lineTo(-8, -1);
    ctx.lineTo(0, -14);
    ctx.lineTo(8, -1);
    ctx.lineTo(20, -9);
    ctx.lineTo(17, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (pal.crestType === "diamond") {
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(14, -1);
    ctx.lineTo(0, 10);
    ctx.lineTo(-14, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (pal.crestType === "heart") {
    ctx.beginPath();
    ctx.moveTo(0, 9);
    ctx.bezierCurveTo(-18, -2, -16, -15, -6, -13);
    ctx.bezierCurveTo(-2, -12, 0, -8, 0, -6);
    ctx.bezierCurveTo(0, -8, 2, -12, 6, -13);
    ctx.bezierCurveTo(16, -15, 18, -2, 0, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // 5角立體星徽（Lv.1 活力銅牌與紫晶毅力章）
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 15 : 6.5;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r - 2);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r - 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawWaxSealStamp(ctx, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.22);

  // 白色半透明底圓讓紅印章在深色絨布上也清晰顯眼
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 3]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.textAlign = "center";
  ctx.font = "900 15px sans-serif";
  ctx.fillText("今日完賽", 0, -10);
  ctx.font = "900 22px sans-serif";
  ctx.fillText("✓", 0, 13);
  ctx.font = "bold 12px sans-serif";
  ctx.fillText("健康滿分", 0, 29);
  ctx.restore();
}

export function drawAchievementBadge(meta = latestBadgeMeta) {
  const profile = getProfile();
  if (!profile) return;
  latestBadgeMeta = { ...meta };

  const { streakDays, routineName, dateStr } = latestBadgeMeta;
  const canvas = document.getElementById("badgeCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  const badge = getEquippedBadge(profile);
  const pal = getMedalPalette(streakDays, badge.id);
  const tier = getCardTierTheme(streakDays);

  // 1. 深色奢華絨布漸層底色（凸顯銅／銀／金獎牌光澤）
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, pal.bgTop);
  bgGrad.addColorStop(0.55, pal.bgMid);
  bgGrad.addColorStop(1, pal.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // 2. 放射狀慶祝光芒 + 獎牌背光光暈
  const cx = W / 2;
  const cy = 222;
  drawSunburst(ctx, cx, cy, 430, 18, pal.rayColor);

  const glow = ctx.createRadialGradient(cx, cy, 18, cx, cy, 165);
  glow.addColorStop(0, pal.glowColor);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // 3. 閃耀星芒點綴
  const sparkles = [
    [68, 92, 10], [116, 146, 6], [568, 96, 11], [520, 144, 6],
    [84, 268, 8], [136, 306, 5], [546, 206, 7], [462, 116, 5], [174, 114, 5]
  ];
  sparkles.forEach(([sx, sy, sr], idx) => {
    drawFourPointStar(ctx, sx, sy, sr, pal.sparkleColors[idx % pal.sparkleColors.length], 0.85);
  });

  // 4. 金屬外框 + 內細金框
  drawRoundedRect(ctx, 12, 12, W - 24, H - 24, 18);
  ctx.strokeStyle = pal.frameOuter;
  ctx.lineWidth = 6;
  ctx.stroke();

  drawRoundedRect(ctx, 22, 22, W - 44, H - 44, 12);
  ctx.strokeStyle = pal.frameInner;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // 5. 頂部榮譽標題＋姓名列
  ctx.textAlign = "center";
  ctx.fillStyle = pal.metalLight;
  ctx.font = "900 18px sans-serif";
  ctx.fillText(`★  數位社會處方｜健康運動榮譽獎章  ★`, W / 2, 50);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "900 26px sans-serif";
  ctx.fillText(`${profile.name} #${profile.publicTag}`, W / 2, 86);

  const pills = [];
  if (profile.nickname) {
    pills.push({ text: profile.nickname, bg: "rgba(255,255,255,0.16)", stroke: pal.frameInner, color: "#FFFFFF" });
  }
  pills.push({ text: badge.label, bg: "rgba(255,255,255,0.95)", stroke: pal.frameOuter, color: "#0F172A" });
  pills.push({ text: `🏆 ${pal.tierTitle}`, bg: pal.metalLight, stroke: pal.frameOuter, color: pal.numColor });

  ctx.font = "bold 15px sans-serif";
  const widths = pills.map((p) => ctx.measureText(p.text).width + 22);
  const gap = 8;
  const totalW = widths.reduce((a, b) => a + b, 0) + gap * (pills.length - 1);
  let cursorX = (W - totalW) / 2;

  pills.forEach((p, idx) => {
    drawRoundedPill(ctx, cursorX, 96, widths[idx], 28, 14, p.bg, p.stroke);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, cursorX + widths[idx] / 2, 115);
    cursorX += widths[idx] + gap;
  });

  // 6. 中央核心：絲絨緞帶 ＋ 金屬桂冠葉 ＋ 立體金屬獎牌 ＋ 頂冠
  drawRibbonTails(ctx, cx, cy, pal);
  drawLaurelSide(ctx, cx, cy, 98, 1, pal);
  drawLaurelSide(ctx, cx, cy, 98, -1, pal);

  // 獎牌立體投影
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 8;

  // 金屬外環漸層
  const ringGrad = ctx.createLinearGradient(cx - 76, cy - 76, cx + 76, cy + 76);
  ringGrad.addColorStop(0, pal.metalLight);
  ringGrad.addColorStop(0.38, pal.metalMid);
  ringGrad.addColorStop(0.75, pal.metalDark);
  ringGrad.addColorStop(1, pal.metalLight);
  ctx.beginPath();
  ctx.arc(cx, cy, 76, 0, Math.PI * 2);
  ctx.fillStyle = ringGrad;
  ctx.fill();
  ctx.restore();

  // 金屬牌面漸層
  const faceGrad = ctx.createLinearGradient(cx - 60, cy - 60, cx + 60, cy + 60);
  faceGrad.addColorStop(0, pal.faceTop);
  faceGrad.addColorStop(1, pal.faceBottom);
  ctx.beginPath();
  ctx.arc(cx, cy, 63, 0, Math.PI * 2);
  ctx.fillStyle = faceGrad;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = pal.faceBorder;
  ctx.stroke();

  // 斜向金屬高光反光帶（讓獎牌真正有金屬光澤！）
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 61, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-0.55);
  ctx.fillStyle = "rgba(255, 255, 255, 0.36)";
  ctx.fillRect(-80, -34, 160, 20);
  ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
  ctx.fillRect(-80, -8, 160, 8);
  ctx.restore();

  // 內圈浮雕虛線環
  ctx.beginPath();
  ctx.arc(cx, cy, 55, 0, Math.PI * 2);
  ctx.strokeStyle = pal.faceBorder;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // 獎牌頂端專屬立體徽冠（每一等級與特殊稱號皆有專屬金屬徽冠！）
  drawTopCrest(ctx, cx, cy - 77, pal);

  // 獎牌內文字
  ctx.fillStyle = pal.faceBorder;
  ctx.font = "900 18px sans-serif";
  ctx.fillText(pal.stars, cx, cy - 28);

  ctx.fillStyle = pal.numColor;
  ctx.font = "900 48px sans-serif";
  ctx.fillText(`${streakDays} 天`, cx, cy + 18);

  ctx.fillStyle = pal.numColor;
  ctx.font = "bold 14px sans-serif";
  ctx.fillText("連續運動達成", cx, cy + 40);

  // 7. 右側斜蓋「今日完賽 ✓」郵戳印章
  drawWaxSealStamp(ctx, W - 96, 266, pal.stampColor);

  // 8. 底部高對比象牙白榮譽銘牌（確保長輩閱讀超大字清晰不費力）
  drawRoundedRect(ctx, 36, 342, W - 72, 108, 14);
  ctx.fillStyle = pal.plaqueBg;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = pal.plaqueBorder;
  ctx.stroke();

  const modeIcon = getRoutineIcon(routineName);
  const totalMin = Number(profile.totalMinutes) || 0;

  ctx.fillStyle = "#0F172A";
  ctx.font = "900 22px sans-serif";
  ctx.fillText(`${modeIcon} ${routineName || "每日健康運動"}`, W / 2, 376);

  ctx.fillStyle = "#334155";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText(`📅 ${dateStr}  ｜  ⏱️ 累計運動 ${totalMin} 分鐘  ｜  ${tier.label}`, W / 2, 405);

  const quote = `「${pickDailyQuote(streakDays, dateStr)}」`;
  ctx.fillStyle = pal.plaqueText;
  ctx.font = "900 17px sans-serif";
  ctx.fillText(quote, W / 2, 434);

  latestBadgeDataUrl = canvas.toDataURL("image/jpeg", 0.9);
  const previewImg = document.getElementById("badgePreviewImg");
  if (previewImg) previewImg.src = latestBadgeDataUrl;
}

/* =========================================
   完賽慶祝煙火動畫（約 3 秒，柔和喜慶不刺眼）
   ========================================= */
let fireworksRafId = null;

export function launchCelebrationFireworks(durationMs = 3000) {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = document.getElementById("fireworksCanvas");
  if (!canvas) return;

  if (fireworksRafId) {
    cancelAnimationFrame(fireworksRafId);
    fireworksRafId = null;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  canvas.width = Math.floor(vw * dpr);
  canvas.height = Math.floor(vh * dpr);
  canvas.style.width = `${vw}px`;
  canvas.style.height = `${vh}px`;
  canvas.classList.remove("hidden");

  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const colors = ["#F59E0B", "#EF4444", "#10B981", "#3B82F6", "#EC4899", "#F97316", "#FACC15"];
  const particles = [];

  function spawnBurst(x, y) {
    const baseColor = colors[Math.floor(Math.random() * colors.length)];
    const accentColor = colors[Math.floor(Math.random() * colors.length)];
    const count = 34;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.16;
      const speed = 2.2 + Math.random() * 4.4;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.6,
        radius: 2.6 + Math.random() * 2.6,
        color: i % 3 === 0 ? accentColor : baseColor,
        alpha: 1,
        decay: 0.014 + Math.random() * 0.01
      });
    }
  }

  const burstSchedule = [
    { delay: 0, x: vw * 0.28, y: vh * 0.24 },
    { delay: 220, x: vw * 0.72, y: vh * 0.22 },
    { delay: 560, x: vw * 0.5, y: vh * 0.18 },
    { delay: 920, x: vw * 0.24, y: vh * 0.34 },
    { delay: 1220, x: vw * 0.76, y: vh * 0.32 },
    { delay: 1580, x: vw * 0.5, y: vh * 0.26 }
  ];

  const startTime = performance.now();
  let nextBurstIdx = 0;

  function step(now) {
    const elapsed = now - startTime;
    ctx.clearRect(0, 0, vw, vh);

    while (nextBurstIdx < burstSchedule.length && elapsed >= burstSchedule[nextBurstIdx].delay) {
      const b = burstSchedule[nextBurstIdx++];
      spawnBurst(b.x, b.y);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.985;
      p.vy = p.vy * 0.985 + 0.065;
      p.alpha -= p.decay;

      if (p.alpha <= 0.02) {
        particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.restore();
    }

    if (elapsed < durationMs + 700 && (particles.length > 0 || nextBurstIdx < burstSchedule.length)) {
      fireworksRafId = requestAnimationFrame(step);
    } else {
      ctx.clearRect(0, 0, vw, vh);
      canvas.classList.add("hidden");
      fireworksRafId = null;
    }
  }

  fireworksRafId = requestAnimationFrame(step);
}

export async function shareBadge() {
  vibrateTap();
  const profile = getProfile();
  if (!profile) return;
  const canvas = document.getElementById("badgeCanvas");
  const fileName = `健康成就徽章_${profile.name}_連續${latestBadgeMeta.streakDays}天.png`;
  const shareText = `我是${profile.name}，今天在「健康動一動」完成了「${latestBadgeMeta.routineName}」，達成連續運動 ${latestBadgeMeta.streakDays} 天！`;

  // 同步預先檢查瀏覽器是否支援直接分享檔案；避免先 await toBlob 後再呼叫 window.open 遭彈出視窗封鎖
  let canShareFile = false;
  if (navigator.share && navigator.canShare && canvas && canvas.toBlob) {
    try {
      const probeFile = new File(["0"], fileName, { type: "image/png" });
      canShareFile = navigator.canShare({ files: [probeFile] });
    } catch (e) {
      canShareFile = false;
    }
  }

  if (canShareFile) {
    try {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      if (blob) {
        const file = new File([blob], fileName, { type: "image/png" });
        await navigator.share({
          title: "健康動一動｜榮譽運動獎章",
          text: shareText,
          files: [file]
        });
        return;
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
  }

  // 電腦版瀏覽器同步觸發下載獎章圖片並開啟 LINE 官方分享視窗（不觸發瀏覽器彈窗封鎖）
  downloadBadge();
  const pageUrl = location.href.startsWith("http") ? location.href.split("?")[0] : "https://geroge941105.github.io/the-elderly-exercise-web/";
  const lineShareUrl = `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(pageUrl)}&text=${encodeURIComponent(shareText)}`;
  window.open(lineShareUrl, "line_share_popup", "width=560,height=640,menubar=no,toolbar=no,resizable=yes,scrollbars=yes");
}

export function downloadBadge() {
  vibrateTap();
  const profile = getProfile();
  if (!latestBadgeDataUrl || !profile) return;
  const link = document.createElement("a");
  link.download = `健康成就徽章_${profile.name}_連續${latestBadgeMeta.streakDays}天.jpg`;
  link.href = latestBadgeDataUrl;
  link.click();
}
