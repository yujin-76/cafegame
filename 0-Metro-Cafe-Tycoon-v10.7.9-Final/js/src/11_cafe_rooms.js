// v10.7.9 three-room navigation, entrance pickup area, and event-room visuals.
const CAFE_ROOM_ORDER = ["left", "center", "right"];
const CAFE_ROOM_LABELS = {
  left: "🚪 현관 · 배달 픽업존",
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
  if (!state.roomThemes || typeof state.roomThemes !== "object") state.roomThemes = {};
  ["left", "right"].forEach(room => {
    const theme = state.roomThemes[room] && typeof state.roomThemes[room] === "object" ? state.roomThemes[room] : {};
    state.roomThemes[room] = {
      wall: ROOM_WALLPAPER_PRESETS.some(preset => preset.color === theme.wall) ? theme.wall : ROOM_WALLPAPER_PRESETS[0].color,
      floor: ROOM_FLOOR_PRESETS.some(preset => preset.color === theme.floor) ? theme.floor : ROOM_FLOOR_PRESETS[0].color
    };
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
  const action = document.getElementById("cafeRoomAction");
  if (action) {
    action.innerHTML = state.activeRoom === "center" ? ""
      : state.activeRoom === "left"
        ? `<button type="button" onclick="openDeliveryPanel()" class="rounded-xl bg-sky-700/90 px-3 py-2 text-[10px] font-black text-white shadow">📦 배달 포장대</button><button type="button" onclick="openWarehousePanel()" class="rounded-xl bg-amber-700/90 px-3 py-2 text-[10px] font-black text-white shadow">🗃️ 창고 선반</button><button type="button" onclick="openRoomDecorManager()" class="rounded-xl bg-violet-700/90 px-3 py-2 text-[10px] font-black text-white shadow">🎨 꾸미기/설비 관리</button>`
        : `<button type="button" onclick="openCafeRoomEventPanel()" class="rounded-xl bg-fuchsia-700/90 px-3 py-2 text-[10px] font-black text-white shadow">🎪 이벤트 기획·개최</button><button type="button" onclick="openRoomDecorManager()" class="rounded-xl bg-violet-700/90 px-3 py-2 text-[10px] font-black text-white shadow">🎨 꾸미기/설비 관리</button>`;
    action.hidden = state.activeRoom === "center";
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
window.setCafeRoomTheme = (room, surface, color) => {
  ensureCafeRoomState();
  const presets = surface === "wall" ? ROOM_WALLPAPER_PRESETS : surface === "floor" ? ROOM_FLOOR_PRESETS : [];
  if (!["left", "right"].includes(room) || !presets.some(preset => preset.color === color)) return;
  state.roomThemes[room][surface] = color;
  if (typeof updateHUD === "function") updateHUD();
  if (typeof renderPosModal === "function") renderPosModal(true);
  if (typeof saveCloudProgress === "function" && state.playerId) saveCloudProgress(false);
};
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
    showToast(`🪑 ${item.name}을(를) 구매하고 ${item.room === "left" ? "현관" : "이벤트룸"}에 배치했습니다.`, "emerald");
    if (item.repBonus && typeof addReputation === "function") addReputation(item.repBonus);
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
    return `<article class="flex items-center justify-between gap-2 rounded-xl border border-stone-700 bg-stone-900 p-2.5"><div class="min-w-0"><b class="text-xs text-white">${item.icon} ${item.name}</b><p class="mt-0.5 text-[10px] text-stone-400">${item.room === "left" ? "🚪 현관" : "🎪 이벤트룸"} · ${item.buff}</p></div>${action}</article>`;
  }).join("");
  const roomThemes = ["left", "right"].map(room => {
    const label = room === "left" ? "🚪 현관" : "🎪 오른쪽 이벤트룸";
    const unlocked = state.unlockedRooms.includes(room);
    const swatches = (surface, presets) => presets.map(preset => {
      const selected = state.roomThemes[room][surface] === preset.color;
      return `<button type="button" title="${preset.name}" aria-label="${label} ${surface === "wall" ? "벽지" : "바닥"} ${preset.name}" onclick="setCafeRoomTheme('${room}', '${surface}', '${preset.color}')" ${unlocked ? "" : "disabled"} class="h-6 w-6 rounded-full border-2 ${selected ? "border-white ring-2 ring-violet-400" : "border-stone-700"} disabled:opacity-40" style="background:${preset.color}"></button>`;
    }).join("");
    return `<div class="rounded-xl border border-stone-800 bg-stone-900 p-2"><div class="mb-1 text-[10px] font-black text-amber-100">${label} ${unlocked ? "" : "· 확장 필요"}</div><div class="mb-1 flex flex-wrap items-center gap-1"><span class="mr-1 text-[9px] text-stone-400">벽지</span>${swatches("wall", ROOM_WALLPAPER_PRESETS)}</div><div class="flex flex-wrap items-center gap-1"><span class="mr-1 text-[9px] text-stone-400">바닥</span>${swatches("floor", ROOM_FLOOR_PRESETS)}</div></div>`;
  }).join("");
  return `<section id="roomDecorManager" class="rounded-2xl border border-violet-700/50 bg-stone-950 p-3"><div class="mb-2"><h3 class="font-black text-violet-200">🏠 현관 가구·방 테마 꾸미기</h3><p class="text-[10px] text-stone-400">가구 구매·배치와 현관·이벤트룸 벽지 8종 및 바닥 7종을 즉시 변경합니다.</p></div><div class="mb-2 space-y-1.5">${roomThemes}</div><div class="space-y-1.5">${cards}</div><button type="button" onclick="unlockCafeRoom()" class="mt-2 w-full rounded-xl bg-fuchsia-800 px-3 py-2 text-[10px] font-black text-white">🎪 오른쪽 이벤트룸 확장 (1,500,000원)</button></section>`;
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
    try {
      window.drawCafeRoomPixelScene(ctx, state, width, height, sec, ROOM_DECOR_CATALOG);
    } catch (error) {
      console.error(error);
    }
  }
  if (state.activeRoom === "left") {
    roomWorkstationBoxes = [
      { x: width * 0.18, y: height * 0.62, width: width * 0.23, height: height * 0.17, action: "delivery" },
      { x: width * 0.68, y: height * 0.57, width: width * 0.25, height: height * 0.17, action: "warehouse" }
    ];
  }
  if (state.activeRoom === "right") {
    drawRoomLabel(ctx, width / 2, height * 0.84, state.activeRoomEvent
      ? `${state.activeRoomEvent.type === "class" ? "원데이 클래스" : "시즌 팝업"} · ${Math.ceil(state.activeRoomEvent.remaining)}초`
      : "이벤트룸 · 이벤트를 기획해 보세요");
  }
  return true;
}
window.drawCafeRoomOverlay = drawCafeRoomOverlay;

window.getCafeRoomPickupBags = () => {
  const packedOrders = typeof window.getPackedDeliveryOrders === "function"
    ? window.getPackedDeliveryOrders()
    : Array.isArray(state.deliveryOrders)
      ? state.deliveryOrders.filter(order => order && order.status === "packed")
      : [];
  return packedOrders.map(order => ({
    orderId: order.id,
    label: String(order.id || "").slice(-4) || "배달"
  }));
};
window.getCafeRoomPickupBagCount = () => window.getCafeRoomPickupBags().length;
window.getCafeRoomDoorExitPoint = (width = window.innerWidth, height = window.innerHeight) => {
  const w = Math.max(1, Number(width) || 1);
  const doorWidth = Math.min(w * 0.10, 76);
  return {
    x: (w * 0.055 + doorWidth * 0.5) / w,
    y: 0.61
  };
};
window.spawnCafeRoomRider = (orderId = null) => {
  if (!orderId) return false;
  if (roomTravelers.some(traveler => traveler.orderId === orderId)) return false;
  const queuedRiders = roomTravelers.filter(traveler => performance.now() / 1000 - traveler.startedAt < 7.2).length;
  roomTravelers.push({
    kind: "rider",
    orderId,
    startedAt: performance.now() / 1000 + queuedRiders * 7.2,
    pickupDone: false,
    hasPickupBag: false
  });
  return true;
};
window.getCafeRoomRiders = () => roomTravelers;
window.getCafeRoomRiderPosition = (rider, now = performance.now() / 1000) => {
  if (!rider) return null;
  const elapsed = now - rider.startedAt;
  const door = window.getCafeRoomDoorExitPoint();
  const approach = { x: door.x, y: 0.84 };
  const pickupStand = { x: 0.35, y: 0.84 };
  const mix = (from, to, progress) => from + (to - from) * Math.max(0, Math.min(1, progress));
  if (elapsed < 0 || elapsed > 7.2) return null;
  if (elapsed < 1.7) {
    if (elapsed < 0.8) {
      const progress = elapsed / 0.8;
      return { x: door.x, y: mix(door.y, approach.y, progress) };
    }
    const progress = (elapsed - 0.8) / 0.9;
    return { x: mix(approach.x, pickupStand.x, progress), y: pickupStand.y };
  }
  if (elapsed < 4.2) return pickupStand;
  if (elapsed < 6.0) {
    const progress = (elapsed - 4.2) / 1.8;
    return { x: mix(pickupStand.x, approach.x, progress), y: approach.y };
  }
  const progress = (elapsed - 6.0) / 1.2;
  return { x: door.x, y: mix(approach.y, door.y, progress) };
};
window.tickCafeRoomRiders = () => {
  const now = performance.now() / 1000;
  const packedOrders = typeof window.getPackedDeliveryOrders === "function"
    ? window.getPackedDeliveryOrders()
    : (Array.isArray(state.deliveryOrders) ? state.deliveryOrders.filter(order => order && order.status === "packed") : []);
  packedOrders.forEach(order => {
    if (!roomTravelers.some(rider => rider.orderId === order.id)) {
      window.spawnCafeRoomRider(order.id);
      if (typeof window.updateDeliveryBadge === "function") window.updateDeliveryBadge();
    }
  });
  for (let index = roomTravelers.length - 1; index >= 0; index--) {
    const rider = roomTravelers[index];
    const elapsed = now - rider.startedAt;
    const orderIsPacked = packedOrders.some(order => order.id === rider.orderId);
    if (!orderIsPacked && !rider.pickupDone) {
      roomTravelers.splice(index, 1);
      continue;
    }
    if (rider.orderId && elapsed >= 4.2 && !rider.pickupAttempted) {
      rider.pickupAttempted = true;
      try {
        rider.pickupDone = Boolean(window.completeCafeRoomDeliveryPickup?.(rider.orderId));
        rider.hasPickupBag = rider.pickupDone;
      } catch (error) {
        console.error(error);
      }
    }
    if (elapsed > 7.2) roomTravelers.splice(index, 1);
  }
};
window.beginCafeRoomEventJourney = () => {
  if (typeof window.spawnCafeRoomEventCustomers === "function") window.spawnCafeRoomEventCustomers();
};
window.endCafeRoomEventJourney = () => {
  if (typeof window.finishCafeRoomEventCustomers === "function") window.finishCafeRoomEventCustomers();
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
  document.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
    if (["mapModal", "posModal", "phoneModal", "tabletModal", "tutorialModal", "roomTutorialModal"].some(id => {
      const modal = document.getElementById(id);
      return modal && !modal.classList.contains("hidden");
    })) return;
    event.preventDefault();
    window.changeCafeRoom(event.key === "ArrowLeft" ? -1 : 1);
  });
  const onboarding = document.getElementById("onboardingModal");
  if (onboarding && typeof MutationObserver !== "undefined") {
    const observer = new MutationObserver(() => window.updateCafeRoomControls());
    observer.observe(onboarding, { attributes: true, attributeFilter: ["class"] });
  }
});
