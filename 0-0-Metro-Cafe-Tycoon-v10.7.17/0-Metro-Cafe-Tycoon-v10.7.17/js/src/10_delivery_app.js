// v10.7 delivery orders, staff automation, and event-room state.
const V107_STAFF = [
  { id: "delivery", name: "배달·포장 전담 직원", role: "배달 주문 자동 조리·포장 · 번개 팁 제외", salary: 195000, icon: "🛵", salesGuide: "권장 일 매출 80,000원 이상" },
  { id: "warehouse", name: "창고 재고 관리 직원", role: "재료 5단위 이하 또는 주문 수량 부족 시 즉시 보충", salary: 195000, icon: "📦", salesGuide: "권장 일 매출 60,000원 이상" }
];
const DELIVERY_PLATFORM_FEE = 0.15;
const DELIVERY_AUTO_ORDER_INTERVAL_MIN = 20;
const DELIVERY_AUTO_ORDER_INTERVAL_MAX = 35;
const DELIVERY_ORDER_DEADLINE = 36;
let deliveryTickCounter = 0;
let deliveryTray = {};
let selectedDeliveryOrderId = null;
let deliverySwipeStartX = null;
let deliveryCompletionBanner = "";

function playDeliveryConfirmationChime() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  const audio = new AudioContextClass();
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.12, audio.currentTime + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.42);
  gain.connect(audio.destination);
  [880, 1174].forEach((frequency, index) => {
    const oscillator = audio.createOscillator();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    oscillator.connect(gain);
    oscillator.start(audio.currentTime + index * 0.1);
    oscillator.stop(audio.currentTime + 0.24 + index * 0.1);
  });
  window.setTimeout(() => audio.close(), 650);
}

function ensureDeliveryModal() {
  let modal = document.getElementById("deliveryOrderModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "deliveryOrderModal";
    modal.className = "delivery-order-modal hidden fixed inset-0 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "deliveryOrderTitle");
    modal.innerHTML = `<div class="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-sky-500/50 bg-stone-950 shadow-2xl"><div class="flex items-center justify-between border-b border-stone-800 px-4 py-3"><div><h2 id="deliveryOrderTitle" class="font-black text-sky-200">🛵 배팡이츠 배달 주문</h2><p class="text-[10px] text-stone-400">레시피대로 재료를 담아 라이더를 호출하세요</p></div><button type="button" data-delivery-close class="rounded-lg bg-stone-800 px-3 py-1.5 text-xs font-bold">닫기</button></div><div id="deliveryOrderContent" class="min-h-0 flex-1 space-y-3 overflow-y-auto p-3"></div></div>`;
    document.body.appendChild(modal);
  } else if (modal.parentElement !== document.body) {
    document.body.appendChild(modal);
  }
  modal.style.zIndex = "9999";
  if (modal.dataset.deliveryClickBound !== "true") {
    modal.dataset.deliveryClickBound = "true";
    modal.addEventListener("click", event => {
      if (event.target === modal || (event.target.closest && event.target.closest("[data-delivery-close]"))) {
        modal.classList.add("hidden");
      }
    });
  }
  return modal;
}

function scheduleNextDeliveryOrder() {
  state.deliveryNextOrderIn = DELIVERY_AUTO_ORDER_INTERVAL_MIN
    + Math.floor(Math.random() * (DELIVERY_AUTO_ORDER_INTERVAL_MAX - DELIVERY_AUTO_ORDER_INTERVAL_MIN + 1));
}

function isPendingDeliveryOrder(order) {
  return Boolean(order && (order.status === "pending" || order.status === "new"));
}

function cleanupDeliveryOrderQueue() {
  const seenIds = new Set();
  let waitingCount = 0;
  state.deliveryOrders = state.deliveryOrders.filter(order => {
    if (!order || typeof order !== "object" || typeof order.id !== "string" || !order.id
      || !Array.isArray(order.items) || !(isPendingDeliveryOrder(order) || order.status === "packed")
      || !order.items.length || seenIds.has(order.id)) return false;
    if (isPendingDeliveryOrder(order)) {
      if (!(Number(order.remaining) > 0) || waitingCount >= 2) return false;
      waitingCount++;
    }
    seenIds.add(order.id);
    return true;
  });
  state.deliveryOrders = state.deliveryOrders.slice(-12);
}

if (typeof STAFF_CATALOG !== "undefined") {
  V107_STAFF.forEach(staff => {
    if (!STAFF_CATALOG.some(current => current.id === staff.id)) STAFF_CATALOG.push(staff);
  });
}

function ensureV107State() {
  if (!state || typeof state !== "object") return;
  state.activeRoom = ["left", "center", "right"].includes(state.activeRoom) ? state.activeRoom : "center";
  state.unlockedRooms = Array.isArray(state.unlockedRooms) ? state.unlockedRooms : ["left", "center"];
  if (!state.unlockedRooms.includes("left")) state.unlockedRooms.push("left");
  if (!state.unlockedRooms.includes("center")) state.unlockedRooms.push("center");
  state.unlockedRooms = [...new Set(state.unlockedRooms.filter(room => ["left", "center", "right"].includes(room)))];
  if (!state.activeRoomEvent || typeof state.activeRoomEvent !== "object" || !["class", "popup"].includes(state.activeRoomEvent.type)) {
    state.activeRoomEvent = null;
  } else {
    state.activeRoomEvent.remaining = Math.max(0, Number(state.activeRoomEvent.remaining) || 0);
    state.activeRoomEvent.total = Math.max(1, Number(state.activeRoomEvent.total) || 45);
  }
  if (!Array.isArray(state.deliveryOrders)) state.deliveryOrders = [];
  state.deliveryOrders = state.deliveryOrders.filter(order => order && typeof order === "object" && Array.isArray(order.items))
    .map(order => ({
      ...order,
      status: order.status === "waiting" ? "pending"
        : ["pending", "new", "packed"].includes(order.status) ? order.status : "expired",
      remaining: Math.max(0, Number(order.remaining) || 0),
      deadline: Math.max(1, Number(order.deadline) || DELIVERY_ORDER_DEADLINE),
      items: order.items.filter(item => item && typeof item === "object" && item.menuId).map(item => ({
        menuId: String(item.menuId), name: String(item.name || "메뉴"), qty: Math.max(1, Math.floor(Number(item.qty) || 1))
      }))
    })).filter(order => isPendingDeliveryOrder(order) || order.status === "packed")
    .filter(order => order.items.length);
  cleanupDeliveryOrderQueue();
  state.deliveryStaffCount = Math.max(0, Math.floor(Number(state.deliveryStaffCount) || (state.employees && state.employees.delivery ? 1 : 0)));
  state.warehouseStaffCount = Math.max(0, Math.floor(Number(state.warehouseStaffCount) || (state.employees && state.employees.warehouse ? 1 : 0)));
  state.deliveryStats = state.deliveryStats && typeof state.deliveryStats === "object" ? state.deliveryStats : {};
  ["orders", "grossSales", "platformFees", "tips", "events"].forEach(key => {
    if (!Number.isFinite(Number(state.deliveryStats[key]))) state.deliveryStats[key] = 0;
  });
  state.deliveryNextOrderIn = Math.max(0, Number(state.deliveryNextOrderIn) || 0);
  state.deliveryAutoOrderPending = state.deliveryAutoOrderPending && typeof state.deliveryAutoOrderPending === "object"
    ? state.deliveryAutoOrderPending : {};
  state.eventCooldownUntil = Math.max(0, Number(state.eventCooldownUntil) || 0);
  if (state.employees && typeof state.employees === "object") {
    state.deliveryStaffCount = state.employees.delivery ? 1 : 0;
    state.warehouseStaffCount = state.employees.warehouse ? 1 : 0;
  }
}
window.ensureV107State = ensureV107State;

function currentDeliveryOrders() {
  ensureV107State();
  return state.deliveryOrders.filter(isPendingDeliveryOrder)
    .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
}

function getPackedDeliveryOrders() {
  return Array.isArray(state.deliveryOrders)
    ? state.deliveryOrders.filter(order => order && order.status === "packed")
    : [];
}
window.getPackedDeliveryOrders = getPackedDeliveryOrders;

function selectDeliveryMenuSet(allowRestock = false) {
  const available = (state.menus || []).filter(menu => menu && menu.unlocked && (allowRestock || economy.canMakeMenu(menu)));
  if (!available.length) return [];
  const result = [];
  const pool = available.slice();
  const count = Math.min(pool.length, 2 + Math.floor(Math.random() * 3));
  const remaining = { ...(state.ingredientStock || {}) };
  while (result.length < count) {
    const candidates = allowRestock ? pool : pool.filter(menu => (menu.ingredients || []).every(id => (Number(remaining[id]) || 0) >= 1));
    if (!candidates.length) break;
    const selected = candidates[Math.floor(Math.random() * candidates.length)];
    pool.splice(pool.indexOf(selected), 1);
    result.push(selected);
    if (!allowRestock) (selected.ingredients || []).forEach(id => { remaining[id] = Math.max(0, (Number(remaining[id]) || 0) - 1); });
  }
  return result;
}

function createDeliveryOrder() {
  ensureV107State();
  scheduleNextDeliveryOrder();
  if (currentDeliveryOrders().length >= 2) return null;
  let menuSet = selectDeliveryMenuSet();
  if (!menuSet.length) menuSet = selectDeliveryMenuSet(true);
  if (!menuSet.length) return null;
  const order = {
    id: `DLV-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    items: menuSet.map(menu => ({ menuId: String(menu.id), name: menu.name, qty: 1 })),
    remaining: DELIVERY_ORDER_DEADLINE,
    deadline: DELIVERY_ORDER_DEADLINE,
    status: "pending",
    createdAt: Date.now()
  };
  state.deliveryOrders.push(order);
  cleanupDeliveryOrderQueue();
  if (!state.deliveryOrders.includes(order)) return null;
  state.deliveryStats.orders += 1;
  updateDeliveryBadge();
  if (!window.isOfflineSettlement) showToast(`🛵 배팡이츠 신규 주문 ${order.items.length}종 도착!`, "amber");
  return order;
}

function getDeliveryRequirements(order) {
  const required = {};
  (order && Array.isArray(order.items) ? order.items : []).forEach(line => {
    const menu = (state.menus || []).find(item => String(item.id) === String(line.menuId));
    if (!menu) return;
    (menu.ingredients || []).forEach(id => { required[id] = (required[id] || 0) + (Number(line.qty) || 1); });
  });
  return required;
}

function hasDeliveryIngredients(order) {
  return Object.entries(getDeliveryRequirements(order)).every(([id, units]) => (Number(state.ingredientStock[id]) || 0) >= units);
}

function calculateDeliverySettlement(items) {
  const menuSales = (items || []).reduce((sum, line) => {
    const menu = (state.menus || []).find(item => String(item.id) === String(line.menuId));
    const basePrice = menu && typeof economy.calculateDeliveryBasePrice === "function"
      ? economy.calculateDeliveryBasePrice(menu)
      : (menu ? Math.max(0, Number(menu.basePrice) || Number(menu.price) || 0) : 0);
    return sum + basePrice * (Number(line.qty) || 1);
  }, 0);
  const gross = Math.max(9412, Math.min(29412, Math.round(menuSales * 1.15)));
  const fee = Math.round(gross * DELIVERY_PLATFORM_FEE);
  return { gross, fee, net: gross - fee };
}

function reserveDeliveryIngredients(order) {
  if (order.ingredientsReserved) return true;
  if (!hasDeliveryIngredients(order)) return false;
  const requirements = getDeliveryRequirements(order);
  Object.entries(requirements).forEach(([id, units]) => {
    state.ingredientStock[id] = Math.max(0, Math.round(((Number(state.ingredientStock[id]) || 0) - units) * 10) / 10);
  });
  if (typeof window.consumeFreshnessIngredients === "function") {
    Object.entries(requirements).forEach(([id, units]) => {
      for (let i = 0; i < units; i++) window.consumeFreshnessIngredients([id]);
    });
  }
  order.ingredientsReserved = true;
  return true;
}

function settleDeliveryOrder(order, { manual = false } = {}) {
  ensureV107State();
  if (!order) return false;
  order = state.deliveryOrders.find(item => item.id === order.id);
  if (!order || (!isPendingDeliveryOrder(order) && !(manual && order.status === "packed"))
    || (!order.ingredientsReserved && !hasDeliveryIngredients(order))) return false;
  const requirements = getDeliveryRequirements(order);
  if (!order.ingredientsReserved) {
    Object.entries(requirements).forEach(([id, units]) => {
      state.ingredientStock[id] = Math.max(0, Math.round(((Number(state.ingredientStock[id]) || 0) - units) * 10) / 10);
    });
    if (typeof window.consumeFreshnessIngredients === "function") {
      Object.entries(requirements).forEach(([id, units]) => {
        for (let i = 0; i < units; i++) window.consumeFreshnessIngredients([id]);
      });
    }
  }
  order.ingredientsReserved = false;
  const { gross, fee, net } = calculateDeliverySettlement(order.items);
  const tip = 0;
  state.cash = (Number(state.cash) || 0) + net;
  if (typeof window.recordSeasonFinance === "function") {
    window.recordSeasonFinance("deliverySales", gross);
    window.recordSeasonFinance("deliveryFees", -fee);
    if (tip) window.recordSeasonFinance("deliveryTips", tip);
  }
  if (typeof window.recordRealismSale === "function") window.recordRealismSale(gross);
  state.deliveryStats.grossSales += gross;
  state.deliveryStats.platformFees += fee;
  state.deliveryStats.tips += tip;
  order.status = "completed";
  order.completedAt = Date.now();
  order.gross = gross;
  order.fee = fee;
  order.tip = tip;
  state.deliveryOrders = state.deliveryOrders.filter(item => item.id !== order.id && (isPendingDeliveryOrder(item) || item.status === "packed"));
  if (manual) {
    deliveryCompletionBanner = `✅ 라이더 배차 및 포장 완료! (+순수익 ${net.toLocaleString()}원 정산)`;
    playDeliveryConfirmationChime();
    showToast(`✅ 라이더 배차 및 포장 완료 · 순수익 ${net.toLocaleString()}원 정산`, "emerald");
  } else if (!window.isOfflineSettlement) {
    showToast(`🛵 배달 완료 · 수수료 15% 제외 ${net.toLocaleString()}원 입금`, "sky");
  }
  if (!manual && typeof window.notifyDeliveryPickup === "function") window.notifyDeliveryPickup({ packageCount: 1 });
  if (typeof updateHUD === "function") updateHUD();
  updateDeliveryBadge();
  if (!window.isOfflineSettlement && state.playerId && typeof saveCloudProgress === "function") saveCloudProgress(false);
  return true;
}
window.completeCafeRoomDeliveryPickup = orderId => {
  const order = state.deliveryOrders.find(item => item.id === orderId && item.status === "packed");
  return settleDeliveryOrder(order, { manual: true });
};

function renderDeliveryOrders() {
  ensureV107State();
  const orders = currentDeliveryOrders();
  const activeModal = ensureDeliveryModal();
  const content = activeModal.querySelector("#deliveryOrderContent");
  if (!activeModal || !content) return;
  const selectedOrder = orders.find(order => order.id === selectedDeliveryOrderId) || orders[0];
  selectedDeliveryOrderId = selectedOrder ? selectedOrder.id : null;
  if (!selectedOrder) {
    content.innerHTML = `${deliveryCompletionBanner ? `<div class="delivery-completion-banner rounded-xl border border-emerald-500/60 bg-emerald-950/90 p-3 text-center text-sm font-black text-emerald-200">${deliveryCompletionBanner}</div>` : ""}<div class="rounded-xl border border-sky-800/60 bg-stone-900 p-4 text-center text-sm text-stone-200"><div>현재 대기 중인 배달 주문이 없습니다 (다음 주문 대기 중)</div><button type="button" onclick="createDeliveryTestOrder()" class="mt-3 w-full rounded-xl bg-sky-600 px-3 py-3 text-xs font-black text-white">[즉시 테스트 주문 1건 받기]</button></div>`;
    activeModal.classList.remove("hidden");
    return;
  }
  const order = selectedOrder;
  const usedIngredients = {};
  Object.entries(deliveryTray).forEach(([menuId, qty]) => {
    const menu = state.menus.find(item => String(item.id) === String(menuId));
    if (menu) (menu.ingredients || []).forEach(id => { usedIngredients[id] = (usedIngredients[id] || 0) + qty; });
  });
  const menuButtons = order.items.map(line => {
    const menu = state.menus.find(item => String(item.id) === String(line.menuId));
    if (!menu) return "";
    const menuId = String(line.menuId);
    const packed = Number(deliveryTray[menuId]) || 0;
    const needed = Number(line.qty) || 1;
    const enoughStock = (menu.ingredients || []).every(id =>
      (Number(state.ingredientStock[id]) || 0) - (Number(usedIngredients[id]) || 0) >= 1
    );
    const disabled = packed >= needed || !enoughStock;
    return `<button type="button" onclick="addDeliveryMenu('${menuId}')" ${disabled ? "disabled" : ""} class="delivery-menu-pack-button rounded-xl border ${packed >= needed ? "border-emerald-500 bg-emerald-950/60" : enoughStock ? "border-sky-700 bg-sky-950/60" : "border-rose-800 bg-rose-950/40"} p-2 text-left text-xs font-black text-white disabled:opacity-50"><span class="block">${escapeHtml(menu.name)} ×${needed}</span><span class="mt-1 block text-[10px] text-sky-200">📦 봉투 ${packed}/${needed} · 탭하여 담기</span></button>`;
  }).join("");
  const requirements = getDeliveryRequirements(order);
  const lines = order.items.map(line => `${escapeHtml(line.name)} ×${line.qty}`).join(" · ");
  const ready = order.items.every(line => (Number(deliveryTray[String(line.menuId)]) || 0) >= (Number(line.qty) || 1))
    && Object.entries(requirements).every(([id, needed]) => (Number(state.ingredientStock[id]) || 0) >= needed);
  const orderButtons = orders.length > 1 ? `<div class="flex gap-1 overflow-x-auto">${orders.map(item => `<button type="button" onclick="selectDeliveryOrder('${item.id}')" class="shrink-0 rounded-lg ${item.id === order.id ? "bg-sky-600 text-white" : "bg-stone-800 text-stone-300"} px-2 py-1 text-[9px] font-bold">${item.id} · ${Math.ceil(item.remaining)}초</button>`).join("")}</div>` : "";
  content.innerHTML = `${deliveryCompletionBanner ? `<div class="delivery-completion-banner rounded-xl border border-emerald-500/60 bg-emerald-950/90 p-3 text-center text-sm font-black text-emerald-200">${deliveryCompletionBanner}</div>` : ""}${orderButtons}<article class="rounded-2xl border border-sky-700/50 bg-stone-900 p-3"><div class="flex items-center justify-between"><b class="text-sky-200">🛵 ${order.id}</b><span class="text-[10px] text-amber-200">제한시간 ${Math.max(0, Math.ceil(order.remaining))}초</span></div><p class="mt-1 text-[11px] text-stone-300">${lines}</p><p class="mt-2 text-[10px] text-stone-400">주문 메뉴 버튼을 필요한 수량만큼 탭하면 레시피 재료가 자동으로 트레이에 담깁니다.</p><div class="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">${menuButtons || `<span class="text-xs text-stone-400">주문 메뉴를 찾을 수 없습니다.</span>`}</div><div class="mt-2 grid grid-cols-2 gap-2"><button type="button" onclick="clearDeliveryTray()" class="rounded-xl bg-stone-800 py-2 text-xs font-bold text-stone-200">🗑️ 트레이 비우기</button><button type="button" onclick="packDeliveryOrder('${order.id}')" ${ready ? "" : "disabled"} class="rounded-xl ${ready ? "bg-emerald-500 text-stone-950" : "bg-stone-700 text-stone-500"} py-2 text-xs font-black">📦 포장 완료 · 라이더 호출</button></div></article>`;
  activeModal.classList.remove("hidden");
}

window.openDeliveryPanel = () => {
  ensureV107State();
  ensureDeliveryModal();
  deliveryTray = {};
  selectedDeliveryOrderId = null;
  renderDeliveryOrders();
};
window.openDeliveryModal = window.openDeliveryPanel;
window.createDeliveryTestOrder = () => {
  ensureV107State();
  if (currentDeliveryOrders().length >= 2) {
    showToast("배달 대기 주문은 최대 2건까지 받을 수 있습니다.", "amber");
    return;
  }
  const basic = (state.menus || []).find(menu => menu && menu.unlocked && ["americano", "espresso"].includes(menu.id));
  const fallback = basic || (state.menus || []).find(menu => menu && menu.unlocked);
  if (!fallback) {
    showToast("먼저 판매 메뉴를 하나 해금해 주세요.", "amber");
    return;
  }
  const order = {
    id: `TEST-${Date.now()}`,
    items: [{ menuId: String(fallback.id), name: fallback.name, qty: 1 }],
    remaining: DELIVERY_ORDER_DEADLINE,
    deadline: DELIVERY_ORDER_DEADLINE,
    status: "pending",
    createdAt: Date.now(),
    testOrder: true
  };
  state.deliveryOrders.push(order);
  cleanupDeliveryOrderQueue();
  if (!state.deliveryOrders.includes(order)) return;
  state.deliveryStats.orders += 1;
  selectedDeliveryOrderId = order.id;
  deliveryTray = {};
  updateDeliveryBadge();
  renderDeliveryOrders();
  showToast("🛵 테스트 배달 주문이 도착했습니다. 포장 과정을 체험해 보세요.", "sky");
};
window.selectDeliveryOrder = id => {
  selectedDeliveryOrderId = id;
  deliveryTray = {};
  renderDeliveryOrders();
};
window.addDeliveryMenu = id => {
  ensureV107State();
  const order = currentDeliveryOrders().find(item => item.id === selectedDeliveryOrderId) || currentDeliveryOrders()[0];
  if (!order) return;
  const line = order.items.find(item => String(item.menuId) === String(id));
  const menu = state.menus.find(item => String(item.id) === String(id));
  if (!line || !menu) return;
  const already = Number(deliveryTray[id]) || 0;
  if (already >= (Number(line.qty) || 1)) return;
  const used = {};
  Object.entries(deliveryTray).forEach(([menuId, qty]) => {
    const trayMenu = state.menus.find(item => String(item.id) === String(menuId));
    if (trayMenu) (trayMenu.ingredients || []).forEach(ingredient => { used[ingredient] = (used[ingredient] || 0) + qty; });
  });
  if (!(menu.ingredients || []).every(ingredient => (Number(state.ingredientStock[ingredient]) || 0) - (Number(used[ingredient]) || 0) >= 1)) {
    showToast("재료 재고가 부족해 이 메뉴를 담을 수 없습니다.", "rose");
    return;
  }
  deliveryTray[id] = already + 1;
  renderDeliveryOrders();
};
window.clearDeliveryTray = () => { deliveryTray = {}; renderDeliveryOrders(); };
window.packDeliveryOrder = id => {
  const order = currentDeliveryOrders().find(item => item.id === id);
  if (!order) return;
  if (!order.items.every(line => (Number(deliveryTray[String(line.menuId)]) || 0) >= (Number(line.qty) || 1))) {
    showToast("주문서의 메뉴 버튼을 필요한 수량만큼 담아 주세요.", "rose");
    return;
  }
  if (typeof window.spawnCafeRoomRider !== "function") {
    showToast("배달 라이더를 호출할 수 없습니다. 잠시 후 다시 시도해 주세요.", "rose");
    return;
  }
  if (!reserveDeliveryIngredients(order)) {
    showToast("주문 재료가 부족해 포장할 수 없습니다.", "rose");
    renderDeliveryOrders();
    return;
  }
  order.status = "packed";
  order.packedAt = Date.now();
  deliveryTray = {};
  selectedDeliveryOrderId = null;
  if (typeof window.changeCafeRoomTo === "function") window.changeCafeRoomTo("left");
  window.spawnCafeRoomRider(order.id);
  ensureDeliveryModal().classList.add("hidden");
  showToast("🛵 배달 라이더가 픽업하러 오고 있습니다.", "sky");
  updateDeliveryBadge();
};
window.openDeliveryApp = () => window.openDeliveryPanel();

function updateDeliveryBadge() {
  const count = currentDeliveryOrders().length;
  const label = document.getElementById("deliveryOrderCount");
  if (label) label.textContent = `🛵 배달주문 (${count}건)`;
  const phoneCount = document.getElementById("phoneDeliveryCount");
  if (phoneCount) phoneCount.textContent = String(count);
}
window.updateDeliveryBadge = updateDeliveryBadge;

function getAutoOrderCost(ingredient, units) {
  const amount = Math.max(1, Math.round((Number(units) || 0) * 10) / 10);
  const packPrice = typeof economy.getIngredientPrice === "function" ? economy.getIngredientPrice(ingredient.id) : ingredient.price;
  const unitPrice = packPrice / Math.max(1, Number(ingredient.packUnits) || 1);
  const surcharge = state.roomDecor && (state.roomDecor.left || []).includes("room_left_cold_shelf") ? 1.06 : 1.12;
  return { units: amount, cost: Math.round(unitPrice * amount * surcharge) + 800 };
}

function tickWarehouseAutomation() {
  ensureV107State();
  if (!state.employees.warehouse || deliveryTickCounter % 2 !== 0) return;
  const salesIngredients = new Set((state.menus || []).filter(menu => menu && menu.unlocked).flatMap(menu => menu.ingredients || []));
  const deliveryRequirements = {};
  currentDeliveryOrders().forEach(order => {
    Object.entries(getDeliveryRequirements(order)).forEach(([id, units]) => {
      deliveryRequirements[id] = (deliveryRequirements[id] || 0) + units;
    });
  });
  Object.keys(deliveryRequirements).forEach(id => salesIngredients.add(id));

  const candidates = [...salesIngredients].sort((a, b) =>
    (Number(state.ingredientStock[a]) || 0) - (Number(state.ingredientStock[b]) || 0)
  );
  for (const id of candidates) {
    const stock = Number(state.ingredientStock[id]) || 0;
    if (stock > 5 && stock >= (Number(deliveryRequirements[id]) || 0)) continue;
    if ((state.pendingDeliveries || []).some(delivery => delivery && delivery.items
      && delivery.items.some(item => item.id === id))) continue;
    const ingredient = getIngredientById(id);
    if (!ingredient) continue;

    const stockTotal = typeof economy.getTotalIngredientUnits === "function" ? economy.getTotalIngredientUnits() : 0;
    const incomingUnits = typeof economy.getPendingDeliveryUnits === "function" ? economy.getPendingDeliveryUnits() : 0;
    const cartUnits = typeof economy.getCartUnits === "function" ? economy.getCartUnits() : 0;
    const incomingIngredientUnits = (state.pendingDeliveries || []).reduce((sum, delivery) =>
      sum + (delivery.items || []).filter(item => item.id === id)
        .reduce((itemSum, item) => itemSum + (Number(item.units) || 0), 0), 0);
    const cartIngredientUnits = (state.ingredientCart || []).filter(item => item.id === id)
      .reduce((sum, item) => sum + (Number(ingredient.packUnits) || 0) * (Number(item.qty) || 0), 0);
    const committedIngredientUnits = stock + incomingIngredientUnits + cartIngredientUnits;
    const totalCapacity = typeof economy.getMaxIngredientCapacity === "function" ? economy.getMaxIngredientCapacity() : stockTotal;
    const ingredientCapacity = typeof economy.getIngredientCapacity === "function"
      ? economy.getIngredientCapacity(id) : stock;
    const targetUnits = Math.max(15, Number(deliveryRequirements[id]) || 0);
    const availableUnits = Math.max(0, Math.min(
      targetUnits - stock,
      ingredientCapacity - committedIngredientUnits,
      totalCapacity - stockTotal - incomingUnits - cartUnits
    ));
    const units = Math.round(availableUnits * 10) / 10;
    if (units <= 0) continue;

    const packPrice = typeof economy.getIngredientPrice === "function" ? economy.getIngredientPrice(id) : ingredient.price;
    const unitPrice = packPrice / Math.max(1, Number(ingredient.packUnits) || 1);
    const cost = Math.ceil(unitPrice * units * 1.12);
    if (!Number.isFinite(cost) || cost <= 0 || (Number(state.cash) || 0) < cost) continue;

    state.cash -= cost;
    state.ingredientStock[id] = Math.round((stock + units) * 10) / 10;
    if (typeof window.addFreshnessStock === "function") window.addFreshnessStock(id, units);
    if (typeof window.recordSeasonFinance === "function") window.recordSeasonFinance("supplies", -cost);
    window.warehouseWorkerSpeech = { text: "📦 재료 즉시 보충 완료!", until: Date.now() + 1800 };
    showToast(`📦 재료 즉시 보충 완료! ${ingredient.name} +${units}단위`, "sky");
    if (typeof updateHUD === "function") updateHUD();
    return;
  }
}

function tickDeliverySystem() {
  ensureV107State();
  deliveryTickCounter++;
  const minute = Number(state.minuteOfDay) || 0;
  const open = minute >= 480 && minute < 1440;
  if (open && state.deliveryBusinessOpen !== false) {
    if (state.deliveryNextOrderIn <= 0) {
      scheduleNextDeliveryOrder();
    } else {
      state.deliveryNextOrderIn = Math.max(0, state.deliveryNextOrderIn - 1);
      if (state.deliveryNextOrderIn === 0) {
        if (currentDeliveryOrders().length < 2) {
          createDeliveryOrder();
        } else {
          scheduleNextDeliveryOrder();
        }
      }
    }
  }
  state.deliveryOrders.forEach(order => {
    if (!isPendingDeliveryOrder(order)) return;
    order.remaining = Math.max(0, Number(order.remaining) - 1);
    if (order.remaining <= 0) order.status = "expired";
    if (state.employees.delivery && hasDeliveryIngredients(order)) {
      order.staffProcess = (Number(order.staffProcess) || 0) + 1;
      const packSpeed = state.roomDecor && (state.roomDecor.left || []).includes("room_left_packing_table") ? 2 : 4;
      if (order.staffProcess >= packSpeed) settleDeliveryOrder(order, { manual: false });
    }
  });
  state.deliveryOrders = state.deliveryOrders.filter(order => isPendingDeliveryOrder(order) || order.status === "packed").slice(0, 12);
  if (state.activeRoomEvent) {
    state.activeRoomEvent.remaining = Math.max(0, Number(state.activeRoomEvent.remaining) - 1);
    if (state.activeRoomEvent.remaining <= 0) completeCafeRoomEvent();
  }
  tickWarehouseAutomation();
  updateDeliveryBadge();
}
window.tickDeliverySystem = tickDeliverySystem;

function simulateOfflineDeliveries(elapsedSeconds) {
  ensureV107State();
  if (!state.employees.delivery || !state.employees.warehouse || !(Number(elapsedSeconds) > 0)) return 0;
  const speed = typeof gameSpeed === "number" && Number.isFinite(gameSpeed) ? Math.max(0.25, gameSpeed) : 1;
  const gameHours = (elapsedSeconds * 8 * speed) / 60;
  const orderCount = Math.min(60, Math.floor(gameHours * 0.22));
  let totalGross = 0;
  for (let i = 0; i < orderCount; i++) {
    let menuSet = selectDeliveryMenuSet(true);
    if (!menuSet.length) continue;
    const requirements = {};
    menuSet.forEach(menu => (menu.ingredients || []).forEach(id => { requirements[id] = (requirements[id] || 0) + 1; }));
    const restocks = Object.entries(requirements).map(([id, need]) => {
      const have = Number(state.ingredientStock[id]) || 0;
      if (have >= need) return null;
      const ingredient = getIngredientById(id);
      if (!ingredient) return { unaffordable: true };
      const cost = getAutoOrderCost(ingredient, Math.max(15, need - have));
      return (Number(state.cash) || 0) - cost.cost < -1000000 ? { unaffordable: true } : { id, ingredient, cost };
    });
    if (restocks.some(item => item && item.unaffordable)) {
      const basicMenu = (state.menus || []).find(menu =>
        menu && menu.unlocked && ["americano", "espresso"].includes(menu.id)
        && (!Array.isArray(menu.ingredients) || menu.ingredients.length === 0)
      );
      if (!basicMenu) continue;
      menuSet = [basicMenu];
      Object.keys(requirements).forEach(id => delete requirements[id]);
    }
    let canFulfill = true;
    Object.entries(requirements).forEach(([id, need]) => {
      const have = Number(state.ingredientStock[id]) || 0;
      if (have < need) {
        const ingredient = getIngredientById(id);
        if (!ingredient) { canFulfill = false; return; }
        const restock = getAutoOrderCost(ingredient, Math.max(15, need - have));
        if ((Number(state.cash) || 0) - restock.cost < -1000000) { canFulfill = false; return; }
        state.cash -= restock.cost;
        state.ingredientStock[id] = Math.round((have + restock.units) * 10) / 10;
        if (typeof window.addFreshnessStock === "function") window.addFreshnessStock(id, restock.units);
        if (typeof window.recordSeasonFinance === "function") {
          window.recordSeasonFinance("supplies", -restock.cost + 800);
          window.recordSeasonFinance("logistics", -800);
        }
      }
    });
    if (!canFulfill || !Object.entries(requirements).every(([id, need]) => (Number(state.ingredientStock[id]) || 0) >= need)) continue;
    Object.entries(requirements).forEach(([id, need]) => {
      state.ingredientStock[id] = Math.max(0, Math.round(((Number(state.ingredientStock[id]) || 0) - need) * 10) / 10);
      if (typeof window.consumeFreshnessIngredients === "function") {
        for (let n = 0; n < need; n++) window.consumeFreshnessIngredients([id]);
      }
    });
    const { gross, fee, net } = calculateDeliverySettlement(menuSet.map(menu => ({ menuId: menu.id, qty: 1 })));
    state.cash += net;
    totalGross += gross;
    state.deliveryStats.orders += 1;
    state.deliveryStats.grossSales += gross;
    state.deliveryStats.platformFees += fee;
    if (typeof window.recordSeasonFinance === "function") {
      window.recordSeasonFinance("deliverySales", gross);
      window.recordSeasonFinance("deliveryFees", -fee);
    }
    if (typeof window.recordRealismSale === "function") window.recordRealismSale(gross);
  }
  state.deliveryOrders = [];
  return totalGross;
}
window.simulateOfflineDeliveries = simulateOfflineDeliveries;

window.openWarehousePanel = () => {
  ensureV107State();
  const panel = document.getElementById("warehouseStatusModal");
  const target = document.getElementById("warehouseStatusContent");
  if (!panel || !target) return;
  const items = (typeof INGREDIENT_CATALOG !== "undefined" ? INGREDIENT_CATALOG : []).map(ingredient => {
    const units = Number(state.ingredientStock[ingredient.id]) || 0;
    const incoming = (state.pendingDeliveries || []).some(delivery => delivery.items && delivery.items.some(item => item.id === ingredient.id));
    return `<div class="flex items-center justify-between border-b border-stone-800 py-1.5 text-xs"><span>${ingredient.icon} ${ingredient.name}</span><b class="${units < 10 ? "text-rose-300" : "text-emerald-200"}">${units.toFixed(1)} ${incoming ? "· 입고 대기" : ""}</b></div>`;
  }).join("");
  target.innerHTML = `<p class="mb-2 text-[10px] text-stone-400">창고 직원은 판매 메뉴 재고가 5단위 이하이거나 접수된 주문 수량보다 부족하면 2초 간격으로 즉시 보충합니다. 보충은 보유 자금과 창고 용량 한도 내에서 진행됩니다.</p>${items}`;
  panel.classList.remove("hidden");
};

function openCafeRoomEventPanel() {
  ensureV107State();
  const modal = document.getElementById("cafeEventModal");
  if (modal) modal.classList.remove("hidden");
}
window.openCafeRoomEventPanel = openCafeRoomEventPanel;

window.startCafeRoomEvent = type => {
  ensureV107State();
  if (!state.unlockedRooms.includes("right")) {
    showToast("오른쪽 이벤트룸을 먼저 해금해 주세요.", "rose");
    return;
  }
  if (state.activeRoomEvent || state.day < state.eventCooldownUntil) {
    showToast(`이벤트 준비 중입니다. ${Math.max(1, state.eventCooldownUntil - state.day)}일 후 다시 개최할 수 있습니다.`, "rose");
    return;
  }
  const materials = type === "class"
    ? { milk: 8 }
    : { whipping_cream: 6, french_butter: 6 };
  const missing = Object.entries(materials).find(([id, qty]) => (Number(state.ingredientStock[id]) || 0) < qty);
  if (missing) {
    const ingredient = getIngredientById(missing[0]);
    showToast(`이벤트 재료 부족: ${ingredient ? ingredient.name : missing[0]} ${missing[1]}단위 필요`, "rose");
    return;
  }
  Object.entries(materials).forEach(([id, qty]) => {
    state.ingredientStock[id] = Math.round(((Number(state.ingredientStock[id]) || 0) - qty) * 10) / 10;
    if (typeof window.consumeFreshnessIngredients === "function") {
      for (let i = 0; i < qty; i++) window.consumeFreshnessIngredients([id]);
    }
  });
  state.activeRoomEvent = { type, remaining: 45, total: 45, startedDay: state.day };
  if (typeof window.beginCafeRoomEventJourney === "function") window.beginCafeRoomEventJourney();
  const modal = document.getElementById("cafeEventModal");
  if (modal) modal.classList.add("hidden");
  showToast(type === "class" ? "☕ 원데이 바리스타 클래스 시작! 수강생들이 실습 중입니다." : "🎪 시즌 한정 팝업스토어 오픈!", "amber");
  if (typeof updateHUD === "function") updateHUD();
  if (state.playerId && typeof saveCloudProgress === "function") saveCloudProgress(false);
};

function completeCafeRoomEvent() {
  const event = state.activeRoomEvent;
  if (!event) return;
  if (event.type === "class") {
    const workshopBonus = state.roomDecor && (state.roomDecor.right || []).includes("room_right_workshop_table");
    const reward = Math.round(420000 * (workshopBonus ? 1.2 : 1));
    const eventRep = 2 + (state.roomDecor && (state.roomDecor.right || []).includes("room_right_handdrip_station") ? 1 : 0);
    state.cash += reward;
    addReputation(eventRep);
    state.deliveryStats.events += 1;
    if (typeof window.recordSeasonFinance === "function") window.recordSeasonFinance("sales", reward);
    showToast(`🎓 클래스 정산 +${reward.toLocaleString()}원 · 평판 +${eventRep}`, "emerald");
  } else {
    const photozoneBonus = state.roomDecor && (state.roomDecor.right || []).includes("room_right_season_photozone");
    const reward = Math.round(620000 * (photozoneBonus ? 1.2 : 1));
    state.cash += reward;
    state.snsViralBoostTicks = Math.max(Number(state.snsViralBoostTicks) || 0, photozoneBonus ? 900 : 600);
    state.deliveryStats.events += 1;
    if (state.roomDecor && (state.roomDecor.right || []).includes("room_right_handdrip_station")) addReputation(1);
    if (typeof window.recordSeasonFinance === "function") window.recordSeasonFinance("sales", reward);
    showToast(`🎪 팝업 정산 +${reward.toLocaleString()}원 · SNS 방문율 버프 시작`, "emerald");
  }
  state.activeRoomEvent = null;
  if (typeof window.endCafeRoomEventJourney === "function") window.endCafeRoomEventJourney();
  const cooldownDays = state.roomDecor && (state.roomDecor.right || []).includes("room_right_plants_rug") ? 1 : 2;
  state.eventCooldownUntil = (Number(state.day) || 1) + cooldownDays;
  if (typeof updateHUD === "function") updateHUD();
  if (state.playerId && typeof saveCloudProgress === "function") saveCloudProgress(false);
}

ensureV107State();

document.addEventListener("DOMContentLoaded", () => {
  const modal = ensureDeliveryModal();
  const hudButton = document.getElementById("deliveryOrderCount");
  if (hudButton) hudButton.addEventListener("click", event => {
    event.preventDefault();
    window.openDeliveryPanel();
  });
  modal.querySelectorAll("[data-delivery-close]").forEach(button => {
    button.addEventListener("click", () => modal.classList.add("hidden"));
  });
});
