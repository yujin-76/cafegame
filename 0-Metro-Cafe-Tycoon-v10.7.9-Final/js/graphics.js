// Cafe scene rendering only. Game state is supplied by game.js through getters.
import { getFurnitureById, getFurnitureSeatAnchors, ROOM_WALLPAPER_PRESETS, ROOM_FLOOR_PRESETS } from "./furniture.js";
import { drawLocationWindowScenery, getCafeWindowStreetLayers } from "./scenery.js";

export function drawRoomDecor(ctx, state, width, height, catalog, onlyId = null) {
  const active = state && state.activeRoom;
  const placedIds = state && state.roomDecor && Array.isArray(state.roomDecor[active]) ? state.roomDecor[active] : [];
  const items = placedIds
    .filter(id => !onlyId || id === onlyId)
    .map(id => catalog.find(item => item.id === id))
    .filter(Boolean);
  items.forEach(item => {
    const x = width * Number(item.position || 0.5);
    const y = height * (Number(item.floorPosition) || 0.76);
    const scale = Math.max(0.7, Math.min(1.25, width / 760)) * (Number(item.scale) || 1);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.28, 1.28);
    ctx.translate(-x, -y);
    ctx.fillStyle = "rgba(12, 10, 9, 0.72)";
    ctx.beginPath();
    ctx.ellipse(x, y + 23 * scale, 38 * scale, 8 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    const block = (dx, dy, dw, dh, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x + dx * scale), Math.round(y + dy * scale), Math.round(dw * scale), Math.round(dh * scale));
    };
    const style = item.renderStyle;
    if (style === "pixel_seminar_table") {
      block(-31, -15, 62, 6, "#4b2615");
      block(-29, -18, 58, 5, "#b87942");
      block(-26, -17, 52, 2, "#d99a58");
      block(-25, -9, 5, 23, "#63361d");
      block(20, -9, 5, 23, "#63361d");
      block(-39, -7, 9, 8, "#8c5734");
      block(30, -7, 9, 8, "#8c5734");
      block(-38, 1, 7, 5, "#b87942");
      block(31, 1, 7, 5, "#b87942");
    } else if (style === "pixel_photozone") {
      block(-25, -44, 50, 37, "#5b3458");
      block(-21, -40, 42, 29, "#8a597e");
      block(-18, -36, 36, 2, "#f3c8d6");
      block(-18, -10, 36, 2, "#f3c8d6");
      [[-18, -34], [0, -36], [17, -34], [-20, -20], [20, -20]].forEach(([dx, dy], i) =>
        block(dx, dy, 4, 4, i % 2 ? "#f8d873" : "#f7a9ce"));
      block(-31, -6, 5, 28, "#432a24");
      block(26, -6, 5, 28, "#432a24");
    } else if (style === "pixel_handdrip_station") {
      block(-20, -29, 40, 27, "#473329");
      block(-17, -26, 34, 20, "#b7a389");
      block(-12, -38, 24, 10, "#33251e");
      block(-5, -35, 10, 5, "#d7b26a");
      block(12, -22, 7, 4, "#6a4930");
      block(14, -18, 3, 10, "#6a4930");
      block(-5, -2, 14, 8, "#e6d5bd");
      block(-4, 6, 12, 4, "#9a6741");
    } else if (style === "pixel_plants_rug") {
      block(-33, 5, 66, 14, "#75513c");
      block(-27, 8, 54, 2, "#b87942");
      block(-8, -15, 16, 15, "#9c5733");
      block(-6, -21, 12, 7, "#b76c3d");
      block(-5, -43, 9, 21, "#32734b");
      block(-17, -35, 12, 10, "#438857");
      block(6, -34, 13, 10, "#438857");
      block(-12, -49, 11, 9, "#529961");
      block(1, -48, 12, 9, "#529961");
    } else if (style === "pixel_packing_table") {
      block(-34, -17, 68, 7, "#684024");
      block(-31, -20, 62, 4, "#c28b4d");
      block(-29, -13, 5, 31, "#59636a");
      block(24, -13, 5, 31, "#59636a");
      block(-21, -28, 14, 11, "#b88a52");
      block(-19, -26, 10, 7, "#d6ad70");
      block(4, -27, 18, 10, "#8e6846");
      block(7, -24, 12, 4, "#e9d8bd");
      block(29, -12, 7, 27, "#654024");
      block(30, -15, 30, 6, "#c28b4d");
    } else if (style === "pixel_cold_shelf") {
      block(-28, -44, 5, 62, "#45535b");
      block(23, -44, 5, 62, "#45535b");
      [-39, -20, -1, 17].forEach((dy, i) => {
        block(-28, dy, 56, 4, i % 2 ? "#b9c9cc" : "#7f9699");
        block(-18, dy - 9, 9, 9, "#89aeb2");
        block(-2, dy - 10, 8, 10, "#d4c29b");
        block(12, dy - 8, 7, 8, "#a9bf83");
      });
    } else if (style === "pixel_roaster") {
      block(-25, -31, 50, 36, "#65422c");
      block(-21, -27, 42, 27, "#a66b3c");
      block(-14, -21, 28, 17, "#3b2b23");
      block(-9, -17, 18, 11, "#d18436");
      block(-6, -39, 12, 8, "#544236");
      block(19, -24, 6, 7, "#d6a64f");
      block(-29, 5, 58, 4, "#39271e");
    } else if (style === "pixel_menu_board") {
      block(-20, -35, 40, 4, "#4b3022");
      block(-17, -31, 34, 23, "#f4e3bf");
      block(-14, -27, 28, 3, "#392316");
      block(-13, -19, 26, 2, "#7c4a28");
      block(-4, -8, 3, 25, "#5b3925");
      block(1, -8, 3, 25, "#5b3925");
      block(-11, 16, 22, 4, "#392316");
    } else if (style === "pixel_mirror_neon") {
      block(-24, -48, 48, 45, "#54372e");
      block(-20, -44, 40, 37, "#d9d4c7");
      block(-15, -39, 30, 27, "#8fc7c5");
      block(-18, -52, 36, 8, "#3b2530");
      block(-14, -50, 28, 2, "#f472b6");
      block(-25, -5, 50, 4, "#482d20");
    } else if (style === "pixel_waiting_bench") {
      block(-35, -16, 70, 7, "#482a18");
      block(-32, -20, 64, 6, "#b87942");
      block(-29, -13, 5, 17, "#5a3924");
      block(24, -13, 5, 17, "#5a3924");
      block(25, -35, 10, 20, "#9a5932");
      block(16, -43, 12, 12, "#34734a");
      block(30, -47, 13, 13, "#438857");
      block(23, -55, 11, 12, "#559961");
    } else if (style === "pixel_display_umbrella") {
      block(-31, -45, 50, 47, "#583720");
      block(-27, -41, 42, 37, "#c79a65");
      block(-24, -37, 36, 3, "#49301f");
      block(-22, -28, 7, 9, "#7b4a2d");
      block(-11, -30, 8, 11, "#8a5632");
      block(2, -29, 8, 10, "#603a28");
      block(25, -20, 18, 19, "#4c3021");
      block(28, -35, 12, 15, "#d6ad70");
    }
    ctx.fillStyle = "#fff7ed";
    ctx.font = `bold ${Math.max(8, Math.min(11, width * 0.014))}px sans-serif`;
    ctx.fillStyle = "#fff7ed";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(item.name, x, y + 33 * scale, Math.min(width * 0.31, 220));
    ctx.restore();
  });
}

export function createCafeRenderer({ canvas, getState, getScenicMode, getCustomers }) {
  const ctx = canvas.getContext("2d");
  let scenicZoom = 1.0;
  const CAFE_CHARACTER_SIZE = 72;
  const CAFE_CHARACTER_SCALE = 1.28;

  function drawSafely(label, drawItem) {
    try {
      drawItem();
    } catch (err) {
      console.error(`Cafe render failed for ${label}:`, err);
    }
  }

  function getInteriorLightIntensity(state = getState()) {
    const rawMinute = Number(state?.minuteOfDay);
    const minute = Number.isFinite(rawMinute) ? ((rawMinute % 1440) + 1440) % 1440 : 480;
    let timeIntensity = 0;
    if (minute >= 990 && minute < 1080) timeIntensity = (minute - 990) / 90;
    else if (minute >= 1080 || minute < 390) timeIntensity = 1;
    const weatherIntensity = ["rain", "cloudy", "snow"].includes(state?.weather) ? 0.14 : 0;
    return Math.max(timeIntensity, weatherIntensity);
  }

  function getCafeSkyColors(state) {
    const hourF = (((Number(state.minuteOfDay) || 0) % 1440) + 1440) % 1440 / 60;
    const isNight = hourF >= 19.5 || hourF < 5.5;
    const isSunset = hourF >= 16.2 && hourF < 19.8;
    const skyKeys = [
      { h: 0.0, top: "#040711", mid: "#0b132b", bot: "#1c2541" },
      { h: 2.0, top: "#050914", mid: "#0b132b", bot: "#1c2541" },
      { h: 3.8, top: "#0a1021", mid: "#111b36", bot: "#26324f" },
      { h: 5.5, top: "#1c2541", mid: "#3b2b55", bot: "#b45375" },
      { h: 6.2, top: "#312e81", mid: "#be185d", bot: "#fda4af" },
      { h: 8.0, top: "#0369a1", mid: "#38bdf8", bot: "#e0f2fe" },
      { h: 15.8, top: "#0369a1", mid: "#38bdf8", bot: "#e0f2fe" },
      { h: 17.5, top: "#1d4ed8", mid: "#f97316", bot: "#fde047" },
      { h: 18.9, top: "#3b0764", mid: "#c2410c", bot: "#fb923c" },
      { h: 20.0, top: "#070b14", mid: "#0f172a", bot: "#1e293b" },
      { h: 24.0, top: "#070b14", mid: "#0f172a", bot: "#1e293b" }
    ];
    let start = skyKeys[0], end = skyKeys[skyKeys.length - 1];
    for (let index = 0; index < skyKeys.length - 1; index++) {
      if (hourF >= skyKeys[index].h && hourF <= skyKeys[index + 1].h) {
        start = skyKeys[index];
        end = skyKeys[index + 1];
        break;
      }
    }
    const t = end.h > start.h ? (hourF - start.h) / (end.h - start.h) : 0;
    const lerp = (a, b) => {
      const from = parseInt(a.slice(1), 16), to = parseInt(b.slice(1), 16);
      return `rgb(${Math.round(((from >> 16) & 255) * (1 - t) + ((to >> 16) & 255) * t)}, ${Math.round(((from >> 8) & 255) * (1 - t) + ((to >> 8) & 255) * t)}, ${Math.round((from & 255) * (1 - t) + (to & 255) * t)})`;
    };
    let skyTop = lerp(start.top, end.top);
    let skyMid = lerp(start.mid, end.mid);
    let skyBot = lerp(start.bot, end.bot);
    if (state.weather === "rain") {
      skyTop = isNight ? "#070b14" : "#1e293b";
      skyMid = isNight ? "#172033" : "#334155";
      skyBot = isNight ? "#283548" : "#64748b";
    } else if (state.weather === "cloudy") {
      skyTop = isNight ? "#0b1120" : "#475569";
      skyMid = isNight ? "#1e293b" : "#94a3b8";
      skyBot = isNight ? "#334155" : "#cbd5e1";
    }
    return { hourF, isNight, isSunset, skyTop, skyMid, skyBot };
  }

  // ==================== 픽셀 아트 스프라이트 에셋 로더 (하이브리드 그래픽) ====================
  const SPRITE_FILES = {
    espresso_counter: "assets/sprites/espresso_counter.png",
    barista: "assets/sprites/barista.png",
    cust_0: "assets/sprites/cust_0.png",
    cust_1: "assets/sprites/cust_1.png",
    cust_2: "assets/sprites/cust_2.png",
    cust_3: "assets/sprites/cust_3.png"
  };

  const sprites = {};
  Object.entries(SPRITE_FILES).forEach(([key, src]) => {
    const img = new Image();
    img.src = src;
    sprites[key] = img;
  });

  function isSpriteReady(key) {
    const img = sprites[key];
    return Boolean(img && img.complete && img.naturalWidth > 0);
  }

  function drawSpriteCentered(ctx, key, cx, cy, targetWidth, bobY = 0) {
    if (!isSpriteReady(key)) return false;
    const img = sprites[key];
    const ratio = img.naturalHeight / img.naturalWidth;
    const drawW = targetWidth;
    const drawH = targetWidth * ratio;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, Math.round(cx - drawW * 0.5), Math.round(cy - drawH * 0.72 + bobY), Math.round(drawW), Math.round(drawH));
    ctx.restore();
    return true;
  }

  function drawDessertShowcase(ctx, cx, cy, barW, sceneState) {
    const desserts = (sceneState?.menus || [])
      .filter(menu => menu && menu.category === "dessert" && menu.unlocked !== false)
      .slice(0, 3);
    if (!desserts.length) return;

    const scale = barW / 160;
    const spriteX = cx - barW * 0.5;
    const spriteY = cy + 12 - barW * 0.5 * 0.72;
    const slots = [111, 128, 145];
    ctx.save();
    ctx.translate(spriteX, spriteY);
    ctx.scale(scale, scale);
    desserts.forEach((menu, index) => {
      const x = slots[index];
      const isChocolate = /초코|초콜릿|브라우니|카카오/.test(menu.name || "");
      const isFruit = /딸기|베리|과일/.test(menu.name || "");
      const isPastry = /크루아상|크로와상|페이스트리|마들렌|쿠키/.test(menu.name || "");
      const isCustard = /푸딩|커스터드|티라미수/.test(menu.name || "") || menu.icon === "🍮";
      const bodyColor = isChocolate ? "#6b351f" : isFruit ? "#f4728c" : isCustard ? "#f5bd52" : isPastry ? "#d9913b" : "#f2d3a0";
      const accentColor = isFruit ? "#ef4444" : isChocolate ? "#422313" : "#fff0ce";

      ctx.fillStyle = "rgba(255,255,255,0.82)";
      ctx.beginPath();
      ctx.ellipse(x, 31, 7, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = bodyColor;
      if (isCustard) {
        ctx.beginPath();
        ctx.moveTo(x - 4.5, 28);
        ctx.lineTo(x - 3.2, 21);
        ctx.quadraticCurveTo(x, 17, x + 3.2, 21);
        ctx.lineTo(x + 4.5, 28);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#b96b27";
        ctx.fillRect(x - 3.5, 20, 7, 1.5);
      } else if (isPastry) {
        ctx.beginPath();
        ctx.moveTo(x - 5, 28);
        ctx.quadraticCurveTo(x - 6, 19, x, 20);
        ctx.quadraticCurveTo(x + 6, 19, x + 5, 28);
        ctx.quadraticCurveTo(x, 26, x - 5, 28);
        ctx.fill();
        ctx.strokeStyle = "#f4c56b";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - 2, 22);
        ctx.lineTo(x - 1, 26);
        ctx.moveTo(x + 2, 22);
        ctx.lineTo(x + 1, 26);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(x - 5, 28);
        ctx.lineTo(x - 4, 22);
        ctx.lineTo(x, 18);
        ctx.lineTo(x + 4, 22);
        ctx.lineTo(x + 5, 28);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = accentColor;
        ctx.fillRect(x - 3.5, 23, 7, 1.2);
        if (isFruit) {
          ctx.fillStyle = "#b91c1c";
          ctx.beginPath();
          ctx.arc(x, 19.5, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
    ctx.restore();
  }

  function drawHybridBarCounter(ctx, w, h, winBot, sec) {
    const cx = w * 0.50;
    const cy = winBot + Math.max(24, h * 0.048);
    const barW = Math.min(290, Math.max(185, w * 0.31));
    const baristaBob = Math.sin(sec * 2.4) * 1.5;

    // Keep the barista on the shared character renderer and size used in every room.
    window.drawCafeRoomPixelCharacter(ctx, cx - barW * 0.22, cy + baristaBob, { isStaff: true }, sec, { staff: true, width: CAFE_CHARACTER_SIZE });

    // 카운터 바닥 그림자
    ctx.save();
    ctx.fillStyle = "rgba(10, 5, 2, 0.42)";
    ctx.beginPath();
    ctx.ellipse(cx, cy + 14, barW * 0.52, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 에스프레소 & 베이커리 쇼케이스 카운터 스프라이트
    drawSpriteCentered(ctx, "espresso_counter", cx, cy + 12, barW, 0);
    drawDessertShowcase(ctx, cx, cy, barW, getState());

    // 에스프레소 머신에서 피어오르는 은은한 스팀 김
    ctx.save();
    for (let s = 0; s < 3; s++) {
      const st = ((sec * 0.7 + s * 0.33) % 1);
      const sx = cx - barW * 0.23 + Math.sin(sec * 2 + s) * 3;
      const sy = cy - 32 - st * 16;
      ctx.fillStyle = `rgba(255, 251, 235, ${(0.35 * (1 - st)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.4 + st * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }


  // 날씨 입자 (비/눈)
  const particles = Array.from({ length: 55 }, () => ({
    x: Math.random(),
    y: Math.random() * 0.65,
    size: Math.random() * 3.5 + 2,
    speedY: Math.random() * 0.0022 + 0.0012,
    speedX: (Math.random() - 0.5) * 0.0005,
    phase: Math.random() * Math.PI * 2
  }));

  // 계절별 창밖 부유 입자 (봄 벚꽃잎, 여름 반짝이/나뭇잎, 가을 낙엽)
  const seasonalParticles = Array.from({ length: 24 }, () => ({
    x: Math.random(),
    y: Math.random() * 0.56,
    size: Math.random() * 4 + 3,
    speedY: Math.random() * 0.0007 + 0.0004,
    speedX: Math.random() * 0.0008 + 0.0003,
    rot: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.04,
    phase: Math.random() * Math.PI * 2
  }));

  // 떠다니는 먼지/조명 빛방울
  const warmDust = Array.from({ length: 28 }, () => ({
    x: Math.random(),
    y: Math.random() * 0.78,
    r: Math.random() * 1.8 + 0.7,
    phase: Math.random() * Math.PI * 2,
    speed: Math.random() * 0.0004 + 0.00015
  }));

  // 구름 객체
  const clouds = Array.from({ length: 4 }, (_, i) => ({
    x: i * 0.28 + 0.08,
    y: 0.16 + (i % 2) * 0.06,
    scale: 0.85 + (i % 3) * 0.25,
    speed: 0.000012 + (i % 2) * 0.000006
  }));

  function drawCloud(ctx, cx, cy, scale, isDark) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.fillStyle = isDark ? "rgba(148, 163, 184, 0.25)" : "rgba(255, 255, 255, 0.55)";
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.arc(20, -4, 26, 0, Math.PI * 2);
    ctx.arc(44, 0, 20, 0, Math.PI * 2);
    ctx.arc(22, 8, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawIllustratedCharacter(ctx, cx, cy, customer, phase, layer = "all") {
    const visitor = customer.visitor;
    const isWalking = customer.state === "entering" || customer.state === "leaving";
    const isSitting = customer.state === "sitting" || customer.state === "ordering";
    const isSipping = Boolean(customer.isSipping && customer.state === "sitting");
    const facingDir = customer.state === "leaving" ? -1 : 1;

    const walkCycle = phase * 9.5;
    const bobY = isWalking
      ? Math.abs(Math.sin(walkCycle)) * 4.5
      : (isSitting ? 6 + Math.sin(phase * 2.2) * 0.8 : Math.sin(phase * 2.8) * 1.4);

    // 손님 고유 외형 데이터 기반 렌더링 (20종: 일반 시민 12종 + VIP 단골 8종 각각의 헤어·의상·액세서리 완벽 반영)
    const hairStyle = visitor?.hairStyle || "short";
    const hairColor = visitor?.hairColor || "#1c1917";
    const skinColor = visitor?.skinColor || "#fed7aa";
    const topColor = visitor?.topColor || "#2563eb";
    const accessory = visitor?.accessory || "none";
    const isVip = Boolean(visitor && !visitor.isGeneral);
    const y = cy - bobY;
    const headTilt = isSipping ? -0.14 : (isWalking ? Math.sin(walkCycle) * 0.04 : Math.sin(phase * 1.8) * 0.025);

    ctx.save();

    if (layer !== "upper") {
      // 1. 부드러운 바닥 접지 그림자
      const shadowGrad = ctx.createRadialGradient(cx, cy + 28, 2, cx, cy + 28, isSitting ? 22 : 18);
      shadowGrad.addColorStop(0, "rgba(18, 9, 4, 0.48)");
      shadowGrad.addColorStop(1, "rgba(18, 9, 4, 0)");
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 28, isSitting ? 22 : 18, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. 다리 & 신발
      ctx.lineCap = "round";
      if (isSitting) {
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = customer.seatType === "cushion" ? 5 : 6;
        ctx.beginPath();
        if (customer.seatType === "cushion") {
          ctx.moveTo(cx - 4, y + 12);
          ctx.lineTo(cx - 10, y + 19);
          ctx.lineTo(cx + 5, y + 20);
          ctx.moveTo(cx + 4, y + 12);
          ctx.lineTo(cx + 10, y + 19);
          ctx.lineTo(cx - 5, y + 20);
        } else if (customer.seatType === "stool") {
          ctx.moveTo(cx - 4, y + 12);
          ctx.lineTo(cx - 5, y + 27);
          ctx.moveTo(cx + 4, y + 12);
          ctx.lineTo(cx + 5, y + 27);
        } else {
          ctx.moveTo(cx - 4, y + 12);
          ctx.lineTo(cx + 5, y + 17);
          ctx.lineTo(cx + 4, y + 26);
          ctx.moveTo(cx + 4, y + 12);
          ctx.lineTo(cx + 12, y + 17);
          ctx.lineTo(cx + 11, y + 26);
        }
        ctx.stroke();

        ctx.fillStyle = "#451a03";
        ctx.beginPath();
        if (customer.seatType === "cushion") {
          ctx.ellipse(cx + 5, y + 20, 5, 2.7, 0, 0, Math.PI * 2);
          ctx.ellipse(cx - 5, y + 20, 5, 2.7, 0, 0, Math.PI * 2);
        } else if (customer.seatType === "stool") {
          ctx.ellipse(cx - 5, y + 28, 4, 2.5, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 5, y + 28, 4, 2.5, 0, 0, Math.PI * 2);
        } else {
          ctx.ellipse(cx + 6, y + 27, 5, 2.7, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 13, y + 27, 5, 2.7, 0, 0, Math.PI * 2);
        }
        ctx.fill();
      } else {
        const stride = isWalking ? Math.sin(walkCycle) * 7.5 : 0;
        const liftL = isWalking ? Math.max(0, -Math.sin(walkCycle)) * 3 : 0;
        const liftR = isWalking ? Math.max(0, Math.sin(walkCycle)) * 3 : 0;

        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(cx - 4, y + 11);
        ctx.lineTo(cx - 4 - stride, y + 26 - liftL);
        ctx.moveTo(cx + 4, y + 11);
        ctx.lineTo(cx + 4 + stride, y + 26 - liftR);
        ctx.stroke();

        ctx.fillStyle = "#451a03";
        ctx.beginPath();
        ctx.ellipse(cx - 4 - stride + facingDir * 1.5, y + 27 - liftL, 5, 2.6, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 4 + stride + facingDir * 1.5, y + 27 - liftR, 5, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (layer !== "lower") {
    // 3. 뒷머리
    ctx.fillStyle = hairColor;
    if (hairStyle === "long") {
      ctx.beginPath();
      ctx.roundRect(cx - 15.5, y - 24, 31, 31, 14);
      ctx.fill();
    } else if (hairStyle === "bob") {
      ctx.beginPath();
      ctx.roundRect(cx - 15.5, y - 24, 31, 22, 12);
      ctx.fill();
    }

    // 4. 뒤쪽 팔
    if (isWalking) {
      const armSwing = Math.sin(walkCycle) * 6;
      ctx.strokeStyle = skinColor;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(cx - 11, y - 2);
      ctx.lineTo(cx - 13 + armSwing, y + 10);
      ctx.stroke();
    }

    // 5. 상의
    ctx.fillStyle = topColor;
    ctx.beginPath();
    ctx.roundRect(cx - 13.5, y - 5, 27, 21, [10, 10, 5, 5]);
    ctx.fill();

    ctx.fillStyle = "rgba(0, 0, 0, 0.14)";
    ctx.beginPath();
    ctx.roundRect(cx - 13.5, y + 8, 27, 8, [0, 0, 5, 5]);
    ctx.fill();

    ctx.fillStyle = "#fef3c7";
    ctx.beginPath();
    ctx.moveTo(cx - 4.5, y - 5);
    ctx.lineTo(cx, y - 1);
    ctx.lineTo(cx + 4.5, y - 5);
    ctx.closePath();
    ctx.fill();

    // 직업·유형별 의상 포인트 (넥타이 / 후드끈 / 크로스백 스트랩)
    if ((visitor?.name || "").includes("직장인") || (visitor?.name || "").includes("비즈니스맨")) {
      ctx.fillStyle = "#dc2626";
      ctx.beginPath();
      ctx.moveTo(cx - 1.5, y - 1);
      ctx.lineTo(cx + 1.5, y - 1);
      ctx.lineTo(cx + 2.2, y + 7);
      ctx.lineTo(cx, y + 9.5);
      ctx.lineTo(cx - 2.2, y + 7);
      ctx.closePath();
      ctx.fill();
    } else if (hairStyle === "long" || accessory === "ribbon" || accessory === "beret") {
      // 크로스백 가방끈
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 9, y - 4);
      ctx.lineTo(cx + 9, y + 12);
      ctx.stroke();
    }

    if (accessory === "apron") {
      ctx.fillStyle = "#44403c";
      ctx.beginPath();
      ctx.roundRect(cx - 9, y - 2, 18, 17.5, 2);
      ctx.fill();
      ctx.strokeStyle = "#78716c";
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 6.5, y + 4.5, 13, 6.5);
    }

    // 6. 머리
    ctx.save();
    ctx.translate(cx, y - 16);
    ctx.rotate(headTilt);

    ctx.fillStyle = visitor.skinColor;
    ctx.fillRect(-3.4, 6, 6.8, 6);
    ctx.beginPath();
    ctx.arc(0, -1, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(180, 83, 9, 0.08)";
    ctx.beginPath();
    ctx.arc(0, 0.5, 12.2, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.fill();

    ctx.fillStyle = isSipping ? "rgba(244, 114, 182, 0.52)" : "rgba(244, 114, 182, 0.36)";
    ctx.beginPath();
    ctx.ellipse(-7.2, 1.3, 2.9, 1.9, 0, 0, Math.PI * 2);
    ctx.ellipse(7.2, 1.3, 2.9, 1.9, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isSipping || customer.mood === "love") {
      ctx.strokeStyle = "#1c1917";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(-4.5, -1, 2.3, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(4.5, -1, 2.3, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#1c1917";
      ctx.beginPath();
      ctx.arc(-4.5, -1.5, 1.7, 0, Math.PI * 2);
      ctx.arc(4.5, -1.5, 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(-5.0, -2.1, 0.6, 0, Math.PI * 2);
      ctx.arc(4.0, -2.1, 0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 1.6;
    if (isSipping) {
      ctx.fillStyle = "#fb7185";
      ctx.beginPath();
      ctx.arc(0, 2.3, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (customer.state === "ordering") {
      ctx.fillStyle = "#f43f5e";
      ctx.beginPath();
      ctx.arc(0, 2.1, 2.3, 0, Math.PI);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 1.6, 3.1, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }

    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.arc(0, -3.8, 13.2, Math.PI, Math.PI * 2);
    ctx.fill();

    // 앞머리 스타일별 디테일 차별화 (short / messy / bob / long / silver)
    if (hairStyle === "messy") {
      ctx.beginPath();
      ctx.arc(-5.2, -10.5, 5.5, 0, Math.PI * 2);
      ctx.arc(3.8, -11.5, 6.0, 0, Math.PI * 2);
      ctx.arc(9.2, -8.5, 4.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (hairStyle === "bob") {
      // 단발 사이드 뱅 & 안쪽으로 말린 끝선
      ctx.beginPath();
      ctx.roundRect(-14.2, -6.5, 4.5, 13, 2.5);
      ctx.roundRect(9.7, -6.5, 4.5, 13, 2.5);
      ctx.fill();
    } else if (hairStyle === "long") {
      // 긴 생머리 사이드 스트랜드
      ctx.beginPath();
      ctx.roundRect(-14.5, -6.0, 4.4, 21, 2.5);
      ctx.roundRect(10.1, -6.0, 4.4, 21, 2.5);
      ctx.fill();
    } else if (hairStyle === "silver") {
      // 은발 가르마 하이라이트
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-2, -6.5, 8.5, Math.PI * 1.15, Math.PI * 1.75);
      ctx.stroke();
    }

    // VIP 단골 캐릭터 머리 위 은은한 골드 왕관/별 배지
    if (isVip) {
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(0, -19.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    if (accessory === "beret") {
      ctx.fillStyle = "#b91c1c";
      ctx.beginPath();
      ctx.ellipse(2, -13, 13, 5, -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#991b1b";
      ctx.beginPath();
      ctx.arc(3, -17, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (accessory === "glasses") {
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-8.2, -4.2, 6.6, 4.8);
      ctx.strokeRect(1.6, -4.2, 6.6, 4.8);
      ctx.beginPath();
      ctx.moveTo(-1.6, -2.1);
      ctx.lineTo(1.6, -2.1);
      ctx.stroke();
    } else if (accessory === "beard") {
      ctx.fillStyle = "#292524";
      ctx.beginPath();
      ctx.arc(0, 3.8, 6.0, 0, Math.PI);
      ctx.fill();
    } else if (accessory === "ribbon") {
      ctx.fillStyle = "#f472b6";
      ctx.beginPath();
      ctx.arc(10, -9.5, 3.4, 0, Math.PI * 2);
      ctx.arc(13, -8, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // 7. 앞쪽 팔 & 커피잔
    ctx.strokeStyle = skinColor;
    ctx.lineWidth = 4.6;
    if (isWalking) {
      const armSwing = -Math.sin(walkCycle) * 6;
      ctx.beginPath();
      ctx.moveTo(cx + 11, y - 2);
      ctx.lineTo(cx + 13 + armSwing, y + 10);
      ctx.stroke();
    } else if (customer.state === "ordering") {
      const wave = Math.sin(phase * 8) * 2.5;
      ctx.beginPath();
      ctx.moveTo(cx + 11, y - 2);
      ctx.lineTo(cx + 17, y - 11 + wave);
      ctx.stroke();
    } else if (customer.state === "sitting") {
      const cupX = isSipping ? cx + 7 : cx + 17;
      const cupY = isSipping ? y - 10 : y - 1;

      ctx.beginPath();
      ctx.moveTo(cx + 10, y - 1);
      ctx.lineTo(cupX - 1, cupY + 4);
      ctx.stroke();

      ctx.fillStyle = "#fffbeb";
      ctx.beginPath();
      ctx.roundRect(cupX - 4, cupY - 4.5, 8, 9, 1.8);
      ctx.fill();
      ctx.fillStyle = "#b45309";
      ctx.fillRect(cupX - 4, cupY - 1.5, 8, 3.8);
      ctx.fillStyle = "#292524";
      ctx.fillRect(cupX - 4.5, cupY - 5.8, 9, 1.8);

      const cupSteam = Math.sin(phase * 5) * 1.8;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(cupX, cupY - 8);
      ctx.quadraticCurveTo(cupX + cupSteam, cupY - 13, cupX - 1, cupY - 18);
      ctx.stroke();
    }

    }
    ctx.restore();
  }

  function drawIsoFace(ctx, points, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    points.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fill();
  }

  function drawIsoBox(ctx, cx, topY, width, depth, height, topColor, leftColor, rightColor) {
    const north = [cx, topY];
    const east = [cx + width / 2, topY + depth / 2];
    const south = [cx, topY + depth];
    const west = [cx - width / 2, topY + depth / 2];
    const lower = point => [point[0], point[1] + height];
    drawIsoFace(ctx, [west, south, lower(south), lower(west)], leftColor);
    drawIsoFace(ctx, [south, east, lower(east), lower(south)], rightColor);
    drawIsoFace(ctx, [north, east, south, west], topColor);
    return { north, east, south, west };
  }

  function drawIsometricTable(ctx, sx, sy, item, idx, sec, style) {
    const pal = item.palette || {};
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.38)";
    ctx.beginPath();
    ctx.ellipse(sx + 5, sy + 38, 42, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    if (style === "iso_corner_booth") {
      drawIsoBox(ctx, sx - 24, sy - 9, 42, 22, 10, pal.seat || "#9a5a45", pal.seatSide || "#64372f", pal.seatFront || "#7b4338");
      drawIsoBox(ctx, sx - 24, sy - 25, 42, 13, 16, pal.back || "#b96e55", pal.backSide || "#713d33", pal.backFront || "#8f4e3e");
      ctx.fillStyle = pal.leg || "#33251e";
      ctx.fillRect(sx - 39, sy + 1, 3, 15);
      ctx.fillRect(sx - 10, sy + 1, 3, 15);
      [-17, 18].forEach(offset => {
        ctx.fillRect(sx + offset, sy + 8, 3.5, 28);
        ctx.fillStyle = "rgba(255,255,255,0.16)";
        ctx.fillRect(sx + offset, sy + 8, 1, 26);
        ctx.fillStyle = pal.leg || "#33251e";
      });
      drawIsoBox(ctx, sx + 8, sy - 3, 58, 29, 6, pal.top || "#d6a86a", pal.left || "#80502e", pal.right || "#a36a3d");
      ctx.strokeStyle = "rgba(255,255,255,0.36)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx - 12, sy + 11);
      ctx.lineTo(sx + 8, sy + 21);
      ctx.lineTo(sx + 30, sy + 10);
      ctx.stroke();
      ctx.fillStyle = pal.accent || "#f3d9b8";
      ctx.beginPath();
      ctx.ellipse(sx + 8, sy + 12, 6, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.prop || "#7c4a34";
      ctx.beginPath();
      ctx.arc(sx + 8, sy + 10, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.gold || "#d4a84e";
      ctx.beginPath();
      ctx.arc(sx + 20, sy + 5 + Math.sin(sec * 1.5 + idx) * 0.6, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = pal.base || "#5b4334";
      ctx.beginPath();
      ctx.ellipse(sx + 2, sy + 34, 13, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.column || "#a47945";
      ctx.beginPath();
      ctx.moveTo(sx - 4, sy + 31);
      ctx.lineTo(sx - 3, sy + 6);
      ctx.lineTo(sx + 4, sy + 6);
      ctx.lineTo(sx + 6, sy + 31);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(sx - 2, sy + 9, 2, 20);
      drawIsoBox(ctx, sx + 1, sy - 3, 56, 30, 7, pal.top || "#6e4733", pal.left || "#39241e", pal.right || "#513329");
      ctx.fillStyle = pal.seat || "#315b4a";
      ctx.beginPath();
      ctx.ellipse(sx - 31, sy + 23, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(sx - 34, sy + 24, 2.5, 10);
      ctx.fillRect(sx - 29, sy + 24, 2.5, 10);
      ctx.fillStyle = pal.accent || "#e9d8b8";
      ctx.beginPath();
      ctx.ellipse(sx + 4, sy + 10, 6, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.prop || "#e0a45f";
      ctx.beginPath();
      ctx.arc(sx + 4, sy + 8, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ==================== 가구 데이터 기반 테이블 세트 렌더링 ====================
  function drawTableSetVisual(ctx, sx, sy, styleId, idx, sec, lightIntensity = 1) {
    const item = getFurnitureById(styleId);
    const rStyle = item?.renderStyle || "wood_2";
    const pal = item?.palette || { primary: "#92400e", secondary: "#b45309", accent: "#fef3c7", leg: "#291509", prop: "napkin" };
    const sofaHasTable = /테이블/.test(`${item?.name || ""} ${item?.desc || ""}`);

    if (rStyle === "iso_corner_booth" || rStyle === "iso_pedestal") {
      drawIsometricTable(ctx, sx, sy, item, idx, sec, rStyle);
      return;
    }

    ctx.save();

    if (rStyle === "floor_low") {
      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.beginPath();
      ctx.ellipse(sx + 8, sy + 38, 38, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      [-21, 37].forEach(offset => {
        ctx.fillStyle = pal.secondary;
        ctx.beginPath();
        ctx.ellipse(sx + offset, sy + 31, 12, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx + offset - 6, sy + 31);
        ctx.quadraticCurveTo(sx + offset, sy + 27, sx + offset + 6, sy + 31);
        ctx.stroke();
      });

      ctx.fillStyle = pal.leg;
      ctx.fillRect(sx - 3, sy + 20, 4, 10);
      ctx.fillRect(sx + 17, sy + 20, 4, 10);
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.ellipse(sx + 9, sy + 18, 27, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(sx + 9, sy + 18, 22, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (rStyle === "coffee_table") {
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.beginPath();
      ctx.ellipse(sx + 10, sy + 37, 32, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.leg;
      ctx.fillRect(sx - 12, sy + 16, 4, 18);
      ctx.fillRect(sx + 28, sy + 16, 4, 18);
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.roundRect(sx - 20, sy + 10, 58, 8, 4);
      ctx.fill();
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx - 14, sy + 12);
      ctx.lineTo(sx + 30, sy + 12);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (rStyle === "corner_table") {
      ctx.fillStyle = "rgba(0,0,0,0.36)";
      ctx.beginPath();
      ctx.ellipse(sx + 5, sy + 38, 40, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.leg;
      ctx.fillRect(sx - 20, sy + 20, 4, 17);
      ctx.fillRect(sx + 18, sy + 11, 4, 26);
      ctx.fillRect(sx + 2, sy + 20, 4, 17);
      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.moveTo(sx - 25, sy + 3);
      ctx.lineTo(sx + 25, sy + 3);
      ctx.lineTo(sx + 25, sy + 15);
      ctx.lineTo(sx + 8, sy + 15);
      ctx.lineTo(sx + 8, sy + 26);
      ctx.lineTo(sx - 25, sy + 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.moveTo(sx - 25, sy - 1);
      ctx.lineTo(sx + 25, sy - 1);
      ctx.lineTo(sx + 25, sy + 11);
      ctx.lineTo(sx + 8, sy + 11);
      ctx.lineTo(sx + 8, sy + 22);
      ctx.lineTo(sx - 25, sy + 22);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx - 20, sy + 3);
      ctx.lineTo(sx + 20, sy + 3);
      ctx.moveTo(sx + 20, sy + 5);
      ctx.lineTo(sx + 20, sy + 8);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (rStyle === "bench") {
      ctx.fillStyle = "rgba(0,0,0,0.36)";
      ctx.beginPath();
      ctx.ellipse(sx + 10, sy + 38, 36, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.leg;
      ctx.fillRect(sx - 22, sy + 14, 4, 22);
      ctx.fillRect(sx + 37, sy + 14, 4, 22);
      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.roundRect(sx - 25, sy - 7, 5, 22, 2);
      ctx.roundRect(sx + 36, sy - 7, 5, 22, 2);
      ctx.fill();
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.roundRect(sx - 28, sy + 9, 70, 8, 3);
      ctx.fill();
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sx - 23, sy + 11);
      ctx.lineTo(sx + 36, sy + 11);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (rStyle === "round_table") {
      ctx.fillStyle = "rgba(0,0,0,0.36)";
      ctx.beginPath();
      ctx.ellipse(sx + 12, sy + 38, 34, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.leg;
      ctx.fillRect(sx + 8, sy + 10, 8, 25);
      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.ellipse(sx + 12, sy + 34, 15, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.ellipse(sx + 12, sy + 5, 27, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(sx + 12, sy + 5, 22, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      [-23, 47].forEach(chairX => {
        ctx.fillStyle = pal.secondary;
        ctx.beginPath();
        ctx.roundRect(sx + chairX - 8, sy + 12, 16, 12, [5, 5, 3, 3]);
        ctx.fill();
        ctx.fillStyle = pal.accent;
        ctx.beginPath();
        ctx.ellipse(sx + chairX, sy + 24, 10, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pal.leg;
        ctx.fillRect(sx + chairX - 6, sy + 26, 2.5, 9);
        ctx.fillRect(sx + chairX + 3.5, sy + 26, 2.5, 9);
      });
      ctx.restore();
      return;
    }

    if (rStyle === "marble_table") {
      ctx.fillStyle = "rgba(0,0,0,0.36)";
      ctx.beginPath();
      ctx.ellipse(sx + 14, sy + 38, 38, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.leg;
      ctx.fillRect(sx - 8, sy + 7, 4, 30);
      ctx.fillRect(sx + 32, sy + 7, 4, 30);
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.roundRect(sx - 18, sy, 56, 9, 4);
      ctx.fill();
      ctx.strokeStyle = pal.secondary;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx - 12, sy + 2);
      ctx.quadraticCurveTo(sx + 2, sy + 5, sx + 8, sy + 3);
      ctx.moveTo(sx + 13, sy + 2);
      ctx.quadraticCurveTo(sx + 23, sy + 6, sx + 33, sy + 3);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (rStyle === "marble_round") {
      // 라운드 테이블 + 골드/모던 체어 (비앙코 마블, 테라조, 파리 비스트로, 블랙 오닉스 등)
      ctx.fillStyle = pal.leg;
      ctx.beginPath();
      ctx.roundRect(sx - 16, sy + 2, 6, 19, 3);
      ctx.fill();
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.roundRect(sx - 15, sy + 15, 28, 7, 3);
      ctx.fill();
      ctx.fillStyle = pal.accent;
      ctx.fillRect(sx - 11, sy + 22, 3.5, 16);
      ctx.fillRect(sx + 7, sy + 22, 3.5, 16);

      const tx = sx + 34;
      ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
      ctx.beginPath();
      ctx.ellipse(tx, sy + 37, 20, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.accent;
      ctx.fillRect(tx - 2.5, sy + 6, 5, 31);
      ctx.beginPath();
      ctx.ellipse(tx, sy + 36, 13, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.roundRect(tx - 22, sy, 44, 7, 3.5);
      ctx.fill();
      ctx.strokeStyle = pal.secondary;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(tx - 15, sy + 2);
      ctx.lineTo(tx + 10, sy + 5);
      ctx.stroke();

      // 트레이 & 포인트 소품
      ctx.fillStyle = pal.accent;
      ctx.fillRect(tx + 4, sy - 4, 8, 4);
      ctx.fillStyle = pal.prop === "macaron" ? "#f472b6" : pal.prop === "croissant" ? "#d97706" : pal.prop === "gold_tier" ? "#fde047" : "#fb7185";
      ctx.beginPath();
      ctx.arc(tx + 8, sy - 7, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (rStyle === "velvet_lounge") {
      // 라운지 소파 + 로우 테이블 (카멜 벨벳, 세이지 부클레, 구름 모듈 등)
      ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
      ctx.beginPath();
      ctx.ellipse(sx + 10, sy + 38, 34, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.roundRect(sx - 22, sy + 2, 36, 24, [8, 8, 3, 3]);
      ctx.fill();
      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.roundRect(sx - 20, sy + 14, 34, 12, 4);
      ctx.fill();
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.roundRect(sx - 17, sy + 6, 11, 10, 3);
      ctx.fill();
      ctx.fillStyle = pal.leg;
      ctx.fillRect(sx - 18, sy + 26, 4, 11);
      ctx.fillRect(sx + 8, sy + 26, 4, 11);

      const tx = sx + 36;
      ctx.fillStyle = pal.leg;
      ctx.beginPath();
      ctx.roundRect(tx - 19, sy + 11, 38, 6.5, 3);
      ctx.fill();
      ctx.fillRect(tx - 14, sy + 17.5, 3.5, 19);
      ctx.fillRect(tx + 10.5, sy + 17.5, 3.5, 19);

      ctx.fillStyle = "#fffbeb";
      ctx.beginPath();
      ctx.ellipse(tx, sy + 10, 8, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.prop === "matcha_cake" ? "#22c55e" : pal.prop === "berry_cake" ? "#fb7185" : "#f59e0b";
      ctx.beginPath();
      ctx.arc(tx, sy + 7.5, 4, Math.PI, 0);
      ctx.fill();
    } else if (rStyle === "window_bar") {
      // 높은 바 상판과 발걸이, 다리가 긴 스툴 2개를 함께 렌더링합니다.
      const tx = sx + 10;
      ctx.fillStyle = "rgba(0,0,0,0.36)";
      ctx.beginPath();
      ctx.ellipse(tx + 5, sy + 38, 42, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.leg;
      ctx.fillRect(tx - 17, sy + 6, 4, 31);
      ctx.fillRect(tx + 23, sy + 6, 4, 31);
      ctx.fillRect(tx - 18, sy + 26, 46, 3);
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.roundRect(tx - 24, sy, 50, 8, 3);
      ctx.fill();
      ctx.fillStyle = pal.secondary;
      ctx.fillRect(tx - 21, sy + 1, 44, 2);

      [-31, 47].forEach(stoolX => {
        ctx.fillStyle = pal.leg;
        ctx.fillRect(sx + stoolX - 5, sy + 18, 3, 19);
        ctx.fillRect(sx + stoolX + 3, sy + 18, 3, 19);
        ctx.fillRect(sx + stoolX - 4, sy + 30, 10, 2);
        ctx.fillStyle = pal.secondary;
        ctx.beginPath();
        ctx.ellipse(sx + stoolX, sy + 17, 9, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pal.accent;
        ctx.beginPath();
        ctx.roundRect(sx + stoolX - 8, sy + 11, 16, 3, 2);
        ctx.fill();
      });

      const flicker = lightIntensity * (0.7 + 0.3 * Math.sin(sec * 7 + idx));
      ctx.fillStyle = pal.accent;
      ctx.fillRect(tx + 7, sy - 5, 5, 5);
      ctx.fillStyle = pal.prop === "neon_sign" ? `rgba(244, 114, 182, ${flicker})` : `rgba(251, 191, 36, ${flicker})`;
      ctx.beginPath();
      ctx.arc(tx + 9.5, sy - 7, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (rStyle === "oak_4") {
      // 패밀리 4인 롱테이블 (화이트오크, 블랙월넛 라이브러리, 익선동 소반 등)
      ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
      ctx.beginPath();
      ctx.ellipse(sx + 18, sy + 38, 36, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.secondary;
      ctx.fillRect(sx - 18, sy + 4, 5, 32);
      ctx.fillRect(sx - 18, sy + 16, 16, 5);
      ctx.fillRect(sx + 50, sy + 4, 5, 32);
      ctx.fillRect(sx + 38, sy + 16, 16, 5);

      const tx = sx + 18;
      ctx.fillStyle = pal.leg;
      ctx.fillRect(tx - 24, sy + 8, 4.5, 29);
      ctx.fillRect(tx + 19.5, sy + 8, 4.5, 29);
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.roundRect(tx - 30, sy + 1, 60, 7.5, 3);
      ctx.fill();
      ctx.fillStyle = pal.secondary;
      ctx.fillRect(tx - 28, sy + 1, 56, 2.5);

      ctx.fillStyle = pal.accent;
      ctx.fillRect(tx - 15, sy - 6, 12, 7);
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(tx - 17, sy, 16, 1.8);
      ctx.fillStyle = pal.leg;
      ctx.beginPath();
      ctx.arc(tx + 12, sy - 2, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (rStyle === "booth_leather") {
      // 퀼팅 부스석 (레트로 브라운, 에메랄드 호텔, 체스터필드 등)
      ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
      ctx.beginPath();
      ctx.ellipse(sx + 16, sy + 38, 36, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.roundRect(sx - 23, sy - 4, 34, 30, [8, 8, 2, 2]);
      ctx.fill();
      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.roundRect(sx - 21, sy + 12, 32, 14, 4);
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.45)";
      ctx.lineWidth = 1.2;
      [-13, -5, 3].forEach(ox => {
        ctx.beginPath();
        ctx.moveTo(sx + ox, sy - 1);
        ctx.lineTo(sx + ox, sy + 11);
        ctx.stroke();
      });

      const tx = sx + 34;
      ctx.fillStyle = pal.leg;
      ctx.fillRect(tx - 2.5, sy + 5, 5, 31);
      ctx.beginPath();
      ctx.ellipse(tx, sy + 35, 13, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1c1917";
      ctx.beginPath();
      ctx.roundRect(tx - 21, sy, 42, 6.5, 3);
      ctx.fill();
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(tx - 20, sy + 0.5, 40, 5.5);

      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.arc(tx + 7, sy - 6, 5.5, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(tx + 6, sy - 6, 2, 6);
    } else if (rStyle === "sofa_lounge") {
      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.beginPath();
      ctx.ellipse(sx + 16, sy + 38, 38, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.roundRect(sx - 25, sy - 1, 45, 28, [8, 8, 3, 3]);
      ctx.fill();
      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.roundRect(sx - 22, sy + 15, 39, 12, 4);
      ctx.fill();
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.roundRect(sx - 19, sy + 4, 13, 10, 4);
      ctx.roundRect(sx - 3, sy + 4, 13, 10, 4);
      ctx.fill();
      ctx.fillStyle = pal.leg;
      ctx.fillRect(sx - 20, sy + 27, 4, 10);
      ctx.fillRect(sx + 10, sy + 27, 4, 10);
      if (sofaHasTable) {
        ctx.fillStyle = pal.primary;
        ctx.beginPath();
        ctx.ellipse(sx + 41, sy + 20, 19, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pal.leg;
        ctx.fillRect(sx + 39, sy + 24, 4, 13);
        ctx.fillStyle = pal.accent;
        ctx.beginPath();
        ctx.arc(sx + 40, sy + 14, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (rStyle === "outdoor_bistro") {
      const tx = sx + 26;
      ctx.fillStyle = "rgba(0,0,0,0.36)";
      ctx.beginPath();
      ctx.ellipse(tx, sy + 37, 29, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.leg;
      ctx.fillRect(tx - 2, sy + 8, 4, 28);
      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.ellipse(tx, sy + 34, 13, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.ellipse(tx, sy + 4, 24, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(tx, sy + 4, 19, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      [-17, 17].forEach(offset => {
        ctx.fillStyle = pal.secondary;
        ctx.beginPath();
        ctx.roundRect(tx + offset - 6, sy + 15, 12, 8, 3);
        ctx.fill();
        ctx.fillStyle = pal.leg;
        ctx.fillRect(tx + offset - 4, sy + 22, 2.5, 13);
        ctx.fillRect(tx + offset + 1.5, sy + 22, 2.5, 13);
      });
    } else if (rStyle === "royal_dining") {
      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.beginPath();
      ctx.ellipse(sx + 18, sy + 38, 42, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.secondary;
      ctx.fillRect(sx - 26, sy + 10, 7, 26);
      ctx.fillRect(sx + 51, sy + 10, 7, 26);
      ctx.fillStyle = pal.leg;
      ctx.fillRect(sx - 20, sy + 5, 4, 32);
      ctx.fillRect(sx + 42, sy + 5, 4, 32);
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.roundRect(sx - 31, sy - 2, 66, 10, 4);
      ctx.fill();
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(sx - 29, sy, 62, 6);
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.arc(sx + 2, sy - 5, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (rStyle === "square_table") {
      const tx = sx + 28;
      ctx.fillStyle = "rgba(0,0,0,0.36)";
      ctx.beginPath();
      ctx.ellipse(tx, sy + 37, 26, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.leg;
      ctx.fillRect(tx - 16, sy + 5, 4, 32);
      ctx.fillRect(tx + 12, sy + 5, 4, 32);
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.roundRect(tx - 22, sy - 2, 44, 9, 3);
      ctx.fill();
      ctx.strokeStyle = pal.secondary;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(tx - 19, sy, 38, 5);
      [-20, 20].forEach(offset => {
        ctx.fillStyle = pal.secondary;
        ctx.beginPath();
        ctx.roundRect(tx + offset - 5, sy + 15, 10, 8, 2);
        ctx.fill();
        ctx.fillStyle = pal.leg;
        ctx.fillRect(tx + offset - 3, sy + 22, 2, 12);
        ctx.fillRect(tx + offset + 1, sy + 22, 2, 12);
      });
    } else if (rStyle === "oval_table") {
      const tx = sx + 26;
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(tx, sy + 37, 28, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.leg;
      ctx.beginPath();
      ctx.ellipse(tx, sy + 25, 4, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.ellipse(tx, sy + 1, 29, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.secondary;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(tx, sy + 1, 24, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.arc(tx + 5, sy - 5, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (rStyle === "arch_table") {
      const tx = sx + 26;
      ctx.fillStyle = "rgba(0,0,0,0.36)";
      ctx.beginPath();
      ctx.ellipse(tx, sy + 37, 29, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.moveTo(tx - 15, sy + 34);
      ctx.lineTo(tx - 12, sy + 8);
      ctx.quadraticCurveTo(tx, sy - 4, tx + 12, sy + 8);
      ctx.lineTo(tx + 15, sy + 34);
      ctx.lineTo(tx + 9, sy + 34);
      ctx.lineTo(tx + 7, sy + 12);
      ctx.quadraticCurveTo(tx, sy + 5, tx - 7, sy + 12);
      ctx.lineTo(tx - 9, sy + 34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.roundRect(tx - 27, sy - 3, 54, 8, 4);
      ctx.fill();
      ctx.fillStyle = pal.accent;
      ctx.fillRect(tx - 22, sy - 2, 44, 1.8);
    } else {
      // 기본 / 자작나무 2인 테이블 세트 (wood_2)
      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.roundRect(sx - 16, sy + 2, 6, 19, 2.5);
      ctx.fill();
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.roundRect(sx - 15, sy + 15, 28, 6.5, 2.5);
      ctx.fill();
      ctx.fillStyle = pal.accent;
      ctx.fillRect(sx - 12, sy + 13.5, 22, 2.8);
      ctx.fillStyle = pal.leg;
      ctx.fillRect(sx - 11, sy + 21.5, 3.5, 16);
      ctx.fillRect(sx + 7, sy + 21.5, 3.5, 16);

      const tx = sx + 32;
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      ctx.beginPath();
      ctx.ellipse(tx, sy + 37, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.leg;
      ctx.fillRect(tx - 2.5, sy + 6, 5, 31);
      ctx.fillRect(tx - 12, sy + 34.5, 24, 3.5);
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.roundRect(tx - 19, sy, 38, 6.5, 3);
      ctx.fill();
      ctx.fillStyle = pal.secondary;
      ctx.fillRect(tx - 18, sy, 36, 2);

      ctx.fillStyle = pal.accent;
      ctx.fillRect(tx + 5, sy - 5.5, 6, 5.5);
      if (idx % 2 === 1 || pal.prop === "flower_yellow") {
        ctx.fillStyle = pal.prop === "flower_yellow" ? "#facc15" : "#f472b6";
        ctx.beginPath();
        ctx.arc(tx + 8, sy - 8, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function drawSupplementalTableSeats(ctx, sx, sy, item, anchors) {
    const style = item?.renderStyle || "wood_2";
    const missingSeats = {
      wood_2: ["rightSeat"],
      coffee_table: ["leftSeat", "rightSeat"],
      corner_table: ["leftSeat", "rightSeat"],
      marble_table: ["leftSeat", "rightSeat"],
      royal_dining: ["leftSeat", "rightSeat"],
      oval_table: ["leftSeat", "rightSeat"],
      arch_table: ["leftSeat", "rightSeat"],
      iso_pedestal: ["rightSeat"]
    }[style] || [];
    if (!missingSeats.length) return;

    const palette = item?.palette || {};
    const seat = name => anchors[name];
    ctx.save();
    missingSeats.forEach(name => {
      const { x, y, seatType } = seat(name);
      const cx = sx + x;
      const cy = sy + y;
      const backColor = palette.secondary || "#b45309";
      const seatColor = palette.primary || "#92400e";
      const trimColor = palette.accent || "#fef3c7";
      const legColor = palette.leg || "#291509";

      if (seatType === "sofa") {
        ctx.fillStyle = backColor;
        ctx.beginPath();
        ctx.roundRect(cx - 10, cy - 11, 20, 12, 4);
        ctx.fill();
        ctx.fillStyle = seatColor;
        ctx.beginPath();
        ctx.roundRect(cx - 11, cy - 3, 22, 7, 3);
        ctx.fill();
        ctx.strokeStyle = trimColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - 7, cy - 1);
        ctx.lineTo(cx + 7, cy - 1);
        ctx.stroke();
        return;
      }

      if (seatType === "cushion") {
        ctx.fillStyle = seatColor;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 12, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = trimColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - 6, cy);
        ctx.quadraticCurveTo(cx, cy - 4, cx + 6, cy);
        ctx.stroke();
        return;
      }

      if (seatType === "stool") {
        ctx.fillStyle = legColor;
        ctx.fillRect(cx - 5, cy + 2, 2.5, 12);
        ctx.fillRect(cx + 2.5, cy + 2, 2.5, 12);
        ctx.fillStyle = seatColor;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 9, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        return;
      }

      ctx.fillStyle = legColor;
      ctx.fillRect(cx - 6, cy + 2, 2, 11);
      ctx.fillRect(cx + 4, cy + 2, 2, 11);
      ctx.fillStyle = backColor;
      ctx.beginPath();
      ctx.roundRect(cx - 7, cy - 13, 14, 11, [4, 4, 2, 2]);
      ctx.fill();
      ctx.fillStyle = seatColor;
      ctx.beginPath();
      ctx.roundRect(cx - 9, cy - 3, 18, 6, 2);
      ctx.fill();
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy - 1);
      ctx.lineTo(cx + 6, cy - 1);
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawTableSet(ctx, sx, sy, styleId, idx, sec, lightIntensity = 1) {
    const item = getFurnitureById(styleId);
    const anchors = getFurnitureSeatAnchors(styleId);
    drawSupplementalTableSeats(ctx, sx, sy, item, anchors);
    drawTableSetVisual(ctx, sx, sy, styleId, idx, sec, lightIntensity);
    return {
      leftSeat: { ...anchors.leftSeat, x: sx + anchors.leftSeat.x, y: sy + anchors.leftSeat.y },
      rightSeat: { ...anchors.rightSeat, x: sx + anchors.rightSeat.x, y: sy + anchors.rightSeat.y }
    };
  }

  function drawTableSurface(ctx, sx, sy, styleId, idx, sec, lightIntensity = 1) {
    const item = getFurnitureById(styleId);
    const style = item?.renderStyle || "wood_2";
    const surfaceBounds = {
      wood_2: [8, -12, 50, 24],
      floor_low: [-24, 7, 67, 21],
      coffee_table: [-23, 7, 70, 14],
      corner_table: [-26, -2, 54, 28],
      round_table: [-20, -8, 68, 22],
      marble_table: [-20, -8, 60, 24],
      marble_round: [8, -12, 55, 27],
      velvet_lounge: [14, 5, 48, 16],
      window_bar: [-20, -10, 59, 26],
      oak_4: [-16, -8, 68, 20],
      booth_leather: [8, -12, 59, 26],
      sofa_lounge: [20, 5, 49, 28],
      outdoor_bistro: [-2, -9, 61, 22],
      royal_dining: [-32, -10, 75, 20],
      square_table: [-1, -9, 63, 22],
      oval_table: [-3, -11, 68, 25],
      arch_table: [-3, -10, 67, 20],
      iso_corner_booth: [5, -12, 62, 42],
      iso_pedestal: [-3, -9, 63, 42]
    }[style];
    if (!surfaceBounds || style === "sofa_lounge" && !/테이블/.test(`${item?.name || ""} ${item?.desc || ""}`)) return;

    ctx.save();
    ctx.beginPath();
    ctx.rect(sx + surfaceBounds[0], sy + surfaceBounds[1], surfaceBounds[2], surfaceBounds[3]);
    ctx.clip();
    drawTableSetVisual(ctx, sx, sy, styleId, idx, sec, lightIntensity);
    ctx.restore();
  }

  // ==================== 가구 데이터 기반 소품/조명 렌더링 ====================
  function drawDecorItem(ctx, dx, dy, decorId, sec, lightIntensity = 1) {
    if (!decorId) return;
    const item = getFurnitureById(decorId);
    const rStyle = item?.renderStyle || decorId;
    const pal = item?.palette || {};
    lightIntensity = Math.max(0, Math.min(1, lightIntensity));

    ctx.save();

    if (rStyle === "aquarium") {
      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.beginPath();
      ctx.ellipse(dx, dy + 36, 24, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.frame || "#334155";
      ctx.beginPath();
      ctx.roundRect(dx - 23, dy - 14, 46, 45, 5);
      ctx.fill();
      ctx.fillStyle = "rgba(125, 211, 252, 0.62)";
      ctx.beginPath();
      ctx.roundRect(dx - 19, dy - 10, 38, 35, 3);
      ctx.fill();
      ctx.fillStyle = pal.gravel || "#cbd5e1";
      ctx.fillRect(dx - 18, dy + 17, 36, 6);
      ctx.fillStyle = pal.plant || "#22c55e";
      ctx.fillRect(dx - 10, dy + 3, 2, 15);
      ctx.fillRect(dx - 12, dy + 5, 7, 2);
      ctx.fillRect(dx + 8, dy, 2, 17);
      ctx.fillRect(dx + 3, dy + 3, 7, 2);
      const fishX = dx + Math.sin(sec * 1.8) * 7;
      ctx.fillStyle = pal.fish || "#fb923c";
      ctx.beginPath();
      ctx.ellipse(fishX, dy + 7, 5, 2.8, 0, 0, Math.PI * 2);
      ctx.moveTo(fishX - 4, dy + 7);
      ctx.lineTo(fishX - 8, dy + 4);
      ctx.lineTo(fishX - 8, dy + 10);
      ctx.closePath();
      ctx.fill();
    } else if (rStyle === "artwork") {
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.beginPath();
      ctx.ellipse(dx, dy + 36, 19, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.frame || "#78350f";
      ctx.beginPath();
      ctx.roundRect(dx - 20, dy - 27, 40, 48, 3);
      ctx.fill();
      const art = ctx.createLinearGradient(dx - 16, dy - 23, dx + 16, dy + 17);
      art.addColorStop(0, pal.artTop || "#f9a8d4");
      art.addColorStop(1, pal.artBottom || "#60a5fa");
      ctx.fillStyle = art;
      ctx.fillRect(dx - 16, dy - 23, 32, 40);
      ctx.fillStyle = pal.accent || "#fef3c7";
      ctx.beginPath();
      ctx.arc(dx + 5, dy - 13, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.land || "#166534";
      ctx.beginPath();
      ctx.moveTo(dx - 15, dy + 12);
      ctx.lineTo(dx - 3, dy - 2);
      ctx.lineTo(dx + 4, dy + 7);
      ctx.lineTo(dx + 10, dy);
      ctx.lineTo(dx + 16, dy + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#5b4632";
      ctx.fillRect(dx - 2, dy + 21, 4, 13);
    } else if (rStyle === "bean_rack") {
      ctx.fillStyle = "rgba(0,0,0,0.36)";
      ctx.beginPath();
      ctx.ellipse(dx, dy + 36, 22, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.frame || "#5b4632";
      ctx.fillRect(dx - 19, dy - 22, 3, 56);
      ctx.fillRect(dx + 16, dy - 22, 3, 56);
      [dy - 18, dy, dy + 18].forEach(shelfY => {
        ctx.fillStyle = pal.shelf || "#a16207";
        ctx.fillRect(dx - 21, shelfY, 42, 3);
      });
      const beanColors = [pal.bean1 || "#92400e", pal.bean2 || "#b45309", pal.bean3 || "#78350f"];
      beanColors.forEach((color, index) => {
        const x = dx - 13 + (index % 2) * 17;
        const y = dy - 12 + Math.floor(index / 2) * 18;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(x, y, 12, 10, 3);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.fillRect(x + 2, y + 2, 5, 1.5);
      });
    } else if (rStyle === "bonsai") {
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.beginPath();
      ctx.ellipse(dx, dy + 36, 17, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.pot || "#b45309";
      ctx.beginPath();
      ctx.roundRect(dx - 13, dy + 17, 26, 17, [2, 2, 7, 7]);
      ctx.fill();
      ctx.strokeStyle = pal.trunk || "#78350f";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(dx, dy + 18);
      ctx.lineTo(dx + 1, dy + 2);
      ctx.lineTo(dx - 8, dy - 7);
      ctx.moveTo(dx, dy + 2);
      ctx.lineTo(dx + 9, dy - 10);
      ctx.stroke();
      const sway = Math.sin(sec * 1.3 + dx) * 1.2;
      [ [-9, -9], [1, -17], [10, -12], [0, -6] ].forEach(([ox, oy], index) => {
        ctx.fillStyle = index % 2 ? (pal.leaf2 || "#65a30d") : (pal.leaf1 || "#15803d");
        ctx.beginPath();
        ctx.ellipse(dx + ox + sway, dy + oy, 8, 5, ox * 0.03, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (rStyle === "clock") {
      ctx.fillStyle = "rgba(0,0,0,0.36)";
      ctx.beginPath();
      ctx.ellipse(dx, dy + 36, 16, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.body || "#78350f";
      ctx.beginPath();
      ctx.roundRect(dx - 13, dy - 18, 26, 51, 5);
      ctx.fill();
      ctx.fillStyle = pal.face || "#fef3c7";
      ctx.beginPath();
      ctx.arc(dx, dy - 6, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.hand || "#292524";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(dx, dy - 6);
      ctx.lineTo(dx, dy - 12);
      ctx.moveTo(dx, dy - 6);
      ctx.lineTo(dx + 5, dy - 4);
      ctx.stroke();
      ctx.fillStyle = pal.trim || "#fbbf24";
      ctx.beginPath();
      ctx.arc(dx, dy + 17, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (rStyle === "plant_monstera" || rStyle === "monstera") {
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(dx, dy + 36, 16, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.pot || "#f5f5f4";
      ctx.beginPath();
      ctx.roundRect(dx - 12, dy + 12, 24, 23, [3, 3, 8, 8]);
      ctx.fill();
      ctx.fillStyle = pal.leaf1 || "#15803d";
      ctx.beginPath();
      ctx.ellipse(dx - 9, dy + 2, 8, 14, -0.4, 0, Math.PI * 2);
      ctx.ellipse(dx + 9, dy + 2, 8, 14, 0.4, 0, Math.PI * 2);
      ctx.ellipse(dx, dy - 4, 7, 15, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (rStyle === "lamp") {
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(dx, dy + 36, 15, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.leg || "#3f3026";
      ctx.fillRect(dx - 2, dy - 2, 4, 36);
      ctx.beginPath();
      ctx.ellipse(dx, dy + 35, 12, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.globalAlpha *= lightIntensity;
      const glow = ctx.createRadialGradient(dx, dy - 21, 2, dx, dy - 21, 45);
      glow.addColorStop(0, pal.glow || "rgba(254, 240, 138, 0.42)");
      glow.addColorStop(1, "rgba(254, 240, 138, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(dx, dy - 21, 45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = lightIntensity > 0.05 ? (pal.shade || pal.accent || "#fef3c7") : "#78716c";
      ctx.beginPath();
      ctx.moveTo(dx - 13, dy - 4);
      ctx.lineTo(dx - 9, dy - 24);
      ctx.quadraticCurveTo(dx, dy - 31, dx + 9, dy - 24);
      ctx.lineTo(dx + 13, dy - 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.primary || "#d6a75e";
      ctx.fillRect(dx - 9, dy - 5, 18, 2);
    } else if (rStyle === "mushroom_lamp") {
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(dx, dy + 36, 17, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.leg || "#c7a86c";
      ctx.beginPath();
      ctx.roundRect(dx - 4, dy - 4, 8, 39, 3);
      ctx.fill();
      ctx.fillStyle = pal.shade || pal.primary || "#c2410c";
      ctx.beginPath();
      ctx.ellipse(dx, dy - 9, 19, 13, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(dx + 16, dy - 6);
      ctx.quadraticCurveTo(dx, dy + 1, dx - 16, dy - 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.accent || "#fde68a";
      ctx.beginPath();
      ctx.arc(dx - 7, dy - 11, 2, 0, Math.PI * 2);
      ctx.arc(dx + 5, dy - 15, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(254, 240, 138, ${0.22 * lightIntensity})`;
      ctx.beginPath();
      ctx.ellipse(dx, dy + 1, 21, 17, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (rStyle === "lamp_arch" || rStyle === "lamp_floor_arch") {
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(dx, dy + 36, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1c1917";
      ctx.beginPath();
      ctx.ellipse(dx, dy + 35, 11, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.stem || "#d97706";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(dx, dy + 34);
      ctx.quadraticCurveTo(dx - 4, dy - 22, dx + 14, dy - 26);
      ctx.stroke();

      ctx.save();
      ctx.globalAlpha *= lightIntensity;
      const glow = ctx.createRadialGradient(dx + 14, dy - 20, 2, dx + 14, dy - 20, 48);
      glow.addColorStop(0, pal.glow || "rgba(254, 240, 138, 0.55)");
      glow.addColorStop(1, "rgba(254, 240, 138, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(dx + 14, dy - 20, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = lightIntensity > 0.05 ? (pal.shade || "#fef3c7") : "#78716c";
      ctx.beginPath();
      ctx.arc(dx + 14, dy - 24, 8, Math.PI, 0);
      ctx.fill();
    } else if (rStyle === "shelf_vinyl" || rStyle === "shelf_vinyl_book" || rStyle === "vinyl") {
      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.fillRect(dx - 20, dy + 34, 40, 4);
      ctx.fillStyle = pal.wood || "#451a03";
      ctx.beginPath();
      ctx.roundRect(dx - 18, dy - 8, 36, 43, 3);
      ctx.fill();
      ctx.strokeStyle = pal.trim || "#92400e";
      ctx.lineWidth = 2;
      ctx.strokeRect(dx - 18, dy - 8, 36, 43);
      ctx.fillRect(dx - 16, dy + 12, 32, 3);
      ctx.fillStyle = pal.deck || "#d6d3d1";
      ctx.fillRect(dx - 12, dy - 14, 24, 6);
      ctx.fillStyle = "#1c1917";
      ctx.beginPath();
      ctx.ellipse(dx, dy - 14, 9, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      const colors = ["#f59e0b", "#38bdf8", "#fb7185", "#34d399"];
      colors.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(dx - 13 + i * 6.5, dy + 17, 4.5, 15);
      });
    } else if (rStyle === "coffee_cart" || rStyle === "coffee_station_cart") {
      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.beginPath();
      ctx.ellipse(dx, dy + 37, 24, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.wood || "#78350f";
      ctx.beginPath();
      ctx.roundRect(dx - 20, dy + 4, 40, 26, 3);
      ctx.fill();
      ctx.fillStyle = pal.top || "#b45309";
      ctx.fillRect(dx - 22, dy + 2, 44, 4);
      ctx.fillStyle = "#1c1917";
      ctx.beginPath();
      ctx.arc(dx - 14, dy + 33, 4, 0, Math.PI * 2);
      ctx.arc(dx + 14, dy + 33, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(224, 242, 254, 0.7)";
      ctx.beginPath();
      ctx.roundRect(dx - 14, dy - 9, 11, 11, 2);
      ctx.fill();
      ctx.fillStyle = pal.accent || "#451a03";
      ctx.fillRect(dx - 13, dy - 4, 9, 5);
      ctx.fillStyle = "#fda4af";
      ctx.beginPath();
      ctx.arc(dx + 9, dy - 3, 6.5, Math.PI, 0);
      ctx.fill();
    } else if (rStyle === "dessert_showcase" || rStyle === "dessert_showcase_mini") {
      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.beginPath();
      ctx.ellipse(dx, dy + 37, 25, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.wood || "#5c3216";
      ctx.beginPath();
      ctx.roundRect(dx - 21, dy + 10, 42, 26, 3);
      ctx.fill();
      ctx.fillStyle = pal.glass || "rgba(224, 242, 254, 0.35)";
      ctx.strokeStyle = "#bae6fd";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(dx - 19, dy - 10, 38, 20, [5, 5, 0, 0]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fef3c7";
      ctx.fillRect(dx - 17, dy, 34, 2);
      ctx.fillStyle = "#d97706";
      ctx.beginPath();
      ctx.ellipse(dx - 8, dy - 3, 5.5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff1f2";
      ctx.fillRect(dx + 3, dy - 6, 10, 6);
      ctx.fillStyle = pal.cake || "#f43f5e";
      ctx.beginPath();
      ctx.arc(dx + 8, dy - 7, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (rStyle === "cherry_tree") {
      ctx.fillStyle = "rgba(0,0,0,0.36)";
      ctx.beginPath();
      ctx.ellipse(dx, dy + 37, 18, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.pot || pal.primary || "#f5f5f4";
      ctx.beginPath();
      ctx.roundRect(dx - 13, dy + 13, 26, 23, [3, 3, 9, 9]);
      ctx.fill();
      ctx.strokeStyle = pal.trunk || pal.leg || "#78350f";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(dx, dy + 14);
      ctx.quadraticCurveTo(dx - 9, dy - 1, dx + 2, dy - 20);
      ctx.lineTo(dx + 12, dy - 26);
      ctx.moveTo(dx - 4, dy - 7);
      ctx.lineTo(dx - 15, dy - 18);
      ctx.stroke();
      [[-14, -19], [0, -26], [13, -23], [-5, -12], [15, -12]].forEach(([x, y], i) => {
        ctx.fillStyle = i % 2 ? (pal.leaf2 || "#f9a8d4") : (pal.leaf1 || "#fb7185");
        ctx.beginPath();
        ctx.arc(dx + x, dy + y, i === 1 ? 8 : 6.5, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (rStyle === "olive_tree" || rStyle === "olive_tree_pot") {
      ctx.fillStyle = "rgba(0,0,0,0.36)";
      ctx.beginPath();
      ctx.ellipse(dx, dy + 37, 17, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.pot || "#d6d3d1";
      ctx.beginPath();
      ctx.roundRect(dx - 12, dy + 13, 24, 23, [3, 3, 9, 9]);
      ctx.fill();
      ctx.strokeStyle = "#5c3216";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(dx, dy + 14);
      ctx.quadraticCurveTo(dx - 3, dy - 4, dx + 2, dy - 18);
      ctx.stroke();
      const sway = Math.sin(sec * 1.4 + dx) * 1.5;
      ctx.fillStyle = pal.leaf1 || "#65a30d";
      ctx.beginPath();
      ctx.arc(dx - 8 + sway, dy - 12, 9, 0, Math.PI * 2);
      ctx.arc(dx + 9 + sway, dy - 10, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.leaf2 || "#a3e635";
      ctx.beginPath();
      ctx.arc(dx + sway, dy - 20, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (rStyle === "mirror_arch") {
      // 골드 아치 대형 포토존 거울
      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.beginPath();
      ctx.ellipse(dx, dy + 37, 18, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.frame || "#f59e0b";
      ctx.beginPath();
      ctx.roundRect(dx - 15, dy - 22, 30, 58, [15, 15, 3, 3]);
      ctx.fill();
      ctx.fillStyle = "#bae6fd";
      ctx.beginPath();
      ctx.roundRect(dx - 12, dy - 19, 24, 52, [12, 12, 2, 2]);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(dx - 7, dy - 10);
      ctx.lineTo(dx + 5, dy + 8);
      ctx.stroke();
    } else if (rStyle === "neon_stand") {
      // 빈티지 네온 입간판
      ctx.fillStyle = pal.frame || "#1c1917";
      ctx.beginPath();
      ctx.roundRect(dx - 14, dy - 8, 28, 44, 4);
      ctx.fill();
      const pulse = 0.75 + 0.25 * Math.sin(sec * 4);
      ctx.strokeStyle = pal.neon || "#fbbf24";
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = pulse;
      ctx.strokeRect(dx - 10, dy - 3, 20, 24);
      ctx.beginPath();
      ctx.arc(dx, dy + 9, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (rStyle === "fireplace") {
      // 대리석 LED 벽난로 콘솔
      ctx.fillStyle = pal.mantle || "#f5f5f4";
      ctx.beginPath();
      ctx.roundRect(dx - 22, dy - 4, 44, 40, 3);
      ctx.fill();
      ctx.fillStyle = pal.hearth || "#1c1917";
      ctx.beginPath();
      ctx.roundRect(dx - 13, dy + 8, 26, 28, [8, 8, 0, 0]);
      ctx.fill();
      const flk = 0.8 + 0.2 * Math.sin(sec * 9);
      ctx.fillStyle = pal.flame || "#f97316";
      ctx.beginPath();
      ctx.arc(dx, dy + 26, 7 * flk, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(dx, dy + 28, 4 * flk, 0, Math.PI * 2);
      ctx.fill();
    } else if (rStyle === "roaster_machine") {
      // 적동 로스터 머신
      ctx.fillStyle = "#1c1917";
      ctx.fillRect(dx - 16, dy + 14, 32, 22);
      ctx.fillStyle = pal.copper || "#c2410c";
      ctx.beginPath();
      ctx.roundRect(dx - 14, dy - 4, 28, 20, 6);
      ctx.fill();
      ctx.fillStyle = pal.gold || "#fbbf24";
      ctx.beginPath();
      ctx.moveTo(dx - 8, dy - 16);
      ctx.lineTo(dx + 8, dy - 16);
      ctx.lineTo(dx + 4, dy - 4);
      ctx.lineTo(dx - 4, dy - 4);
      ctx.closePath();
      ctx.fill();
    } else if (rStyle === "piano") {
      // 엔틱 업라이트 피아노
      ctx.fillStyle = pal.body || "#451a03";
      ctx.beginPath();
      ctx.roundRect(dx - 22, dy - 12, 44, 48, 3);
      ctx.fill();
      ctx.fillStyle = pal.keys || "#ffffff";
      ctx.fillRect(dx - 19, dy + 11, 38, 5);
      ctx.fillStyle = pal.brass || "#fbbf24";
      ctx.fillRect(dx - 14, dy - 4, 28, 2);
    } else if (rStyle === "iso_barista_station") {
      ctx.fillStyle = "rgba(0,0,0,0.38)";
      ctx.beginPath();
      ctx.ellipse(dx, dy + 36, 31, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      drawIsoBox(ctx, dx, dy + 2, 52, 24, 18, pal.counter || "#b9814b", pal.counterSide || "#69442e", pal.counterFront || "#875735");
      drawIsoBox(ctx, dx - 5, dy - 19, 30, 18, 19, pal.machine || "#40505a", pal.machineSide || "#202a32", pal.machineFront || "#303d46");
      ctx.fillStyle = pal.display || "#a7f3d0";
      ctx.fillRect(dx - 13, dy - 15, 11, 6);
      ctx.fillStyle = pal.metal || "#d1d5db";
      ctx.fillRect(dx - 1, dy - 10, 3, 12);
      ctx.fillStyle = "#292524";
      ctx.fillRect(dx - 8, dy - 3, 7, 2);
      ctx.fillStyle = pal.cup || "#fff7ed";
      ctx.beginPath();
      ctx.roundRect(dx + 13, dy - 8, 7, 9, 1.5);
      ctx.fill();
      ctx.fillStyle = pal.coffee || "#78350f";
      ctx.fillRect(dx + 13, dy - 5, 7, 3);
    } else if (rStyle === "iso_pendant_cluster") {
      ctx.save();
      ctx.globalAlpha *= lightIntensity;
      const glow = ctx.createRadialGradient(dx, dy - 24, 2, dx, dy - 24, 42);
      glow.addColorStop(0, "rgba(255, 220, 145, 0.26)");
      glow.addColorStop(1, "rgba(255, 220, 145, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(dx, dy - 24, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      [-15, 0, 15].forEach((offset, index) => {
        const lampY = dy - 16 + Math.abs(offset) * 0.16;
        ctx.strokeStyle = pal.cord || "#45352a";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(dx + offset, dy - 38);
        ctx.lineTo(dx + offset, lampY - 5);
        ctx.stroke();
        ctx.fillStyle = pal.shade || "#d6a75e";
        ctx.beginPath();
        ctx.moveTo(dx + offset - 6, lampY - 5);
        ctx.lineTo(dx + offset + 6, lampY - 5);
        ctx.lineTo(dx + offset + 4, lampY + 1);
        ctx.lineTo(dx + offset - 4, lampY + 1);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = lightIntensity > 0.05 ? (index === 1 ? "#fff0bd" : "#ffd78a") : "#78716c";
        ctx.beginPath();
        ctx.ellipse(dx + offset, lampY + 1, 3.5, 1.7, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (rStyle === "iso_planter_tripod") {
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(dx, dy + 35, 29, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      [-18, 0, 18].forEach((offset, index) => {
        const potY = dy + 14 + (index === 1 ? -5 : 0);
        ctx.strokeStyle = pal.stem || "#5b4632";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(dx + offset, potY + 2);
        ctx.lineTo(dx + offset + (index - 1) * 3, potY - 17);
        ctx.stroke();
        ctx.fillStyle = pal.leaf || "#4f8d59";
        ctx.beginPath();
        ctx.ellipse(dx + offset - 5, potY - 12, 6, 3, -0.5, 0, Math.PI * 2);
        ctx.ellipse(dx + offset + 5, potY - 15, 6, 3, 0.5, 0, Math.PI * 2);
        ctx.fill();
        drawIsoBox(ctx, dx + offset, potY, 15, 9, 12, pal.pot || "#d99b72", pal.potSide || "#805747", pal.potFront || "#a86e58");
      });
    }

    ctx.restore();
  }

  function drawCustomerBubble(ctx, cx, cy, customer, phase) {
    const floatY = Math.sin(phase * 3.2) * 2;
    const text = customer.bubbleText;
    ctx.save();
    ctx.font = "bold 11.5px 'Noto Sans KR', sans-serif";
    ctx.textAlign = "center";
    const textW = ctx.measureText(text).width + 22;
    const bx = cx - textW / 2;
    const by = cy - 72 + floatY;
    const bh = 24;

    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.roundRect(bx, by + 2, textW, bh, 9);
    ctx.fill();

    ctx.fillStyle = "rgba(28, 19, 13, 0.94)";
    ctx.beginPath();
    ctx.roundRect(bx, by, textW, bh, 9);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx - 5, by + bh);
    ctx.lineTo(cx, by + bh + 5);
    ctx.lineTo(cx + 5, by + bh);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = customer.isSipping
      ? "rgba(251, 191, 36, 0.85)"
      : (customer.state === "ordering" ? "rgba(52, 211, 153, 0.75)" : "rgba(245, 158, 11, 0.55)");
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(bx, by, textW, bh, 9);
    ctx.stroke();

    ctx.fillStyle = "#fef3c7";
    ctx.fillText(text, cx, by + 16);
    ctx.restore();
  }

  function drawRug(ctx, cx, cy, width, height, item) {
    const style = item?.renderStyle || "amber";
    const palette = item?.palette || {};
    const primary = palette.primary || "#92400e";
    const secondary = palette.secondary || "#b45309";
    const accent = palette.accent || "#fef3c7";
    const trim = palette.trim || palette.leg || "#78350f";
    ctx.save();
    ctx.translate(cx - width / 2, cy - height / 2);
    ctx.scale(width / 100, height / 100);
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(50, 54, 46, 31, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = primary;
    ctx.beginPath();
    if (style === "amber" || style === "woven_wood" || style === "velvet") {
      ctx.ellipse(50, 48, 46, 31, 0, 0, Math.PI * 2);
    } else {
      ctx.roundRect(4, 17, 92, 63, 9);
    }
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    if (style === "amber" || style === "woven_wood" || style === "velvet") {
      ctx.ellipse(50, 48, 43, 28, 0, 0, Math.PI * 2);
    } else {
      ctx.roundRect(7, 20, 86, 57, 6);
    }
    ctx.clip();

    if (style === "check_cream") {
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 6; col++) {
          ctx.fillStyle = (row + col) % 2 ? secondary : accent;
          ctx.globalAlpha = 0.52;
          ctx.fillRect(8 + col * 14, 21 + row * 14, 14, 14);
        }
      }
      ctx.globalAlpha = 1;
    } else if (style === "nordic_blue") {
      ctx.fillStyle = secondary;
      for (let y = 25; y < 74; y += 12) ctx.fillRect(8, y, 84, 4);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, 48);
      ctx.lineTo(50, 28);
      ctx.lineTo(80, 48);
      ctx.lineTo(50, 68);
      ctx.closePath();
      ctx.stroke();
    } else if (style === "forest_green") {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 5; i++) {
        const x = 20 + i * 15;
        ctx.beginPath();
        ctx.moveTo(x, 65);
        ctx.quadraticCurveTo(x + 7, 45, x, 27);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(x - 4, 43, 5, 2.5, -0.5, 0, Math.PI * 2);
        ctx.ellipse(x + 4, 51, 5, 2.5, 0.5, 0, Math.PI * 2);
        ctx.fillStyle = secondary;
        ctx.fill();
      }
    } else if (style === "terracotta" || style === "terrazzo") {
      if (style === "terracotta") {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        for (let x = 15; x <= 85; x += 14) {
          ctx.beginPath();
          ctx.moveTo(x, 21);
          ctx.lineTo(x + 15, 48);
          ctx.lineTo(x, 76);
          ctx.stroke();
        }
      } else {
        const flecks = [secondary, accent, trim, "#60a5fa", "#f472b6"];
        for (let i = 0; i < 24; i++) {
          const x = 12 + ((i * 37 + 11) % 76);
          const y = 24 + ((i * 19 + 7) % 47);
          ctx.fillStyle = flecks[i % flecks.length];
          ctx.globalAlpha = 0.8;
          ctx.beginPath();
          ctx.ellipse(x, y, 1.5 + (i % 3), 1.2 + (i % 2), i, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    } else if (style === "royal_navy") {
      ctx.strokeStyle = trim;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(12, 24, 76, 49);
      ctx.strokeRect(17, 29, 66, 39);
      [[17, 29], [83, 29], [17, 68], [83, 68]].forEach(([x, y]) => {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(x, y - 4);
        ctx.lineTo(x + 4, y);
        ctx.lineTo(x, y + 4);
        ctx.lineTo(x - 4, y);
        ctx.closePath();
        ctx.fill();
      });
    } else if (style === "silk_ivory") {
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(12, 24, 76, 49);
      ctx.strokeRect(17, 29, 66, 39);
      ctx.fillStyle = secondary;
      ctx.globalAlpha = 0.24;
      ctx.beginPath();
      ctx.ellipse(50, 48, 14, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (style === "persian") {
      ctx.strokeStyle = trim;
      ctx.lineWidth = 2;
      ctx.strokeRect(12, 24, 76, 49);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(50, 31);
      ctx.lineTo(66, 48);
      ctx.lineTo(50, 65);
      ctx.lineTo(34, 48);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(50, 48, 7, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === "velvet") {
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 2;
      for (let x = 20; x <= 80; x += 12) {
        ctx.beginPath();
        ctx.moveTo(x, 24);
        ctx.lineTo(x, 72);
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(x, 48, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 2;
      for (let y = 28; y <= 68; y += 8) {
        ctx.beginPath();
        ctx.moveTo(8, y);
        ctx.lineTo(92, y);
        ctx.stroke();
      }
      ctx.strokeStyle = accent;
      for (let x = 16; x <= 88; x += 12) {
        ctx.beginPath();
        ctx.moveTo(x, 20);
        ctx.lineTo(x, 76);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = palette.variant || accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(46, 48);
    ctx.lineTo(50, 44);
    ctx.lineTo(54, 48);
    ctx.lineTo(50, 52);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = trim;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (style === "amber" || style === "woven_wood" || style === "velvet") {
      ctx.ellipse(50, 48, 44, 29, 0, 0, Math.PI * 2);
    } else {
      ctx.roundRect(5, 18, 90, 61, 8);
    }
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(50, 48, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFurniturePreview(previewCtx, furnitureId) {
    const item = getFurnitureById(furnitureId);
    const canvas = previewCtx.canvas;
    if (!item || !canvas || !canvas.width || !canvas.height) return false;
    previewCtx.clearRect(0, 0, canvas.width, canvas.height);
    previewCtx.save();
    const scale = Math.min(canvas.width / 160, canvas.height / 100);
    previewCtx.translate((canvas.width - 160 * scale) / 2, (canvas.height - 100 * scale) / 2);
    previewCtx.scale(scale, scale);
    if (item.category === "table") {
      const centeredStyle = ["floor_low", "coffee_table", "corner_table", "bench", "round_table", "marble_table"].includes(item.renderStyle);
      drawTableSet(previewCtx, centeredStyle ? 68 : 48, 28, item.id, 0, 0, getInteriorLightIntensity(getState()));
    }
    else if (item.category === "decor") drawDecorItem(previewCtx, 80, 48, item.id, 0, getInteriorLightIntensity(getState()));
    else if (item.category === "rug") drawRug(previewCtx, 80, 50, 148, 88, item);
    previewCtx.restore();
    return true;
  }

  function drawNearStreetMotorcycle(ctx, x, y, scale, phase, riderOnBike, direction = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(direction < 0 ? -scale : scale, scale);
    ctx.fillStyle = "rgba(12, 10, 9, 0.65)";
    ctx.beginPath();
    ctx.ellipse(0, 7, 42, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#18212a";
    [-28, 27].forEach(wheelX => {
      ctx.beginPath();
      ctx.arc(wheelX, 7, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#a8b0b6";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wheelX, 7, 4, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.fillStyle = "#d94e39";
    ctx.beginPath();
    ctx.moveTo(-31, -3);
    ctx.lineTo(-16, -24);
    ctx.lineTo(13, -22);
    ctx.lineTo(30, -5);
    ctx.lineTo(24, 2);
    ctx.lineTo(-24, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#f4b65d";
    ctx.fillRect(22, -19, 12, 7);
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(27, -18, 5, 3);
    ctx.strokeStyle = "#222d37";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(20, -20);
    ctx.lineTo(31, -37);
    ctx.lineTo(38, -37);
    ctx.moveTo(-6, -22);
    ctx.lineTo(-4, -35);
    ctx.lineTo(8, -35);
    ctx.stroke();
    ctx.fillStyle = "#202a32";
    ctx.fillRect(-40, -36, 20, 15);
    ctx.fillStyle = "#3991a5";
    ctx.fillRect(-37, -33, 14, 8);
    if (riderOnBike) {
      ctx.fillStyle = "#243746";
      ctx.beginPath();
      ctx.moveTo(-9, -27);
      ctx.lineTo(-6, -54);
      ctx.lineTo(15, -52);
      ctx.lineTo(23, -25);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#f1c7a6";
      ctx.beginPath();
      ctx.ellipse(2, -64, 13, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#172a39";
      ctx.beginPath();
      ctx.arc(2, -67, 15, Math.PI, Math.PI * 2);
      ctx.lineTo(17, -61);
      ctx.lineTo(-12, -61);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#71c8d6";
      ctx.fillRect(8, -65, 7, 4);
    }
    if (phase < 1.6 || phase > 5.3) {
      for (let puff = 0; puff < 3; puff++) {
        const drift = ((phase * 16 + puff * 8) % 24);
        ctx.fillStyle = `rgba(190, 198, 198, ${0.42 - puff * 0.09})`;
        ctx.beginPath();
        ctx.arc(-47 - drift, -2 - puff * 2, 2.5 + puff, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawNearStreetPedestrian(ctx, rect, pedestrian, scale) {
    if (!pedestrian || typeof pedestrian !== "object") return;
    const x = rect.x + pedestrian.x * rect.width;
    const sprite = sprites[`cust_${Math.max(0, Math.min(3, Number(pedestrian.appearanceIndex) || 0))}`];
    if (!isSpriteReady(`cust_${Math.max(0, Math.min(3, Number(pedestrian.appearanceIndex) || 0))}`)) return;
    if (x < rect.x - 40 || x > rect.x + rect.width + 40) return;
    const sillY = rect.y + rect.height;
    const spriteWidth = CAFE_CHARACTER_SIZE * 0.75 * scale;
    const spriteHeight = spriteWidth * sprite.naturalHeight / Math.max(1, sprite.naturalWidth);
    const visibleHeight = spriteHeight * 0.65;
    const imageY = sillY - visibleHeight;
    ctx.imageSmoothingEnabled = true;
    if (pedestrian.direction < 0) {
      ctx.save();
      ctx.translate(x, 0);
      ctx.scale(-1, 1);
      ctx.translate(-x, 0);
      ctx.drawImage(sprite, Math.round(x - spriteWidth / 2), Math.round(imageY), Math.round(spriteWidth), Math.round(spriteHeight));
      ctx.restore();
      return;
    }
    ctx.drawImage(sprite, Math.round(x - spriteWidth / 2), Math.round(imageY), Math.round(spriteWidth), Math.round(spriteHeight));
  }

  function drawNearStreetMotorcycleWindow(ctx, rect, bike) {
    const x = rect.x + bike.x * rect.width;
    const sillY = rect.y + rect.height;
    const scale = Math.max(0.52, Math.min(0.72, rect.height / 390));
    drawNearStreetMotorcycle(ctx, x, sillY + 10, scale, Number(bike.phase) || 0, true, bike.direction);
  }

  function drawWindowWeather(ctx, rect, weather, sec) {
    if (weather !== "rain" && weather !== "snow") return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.width, rect.height);
    ctx.clip();
    for (let particle = 0; particle < 24; particle++) {
      const x = rect.x + ((particle * 83 + sec * (weather === "rain" ? 65 : 10)) % 100) * rect.width / 100;
      const y = rect.y + ((particle * 47 + sec * (weather === "rain" ? 115 : 28)) % 70) * rect.height / 100;
      if (weather === "rain") {
        ctx.strokeStyle = "rgba(186, 230, 253, 0.65)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 2, y + 7);
        ctx.stroke();
      } else {
        ctx.fillStyle = "rgba(255,255,255,0.82)";
        ctx.beginPath();
        ctx.arc(x, y, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawCafeWindowTraffic(ctx, rect, state, sec) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.width, rect.height);
    ctx.clip();
    const layers = getCafeWindowStreetLayers(rect);
    const { sidewalkY, roadY, foregroundY } = layers;
    ctx.fillStyle = "rgba(186, 168, 139, 0.70)";
    ctx.fillRect(rect.x, sidewalkY, rect.width, rect.height * 0.12);
    ctx.fillStyle = "rgba(44, 49, 55, 0.85)";
    ctx.fillRect(rect.x, roadY - 2, rect.width, rect.height * 0.10);
    ctx.fillStyle = "rgba(255, 232, 174, 0.58)";
    ctx.fillRect(rect.x, sidewalkY, rect.width, 2);
    const rawTraffic = typeof window.getCafeStreetTrafficActors === "function"
      ? window.getCafeStreetTrafficActors(sec)
      : null;
    const traffic = rawTraffic && typeof rawTraffic === "object" ? rawTraffic : {};
    const motorcycles = Array.isArray(traffic.motorcycles) ? traffic.motorcycles : [];
    const pedestrians = Array.isArray(traffic.pedestrians) ? traffic.pedestrians : [];
    motorcycles.forEach((bike, index) => {
      drawSafely(`street motorcycle ${index}`, () => drawNearStreetMotorcycleWindow(ctx, rect, bike));
    });
    const rawRiders = typeof window.getCafeRoomRiders === "function" ? window.getCafeRoomRiders() : [];
    const riders = Array.isArray(rawRiders) ? rawRiders : [];
    riders.forEach((rider, index) => {
      if (!rider || typeof rider !== "object") return;
      const elapsed = sec - rider.startedAt;
      if (elapsed < 0 || elapsed > 7.2) return;
      const bikeX = elapsed < 1.6
        ? 1.14 - 0.31 * (elapsed / 1.6)
        : elapsed < 5.3
          ? 0.83
          : 0.83 + 0.34 * Math.min(1, (elapsed - 5.3) / 1.9);
      drawSafely(`delivery rider ${index}`, () => drawNearStreetMotorcycleWindow(ctx, rect, { x: bikeX, direction: elapsed < 1.6 ? -1 : 1, phase: elapsed }));
    });
    let lastPedestrianX = -Infinity;
    pedestrians.slice().filter(pedestrian => pedestrian && typeof pedestrian === "object")
      .sort((a, b) => a.x - b.x).forEach((pedestrian, index) => {
      const x = rect.x + pedestrian.x * rect.width;
      if (x - lastPedestrianX < 110) return;
      drawSafely(`street pedestrian ${index}`, () => drawNearStreetPedestrian(ctx, rect, pedestrian, pedestrian.scale));
      lastPedestrianX = x;
    });
    ctx.restore();
  }

  function drawCafeWindowScenery(ctx, rect, state, sec, locationId) {
    const time = getCafeSkyColors(state);
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.width, rect.height);
    ctx.clip();
    const sky = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.height * 0.78);
    sky.addColorStop(0, time.skyTop);
    sky.addColorStop(0.55, time.skyMid);
    sky.addColorStop(1, time.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height);

    const horizonY = rect.y + rect.height * 0.72;
    if (time.hourF >= 5.3 && time.hourF <= 19.6 && state.weather !== "rain") {
      const progress = (time.hourF - 5.3) / (19.6 - 5.3);
      const x = rect.x + rect.width * (0.20 + progress * 0.62);
      const y = rect.y + rect.height * (0.48 - Math.sin(progress * Math.PI) * 0.34);
      ctx.fillStyle = state.weather === "cloudy" ? "rgba(255, 230, 160, 0.45)" : "#ffe687";
      ctx.beginPath();
      ctx.arc(x, y, Math.max(6, rect.width * 0.012), 0, Math.PI * 2);
      ctx.fill();
    } else if (time.isNight && state.weather !== "rain") {
      for (let star = 0; star < 18; star++) {
        const x = rect.x + ((star * 197) % 100) * rect.width / 100;
        const y = rect.y + (0.08 + ((star * 67) % 34) / 100) * rect.height;
        ctx.fillStyle = `rgba(255,255,255,${0.42 + Math.abs(Math.sin(sec + star)) * 0.48})`;
        ctx.fillRect(x, y, 1.5, 1.5);
      }
      const moonProgress = (time.hourF >= 18.7 ? time.hourF - 18.7 : time.hourF + 5.3) / 11.6;
      const moonX = rect.x + rect.width * (0.24 + Math.min(1, moonProgress) * 0.54);
      const moonY = rect.y + rect.height * (0.18 + Math.sin(Math.min(1, moonProgress) * Math.PI) * 0.08);
      ctx.fillStyle = "rgba(255, 250, 203, 0.9)";
      ctx.beginPath();
      ctx.arc(moonX, moonY, Math.max(5, rect.width * 0.009), 0, Math.PI * 2);
      ctx.fill();
    }

    for (let cloud = 0; cloud < 4; cloud++) {
      const cloudX = rect.x + (((sec * 0.006 + cloud * 0.31) % 1.3) - 0.15) * rect.width;
      const cloudY = rect.y + rect.height * (0.20 + (cloud % 2) * 0.16);
      const cloudWidth = rect.width * (0.045 + (cloud % 2) * 0.012);
      ctx.fillStyle = time.isNight || state.weather === "rain" || state.weather === "cloudy"
        ? "rgba(116, 132, 151, 0.55)"
        : "rgba(255, 255, 255, 0.72)";
      ctx.beginPath();
      ctx.ellipse(cloudX, cloudY, cloudWidth, cloudWidth * 0.34, 0, 0, Math.PI * 2);
      ctx.ellipse(cloudX - cloudWidth * 0.42, cloudY + 1, cloudWidth * 0.52, cloudWidth * 0.28, 0, 0, Math.PI * 2);
      ctx.ellipse(cloudX + cloudWidth * 0.42, cloudY + 1, cloudWidth * 0.48, cloudWidth * 0.29, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawWindowWeather(ctx, rect, state.weather, sec);
    drawLocationWindowScenery(ctx, {
      w: window.innerWidth,
      h: window.innerHeight,
      horizonY,
      isNight: time.isNight,
      isSunset: time.isSunset,
      seasonIdx: state.seasonIdx,
      weather: state.weather,
      sec,
      locationId,
      clipRect: rect
    });
    drawCafeWindowTraffic(ctx, rect, state, sec);
    ctx.restore();
  }

  function updateCafeRoomRiders(sec, sceneState) {
    const rawRiders = typeof window.getCafeRoomRiders === "function" ? window.getCafeRoomRiders() : [];
    const riders = Array.isArray(rawRiders) ? rawRiders : [];
    const orders = Array.isArray(sceneState?.deliveryOrders) ? sceneState.deliveryOrders : [];
    orders
      .filter(order => order && order.status === "packed")
      .forEach(order => {
        if (!riders.some(rider => rider && rider.orderId === order.id) && typeof window.spawnCafeRoomRider === "function") {
          window.spawnCafeRoomRider(order.id);
        }
      });
    for (let index = riders.length - 1; index >= 0; index--) {
      const rider = riders[index];
      if (!rider || typeof rider !== "object") {
        riders.splice(index, 1);
        continue;
      }
      const elapsed = sec - rider.startedAt;
      const pickupAt = rider.orderId ? 3.0 : 3.65;
      if (elapsed >= pickupAt && !rider.pickupDone) {
        rider.hasPickupBag = rider.orderId
          ? Boolean(window.completePackedDeliveryOrder?.(rider.orderId))
          : Boolean(window.takeCafeRoomPickupBag?.());
        rider.pickupDone = true;
      }
      if (elapsed > (rider.orderId ? 4.8 : 7.2)) riders.splice(index, 1);
    }
  }

  function drawCafeRoomPixelScene(sceneCtx, state, w, h, sec, decorCatalog = []) {
    const room = state.activeRoom;
    const wallBottom = h * 0.61;
    const minute = ((Number(state.minuteOfDay) || 0) % 1440 + 1440) % 1440;
    const hour = minute / 60;
    const isNight = hour >= 19.5 || hour < 5.5;
    const isSunset = hour >= 16.2 && hour < 19.8;
    const light = getInteriorLightIntensity(state);
    const locationId = state.activeViewLocationId || state.hqLocationId || "incheon_guwol";

    sceneCtx.save();
    sceneCtx.clearRect(0, 0, w, h);
    sceneCtx.fillStyle = "#d9c5a5";
    sceneCtx.fillRect(0, 0, w, h);

    // Warm cream wallpaper with the same narrow wood-panel rhythm as the main hall.
    const roomTheme = state.roomThemes?.[room] || {};
    const wallpaper = ROOM_WALLPAPER_PRESETS.some(preset => preset.color === roomTheme.wall)
      ? roomTheme.wall
      : ROOM_WALLPAPER_PRESETS[0].color;
    sceneCtx.fillStyle = wallpaper;
    sceneCtx.fillRect(0, 0, w, wallBottom);
    for (let x = 0; x < w; x += 38) {
      sceneCtx.fillStyle = x % 76 === 0 ? "rgba(55, 38, 27, 0.13)" : "rgba(255, 246, 220, 0.20)";
      sceneCtx.fillRect(x, 0, 3, wallBottom);
      sceneCtx.fillStyle = "rgba(108, 72, 43, 0.08)";
      sceneCtx.fillRect(x + 5, 0, 1, wallBottom);
    }
    sceneCtx.fillStyle = "#815637";
    sceneCtx.fillRect(0, wallBottom - 11, w, 14);
    sceneCtx.fillStyle = "#c69b68";
    sceneCtx.fillRect(0, wallBottom - 14, w, 4);

    // Match the main hall's trapezoid floor, vanishing point, and tile grid.
    const floorTopLeft = w * 0.16;
    const floorTopRight = w * 0.84;
    const floorBottomLeft = w * 0.015;
    const floorBottomRight = w * 0.985;
    const floorBottom = h * 0.97;
    const floorColor = ROOM_FLOOR_PRESETS.some(preset => preset.color === roomTheme.floor)
      ? roomTheme.floor
      : (/^#[0-9a-f]{6}$/i.test(state.floorColor || "") ? state.floorColor : "#784b2b");
    const floorGradient = sceneCtx.createLinearGradient(0, wallBottom, 0, floorBottom);
    floorGradient.addColorStop(0, "#493327");
    floorGradient.addColorStop(1, floorColor);
    sceneCtx.fillStyle = floorGradient;
    sceneCtx.fillRect(0, wallBottom, w, h - wallBottom);
    sceneCtx.save();
    sceneCtx.beginPath();
    sceneCtx.moveTo(floorTopLeft, wallBottom);
    sceneCtx.lineTo(floorTopRight, wallBottom);
    sceneCtx.lineTo(floorBottomRight, floorBottom);
    sceneCtx.lineTo(floorBottomLeft, floorBottom);
    sceneCtx.closePath();
    sceneCtx.fillStyle = floorColor;
    sceneCtx.fill();
    sceneCtx.clip();
    sceneCtx.strokeStyle = "rgba(245, 196, 128, 0.18)";
    sceneCtx.lineWidth = 1;
    for (let row = 1; row < 8; row++) {
      const ratio = row / 8;
      const y = wallBottom + (floorBottom - wallBottom) * ratio;
      const left = floorTopLeft + (floorBottomLeft - floorTopLeft) * ratio;
      const right = floorTopRight + (floorBottomRight - floorTopRight) * ratio;
      sceneCtx.beginPath();
      sceneCtx.moveTo(left, y);
      sceneCtx.lineTo(right, y);
      sceneCtx.stroke();
    }
    for (let col = 1; col < 12; col++) {
      const ratio = col / 12;
      sceneCtx.beginPath();
      sceneCtx.moveTo(floorTopLeft + (floorTopRight - floorTopLeft) * ratio, wallBottom);
      sceneCtx.lineTo(floorBottomLeft + (floorBottomRight - floorBottomLeft) * ratio, floorBottom);
      sceneCtx.stroke();
    }
    sceneCtx.restore();
    sceneCtx.fillStyle = "#4a2713";
    sceneCtx.fillRect(0, wallBottom, w, 6);
    sceneCtx.fillStyle = "#c69b68";
    sceneCtx.fillRect(0, wallBottom + 6, w, 3);

    // Ceiling spots cast soft warm light into both rooms.
    [0.28, 0.70].forEach((cx, index) => {
      const x = w * cx;
      const glow = sceneCtx.createRadialGradient(x, h * 0.26, 2, x, h * 0.38, w * 0.25);
      glow.addColorStop(0, `rgba(255, 226, 151, ${0.17 * light})`);
      glow.addColorStop(1, "rgba(255, 226, 151, 0)");
      sceneCtx.fillStyle = glow;
      sceneCtx.beginPath();
      sceneCtx.moveTo(x - w * 0.11, h * 0.13);
      sceneCtx.lineTo(x + w * 0.11, h * 0.13);
      sceneCtx.lineTo(x + w * 0.22, wallBottom);
      sceneCtx.lineTo(x - w * 0.22, wallBottom);
      sceneCtx.closePath();
      sceneCtx.fill();
      sceneCtx.fillStyle = index ? "#f6d884" : "#f8dfa3";
      sceneCtx.fillRect(x - 11, h * 0.115, 22, 5);
    });

    const drawWindow = rect => {
      drawCafeWindowScenery(sceneCtx, rect, state, sec, locationId);
      sceneCtx.fillStyle = "#573922";
      sceneCtx.fillRect(rect.x - 6, rect.y - 6, rect.width + 12, 7);
      sceneCtx.fillRect(rect.x - 6, rect.y + rect.height - 1, rect.width + 12, 8);
      sceneCtx.fillRect(rect.x - 6, rect.y, 7, rect.height);
      sceneCtx.fillRect(rect.x + rect.width - 1, rect.y, 7, rect.height);
      sceneCtx.fillStyle = "rgba(255, 240, 203, 0.55)";
      sceneCtx.fillRect(rect.x + rect.width * 0.5 - 2, rect.y, 4, rect.height);
      sceneCtx.fillRect(rect.x, rect.y + rect.height * 0.55, rect.width, 3);
    };

    const depthItems = [];
    const addDepthItem = (footY, draw) => depthItems.push({ footY, draw });
    const drawRoomBox = (x, footY, boxWidth, boxHeight, depth, colors) => {
      const side = Math.max(4, depth * 0.42);
      sceneCtx.fillStyle = "rgba(18, 11, 7, 0.32)";
      sceneCtx.beginPath();
      sceneCtx.ellipse(x + boxWidth * 0.52, footY + 3, boxWidth * 0.58, Math.max(4, depth * 0.30), 0, 0, Math.PI * 2);
      sceneCtx.fill();
      sceneCtx.fillStyle = colors.front;
      sceneCtx.fillRect(x, footY - boxHeight, boxWidth, boxHeight);
      sceneCtx.fillStyle = colors.side;
      sceneCtx.beginPath();
      sceneCtx.moveTo(x + boxWidth, footY - boxHeight);
      sceneCtx.lineTo(x + boxWidth + side, footY - boxHeight - depth);
      sceneCtx.lineTo(x + boxWidth + side, footY - depth);
      sceneCtx.lineTo(x + boxWidth, footY);
      sceneCtx.closePath();
      sceneCtx.fill();
      sceneCtx.fillStyle = colors.top;
      sceneCtx.beginPath();
      sceneCtx.moveTo(x, footY - boxHeight);
      sceneCtx.lineTo(x + side, footY - boxHeight - depth);
      sceneCtx.lineTo(x + boxWidth + side, footY - boxHeight - depth);
      sceneCtx.lineTo(x + boxWidth, footY - boxHeight);
      sceneCtx.closePath();
      sceneCtx.fill();
      sceneCtx.strokeStyle = "rgba(42, 24, 12, 0.85)";
      sceneCtx.lineWidth = 2;
      sceneCtx.strokeRect(x, footY - boxHeight, boxWidth, boxHeight);
      sceneCtx.strokeStyle = "rgba(255, 220, 160, 0.56)";
      sceneCtx.lineWidth = 1;
      sceneCtx.beginPath();
      sceneCtx.moveTo(x + 2, footY - boxHeight + 3);
      sceneCtx.lineTo(x + boxWidth - 2, footY - boxHeight + 3);
      sceneCtx.stroke();
    };
    const drawPixelWindow = rect => {
      drawWindow(rect);
      sceneCtx.strokeStyle = "#382316";
      sceneCtx.lineWidth = 3;
      sceneCtx.strokeRect(rect.x, rect.y, rect.width, rect.height);
    };

    if (room === "left") {
      const doorHeight = Math.min(h * 0.16, 112);
      const doorWidth = Math.min(w * 0.10, 76);
      const door = { x: w * 0.055, y: wallBottom - doorHeight, width: doorWidth, height: doorHeight };
      sceneCtx.fillStyle = "#4a2d1b";
      sceneCtx.fillRect(door.x - 7, door.y - 6, door.width + 14, door.height + 12);
      sceneCtx.fillStyle = "#875b34";
      sceneCtx.fillRect(door.x - 3, door.y - 3, door.width + 6, door.height + 6);
      drawPixelWindow(door);
      sceneCtx.fillStyle = "#d8b274";
      sceneCtx.fillRect(door.x + door.width * 0.79, door.y + door.height * 0.50, 5, 14);
      sceneCtx.fillStyle = "#f4d276";
      sceneCtx.fillRect(door.x + door.width * 0.80, door.y + door.height * 0.54, 3, 5);
      sceneCtx.fillStyle = "#81512c";
      sceneCtx.fillRect(door.x + door.width * 0.31, door.y - 15, door.width * 0.38, 10);
      sceneCtx.fillStyle = "#fff1c8";
      sceneCtx.font = "bold 9px sans-serif";
      sceneCtx.textAlign = "center";
      sceneCtx.textBaseline = "middle";
      sceneCtx.fillText("OPEN", door.x + door.width * 0.50, door.y - 10);
      sceneCtx.fillStyle = "#b98248";
      sceneCtx.fillRect(door.x + door.width * 0.48, door.y - 22, 4, 7);
      const packX = w * 0.20;
      const packWidth = Math.min(w * 0.30, 310);
      const packHeight = Math.min(h * 0.075, 62);
      const packDepth = Math.min(h * 0.025, 20);
      const packFoot = h * 0.67;
      addDepthItem(packFoot, () => {
        drawRoomBox(packX, packFoot, packWidth, packHeight, packDepth, {
          front: "#81512c", side: "#55351f", top: "#c28b4d"
        });
        sceneCtx.fillStyle = "#e3b878";
        sceneCtx.fillRect(packX + 3, packFoot - packHeight - packDepth + 3, packWidth - 8, 3);
        sceneCtx.fillStyle = "rgba(76, 43, 22, 0.68)";
        [0.22, 0.48, 0.74].forEach(ratio => {
          const grainY = packFoot - packHeight * ratio;
          sceneCtx.fillRect(packX + 5, grainY, packWidth - 12, 1);
        });
        const packedOrders = typeof window.getCafeRoomPackedOrders === "function" ? window.getCafeRoomPackedOrders() : [];
        const legacyBagCount = Number(window.getCafeRoomPickupBagCount?.()) || 0;
        const bagCount = Math.min(8, packedOrders.length + legacyBagCount);
        for (let bag = 0; bag < bagCount; bag++) {
          const bagWidth = Math.min(19, packWidth / Math.max(1, bagCount + 1));
          const bagX = packX + packWidth * ((bag + 0.5) / Math.max(1, bagCount));
          const bagY = packFoot - packHeight - packDepth;
          sceneCtx.fillStyle = "#b9854f";
          sceneCtx.beginPath();
          sceneCtx.moveTo(bagX + bagWidth * 0.26, bagY - 19);
          sceneCtx.lineTo(bagX + bagWidth * 0.72, bagY - 19);
          sceneCtx.lineTo(bagX + bagWidth, bagY);
          sceneCtx.lineTo(bagX, bagY);
          sceneCtx.closePath();
          sceneCtx.fill();
          sceneCtx.fillStyle = "#e7d4b5";
          sceneCtx.fillRect(bagX + 1, bagY - 16, bagWidth - 2, 15);
          sceneCtx.strokeStyle = "#94633d";
          sceneCtx.lineWidth = 1.5;
          sceneCtx.beginPath();
          sceneCtx.arc(bagX + bagWidth * 0.5, bagY - 15, bagWidth * 0.18, Math.PI, 0);
          sceneCtx.stroke();
          sceneCtx.fillStyle = "#fff4d8";
          sceneCtx.fillRect(bagX + 2, bagY - 10, bagWidth - 4, 6);
          const order = packedOrders[bag];
          sceneCtx.fillStyle = "#694523";
          sceneCtx.font = "bold 5px sans-serif";
          sceneCtx.textAlign = "center";
          sceneCtx.textBaseline = "middle";
          sceneCtx.fillText(order ? String(order.id).slice(-4) : "TOGO", bagX + bagWidth / 2, bagY - 7);
        }
        const signX = packX + packWidth * 0.40;
        const signY = packFoot - packHeight - packDepth - 24;
        sceneCtx.fillStyle = "#573922";
        sceneCtx.fillRect(signX, signY + 5, packWidth * 0.20, 17);
        sceneCtx.fillStyle = "#e4c28a";
        sceneCtx.fillRect(signX + 2, signY + 7, packWidth * 0.20 - 4, 12);
        sceneCtx.fillStyle = "#573922";
        sceneCtx.font = "bold 7px sans-serif";
        sceneCtx.textAlign = "center";
        sceneCtx.textBaseline = "middle";
        sceneCtx.fillText("PICKUP", signX + packWidth * 0.10, signY + 13);
        sceneCtx.fillStyle = "#b9854f";
        sceneCtx.beginPath();
        sceneCtx.ellipse(packX + packWidth * 0.10, packFoot - packHeight - packDepth - 2, 10, 4, 0, 0, Math.PI * 2);
        sceneCtx.fill();
        sceneCtx.strokeStyle = "#d8b274";
        sceneCtx.beginPath();
        sceneCtx.ellipse(packX + packWidth * 0.10, packFoot - packHeight - packDepth - 5, 8, 3, 0, Math.PI, Math.PI * 2);
        sceneCtx.stroke();
      });
      const shelfX = w * 0.70;
      const shelfWidth = Math.min(w * 0.11, 118);
      const shelfHeight = Math.min(h * 0.12, 108);
      const shelfDepth = Math.min(h * 0.035, 30);
      const shelfFoot = h * 0.70;
      addDepthItem(shelfFoot, () => {
        drawRoomBox(shelfX, shelfFoot, shelfWidth, shelfHeight, shelfDepth, { front: "#684024", side: "#422817", top: "#b77b42" });
        [0, 1, 2].forEach(row => {
          const shelfY = shelfFoot - shelfHeight * (0.22 + row * 0.30);
          sceneCtx.fillStyle = row % 2 ? "#c08a4d" : "#9c6738";
          sceneCtx.fillRect(shelfX + 4, shelfY, shelfWidth - 8, 4);
          sceneCtx.fillStyle = "#614028";
          sceneCtx.fillRect(shelfX + 9, shelfY - 14, 14, 13);
          sceneCtx.fillStyle = "#c39a61";
          sceneCtx.fillRect(shelfX + 11, shelfY - 12, 10, 8);
          sceneCtx.fillStyle = "#754532";
          sceneCtx.fillRect(shelfX + 31, shelfY - 13, 7, 13);
          sceneCtx.fillStyle = "#ddb776";
          sceneCtx.fillRect(shelfX + 33, shelfY - 10, 3, 8);
        });
      });
      addDepthItem(h * 0.72, () => {
        drawRoomBox(w * 0.83, h * 0.72, Math.min(w * 0.075, 82), h * 0.075, h * 0.025, { front: "#4b3022", side: "#302219", top: "#bd8049" });
        sceneCtx.fillStyle = "#30241d";
        sceneCtx.fillRect(w * 0.846, h * 0.635, w * 0.043, h * 0.030);
        sceneCtx.fillStyle = "#d08438";
        sceneCtx.fillRect(w * 0.853, h * 0.646, w * 0.029, h * 0.016);
        sceneCtx.fillStyle = "#e4c28a";
        sceneCtx.fillRect(w * 0.865, h * 0.617, w * 0.008, h * 0.024);
      });
      if (state.employees?.delivery) addDepthItem(h * 0.72, () => {
        window.drawCafeRoomPixelCharacter(sceneCtx, w * 0.48, h * 0.72, { isStaff: true, yRatio: 0.72 }, sec, { staff: true, width: CAFE_CHARACTER_SIZE });
        drawRoomSpeechBubble(sceneCtx, w * 0.48, h * 0.72 - 73, "포장 대기 중 📦");
      });
      if (state.employees?.warehouse) addDepthItem(h * 0.72, () => {
        window.drawCafeRoomPixelCharacter(sceneCtx, w * 0.95, h * 0.78, { appearanceIndex: 2, isStaff: true, yRatio: 0.78 }, sec, { staff: true, width: CAFE_CHARACTER_SIZE });
        drawRoomSpeechBubble(sceneCtx, w * 0.95, h * 0.78 - 73, "재고 정리 중 🗃️");
      });
    } else if (room === "right") {
      const rightWindow = { x: w * 0.13, y: h * 0.13, width: w * 0.74, height: h * 0.40 };
      drawPixelWindow(rightWindow);
      const unlocked = Array.isArray(state.unlockedRooms) && state.unlockedRooms.includes("right");
      if (!unlocked) {
        sceneCtx.fillStyle = "rgba(33, 25, 19, 0.9)";
        sceneCtx.fillRect(w * 0.24, h * 0.60, w * 0.52, h * 0.13);
        sceneCtx.strokeStyle = "#d9a85d";
        sceneCtx.lineWidth = 2;
        sceneCtx.strokeRect(w * 0.24, h * 0.60, w * 0.52, h * 0.13);
        sceneCtx.fillStyle = "#fff1c8";
        sceneCtx.font = "bold 15px sans-serif";
        sceneCtx.textAlign = "center";
        sceneCtx.textBaseline = "middle";
        sceneCtx.fillText("시즌 이벤트 스튜디오", w * 0.50, h * 0.645);
        sceneCtx.font = "11px sans-serif";
        sceneCtx.fillStyle = "#e8d4b0";
        sceneCtx.fillText("확장 후 클래스·팝업 전용 공간으로 운영할 수 있습니다", w * 0.50, h * 0.685, w * 0.48);
      } else {
        const tableX = w * 0.15;
        const tableFoot = h * 0.85;
        const tableWidth = w * 0.53;
        addDepthItem(tableFoot, () => {
          drawRoomBox(tableX, tableFoot, tableWidth, h * 0.14, h * 0.06, { front: "#684024", side: "#422817", top: "#c28b4d" });
          for (let seat = 0; seat < 4; seat++) {
            const seatX = tableX + tableWidth * (0.12 + seat * 0.23);
            drawRoomBox(seatX, tableFoot + 2, w * 0.055, h * 0.06, h * 0.02, { front: "#583822", side: "#382315", top: "#9b6738" });
          }
        });
        addDepthItem(h * 0.77, () => {
          drawRoomBox(w * 0.73, h * 0.77, w * 0.17, h * 0.13, h * 0.045, { front: "#744b2b", side: "#4a2d1b", top: "#c28b4d" });
          drawRoomBox(w * 0.77, h * 0.64, w * 0.035, h * 0.09, h * 0.025, { front: "#352820", side: "#241a15", top: "#d0a56c" });
          drawRoomBox(w * 0.83, h * 0.64, w * 0.04, h * 0.10, h * 0.025, { front: "#d8c29a", side: "#a68b63", top: "#f0dfc2" });
        });
        addDepthItem(h * 0.87, () => {
          sceneCtx.fillStyle = "#684024";
          sceneCtx.fillRect(w * 0.88, h * 0.79, 5, h * 0.07);
          sceneCtx.fillStyle = "#326344";
          sceneCtx.fillRect(w * 0.85, h * 0.72, w * 0.10, h * 0.055);
          sceneCtx.fillStyle = "#477a4f";
          sceneCtx.fillRect(w * 0.875, h * 0.68, w * 0.05, h * 0.09);
        });
      }
    }

    if (Array.isArray(decorCatalog)) {
      (state.roomDecor?.[room] || []).forEach(id => {
        const decor = decorCatalog.find(item => item.id === id);
        if (decor && decor.id !== "room_left_packing_table") addDepthItem(h * 0.76, () => drawRoomDecor(sceneCtx, state, w, h, decorCatalog, id));
      });
    }
    const roomCustomers = typeof window.getCafeRoomCustomers === "function" ? window.getCafeRoomCustomers() : [];
    const customers = Array.isArray(roomCustomers) ? roomCustomers.filter(customer => customer && typeof customer === "object") : [];
    const visibleStages = room === "left"
      ? ["left_entry", "left_exit", "event_left", "event_left_exit"]
      : ["event_right", "event_right_exit_travel"];
    customers.filter(customer => visibleStages.includes(customer.roomStage)).forEach(customer => {
      addDepthItem((Number(customer.yRatio) || 0.80) * h, () => {
        sceneCtx.fillStyle = "rgba(0,0,0,0.28)";
        sceneCtx.beginPath();
        sceneCtx.ellipse(customer.x * w, customer.yRatio * h + 8, 16, 5, 0, 0, Math.PI * 2);
        sceneCtx.fill();
        window.drawCafeRoomPixelCharacter(sceneCtx, customer.x * w, customer.yRatio * h, customer, sec);
        if (customer.isTakeout && customer.hasPickupBag) {
          sceneCtx.fillStyle = "#bc8551";
          sceneCtx.fillRect(customer.x * w + 11, customer.yRatio * h - 24, 10, 13);
        }
        if (customer.isTakeout && customer.hasPickupBag) {
          sceneCtx.font = "bold 10px sans-serif";
          sceneCtx.textAlign = "center";
          sceneCtx.fillStyle = "#fff7ed";
          sceneCtx.fillText("🛍️ 포장 픽업!", customer.x * w, customer.yRatio * h - 48);
        }
      });
    });
    const roomRiders = typeof window.getCafeRoomRiders === "function" ? window.getCafeRoomRiders() : [];
    const riders = Array.isArray(roomRiders) ? roomRiders.filter(rider => rider && typeof rider === "object") : [];
    if (room === "left") riders.forEach(rider => {
      const elapsed = sec - rider.startedAt;
      const duration = rider.orderId ? 4.8 : 7.2;
      if (elapsed < (rider.orderId ? 0 : 1.7) || elapsed > duration) return;
      const approach = rider.orderId
        ? Math.min(1, elapsed / 1.8)
        : Math.min(1, (elapsed - 1.7) / 1.95);
      const leaving = rider.orderId
        ? Math.max(0, Math.min(1, (elapsed - 3.0) / 1.8))
        : Math.max(0, Math.min(1, (elapsed - 3.65) / 1.7));
      const counterX = 0.37;
      const x = rider.orderId
        ? elapsed < 3.0
          ? 0.105 + (counterX - 0.105) * approach
          : counterX + (0.105 - counterX) * leaving
        : 0.105 + 0.20 * (elapsed < 3.65 ? approach : 1 - leaving);
      const yRatio = rider.orderId ? 0.80 - 0.04 * Math.min(1, elapsed / 1.8) : 0.75;
      const y = h * yRatio;
      addDepthItem(y, () => {
        const collecting = rider.orderId
          ? elapsed >= 1.8 && elapsed < 3.0
          : elapsed >= 3.6 && elapsed < 5.1;
        const riderState = collecting
          ? "ordering"
          : elapsed >= (rider.orderId ? 3.0 : 3.65) ? "leaving" : "entering";
        window.drawCafeRoomPixelCharacter(sceneCtx, x * w, y, { ...rider, kind: "rider", yRatio, state: riderState }, sec, { helmet: true, package: rider.hasPickupBag });
        if (collecting) drawRoomSpeechBubble(sceneCtx, x * w, y - 73, rider.orderId ? "배달 픽업합니다!" : "🛵 배달 바구니 픽업 완료!");
      });
    });
    depthItems.sort((a, b) => a.footY - b.footY).forEach((item, index) => {
      drawSafely(`room object ${index}`, item.draw);
    });
    sceneCtx.restore();
  }

  window.drawCafeRoomPixelScene = drawCafeRoomPixelScene;
  function drawRoomSpeechBubble(ctx, x, y, text) {
    ctx.save();
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    const width = ctx.measureText(text).width + 14;
    ctx.fillStyle = "rgba(28, 19, 13, 0.94)";
    ctx.beginPath();
    ctx.roundRect(x - width / 2, y - 10, width, 20, 7);
    ctx.fill();
    ctx.strokeStyle = "#d9a85d";
    ctx.stroke();
    ctx.fillStyle = "#fff7ed";
    ctx.fillText(text, x, y + 3);
    ctx.restore();
  }

  window.drawCafeRoomPixelCharacter = (sceneCtx, x, y, actor, sec = 0, options = {}) => {
    const appearance = actor && actor.visitor ? actor.visitor : actor;
    const index = Number(appearance?.appearanceIndex) || 0;
    const depth = Math.max(0, Math.min(1, ((Number(actor?.yRatio) || 0.70) - 0.53) / 0.47));
    const scale = CAFE_CHARACTER_SCALE * (0.86 + depth * 0.14);
    sceneCtx.save();
    sceneCtx.translate(x, y);
    sceneCtx.scale(scale, scale);
    sceneCtx.translate(-x, -y);
    if (options.staff) {
      drawSpriteCentered(sceneCtx, "barista", x, y - 8, options.width || CAFE_CHARACTER_SIZE, Math.sin(sec * 2.4) * 1.5);
    } else {
      const customer = actor?.visitor ? actor : {
        kind: actor?.kind,
        visitor: actor?.kind === "rider" ? {
          appearanceIndex: 2,
          isGeneral: true,
          hairStyle: "short",
          hairColor: "#25394a",
          skinColor: "#e8b99a",
          topColor: "#64748b",
          accessory: "none"
        } : appearance,
        state: "entering",
        isSipping: false,
        timer: sec,
        yRatio: 0.70
      };
      drawIllustratedCharacter(sceneCtx, x, y, customer, sec, options.layer || "all");
    }
    if (options.helmet) {
      sceneCtx.fillStyle = "#facc15";
      sceneCtx.beginPath();
      sceneCtx.moveTo(x - 16, y - 30);
      sceneCtx.quadraticCurveTo(x - 15, y - 49, x, y - 50);
      sceneCtx.quadraticCurveTo(x + 16, y - 49, x + 17, y - 30);
      sceneCtx.lineTo(x + 8, y - 33);
      sceneCtx.lineTo(x - 12, y - 32);
      sceneCtx.closePath();
      sceneCtx.fill();
      sceneCtx.fillStyle = "#25394a";
      sceneCtx.fillRect(x - 14, y - 31, 29, 3);
      sceneCtx.fillStyle = "#78bdd0";
      sceneCtx.fillRect(x + 5, y - 39, 8, 3);
    }
    if (options.package) {
      sceneCtx.fillStyle = "#563a2c";
      sceneCtx.fillRect(x + 12, y - 22, 20, 22);
      sceneCtx.fillStyle = "#db4938";
      sceneCtx.fillRect(x + 14, y - 25, 16, 6);
      sceneCtx.fillStyle = "#e5d4b8";
      sceneCtx.fillRect(x + 21, y - 20, 3, 18);
      sceneCtx.strokeStyle = "#d1b99a";
      sceneCtx.lineWidth = 2;
      sceneCtx.beginPath();
      sceneCtx.moveTo(x + 13, y - 19);
      sceneCtx.lineTo(x + 8, y - 9);
      sceneCtx.stroke();
    }
    sceneCtx.restore();
  };

  function draw(timestamp) {
    const state = getState();
    const scenicMode = getScenicMode();
    const currentCustomers = getCustomers();
    const activeCustomers = (Array.isArray(currentCustomers) ? currentCustomers : []).filter(customer =>
      customer && typeof customer === "object" &&
      (!customer.roomStage || customer.roomStage === "hall" || customer.roomStage === "hall_entry" || customer.roomStage === "hall_exit" || customer.roomStage === "event_center" || customer.roomStage === "event_center_exit")
    );
    const w = canvas.width = window.innerWidth;
    const h = canvas.height = window.innerHeight;
    const sec = timestamp * 0.001;
    updateCafeRoomRiders(sec, state);
    if (state.activeRoom && state.activeRoom !== "center" && typeof window.drawCafeRoomOverlay === "function") {
      ctx.clearRect(0, 0, w, h);
      window.drawCafeRoomOverlay(ctx, w, h, sec);
      return;
    }

    const targetZoom = scenicMode ? 1.035 : 1.0;
    scenicZoom += (targetZoom - scenicZoom) * 0.06;

    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(scenicZoom, scenicZoom);
    ctx.translate(-w * 0.5, -h * 0.5);

    // ==================== 1. 파노라마 창밖 풍경 (시간·계절·날씨·해/달 매끄러운 궤적) ====================
    const mOfDay = state.minuteOfDay % 1440;
    const hourF = mOfDay / 60;
    const interiorLightIntensity = getInteriorLightIntensity(state);
    const isNight = hourF >= 19.5 || hourF < 5.5;
    const isSunset = hourF >= 16.2 && hourF < 19.8;

    function lerpHex(hexA, hexB, t) {
      const k = Math.max(0, Math.min(1, t));
      const a = parseInt(hexA.slice(1), 16);
      const b = parseInt(hexB.slice(1), 16);
      const r = Math.round(((a >> 16) & 255) * (1 - k) + ((b >> 16) & 255) * k);
      const g = Math.round(((a >> 8) & 255) * (1 - k) + ((b >> 8) & 255) * k);
      const bl = Math.round((a & 255) * (1 - k) + (b & 255) * k);
      return `rgb(${r}, ${g}, ${bl})`;
    }

    // 시간대 키프레임 보간으로 하늘색과 해/달 전환이 뚝 끊기지 않고 매끄럽게 이어짐
    const skyKeys = [
      { h: 0.0,  top: "#040711", mid: "#0b132b", bot: "#1c2541" },
      { h: 2.0,  top: "#050914", mid: "#0b132b", bot: "#1c2541" },
      { h: 3.8,  top: "#0a1021", mid: "#111b36", bot: "#26324f" },
      { h: 5.5,  top: "#1c2541", mid: "#3b2b55", bot: "#b45375" },
      { h: 6.2,  top: "#312e81", mid: "#be185d", bot: "#fda4af" },
      { h: 8.0,  top: "#0369a1", mid: "#38bdf8", bot: "#e0f2fe" },
      { h: 15.8, top: "#0369a1", mid: "#38bdf8", bot: "#e0f2fe" },
      { h: 17.5, top: "#1d4ed8", mid: "#f97316", bot: "#fde047" },
      { h: 18.9, top: "#3b0764", mid: "#c2410c", bot: "#fb923c" },
      { h: 20.0, top: "#070b14", mid: "#0f172a", bot: "#1e293b" },
      { h: 24.0, top: "#070b14", mid: "#0f172a", bot: "#1e293b" }
    ];
    let k0 = skyKeys[0], k1 = skyKeys[skyKeys.length - 1];
    for (let i = 0; i < skyKeys.length - 1; i++) {
      if (hourF >= skyKeys[i].h && hourF <= skyKeys[i + 1].h) {
        k0 = skyKeys[i];
        k1 = skyKeys[i + 1];
        break;
      }
    }
    const segT = k1.h > k0.h ? (hourF - k0.h) / (k1.h - k0.h) : 0;
    let skyTop = lerpHex(k0.top, k1.top, segT);
    let skyMid = lerpHex(k0.mid, k1.mid, segT);
    let skyBot = lerpHex(k0.bot, k1.bot, segT);

    if (state.weather === "rain") {
      skyTop = isNight ? "#070b14" : "#1e293b";
      skyMid = isNight ? "#172033" : "#334155";
      skyBot = isNight ? "#283548" : "#64748b";
    } else if (state.weather === "cloudy") {
      skyTop = isNight ? "#0b1120" : "#475569";
      skyMid = isNight ? "#1e293b" : "#94a3b8";
      skyBot = isNight ? "#334155" : "#cbd5e1";
    }

    const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.58);
    skyGrad.addColorStop(0, skyTop);
    skyGrad.addColorStop(0.55, skyMid);
    skyGrad.addColorStop(1, skyBot);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h * 0.58);

    // 해(05:30 ~ 19:30)와 달(18:45 ~ 06:15)의 자연스러운 지평선 궤적
    const horizonLineY = h * 0.51;
    const skyApexY = h * 0.17;

    // 1) 해 렌더링: 아침에 떠올라 한낮 정점을 지나 저녁에 붉게 지평선 아래로 저묾
    if (hourF >= 5.3 && hourF <= 19.6 && state.weather !== "rain") {
      const sunT = (hourF - 5.3) / (19.6 - 5.3); // 0(일출) -> 0.5(정오) -> 1(일몰)
      const sunX = w * (0.20 + sunT * 0.62);
      const sunArc = Math.sin(sunT * Math.PI); // 0 -> 1 -> 0
      const sunY = (horizonLineY + 12) - sunArc * (horizonLineY - skyApexY);

      const lowFactor = Math.max(0, 1 - sunArc * 1.45); // 지평선 근처일수록 1에 가까움
      const cloudDim = state.weather === "cloudy" ? 0.35 : 1.0;

      ctx.save();
      // 해가 질 때 지평선 노을빛 확산
      if (lowFactor > 0.05 && state.weather === "clear") {
        const horizonGlow = ctx.createRadialGradient(sunX, horizonLineY, 10, sunX, horizonLineY, w * 0.36);
        horizonGlow.addColorStop(0, `rgba(251, 146, 60, ${0.42 * lowFactor})`);
        horizonGlow.addColorStop(0.55, `rgba(244, 63, 94, ${0.18 * lowFactor})`);
        horizonGlow.addColorStop(1, "rgba(251, 146, 60, 0)");
        ctx.fillStyle = horizonGlow;
        ctx.fillRect(0, h * 0.12, w, h * 0.44);
      }

      // 태양 외부 광륜(코로나)
      const outerR = 78 + lowFactor * 28;
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, outerR);
      if (lowFactor > 0.35) {
        sunGlow.addColorStop(0, `rgba(253, 186, 116, ${0.85 * cloudDim})`);
        sunGlow.addColorStop(0.45, `rgba(249, 115, 22, ${0.42 * cloudDim})`);
        sunGlow.addColorStop(1, "rgba(249, 115, 22, 0)");
      } else {
        sunGlow.addColorStop(0, `rgba(254, 249, 195, ${0.85 * cloudDim})`);
        sunGlow.addColorStop(0.45, `rgba(253, 224, 71, ${0.32 * cloudDim})`);
        sunGlow.addColorStop(1, "rgba(253, 224, 71, 0)");
      }
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, outerR, 0, Math.PI * 2);
      ctx.fill();

      // 선명한 태양 본체 원반
      const sunRadius = 17 + lowFactor * 4;
      const discGrad = ctx.createRadialGradient(sunX - 3, sunY - 3, 2, sunX, sunY, sunRadius);
      if (lowFactor > 0.35) {
        discGrad.addColorStop(0, `rgba(255, 247, 237, ${0.96 * cloudDim})`);
        discGrad.addColorStop(0.65, `rgba(251, 146, 60, ${0.95 * cloudDim})`);
        discGrad.addColorStop(1, `rgba(234, 88, 12, ${0.9 * cloudDim})`);
      } else {
        discGrad.addColorStop(0, `rgba(255, 255, 255, ${0.98 * cloudDim})`);
        discGrad.addColorStop(0.7, `rgba(254, 240, 138, ${0.95 * cloudDim})`);
        discGrad.addColorStop(1, `rgba(250, 204, 21, ${0.9 * cloudDim})`);
      }
      ctx.fillStyle = discGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2) 별과 달 렌더링: 해가 진 뒤 지평선에서 서서히 떠오르는 초승달/보름달 연출
    const nightHours = hourF >= 18.7 ? (hourF - 18.7) : (hourF < 6.3 ? hourF + 5.3 : -1);
    if (nightHours >= 0 && state.weather !== "rain") {
      const moonT = Math.min(1, Math.max(0, nightHours / 11.6)); // 0(월출) -> 0.5(자정) -> 1(월몰)
      const moonArc = Math.sin(moonT * Math.PI);
      const moonAlpha = Math.min(1, moonArc * 2.4) * (state.weather === "cloudy" ? 0.35 : 1.0);

      if (state.weather === "clear" && moonAlpha > 0.15) {
        ctx.save();
        const midnightBoost = hourF >= 2 && hourF <= 5.5 ? 1 : 0.65;
        ctx.translate(w * 0.48, h * 0.21);
        ctx.rotate(-0.42);
        const galaxyGlow = ctx.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
        galaxyGlow.addColorStop(0, "rgba(147, 197, 253, 0)");
        galaxyGlow.addColorStop(0.35, `rgba(147, 197, 253, ${0.06 * midnightBoost})`);
        galaxyGlow.addColorStop(0.5, `rgba(196, 181, 253, ${0.18 * midnightBoost})`);
        galaxyGlow.addColorStop(0.68, `rgba(125, 211, 252, ${0.08 * midnightBoost})`);
        galaxyGlow.addColorStop(1, "rgba(147, 197, 253, 0)");
        ctx.fillStyle = galaxyGlow;
        ctx.fillRect(-w * 0.55, -h * 0.035, w * 1.1, h * 0.07);
        ctx.rotate(0.42);
        ctx.translate(-w * 0.48, -h * 0.21);
        ctx.fillStyle = "rgba(224, 242, 254, 0.9)";
        for (let s = 0; s < 38; s++) {
          const sx = ((s * 197) % 100) * 0.01 * w;
          const sy = ((s * 83) % 34 + 12) * 0.01 * h;
          const twinkle = 0.38 + 0.62 * Math.sin(sec * 2.4 + s);
          ctx.globalAlpha = twinkle * moonAlpha * midnightBoost * 0.82;
          ctx.beginPath();
          ctx.arc(sx, sy, (s % 3) * 0.55 + 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      const moonX = w * (0.24 + moonT * 0.54);
      const moonY = (horizonLineY + 10) - moonArc * (horizonLineY - (h * 0.19));

      ctx.save();
      ctx.globalAlpha = moonAlpha;
      const haloRadius = hourF >= 2 && hourF <= 5.5 ? 92 : 64;
      const moonGlow = ctx.createRadialGradient(moonX, moonY, 4, moonX, moonY, haloRadius);
      moonGlow.addColorStop(0, "rgba(224, 242, 254, 0.68)");
      moonGlow.addColorStop(0.28, "rgba(191, 219, 254, 0.34)");
      moonGlow.addColorStop(0.62, "rgba(165, 180, 252, 0.12)");
      moonGlow.addColorStop(1, "rgba(254, 249, 195, 0)");
      ctx.fillStyle = moonGlow;
      ctx.beginPath();
      ctx.arc(moonX, moonY, haloRadius, 0, Math.PI * 2);
      ctx.fill();

      // 달 본체 + 오프스크린/배경색 마스크 대신 자연스러운 초승달/반달 쉐이딩
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.arc(moonX, moonY, 15, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = skyMid;
      ctx.beginPath();
      ctx.arc(moonX + 5.5, moonY - 3, 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    clouds.forEach(cl => {
      cl.x += cl.speed;
      if (cl.x > 1.15) cl.x = -0.15;
      drawCloud(ctx, cl.x * w, cl.y * h, cl.scale, state.weather === "rain" || state.weather === "cloudy" || isNight);
    });

    const horizonY = h * 0.51;
    const activeLocId = state.activeViewLocationId || state.hqLocationId || "incheon_guwol";
    drawLocationWindowScenery(ctx, {
      w,
      h,
      horizonY,
      isNight,
      isSunset,
      seasonIdx: state.seasonIdx,
      weather: state.weather,
      sec,
      locationId: activeLocId
    });

    if (state.weather !== "rain" && state.weather !== "snow" && state.seasonIdx !== 3) {
      const leafColors = ["rgba(249, 168, 212, 0.85)", "rgba(74, 222, 128, 0.75)", "rgba(251, 146, 60, 0.85)"];
      const leafColor = leafColors[state.seasonIdx];
      seasonalParticles.forEach(sp => {
        sp.y += sp.speedY;
        sp.x += sp.speedX + Math.sin(sec * 1.4 + sp.phase) * 0.0005;
        sp.rot += sp.rotSpeed;
        if (sp.y > 0.54) { sp.y = 0.12; sp.x = Math.random(); }
        if (sp.x > 1) sp.x = 0;

        ctx.save();
        ctx.translate(sp.x * w, sp.y * h);
        ctx.rotate(sp.rot);
        ctx.fillStyle = leafColor;
        ctx.beginPath();
        ctx.ellipse(0, 0, sp.size, sp.size * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    particles.forEach(p => {
      if (state.weather !== "rain" && state.weather !== "snow") return;

      const gust = Math.sin(sec * 0.7 + p.phase * 0.3) * (state.weather === "rain" ? 0.0014 : 0.0009);
      p.y += p.speedY * (state.weather === "rain" ? 2.85 : 0.68);
      p.x += Math.sin(timestamp * 0.0007 + p.phase) * 0.0005 + p.speedX + gust;
      if (p.y > 0.56) { p.y = 0.02; p.x = Math.random(); }
      if (p.x > 1) p.x = 0;
      if (p.x < 0) p.x = 1;

      const px = p.x * w;
      const py = p.y * h;

      if (state.weather === "rain") {
        ctx.strokeStyle = "rgba(186, 230, 253, 0.55)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 2.5, py + 12);
        ctx.stroke();
      } else if (state.weather === "snow") {
        ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
        ctx.beginPath();
        ctx.arc(px, py, p.size * 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // ==================== 2. 아늑한 우드톤 카페 실내 구조 ====================
    const winLeft = w * 0.13;
    const winRight = w * 0.87;
    const winTop = h * 0.13;
    const winBot = h * 0.53;
    const projectFloorX = (x, yRatio) => {
      const depth = Math.max(0, Math.min(1, (yRatio - 0.53) / 0.47));
      const perspective = 0.82 + depth * 0.18;
      return w * 0.5 + (x - w * 0.5) * perspective;
    };

    ctx.save();
    ctx.beginPath();
    ctx.rect(winLeft, winTop, winRight - winLeft, winBot - winTop);
    ctx.clip();
    drawCafeWindowTraffic(ctx, {
      x: winLeft,
      y: winTop,
      width: winRight - winLeft,
      height: winBot - winTop
    }, state, sec);

    const glassSheen = ctx.createLinearGradient(winLeft, winTop, winRight, winBot);
    glassSheen.addColorStop(0, "rgba(255, 251, 235, 0.08)");
    glassSheen.addColorStop(0.35, "rgba(255, 251, 235, 0.01)");
    glassSheen.addColorStop(0.55, "rgba(255, 251, 235, 0.07)");
    glassSheen.addColorStop(1, "rgba(255, 251, 235, 0.0)");
    ctx.fillStyle = glassSheen;
    ctx.fillRect(winLeft, winTop, winRight - winLeft, winBot - winTop);

    drawWindowWeather(ctx, {
      x: winLeft,
      y: winTop,
      width: winRight - winLeft,
      height: winBot - winTop
    }, state.weather, sec);
    ctx.restore();

    const wallColor = /^#[0-9a-f]{6}$/i.test(state.wallColor || "") ? state.wallColor : "#3d2213";
    const wallGrad = ctx.createLinearGradient(0, 0, 0, winBot);
    wallGrad.addColorStop(0, lerpHex(wallColor, "#000000", 0.3));
    wallGrad.addColorStop(0.5, wallColor);
    wallGrad.addColorStop(1, lerpHex(wallColor, "#000000", 0.38));
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, w, winTop);
    ctx.fillRect(0, winTop, winLeft, h - winTop);
    ctx.fillRect(winRight, winTop, w - winRight, h - winTop);

    ctx.strokeStyle = "rgba(18, 8, 3, 0.35)";
    ctx.lineWidth = 1.5;
    for (let wx = 10; wx < winLeft - 6; wx += 14) {
      ctx.beginPath();
      ctx.moveTo(wx, winTop);
      ctx.lineTo(wx, winBot);
      ctx.stroke();
    }
    for (let wx = winRight + 10; wx < w - 6; wx += 14) {
      ctx.beginPath();
      ctx.moveTo(wx, winTop);
      ctx.lineTo(wx, winBot);
      ctx.stroke();
    }

    ctx.strokeStyle = "#4a2713";
    ctx.lineWidth = 11;
    ctx.strokeRect(winLeft, winTop, winRight - winLeft, winBot - winTop);
    ctx.strokeStyle = "#783f1d";
    ctx.lineWidth = 2;
    ctx.strokeRect(winLeft + 4, winTop + 4, winRight - winLeft - 8, winBot - winTop - 8);

    ctx.strokeStyle = "#4a2713";
    ctx.lineWidth = 5;
    [0.37, 0.63].forEach(divRatio => {
      ctx.beginPath();
      ctx.moveTo(w * divRatio, winTop);
      ctx.lineTo(w * divRatio, winBot);
      ctx.stroke();
    });

    ctx.fillStyle = "#6b3819";
    ctx.fillRect(winLeft - 6, winBot - 3, winRight - winLeft + 12, 8);
    ctx.fillStyle = "#92400e";
    ctx.fillRect(winLeft - 6, winBot - 3, winRight - winLeft + 12, 2.5);

    const sillPlantX = w * 0.43;
    ctx.fillStyle = "#d97706";
    ctx.beginPath();
    ctx.roundRect(sillPlantX - 7, winBot - 14, 14, 11, 2);
    ctx.fill();
    ctx.fillStyle = "#16a34a";
    ctx.beginPath();
    ctx.arc(sillPlantX - 3, winBot - 17, 5, 0, Math.PI * 2);
    ctx.arc(sillPlantX + 3, winBot - 16, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // 천장 펜던트 조명 3개
    [0.24, 0.50, 0.76].forEach((lxRatio, idx) => {
      const lx = w * lxRatio;
      const swayX = Math.sin(sec * 1.1 + idx * 1.7) * 1.5;

      ctx.save();
      ctx.globalAlpha *= interiorLightIntensity;
      const coneGrad = ctx.createLinearGradient(lx, winTop + 26, lx, h * 0.75);
      coneGrad.addColorStop(0, "rgba(253, 224, 71, 0.16)");
      coneGrad.addColorStop(0.6, "rgba(251, 191, 36, 0.05)");
      coneGrad.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(lx - 14 + swayX, winTop + 26);
      ctx.lineTo(lx + 14 + swayX, winTop + 26);
      ctx.lineTo(lx + w * 0.13, h * 0.75);
      ctx.lineTo(lx - w * 0.13, h * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = "#1c1917";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx + swayX, winTop + 22);
      ctx.stroke();

      ctx.fillStyle = "#92400e";
      ctx.beginPath();
      ctx.arc(lx + swayX, winTop + 26, 14, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(lx - 14 + swayX, winTop + 26);
      ctx.lineTo(lx + 14 + swayX, winTop + 26);
      ctx.stroke();

      ctx.save();
      ctx.globalAlpha *= interiorLightIntensity;
      const bulbGlow = ctx.createRadialGradient(lx + swayX, winTop + 30, 2, lx + swayX, winTop + 30, 82);
      bulbGlow.addColorStop(0, "rgba(254, 240, 138, 0.55)");
      bulbGlow.addColorStop(0.5, "rgba(251, 191, 36, 0.18)");
      bulbGlow.addColorStop(1, "rgba(253, 224, 71, 0)");
      ctx.fillStyle = bulbGlow;
      ctx.beginPath();
      ctx.arc(lx + swayX, winTop + 30, 82, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = interiorLightIntensity > 0.05 ? "#fef9c3" : "#78716c";
      ctx.beginPath();
      ctx.arc(lx + swayX, winTop + 28, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // ==================== 3. 좌우 벽면 인테리어 소품 ====================
    const leftPad = Math.max(8, winLeft * 0.14);
    const leftItemW = Math.max(22, winLeft - leftPad * 2);

    ctx.fillStyle = "#6b3819";
    ctx.beginPath();
    ctx.roundRect(leftPad + leftItemW * 0.12, h * 0.18, leftItemW * 0.76, h * 0.12, 4);
    ctx.fill();
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(leftPad + leftItemW * 0.12 + 3.5, h * 0.18 + 3.5, leftItemW * 0.76 - 7, h * 0.12 - 7);
    ctx.fillStyle = "#92400e";
    ctx.beginPath();
    ctx.arc(leftPad + leftItemW * 0.5, h * 0.24, Math.min(10, leftItemW * 0.16), 0, Math.PI);
    ctx.fill();

    [0.37, 0.47].forEach((shelfRatio, sIdx) => {
      const sy = h * shelfRatio;
      ctx.fillStyle = "#6b3819";
      ctx.fillRect(leftPad, sy, leftItemW, 5.5);
      ctx.fillStyle = sIdx === 0 ? "#b45309" : "#78350f";
      ctx.beginPath();
      ctx.roundRect(leftPad + 4, sy - 16, Math.min(14, leftItemW * 0.28), 16, 3);
      ctx.fill();
      ctx.fillStyle = sIdx === 0 ? "#15803d" : "#ea580c";
      ctx.beginPath();
      ctx.arc(leftPad + leftItemW * 0.68, sy - 9, Math.min(8, leftItemW * 0.18), 0, Math.PI * 2);
      ctx.fill();
    });

    const rightStart = winRight + Math.max(8, (w - winRight) * 0.14);
    const rightW = Math.max(22, w - rightStart - 8);
    ctx.fillStyle = "#3b2110";
    ctx.fillRect(rightStart, h * 0.24, rightW, h * 0.25);
    ctx.strokeStyle = "#783f1d";
    ctx.lineWidth = 3;
    ctx.strokeRect(rightStart, h * 0.24, rightW, h * 0.25);
    ctx.fillStyle = "#783f1d";
    ctx.fillRect(rightStart, h * 0.36, rightW, 4);
    drawDecorItem(
      ctx,
      rightStart + rightW * 0.5,
      h * 0.17,
      state.placedFurniture && state.placedFurniture.decorWallRight,
      sec,
      interiorLightIntensity
    );

    // ==================== 4. 넓고 탁 트인 원목 마루 홀 바닥 ====================
    const floorColor = /^#[0-9a-f]{6}$/i.test(state.floorColor || "") ? state.floorColor : "#784b2b";
    const floorGrad = ctx.createLinearGradient(0, winBot, 0, h);
    floorGrad.addColorStop(0, lerpHex(floorColor, "#000000", 0.52));
    floorGrad.addColorStop(0.55, lerpHex(floorColor, "#000000", 0.68));
    floorGrad.addColorStop(1, lerpHex(floorColor, "#000000", 0.82));
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, winBot, w, h - winBot);

    // 원근이 있는 마름모형 마루 타일로 쿼터뷰 바닥을 구성합니다.
    const floorTopLeft = w * 0.16;
    const floorTopRight = w * 0.84;
    const floorBottomLeft = w * 0.015;
    const floorBottomRight = w * 0.985;
    const floorBottom = h * 0.97;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(floorTopLeft, winBot);
    ctx.lineTo(floorTopRight, winBot);
    ctx.lineTo(floorBottomRight, floorBottom);
    ctx.lineTo(floorBottomLeft, floorBottom);
    ctx.closePath();
    const isoFloor = ctx.createLinearGradient(0, winBot, 0, floorBottom);
    isoFloor.addColorStop(0, lerpHex(floorColor, "#ffffff", 0.06));
    isoFloor.addColorStop(1, lerpHex(floorColor, "#000000", 0.35));
    ctx.fillStyle = isoFloor;
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = "rgba(245, 196, 128, 0.13)";
    ctx.lineWidth = 1;
    for (let row = 1; row < 8; row++) {
      const t = row / 8;
      const y = winBot + (floorBottom - winBot) * t;
      const left = floorTopLeft + (floorBottomLeft - floorTopLeft) * t;
      const right = floorTopRight + (floorBottomRight - floorTopRight) * t;
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
      ctx.stroke();
    }
    for (let col = 1; col < 12; col++) {
      const t = col / 12;
      ctx.beginPath();
      ctx.moveTo(floorTopLeft + (floorTopRight - floorTopLeft) * t, winBot);
      ctx.lineTo(floorBottomLeft + (floorBottomRight - floorBottomLeft) * t, floorBottom);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = "rgba(12, 6, 2, 0.42)";
    ctx.beginPath();
    ctx.moveTo(floorBottomLeft, floorBottom);
    ctx.lineTo(floorBottomLeft + 8, floorBottom + 13);
    ctx.lineTo(floorBottomRight - 8, floorBottom + 13);
    ctx.lineTo(floorBottomRight, floorBottom);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#4a2713";
    ctx.fillRect(0, winBot, w, 6);
    ctx.strokeStyle = "rgba(12, 6, 2, 0.48)";
    ctx.lineWidth = 1.5;
    for (let fy = winBot + 16; fy < h * 0.86; fy += 16) {
      ctx.beginPath();
      ctx.moveTo(0, fy);
      ctx.lineTo(w, fy);
      ctx.stroke();
    }

    // Main-hall side of the passage connecting to the entrance / packing room.
    // ==================== 5. 홀 중앙 러그 · 카펫 (8종 테마 지원) ====================
    const placed = state.placedFurniture || {
      slotLeft: "table_wood_2",
      slotCenter: "table_wood_2",
      slotRight: "table_wood_2",
      slotFrontLeft: "table_wood_2",
      slotFrontCenter: null,
      slotFrontRight: "table_wood_2",
      decorLeft: null,
      decorRight: null,
      decorFrontLeft: null,
      decorFrontRight: null,
      decorWallRight: null,
      hallRug: "rug_warm_amber"
    };

    const rugItem = getFurnitureById(placed.hallRug);
    if (placed.hallRug && rugItem) drawRug(ctx, w * 0.5, h * 0.72, w * 0.66, h * 0.24, rugItem);

    // ==================== 5-B. 에스프레소 바 카운터 & 바리스타 스프라이트 ====================
    drawHybridBarCounter(ctx, w, h, winBot, sec);

    // ==================== 6. 안쪽(창가) 라인 소품 & 테이블 (3석) ====================
    drawDecorItem(ctx, projectFloorX(w * 0.10, 0.60), h * 0.60, placed.decorLeft, sec, interiorLightIntensity);
    drawDecorItem(ctx, projectFloorX(w * 0.90, 0.60), h * 0.60, placed.decorRight, sec, interiorLightIntensity);

    const isSeated = customer => customer.state === "sitting" || customer.state === "ordering";
    const sortBySeatDepth = (a, b) => (Number(a.seatYRatio ?? a.yRatio) || 0) - (Number(b.seatYRatio ?? b.yRatio) || 0);
    const backCustomers = activeCustomers.filter(c => (c.yRatio || 0.62) < 0.70).sort(sortBySeatDepth);
    const backTableSlots = [
      { key: "slotLeft", xRatio: 0.23, yRatio: 0.615 },
      { key: "slotCenter", xRatio: 0.50, yRatio: 0.615 },
      { key: "slotRight", xRatio: 0.77, yRatio: 0.615 }
    ].sort((a, b) => a.yRatio - b.yRatio);
    backTableSlots.forEach((slot, idx) => {
      const styleId = placed[slot.key];
      if (!styleId) return;
      drawSafely(`back table ${slot.key}`, () => drawTableSet(ctx, projectFloorX(w * slot.xRatio, slot.yRatio), h * slot.yRatio, styleId, idx, sec, interiorLightIntensity));
    });

    backCustomers.filter(isSeated).forEach(c => {
      drawSafely("back customer lower layer", () => window.drawCafeRoomPixelCharacter(ctx, projectFloorX(c.x * w, c.yRatio || 0.615), h * (c.yRatio || 0.615), c, c.timer, { layer: "lower" }));
    });
    backTableSlots.forEach((slot, idx) => {
      const styleId = placed[slot.key];
      if (!styleId) return;
      drawSafely(`back table surface ${slot.key}`, () => drawTableSurface(ctx, projectFloorX(w * slot.xRatio, slot.yRatio), h * slot.yRatio, styleId, idx, sec, interiorLightIntensity));
    });

    backCustomers.filter(isSeated).forEach(c => {
      drawSafely("back customer upper layer", () => window.drawCafeRoomPixelCharacter(ctx, projectFloorX(c.x * w, c.yRatio || 0.615), h * (c.yRatio || 0.615), c, c.timer, { layer: "upper" }));
    });
    backCustomers.filter(c => !isSeated(c)).forEach(c => {
      drawSafely("back moving customer", () => window.drawCafeRoomPixelCharacter(ctx, projectFloorX(c.x * w, c.yRatio || 0.615), h * (c.yRatio || 0.615), c, c.timer));
    });

    // ==================== 7. 앞쪽 홀 플로어 소품 & 추가 테이블 (3석) ====================
    drawDecorItem(ctx, projectFloorX(w * 0.11, 0.77), h * 0.77, placed.decorFrontLeft, sec, interiorLightIntensity);
    drawDecorItem(ctx, projectFloorX(w * 0.89, 0.77), h * 0.77, placed.decorFrontRight, sec, interiorLightIntensity);

    const frontCustomers = activeCustomers.filter(c => (c.yRatio || 0.62) >= 0.70).sort(sortBySeatDepth);
    const frontTableSlots = [
      { key: "slotFrontLeft", xRatio: 0.25, yRatio: 0.785 },
      { key: "slotFrontCenter", xRatio: 0.50, yRatio: 0.785 },
      { key: "slotFrontRight", xRatio: 0.75, yRatio: 0.785 }
    ].sort((a, b) => a.yRatio - b.yRatio);
    frontTableSlots.forEach((slot, idx) => {
      const styleId = placed[slot.key];
      if (!styleId) return;
      drawSafely(`front table ${slot.key}`, () => drawTableSet(ctx, projectFloorX(w * slot.xRatio, slot.yRatio), h * slot.yRatio, styleId, idx + 3, sec, interiorLightIntensity));
    });

    frontCustomers.filter(isSeated).forEach(c => {
      drawSafely("front customer lower layer", () => window.drawCafeRoomPixelCharacter(ctx, projectFloorX(c.x * w, c.yRatio || 0.785), h * (c.yRatio || 0.785), c, c.timer, { layer: "lower" }));
    });
    frontTableSlots.forEach((slot, idx) => {
      const styleId = placed[slot.key];
      if (!styleId) return;
      drawSafely(`front table surface ${slot.key}`, () => drawTableSurface(ctx, projectFloorX(w * slot.xRatio, slot.yRatio), h * slot.yRatio, styleId, idx + 3, sec, interiorLightIntensity));
    });

    frontCustomers.filter(isSeated).forEach(c => {
      drawSafely("front customer upper layer", () => window.drawCafeRoomPixelCharacter(ctx, projectFloorX(c.x * w, c.yRatio || 0.785), h * (c.yRatio || 0.785), c, c.timer, { layer: "upper" }));
    });
    frontCustomers.filter(c => !isSeated(c)).forEach(c => {
      drawSafely("front moving customer", () => window.drawCafeRoomPixelCharacter(ctx, projectFloorX(c.x * w, c.yRatio || 0.785), h * (c.yRatio || 0.785), c, c.timer));
    });

    // ==================== 8. 아늑한 공기 중 따뜻한 빛방울 부유 효과 ====================
    warmDust.forEach(d => {
      const dx = ((d.x + sec * d.speed) % 1) * w;
      const dy = (d.y + Math.sin(sec * 1.2 + d.phase) * 0.015) * h;
      const alpha = Math.max(0, 0.12 + 0.14 * Math.sin(sec * 2 + d.phase)) * interiorLightIntensity;
      ctx.fillStyle = `rgba(254, 243, 199, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // ==================== 9. 손님 말풍선 (최상단 레이어) ====================
    activeCustomers.forEach(c => drawSafely("customer overlay", () => {
      const cx = projectFloorX(c.x * w, c.yRatio || 0.615);
      const cy = h * (c.yRatio || 0.615);
      if (c.hasPickupBag) {
        ctx.font = "20px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🛍️", cx + 24, cy - 14);
      }
      if (c.bubbleText) drawCustomerBubble(ctx, cx, cy, c, c.timer);
    }));

    ctx.restore();
  }

  return { draw, drawFurniturePreview };
}
