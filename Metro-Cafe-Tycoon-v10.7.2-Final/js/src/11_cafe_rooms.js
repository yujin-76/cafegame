// v10.7 three-room navigation and custom back-office / event-room visuals.
const CAFE_ROOM_ORDER = ["left", "center", "right"];
const CAFE_ROOM_LABELS = {
  left: "📦 백오피스 & 배달 패킹존",
  center: "☕ 메인 홀",
  right: "🎪 시즌 팝업 & 원데이 클래스룸"
};
let roomTouchStartX = null;
let roomWorkstationBoxes = [];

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
  if (state.activeRoom === "center") return;
  ctx.save();
  if (state.activeRoom === "left") {
    const baseY = height * 0.77;
    ctx.fillStyle = "rgba(41, 28, 20, 0.88)";
    ctx.fillRect(width * 0.04, height * 0.43, width * 0.92, height * 0.47);
    ctx.fillStyle = "#8b5e3c";
    ctx.fillRect(width * 0.08, baseY, width * 0.84, height * 0.035);
    ctx.fillStyle = "#6b422d";
    ctx.fillRect(width * 0.11, baseY + height * 0.035, width * 0.78, height * 0.11);
    drawRoomLabel(ctx, width * 0.24, height * 0.68, "📦 배달 포장 작업대");
    drawRoomLabel(ctx, width * 0.76, height * 0.68, "🗃️ 창고 재고 선반");
    ctx.font = `${Math.max(28, Math.min(54, width * 0.07))}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("📦", width * 0.23, baseY - height * 0.015);
    ctx.fillText("🧺", width * 0.76, baseY - height * 0.015);
    ctx.fillText("🔥", width * 0.5, height * 0.58);
    drawRoomLabel(ctx, width * 0.5, height * 0.67, "소형 로스팅기");
    if (state.employees.delivery) {
      ctx.fillText("🧑‍🍳", width * (0.32 + Math.sin(sec * 1.8) * 0.012), height * 0.83);
      drawRoomLabel(ctx, width * 0.32, height * 0.87, "배달 전담 직원");
    }
    if (state.employees.warehouse) {
      ctx.fillText("🧑‍🔧", width * (0.67 + Math.sin(sec * 1.3 + 1) * 0.01), height * 0.83);
      drawRoomLabel(ctx, width * 0.68, height * 0.87, "창고 직원");
    }
    roomWorkstationBoxes = [
      { x: width * 0.08, y: height * 0.55, width: width * 0.32, height: height * 0.32, action: "delivery" },
      { x: width * 0.59, y: height * 0.55, width: width * 0.32, height: height * 0.32, action: "warehouse" }
    ];
  } else if (state.activeRoom === "right") {
    ctx.fillStyle = "rgba(65, 34, 79, 0.90)";
    ctx.fillRect(width * 0.04, height * 0.40, width * 0.92, height * 0.49);
    ctx.fillStyle = "#c084fc";
    ctx.fillRect(width * 0.12, height * 0.75, width * 0.76, height * 0.035);
    ctx.font = `${Math.max(30, Math.min(60, width * 0.09))}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(state.activeRoomEvent && state.activeRoomEvent.type === "class" ? "☕ 🧑‍🎓 🧑‍🎓 🧑‍🎓" : "🎪 🍰 ☕ 🎟️", width / 2, height * 0.65);
    drawRoomLabel(ctx, width / 2, height * 0.81, state.activeRoomEvent
      ? `${state.activeRoomEvent.type === "class" ? "원데이 클래스" : "시즌 팝업"} · ${Math.ceil(state.activeRoomEvent.remaining)}초`
      : "비어 있는 이벤트룸 · 기획을 시작하세요");
  }
  drawRoomDecor(ctx, state, width, height, ROOM_DECOR_CATALOG);
  ctx.restore();
}
window.drawCafeRoomOverlay = drawCafeRoomOverlay;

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
});
