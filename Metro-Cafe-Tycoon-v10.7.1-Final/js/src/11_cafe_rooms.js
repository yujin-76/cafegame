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
}

function setCafeRoom(room) {
  ensureCafeRoomState();
  if (!CAFE_ROOM_ORDER.includes(room)) return;
  if (!state.unlockedRooms.includes(room)) {
    const unlockCost = 1500000;
    if ((Number(state.cash) || 0) < unlockCost) {
      showFundsWarning("이벤트룸 투자금 1,500,000원이 부족합니다.");
      return;
    }
    state.cash -= unlockCost;
    state.unlockedRooms.push("right");
    if (typeof window.recordSeasonFinance === "function") window.recordSeasonFinance("supplies", -unlockCost);
    showToast("🎪 시즌 이벤트룸 해금 완료 · 투자금 1,500,000원", "emerald");
  }
  state.activeRoom = room;
  if (typeof window.updateCafeRoomControls === "function") window.updateCafeRoomControls();
  if (typeof updateHUD === "function") updateHUD();
  if (typeof saveCloudProgress === "function" && state.playerId) saveCloudProgress(false);
}

window.changeCafeRoom = direction => {
  ensureCafeRoomState();
  const current = Math.max(0, CAFE_ROOM_ORDER.indexOf(state.activeRoom));
  const next = Math.max(0, Math.min(CAFE_ROOM_ORDER.length - 1, current + Math.sign(Number(direction) || 0)));
  if (next === 2 && !state.unlockedRooms.includes("right")) {
    const proceed = window.confirm("오른쪽 이벤트 전용룸을 1,500,000원에 해금할까요?");
    if (!proceed) return;
  }
  setCafeRoom(CAFE_ROOM_ORDER[next]);
};

window.updateCafeRoomControls = () => {
  ensureCafeRoomState();
  const label = document.getElementById("cafeRoomName");
  const previous = document.getElementById("cafeRoomPrevious");
  const next = document.getElementById("cafeRoomNext");
  const action = document.getElementById("cafeRoomAction");
  if (label) label.textContent = CAFE_ROOM_LABELS[state.activeRoom] || CAFE_ROOM_LABELS.center;
  if (previous) previous.disabled = state.activeRoom === "left";
  if (next) {
    next.textContent = state.activeRoom === "center" && !state.unlockedRooms.includes("right") ? "▶ 오른쪽 방 · 1,500,000원" : "▶ 오른쪽 방";
    next.disabled = state.activeRoom === "right";
  }
  if (action) {
    action.classList.toggle("hidden", state.activeRoom === "center");
    action.innerHTML = state.activeRoom === "left"
      ? `<button type="button" onclick="openDeliveryPanel()" class="rounded-xl bg-sky-700/90 px-3 py-2 text-[10px] font-black text-white shadow">📦 배달 포장대</button><button type="button" onclick="openWarehousePanel()" class="rounded-xl bg-amber-700/90 px-3 py-2 text-[10px] font-black text-white shadow">🗃️ 창고 선반</button>`
      : `<button type="button" onclick="openCafeRoomEventPanel()" class="rounded-xl bg-fuchsia-700/90 px-3 py-2 text-[10px] font-black text-white shadow">🎪 이벤트 기획·개최</button>`;
  }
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
  const canvas = document.getElementById("cafeSceneCanvas");
  if (!canvas) return;
  canvas.addEventListener("touchstart", event => {
    roomTouchStartX = event.changedTouches.length ? event.changedTouches[0].clientX : null;
  }, { passive: true });
  canvas.addEventListener("touchend", event => {
    if (roomTouchStartX === null || !event.changedTouches.length) return;
    const delta = event.changedTouches[0].clientX - roomTouchStartX;
    roomTouchStartX = null;
    if (Math.abs(delta) > 70) window.changeCafeRoom(delta > 0 ? -1 : 1);
  }, { passive: true });
  canvas.addEventListener("click", event => {
    if (typeof state === "undefined" || state.activeRoom !== "left") return;
    const rect = canvas.getBoundingClientRect();
    openRoomWorkstationAtPoint(event.clientX - rect.left, event.clientY - rect.top);
  });
  window.updateCafeRoomControls();
});
