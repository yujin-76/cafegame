// v10.7 three-room navigation and custom back-office / event-room visuals.
const CAFE_ROOM_ORDER = ["left", "center", "right"];
const CAFE_ROOM_LABELS = {
  left: "📦 백오피스 & 배달 패킹존",
  center: "☕ 메인 홀",
  right: "🎪 시즌 팝업 & 원데이 클래스룸"
};
let roomTouchStartX = null;
let roomWorkstationBoxes = [];
let roomTravelers = [];

function ensureCafeRoomState() {
  if (typeof window.ensureV107State === "function") window.ensureV107State();
  if (!state.roomDecorOwned || !Array.isArray(state.roomDecorOwned)) state.roomDecorOwned = [];
  if (!state.roomDecor || typeof state.roomDecor !== "object" || Array.isArray(state.roomDecor)) {
    state.roomDecor = { left: [], right: [] };
  }
  ["left", "right"].forEach(room => {
    if (!Array.isArray(state.roomDecor[room])) state.roomDecor[room] = [];
    state.roomDecor[room] = [...new Set(state.roomDecor[room].filter(id =>
      ROOM_DECOR_CATALOG.some(item => item.id === id && item.room === room)
      && state.roomDecorOwned.includes(id)
    ))];
  });
}

function setCafeRoom(room) {
  ensureCafeRoomState();
  if (!CAFE_ROOM_ORDER.includes(room)) return;
  state.activeRoom = room;
  if (typeof window.updateCafeRoomControls === "function") window.updateCafeRoomControls();
  if (typeof updateHUD === "function") updateHUD();
  if (typeof saveCloudProgress === "function" && state.playerId) saveCloudProgress(false);
}

window.changeCafeRoomTo = room => setCafeRoom(room);
window.unlockCafeRoom = () => {
  ensureCafeRoomState();
  if (state.unlockedRooms.includes("right")) return setCafeRoom("right");
  const cost = 1500000;
  if ((Number(state.cash) || 0) < cost) {
    showFundsWarning("이벤트룸 투자금 1,500,000원이 부족합니다.");
    return;
  }
  state.cash -= cost;
  state.unlockedRooms.push("right");
  if (typeof window.recordSeasonFinance === "function") window.recordSeasonFinance("supplies", -cost);
  showToast("🎪 시즌 이벤트룸 해금 완료 · 투자금 1,500,000원", "emerald");
  setCafeRoom("right");
};

window.changeCafeRoom = direction => {
  ensureCafeRoomState();
  const current = Math.max(0, CAFE_ROOM_ORDER.indexOf(state.activeRoom));
  const next = Math.max(0, Math.min(CAFE_ROOM_ORDER.length - 1, current + Math.sign(Number(direction) || 0)));
  setCafeRoom(CAFE_ROOM_ORDER[next]);
};

window.updateCafeRoomControls = () => {
  ensureCafeRoomState();
  const container = document.getElementById("gameCanvasContainer");
  if (container) {
    const pregame = !state.playerId || ["startOverlay", "loginModal", "onboardingModal"].some(id => {
      const overlay = document.getElementById(id);
      return overlay && !overlay.classList.contains("hidden");
    });
    container.classList.toggle("room-nav-hidden", pregame);
  }
  const label = document.getElementById("cafeRoomName");
  const previous = document.getElementById("cafeRoomPrevious");
  const next = document.getElementById("cafeRoomNext");
  const action = document.getElementById("cafeRoomAction");
  const previousLabel = state.activeRoom === "right" ? "◀ 메인 홀" : "◀ 백오피스";
  const nextLabel = state.activeRoom === "left" ? "▶ 메인 홀" : "▶ 이벤트룸";
  if (label) {
    label.textContent = CAFE_ROOM_LABELS[state.activeRoom] || CAFE_ROOM_LABELS.center;
    label.classList.toggle("room-chip-current", true);
  }
  if (previous) {
    previous.textContent = previousLabel;
    previous.disabled = state.activeRoom === "left";
  }
  if (next) {
    next.textContent = nextLabel;
    next.disabled = state.activeRoom === "right";
  }
  const edgePrevious = document.getElementById("cafeRoomEdgePrevious");
  const edgeNext = document.getElementById("cafeRoomEdgeNext");
  if (edgePrevious) {
    edgePrevious.textContent = previousLabel;
    edgePrevious.disabled = state.activeRoom === "left";
  }
  if (edgeNext) {
    edgeNext.textContent = nextLabel;
    edgeNext.disabled = state.activeRoom === "right";
  }
  if (action) {
    action.innerHTML = state.activeRoom === "center" ? ""
      : state.activeRoom === "left"
        ? `<button type="button" onclick="openDeliveryPanel()" class="rounded-xl bg-sky-700/90 px-3 py-2 text-[10px] font-black text-white shadow">📦 배달 포장대</button><button type="button" onclick="openWarehousePanel()" class="rounded-xl bg-amber-700/90 px-3 py-2 text-[10px] font-black text-white shadow">🗃️ 창고 선반</button><button type="button" onclick="openRoomDecorManager()" class="rounded-xl bg-violet-700/90 px-3 py-2 text-[10px] font-black text-white shadow">🎨 꾸미기/설비 관리</button>`
        : `<button type="button" onclick="openCafeRoomEventPanel()" class="rounded-xl bg-fuchsia-700/90 px-3 py-2 text-[10px] font-black text-white shadow">🎪 이벤트 기획·개최</button><button type="button" onclick="openRoomDecorManager()" class="rounded-xl bg-violet-700/90 px-3 py-2 text-[10px] font-black text-white shadow">🎨 꾸미기/설비 관리</button>`;
  }
  const expansion = document.getElementById("cafeRoomExpansion");
  if (expansion) expansion.classList.toggle("hidden", state.activeRoom !== "right" || state.unlockedRooms.includes("right"));
  const chips = document.querySelectorAll("[data-room-chip]");
  chips.forEach(chip => {
    const active = chip.dataset.roomChip === state.activeRoom;
    chip.classList.toggle("room-chip-active", active);
    chip.setAttribute("aria-current", active ? "location" : "false");
  });
};

window.ensureRoomDecorState = ensureCafeRoomState;
window.buyRoomDecor = id => {
  ensureCafeRoomState();
  const item = ROOM_DECOR_CATALOG.find(entry => entry.id === id);
  if (!item) return;
  if (!state.unlockedRooms.includes(item.room)) {
    showToast("먼저 해당 방을 확장해 주세요.", "amber");
    return;
  }
  if (!state.roomDecorOwned.includes(id)) {
    if ((Number(state.cash) || 0) < item.price) {
      showFundsWarning(`${item.name} 구매 비용 ${item.price.toLocaleString()}원이 부족합니다.`);
      return;
    }
    state.cash -= item.price;
    state.roomDecorOwned.push(id);
    if (typeof window.recordSeasonFinance === "function") window.recordSeasonFinance("supplies", -item.price);
    showToast(`🪑 ${item.name}을(를) 구매하고 ${item.room === "left" ? "백오피스" : "이벤트룸"}에 배치했습니다.`, "emerald");
  }
  const placed = state.roomDecor[item.room];
  if (!placed.includes(id)) placed.push(id);
  window.updateCafeRoomControls();
  if (typeof updateHUD === "function") updateHUD();
  if (typeof renderPosModal === "function") renderPosModal(true);
  if (typeof saveCloudProgress === "function" && state.playerId) saveCloudProgress(false);
};
window.toggleRoomDecorPlacement = id => {
  ensureCafeRoomState();
  const item = ROOM_DECOR_CATALOG.find(entry => entry.id === id);
  if (!item || !state.roomDecorOwned.includes(id)) return;
  const placed = state.roomDecor[item.room];
  state.roomDecor[item.room] = placed.includes(id) ? placed.filter(current => current !== id) : [...placed, id];
  if (typeof renderPosModal === "function") renderPosModal(true);
  if (typeof saveCloudProgress === "function" && state.playerId) saveCloudProgress(false);
};
window.renderRoomDecorPanel = () => {
  ensureCafeRoomState();
  const cards = ROOM_DECOR_CATALOG.map(item => {
    const owned = state.roomDecorOwned.includes(item.id);
    const placed = state.roomDecor[item.room].includes(item.id);
    const roomUnlocked = state.unlockedRooms.includes(item.room);
    const action = !owned
      ? `<button type="button" onclick="buyRoomDecor('${item.id}')" ${roomUnlocked ? "" : "disabled"} class="shrink-0 rounded-lg bg-violet-600 px-2.5 py-2 text-[10px] font-black text-white disabled:bg-stone-700">${roomUnlocked ? `구매·배치 ${item.price.toLocaleString()}원` : "방 확장 필요"}</button>`
      : `<button type="button" onclick="toggleRoomDecorPlacement('${item.id}')" class="shrink-0 rounded-lg ${placed ? "bg-emerald-700" : "bg-stone-700"} px-2.5 py-2 text-[10px] font-black text-white">${placed ? "배치 해제" : "배치하기"}</button>`;
    return `<article class="flex items-center justify-between gap-2 rounded-xl border border-stone-700 bg-stone-900 p-2.5"><div class="min-w-0"><b class="text-xs text-white">${item.icon} ${item.name}</b><p class="mt-0.5 text-[10px] text-stone-400">${item.room === "left" ? "📦 백오피스" : "🎪 이벤트룸"} · ${item.buff}</p></div>${action}</article>`;
  }).join("");
  return `<section id="roomDecorManager" class="rounded-2xl border border-violet-700/50 bg-stone-950 p-3"><div class="mb-2"><h3 class="font-black text-violet-200">🏠 방 전용 인테리어·설비 (7종)</h3><p class="text-[10px] text-stone-400">구매한 설비는 해당 방에 배치되어 운영 보너스를 제공합니다.</p></div><div class="space-y-1.5">${cards}</div><button type="button" onclick="unlockCafeRoom()" class="mt-2 w-full rounded-xl bg-fuchsia-800 px-3 py-2 text-[10px] font-black text-white">🎪 오른쪽 이벤트룸 확장 (1,500,000원)</button></section>`;
};

function drawRoomLabel(ctx, x, y, text) {
  ctx.save();
  ctx.font = "bold 12px sans-serif";
  const width = ctx.measureText(text).width + 22;
  ctx.fillStyle = "rgba(28, 25, 23, 0.84)";
  ctx.fillRect(x - width / 2, y - 15, width, 29);
  ctx.fillStyle = "#fff7ed";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawCafeRoomOverlay(ctx, width, height, sec) {
  ensureCafeRoomState();
  roomWorkstationBoxes = [];
  if (state.activeRoom === "center") return false;
  ctx.clearRect(0, 0, width, height);
  if (typeof window.drawCafeRoomPixelScene === "function") {
    window.drawCafeRoomPixelScene(ctx, state, width, height, sec);
  }
  if (state.activeRoom === "left") {
    roomWorkstationBoxes = [
      { x: width * 0.28, y: height * 0.53, width: width * 0.43, height: height * 0.30, action: "delivery" },
      { x: width * 0.70, y: height * 0.37, width: width * 0.18, height: height * 0.34, action: "warehouse" }
    ];
  }
  if (state.activeRoom === "right") {
    drawRoomLabel(ctx, width / 2, height * 0.84, state.activeRoomEvent
      ? `${state.activeRoomEvent.type === "class" ? "원데이 클래스" : "시즌 팝업"} · ${Math.ceil(state.activeRoomEvent.remaining)}초`
      : "이벤트룸 · 이벤트를 기획해 보세요");
  }
  drawRoomTravelers(ctx, width, height, sec, state.activeRoom);
  if (state.activeRoom === "left" && typeof window.getCafeRoomCustomers === "function") {
    window.getCafeRoomCustomers().filter(customer => customer.roomStage === "left_entry" || customer.roomStage === "left_exit")
      .forEach(customer => drawRoomWalker(ctx, customer.x * width, customer.yRatio * height, customer, customer.isTakeout ? "포장 픽업" : "", sec));
  }
  drawRoomDecor(ctx, state, width, height, ROOM_DECOR_CATALOG);
  return true;
}
window.drawCafeRoomOverlay = drawCafeRoomOverlay;

function drawRoomWalker(ctx, x, y, actor, bubble, sec) {
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(x, y + 9, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (typeof window.drawCafeRoomPixelCharacter === "function") {
    window.drawCafeRoomPixelCharacter(ctx, x, y, actor, sec || 0, {
      helmet: actor?.kind === "rider",
      package: actor?.hasPickupBag || actor?.kind === "rider",
      width: actor?.kind === "rider" ? 43 : 39
    });
  }
  if (bubble) drawRoomLabel(ctx, x, y - 44, bubble);
  ctx.restore();
}

function drawRoomTravelers(ctx, width, height, sec, room) {
  roomTravelers = roomTravelers.filter(traveler => {
    const elapsed = Math.max(0, sec - traveler.startedAt);
    if (traveler.kind === "rider") {
      if (elapsed > 4) return false;
      if (room !== "left") return true;
      const x = elapsed < 1.4 ? 0.08 + elapsed / 1.4 * 0.43 : 0.51 - Math.min(1, (elapsed - 1.4) / 2.2) * 0.42;
      drawRoomWalker(ctx, x * width, height * 0.79, { ...traveler, hasPickupBag: elapsed >= 1.4 }, elapsed < 1.4 ? "라이더 픽업" : "배달 출발", sec);
      return true;
    }
    const leaving = traveler.direction === "out";
    if (!leaving) {
      if (room === "left" && elapsed < 4) {
        drawRoomWalker(ctx, (0.13 + elapsed / 4 * 0.72) * width, height * 0.81, traveler, "수강생 입장", sec);
      } else if (room === "center" && elapsed >= 4 && elapsed < 8) {
        drawRoomWalker(ctx, ((elapsed - 4) / 4) * width, height * 0.75, traveler, "이벤트룸으로 이동", sec);
      } else if (room === "right" && elapsed >= 8) {
        drawRoomWalker(ctx, (0.30 + traveler.offset * 0.4) * width, height * (0.76 + traveler.offset * 0.08), traveler, "", sec);
      }
      return true;
    }
    if (elapsed > 12) return false;
    if (room === "right" && elapsed < 4) {
      drawRoomWalker(ctx, (0.83 - elapsed / 4 * 0.72) * width, height * 0.81, traveler, "이벤트 종료", sec);
    } else if (room === "center" && elapsed >= 4 && elapsed < 8) {
      drawRoomWalker(ctx, (1 - (elapsed - 4) / 4) * width, height * 0.75, traveler, "출입문으로 이동", sec);
    } else if (room === "left" && elapsed >= 8) {
      drawRoomWalker(ctx, (0.85 - (elapsed - 8) / 4 * 0.72) * width, height * 0.81, traveler, "퇴장", sec);
    }
    return true;
  });
}

window.spawnCafeRoomRider = () => roomTravelers.push({ kind: "rider", startedAt: performance.now() / 1000 });
window.beginCafeRoomEventJourney = () => {
  roomTravelers = roomTravelers.filter(traveler => traveler.kind !== "event");
  [0, 1, 2, 3].forEach((appearanceIndex, index) => {
    roomTravelers.push({
      kind: "event",
      appearanceIndex,
      isGeneral: true,
      offset: index / 4,
      direction: "in",
      startedAt: performance.now() / 1000 + index * 0.45
    });
  });
};
window.endCafeRoomEventJourney = () => {
  const now = performance.now() / 1000;
  roomTravelers.forEach(traveler => {
    if (traveler.kind === "event") {
      traveler.direction = "out";
      traveler.startedAt = now + traveler.offset * 0.45;
    }
  });
};

function openRoomWorkstationAtPoint(x, y) {
  const target = roomWorkstationBoxes.find(box => x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height);
  if (!target) return false;
  if (target.action === "delivery") window.openDeliveryPanel();
  else window.openWarehousePanel();
  return true;
}

document.addEventListener("DOMContentLoaded", () => {
  ensureCafeRoomState();
  const canvas = document.getElementById("cafeSceneCanvas");
  if (canvas) {
    canvas.style.touchAction = "pan-y";
    canvas.addEventListener("pointerdown", event => {
      if (event.pointerType === "touch" || event.pointerType === "pen" || event.button === 0) roomTouchStartX = event.clientX;
    });
    canvas.addEventListener("pointerup", event => {
      if (roomTouchStartX === null) return;
      const delta = event.clientX - roomTouchStartX;
      roomTouchStartX = null;
      if (Math.abs(delta) > 70) {
        window.roomSwipeIgnoreClickUntil = Date.now() + 500;
        window.changeCafeRoom(delta > 0 ? -1 : 1);
      }
    });
    canvas.addEventListener("pointercancel", () => { roomTouchStartX = null; });
  canvas.addEventListener("click", event => {
    if (Date.now() < (window.roomSwipeIgnoreClickUntil || 0)) return;
    if (typeof state === "undefined" || state.activeRoom !== "left") return;
    const rect = canvas.getBoundingClientRect();
    openRoomWorkstationAtPoint(event.clientX - rect.left, event.clientY - rect.top);
  });
  }
  window.updateCafeRoomControls();
  const onboarding = document.getElementById("onboardingModal");
  if (onboarding && typeof MutationObserver !== "undefined") {
    const observer = new MutationObserver(() => window.updateCafeRoomControls());
    observer.observe(onboarding, { attributes: true, attributeFilter: ["class"] });
  }
});
