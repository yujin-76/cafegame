// v10.6 part 1: operating costs, stock holding, offline settlement and ingredient freshness.
const CLIENT_VERSION = "10.7.10-fix1";
const FRESH_INGREDIENT_LIFE = {
  milk: 5,
  oat_milk: 6,
  whipping_cream: 5,
  mascarpone_cheese: 6,
  free_range_egg: 7,
  heavy_cream: 5,
  fresh_strawberry: 5,
  french_butter: 7
};
const REALISM_DAILY_STAFF = [
  { id: "branch_manager", salary: 480000 },
  { id: "marketing", salary: 220000 },
  { id: "barista", salary: 260000 },
  { id: "delivery", salary: 195000 },
  { id: "warehouse", salary: 195000 }
];
const STOCK_DIVIDEND_HOLD_DAYS = 8;
const STOCK_SALE_TAX_RATE = 0.04;
const REALISM_COGS_RATE = 0.30;
let offlineExpenseCapture = null;
let offlineIncomeCapture = null;
let offlineExpenseDetails = null;
const REALISM_EXPENSE_KEYS = new Set([
  "costOfGoods", "payroll", "subscriptionFees", "rent", "cardFees", "vat", "incomeTax",
  "insurance", "branchRent", "branchLabor", "logistics", "wealthTax", "spoilage", "stockTaxes", "deliveryFees"
]);

if (typeof window.recordSeasonFinance === "function") {
  const originalRecordSeasonFinance = window.recordSeasonFinance;
  window.recordSeasonFinance = (key, amount) => {
    const value = Number(amount) || 0;
    if (offlineExpenseCapture !== null && REALISM_EXPENSE_KEYS.has(key) && value < 0) {
      offlineExpenseCapture += -value;
      offlineExpenseDetails[key] = (offlineExpenseDetails[key] || 0) - value;
    }
    if (offlineIncomeCapture !== null && ["rentalIncome", "dividends"].includes(key) && value > 0) offlineIncomeCapture += value;
    return originalRecordSeasonFinance(key, value);
  };
}
window.beginOfflineExpenseCapture = () => {
  offlineExpenseCapture = 0;
  offlineIncomeCapture = 0;
  offlineExpenseDetails = {};
};
window.endOfflineExpenseCapture = () => {
  const result = {
    expenses: Math.round(offlineExpenseCapture || 0),
    otherIncome: Math.round(offlineIncomeCapture || 0),
    expenseDetails: { ...(offlineExpenseDetails || {}) }
  };
  offlineExpenseCapture = null;
  offlineIncomeCapture = null;
  offlineExpenseDetails = null;
  return result;
};

function ensureV106State() {
  if (!state || typeof state !== "object") return;
  if (!state.freshness || typeof state.freshness !== "object" || Array.isArray(state.freshness)) state.freshness = {};
  if (!state.stockHoldDays || typeof state.stockHoldDays !== "object" || Array.isArray(state.stockHoldDays)) state.stockHoldDays = {};
  if (!state.ingredientStock || typeof state.ingredientStock !== "object") state.ingredientStock = {};
  if (!Array.isArray(state.snsComplaints)) state.snsComplaints = [];
  if (!Array.isArray(state.passersby)) state.passersby = [];
  if (!Array.isArray(state.toastHistory)) state.toastHistory = [];
  if (!Array.isArray(state.snsPosts)) state.snsPosts = [];
  if (typeof state.startupSupportEligible !== "boolean") state.startupSupportEligible = false;
  if (typeof state.startupSupportEndingNoticeShown !== "boolean") state.startupSupportEndingNoticeShown = false;
  if (typeof state.startupCreditBalance !== "number" || !Number.isFinite(state.startupCreditBalance)) {
    state.startupCreditBalance = 0;
  }
  if (typeof state.tutorialRewardPaid !== "boolean") state.tutorialRewardPaid = false;
  if (!state.handsOnTutorial || typeof state.handsOnTutorial !== "object" || Array.isArray(state.handsOnTutorial)) {
    state.handsOnTutorial = { active: false, step: 0, phase: "" };
  } else {
    state.handsOnTutorial.active = state.handsOnTutorial.active === true;
    state.handsOnTutorial.step = Math.max(0, Math.min(4, Math.floor(Number(state.handsOnTutorial.step) || 0)));
    state.handsOnTutorial.phase = typeof state.handsOnTutorial.phase === "string" ? state.handsOnTutorial.phase : "";
  }
  if (!state.priceFeedbackByMenu || typeof state.priceFeedbackByMenu !== "object" || Array.isArray(state.priceFeedbackByMenu)) {
    state.priceFeedbackByMenu = {};
  }
  state.toastHistory = state.toastHistory.filter(item => item && typeof item.message === "string").slice(0, 20);
  state.passersby = state.passersby.filter(item => item && Number.isFinite(Number(item.startedAt))).slice(-8);
  state.menus = Array.isArray(state.menus) ? state.menus : [];
  state.menus.forEach(menu => {
    if (!menu || typeof menu !== "object") return;
    const suggested = Number(menu.suggestedPrice) || Number(menu.basePrice) || Number(menu.price);
    if (!Number.isFinite(Number(menu.recommendedPrice)) || Number(menu.recommendedPrice) <= 0) {
      menu.recommendedPrice = Math.max(1, suggested || 1);
    }
  });
  if (state.playerId && state.migratedFromVersion && !state.v107PriceMigrationDone) {
    let adjusted = 0;
    state.menus.forEach(menu => {
      if (!menu || menu.isSignature === true || (menu.isCustom && menu.id === state.signatureMenuId)) return;
      const recommended = Math.max(1, Number(menu.recommendedPrice) || Number(menu.basePrice) || Number(menu.price) || 1);
      if (Number(menu.price) > recommended) {
        menu.price = recommended;
        menu.priceIncrease = Math.max(0, recommended - (Number(menu.basePrice) || recommended));
        adjusted++;
      }
    });
    state.snsComplaints = [];
    state.priceFeedbackByMenu = {};
    state.v107PriceMigrationDone = true;
    if (adjusted) showToast(`v10.7 업데이트: 기존 일반 메뉴 ${adjusted}종의 판매가를 권장가로 조정하고 이전 가격 항의 기록을 초기화했습니다.`, "amber");
  }

  if (typeof INGREDIENT_CATALOG !== "undefined") {
    INGREDIENT_CATALOG.forEach(ingredient => {
      const currentUnits = Math.max(0, Math.round((Number(state.ingredientStock[ingredient.id]) || 0) * 10) / 10);
      state.ingredientStock[ingredient.id] = currentUnits;
      let batches = state.freshness[ingredient.id];
      if (!Array.isArray(batches)) {
        batches = currentUnits > 0
          ? [{ units: currentUnits, ageDays: 0, unitCost: Number(ingredient.unitCost) || 0, discarded: false }]
          : [];
      }
      batches = batches.filter(batch => batch && Number(batch.units) > 0).map(batch => ({
        units: Math.max(0, Math.round((Number(batch.units) || 0) * 10) / 10),
        ageDays: Math.max(0, Math.floor(Number(batch.ageDays) || 0)),
        unitCost: Math.max(0, Number(batch.unitCost) || Number(ingredient.unitCost) || 0),
        discarded: batch.discarded === true
      }));
      const batchUnits = Math.round(batches.reduce((sum, batch) => sum + batch.units, 0) * 10) / 10;
      if (batchUnits < currentUnits) {
        batches.push({
          units: Math.round((currentUnits - batchUnits) * 10) / 10,
          ageDays: 0,
          unitCost: Number(ingredient.unitCost) || 0,
          discarded: false
        });
      } else if (batchUnits > currentUnits) {
        let excess = batchUnits - currentUnits;
        for (let i = batches.length - 1; i >= 0 && excess > 0; i--) {
          const removed = Math.min(excess, batches[i].units);
          batches[i].units = Math.max(0, Math.round((batches[i].units - removed) * 10) / 10);
          excess = Math.max(0, Math.round((excess - removed) * 10) / 10);
        }
      }
      state.freshness[ingredient.id] = batches.filter(batch => batch.units > 0);
    });
  }

  if (!Array.isArray(state.stocks)) state.stocks = [];
  state.stocks.forEach(asset => {
    if (!asset || typeof asset.code !== "string") return;
    const lots = state.stockHoldDays[asset.code];
    if (!Array.isArray(lots)) {
      state.stockHoldDays[asset.code] = Number(asset.owned) > 0
        ? [{ shares: Number(asset.owned), days: 0 }]
        : [];
      return;
    }
    state.stockHoldDays[asset.code] = lots.filter(lot => lot && Number(lot.shares) > 0).map(lot => ({
      shares: Math.max(0, Number(lot.shares) || 0),
      days: Math.max(0, Math.floor(Number(lot.days) || 0))
    }));
    const lotShares = state.stockHoldDays[asset.code].reduce((sum, lot) => sum + lot.shares, 0);
    if (lotShares < Number(asset.owned || 0)) {
      state.stockHoldDays[asset.code].push({ shares: Number(asset.owned) - lotShares, days: 0 });
    } else if (lotShares > Number(asset.owned || 0)) {
      let excess = lotShares - Number(asset.owned || 0);
      for (let i = state.stockHoldDays[asset.code].length - 1; i >= 0 && excess > 0; i--) {
        const removed = Math.min(excess, state.stockHoldDays[asset.code][i].shares);
        state.stockHoldDays[asset.code][i].shares -= removed;
        excess -= removed;
      }
      state.stockHoldDays[asset.code] = state.stockHoldDays[asset.code].filter(lot => lot.shares > 1e-9);
    }
  });
  state.gameVersion = CLIENT_VERSION;
}
window.ensureV106State = ensureV106State;

function ensureV1071State() {
  if (!state || typeof state !== "object") return;
  state.emergencyLoanBalance = Math.max(0, Math.round(Number(state.emergencyLoanBalance) || 0));
  state.emergencyLoanInstallmentsRemaining = Math.max(0, Math.min(4, Math.floor(Number(state.emergencyLoanInstallmentsRemaining) || 0)));
  if (typeof state.v1071CashRescueDone !== "boolean") state.v1071CashRescueDone = false;
  if (state.playerId && !state.v1071CashRescueDone) {
    state.v1071CashRescueDone = true;
    if ((Number(state.cash) || 0) < -500000) {
      state.cash = 300000;
      showToast("🏛️ 정부 긴급 경영안정 지원금 800,000원을 지급해 보유 현금을 300,000원으로 복구했습니다.", "emerald");
    }
  }
}
window.ensureV1071State = ensureV1071State;

function ensureFreshnessState() {
  ensureV106State();
}

const STARTUP_SUPPORT_DAYS = 32;
const STARTUP_CREDIT_LIMIT = 500000;
const HANDS_ON_TUTORIAL_MISSIONS = [
    "메뉴판 버튼을 눌러 메뉴 관리 창 열기",
    "메뉴 1종 출시 또는 판매가 설정하기",
    "식자재 마켓에서 재료 1건 이상 발주하기",
    "첫 손님 주문 1건 서빙 완료하기",
    "스마트폰 카페그램에서 손님 반응 확인하기"
  ];

  window.getUnlockedMenuSlots = () => {
    const reputation = Math.max(0, Number(state && state.reputation) || 0);
    return Math.min(20, Math.max(3, Math.floor(reputation / 5)));
  };
  window.getMenuDiversityMinimum = () => {
    const slots = window.getUnlockedMenuSlots();
    return Math.max(1, Math.min(slots, Math.max(3, Math.ceil(slots * 0.30))));
  };

  window.isStartupSupportActive = () => Boolean(
    state && state.startupSupportEligible === true
    && Number(state.day) >= 1
    && Number(state.day) <= STARTUP_SUPPORT_DAYS
  );
  window.syncStartupCreditBalance = () => {
    if (!state || typeof state !== "object") return 0;
    const balance = Math.min(STARTUP_CREDIT_LIMIT, Math.max(0, -(Number(state.cash) || 0)));
    state.startupCreditBalance = Math.round(balance);
    return state.startupCreditBalance;
  };
  window.updateStartupSupportHud = () => {
    if (!state || typeof state !== "object") return;
    const badge = document.getElementById("startupSupportBadge");
    const active = window.isStartupSupportActive();
    const daysLeft = active ? Math.max(0, STARTUP_SUPPORT_DAYS + 1 - Number(state.day)) : 0;
    if (badge) {
      badge.textContent = `🌱 새싹 창업지원 (D-${daysLeft})`;
      badge.classList.toggle("hidden", !active);
    }
    window.syncStartupCreditBalance();
    if (active && daysLeft === 3 && !state.startupSupportEndingNoticeShown) {
      state.startupSupportEndingNoticeShown = true;
      state.messages = Array.isArray(state.messages) ? state.messages : [];
      state.messages.unshift({
        id: `msg_startup_support_end_${Date.now()}`,
        category: "notice",
        unread: true,
        sender: "소상공인 창업 지원 안내",
        time: `${state.day}일차`,
        text: "새싹 창업지원이 3일 뒤 종료됩니다. 이후 본점 월세 감면·발주 할인·무료 배송과 긴급 외상 한도가 일반 경영 기준으로 전환됩니다."
      });
      if (typeof window.pushPhoneNotification === "function") window.pushPhoneNotification("msg", "🌱 창업지원 종료 3일 전");
      if (!window.isOfflineSettlement && typeof showToast === "function") {
        showToast("🌱 새싹 창업지원 종료까지 3일 남았습니다. 곧 일반 경영으로 전환됩니다.", "amber");
      }
      if (!window.isOfflineSettlement && typeof saveCloudProgress === "function") saveCloudProgress(false);
    }
  };

  function clearTutorialTargetHighlights() {
    document.querySelectorAll(".tutorial-target-highlight, .tutorial-scene-highlight").forEach(element => {
      element.classList.remove("tutorial-target-highlight", "tutorial-scene-highlight");
    });
  }

  function renderHandsOnTutorial() {
    const tutorial = state && state.handsOnTutorial;
    const bar = document.getElementById("tutorialMissionBar");
    const text = document.getElementById("tutorialMissionText");
    clearTutorialTargetHighlights();
    if (!bar || !text || !tutorial || tutorial.active !== true) {
      if (bar) bar.classList.add("hidden");
      return;
    }
    const step = Math.max(0, Math.min(4, Number(tutorial.step) || 0));
    text.textContent = `STEP ${step + 1}/5 · ${HANDS_ON_TUTORIAL_MISSIONS[step]}`;
    bar.classList.remove("hidden");

    let targetSelector = "#posOpenBtn";
    if (step === 1) targetSelector = '#posModal button[onclick="submitCustomMenu()"]';
    if (step === 2) {
      targetSelector = tutorial.phase === "market" ? "#tAppMarket"
        : tutorial.phase === "order" ? (document.getElementById("checkoutIngredientCartBtn") ? "#checkoutIngredientCartBtn" : "#tabletMarketCartBox")
        : "#tabletDockBtn";
    }
    if (step === 3) targetSelector = "#cafeSceneCanvas";
    if (step === 4) targetSelector = tutorial.phase === "sns" ? "#appBtnSns" : "#phoneDockBtn";
    const target = document.querySelector(targetSelector);
    const resolvedTarget = target || (step === 1 ? document.getElementById("posModal") : null);
    if (resolvedTarget) {
      resolvedTarget.classList.add(resolvedTarget.id === "cafeSceneCanvas" ? "tutorial-scene-highlight" : "tutorial-target-highlight");
    }
  }
  window.renderHandsOnTutorial = renderHandsOnTutorial;

  function finishHandsOnTutorial(skipped = false) {
    if (!state || typeof state !== "object") return;
    state.handsOnTutorial = { active: false, step: 4, phase: "" };
    state.tutorialCompleted = true;
    clearTutorialTargetHighlights();
    const bar = document.getElementById("tutorialMissionBar");
    if (bar) bar.classList.add("hidden");
    if (!skipped && !state.tutorialRewardPaid) {
      state.cash = (Number(state.cash) || 0) + 100000;
      state.tutorialRewardPaid = true;
      if (typeof updateHUD === "function") updateHUD();
      showToast("🎉 실습 튜토리얼 완주! 창업 축하금 100,000원을 지급했습니다.", "emerald");
    } else if (skipped) {
      showToast("실습 튜토리얼을 건너뛰었습니다. 언제든 ? 버튼에서 다시 시작할 수 있습니다.", "amber");
    }
    if (typeof saveCloudProgress === "function") saveCloudProgress(false);
  }

  window.recordHandsOnTutorialAction = action => {
    const tutorial = state && state.handsOnTutorial;
    if (!tutorial || tutorial.active !== true) return;
    if (tutorial.step === 2 && tutorial.phase !== "order") return;
    const expected = ["menu-open", "menu", "order", "served", "sns"];
    if (action !== expected[tutorial.step]) return;
    if (tutorial.step === 4) {
      finishHandsOnTutorial(false);
      return;
    }
    tutorial.step += 1;
    tutorial.phase = tutorial.step === 2 ? "tablet" : tutorial.step === 4 ? "phone" : "";
    renderHandsOnTutorial();
    if (typeof showToast === "function") showToast(`실습 완료! 다음 단계로 이동합니다 (${tutorial.step + 1}/5).`, "sky");
    if (typeof saveCloudProgress === "function") saveCloudProgress(false);
  };

  window.onHandsOnTutorialMarketOpen = app => {
    const tutorial = state && state.handsOnTutorial;
    if (!tutorial || tutorial.active !== true || tutorial.step !== 2) return;
    tutorial.phase = app === "market" ? "order" : "market";
    renderHandsOnTutorial();
  };
  window.onHandsOnTutorialPhoneOpen = () => {
    const tutorial = state && state.handsOnTutorial;
    if (!tutorial || tutorial.active !== true || tutorial.step !== 4) return;
    tutorial.phase = "sns";
    renderHandsOnTutorial();
  };

  window.openTutorialModal = () => {
    state.handsOnTutorial = { active: true, step: 0, phase: "" };
    state.tutorialCompleted = false;
    renderHandsOnTutorial();
    if (typeof saveCloudProgress === "function") saveCloudProgress(false);
  };
  window.closeTutorialModal = () => finishHandsOnTutorial(true);
  window.skipHandsOnTutorial = () => finishHandsOnTutorial(true);
  window.nextTutorialStep = () => showToast("다음 단계는 실제 게임 행동을 완료하면 자동으로 열립니다.", "amber");
  window.prevTutorialStep = () => showToast("실습은 현재 단계에서 진행해 주세요.", "amber");

  document.addEventListener("click", event => {
    const button = event.target && event.target.closest ? event.target.closest("button") : null;
    if (button && button.id === "posOpenBtn") {
      window.recordHandsOnTutorialAction("menu-open");
    }
  });

  window.addEventListener("DOMContentLoaded", () => {
    renderHandsOnTutorial();
    window.updateStartupSupportHud();
  });

  function getToastCategory(message, tone) {
    const text = String(message || "");
    if (/배달|배송|식자재 도착/.test(text)) return "delivery";
    if (/폐기|유통기한/.test(text)) return "spoilage";
    if (/항의|가격 부담|폭리|가성비/.test(text)) return "sns";
    return `${tone || "amber"}:${text.slice(0, 18)}`;
  }

  const compactToastQueue = [];
  const activeCompactToasts = new Map();
  let compactToastSequence = 0;
  const COMPACT_TOAST_LIMIT = 2;
  const COMPACT_TOAST_DURATION = 2200;
  const COMPACT_TOAST_COLORS = {
    amber: "border-amber-500/60 text-amber-100",
    emerald: "border-emerald-500/60 text-emerald-200",
    sky: "border-sky-500/60 text-sky-200",
    rose: "border-rose-500/60 text-rose-200",
    purple: "border-purple-500/60 text-purple-200"
  };

  function updateToastHistoryBadge() {
    const badge = document.getElementById("toastHistoryCount");
    if (!badge) return;
    const count = (state.toastHistory || []).length;
    badge.textContent = count > 9 ? "9+" : String(count);
    badge.classList.toggle("hidden", count === 0);
  }
  window.updateToastHistoryBadge = updateToastHistoryBadge;

  function renderToastHistory() {
    ensureV106State();
    const list = document.getElementById("toastHistoryList");
    if (!list) return;
    list.replaceChildren();
    if (!state.toastHistory.length) {
      const empty = document.createElement("p");
      empty.className = "px-3 py-4 text-center text-xs text-stone-400";
      empty.textContent = "아직 알림이 없습니다.";
      list.appendChild(empty);
      return;
    }
    state.toastHistory.forEach(entry => {
      const row = document.createElement("div");
      row.className = "border-b border-stone-800 px-3 py-2 last:border-0";
      const message = document.createElement("p");
      message.className = "text-xs text-stone-200";
      message.textContent = entry.message;
      const time = document.createElement("time");
      time.className = "mt-0.5 block text-[10px] text-stone-500";
      time.textContent = new Date(Number(entry.createdAt) || Date.now()).toLocaleString();
      row.append(message, time);
      list.appendChild(row);
    });
  }

  window.toggleToastHistory = () => {
    const panel = document.getElementById("toastHistoryPanel");
    if (!panel) return;
    renderToastHistory();
    panel.classList.toggle("hidden");
  };
  window.closeToastHistory = () => {
    const panel = document.getElementById("toastHistoryPanel");
    if (panel) panel.classList.add("hidden");
  };

  function pushToastHistory(message, tone) {
    if (!Array.isArray(state.toastHistory)) state.toastHistory = [];
    state.toastHistory.unshift({
      message: String(message || ""),
      tone: tone || "amber",
      createdAt: Date.now()
    });
    state.toastHistory = state.toastHistory.slice(0, 20);
    updateToastHistoryBadge();
    const panel = document.getElementById("toastHistoryPanel");
    if (panel && !panel.classList.contains("hidden")) renderToastHistory();
  }

  function renderCompactToast(item) {
    const container = document.getElementById("toastContainer");
    if (!container) return null;
    const el = document.createElement("button");
    el.type = "button";
    el.className = `pointer-events-auto w-full truncate rounded-xl border bg-stone-950/95 px-3 py-1.5 text-left text-[11px] font-bold shadow-lg backdrop-blur-md transition-opacity ${COMPACT_TOAST_COLORS[item.tone] || COMPACT_TOAST_COLORS.amber}`;
    el.setAttribute("aria-label", "알림 닫기");
    el.textContent = item.displayMessage || item.message;
    el.addEventListener("click", () => dismissCompactToast(item.id));
    container.appendChild(el);
    return el;
  }

  function dismissCompactToast(id) {
    const active = activeCompactToasts.get(id);
    if (!active) return;
    clearTimeout(active.timer);
    active.element.remove();
    activeCompactToasts.delete(id);
    showNextCompactToast();
  }

  function showNextCompactToast() {
    while (activeCompactToasts.size < COMPACT_TOAST_LIMIT && compactToastQueue.length) {
      const item = compactToastQueue.shift();
      item.id = ++compactToastSequence;
      const element = renderCompactToast(item);
      if (!element) continue;
      const active = { element, timer: null, item };
      active.timer = setTimeout(() => dismissCompactToast(item.id), COMPACT_TOAST_DURATION);
      activeCompactToasts.set(item.id, active);
    }
  }

  function enqueueCompactToast(message, tone = "amber") {
    if (window.isOfflineSettlement || !message) return;
    const text = String(message);
    pushToastHistory(text, tone);
    const category = getToastCategory(text, tone);
    const active = Array.from(activeCompactToasts.values()).find(item => item.item.category === category);
    if (active) {
      active.item.count += 1;
      active.item.displayMessage = `${active.item.label} 외 ${active.item.count - 1}건`;
      active.element.textContent = active.item.displayMessage;
      clearTimeout(active.timer);
      active.timer = setTimeout(() => dismissCompactToast(active.item.id), COMPACT_TOAST_DURATION);
      return;
    }
    const queued = compactToastQueue.find(item => item.category === category);
    if (queued) {
      queued.count += 1;
      queued.displayMessage = `${queued.label} 외 ${queued.count - 1}건`;
      return;
    }
    const label = category === "delivery" ? "📦 배달 도착"
      : category === "spoilage" ? "🧊 식자재 폐기"
      : category === "sns" ? "📸 카페그램 알림"
      : text.length > 58 ? `${text.slice(0, 57)}…` : text;
    compactToastQueue.push({
      message: text,
      tone,
      category,
      label,
      displayMessage: label,
      count: 1
    });
    showNextCompactToast();
  }
  window.enqueueCompactToast = enqueueCompactToast;
  updateToastHistoryBadge();

  function compareVersionStrings(left, right) {
    const a = String(left || "").split(".").map(value => Number(value) || 0);
    const b = String(right || "").split(".").map(value => Number(value) || 0);
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0) ? 1 : -1;
    }
    return 0;
  }

  let versionCheckInProgress = false;
  async function checkForNewerVersion() {
    if (versionCheckInProgress || window.isServerVersionNewer) return;
    versionCheckInProgress = true;
    try {
      const response = await fetch(`./version.json?t=${Date.now()}`, { cache: "no-store" });
      if (!response.ok) throw new Error(`Version check failed: HTTP ${response.status}`);
      const payload = await response.json();
      if (typeof payload.version !== "string") throw new Error("Version manifest is missing a version string.");
      if (compareVersionStrings(payload.version, CLIENT_VERSION) > 0) {
        window.isServerVersionNewer = true;
        window.isForcedVersionPause = true;
        const versionLabel = document.getElementById("requiredVersionLabel");
        if (versionLabel) versionLabel.textContent = `현재 v${CLIENT_VERSION} · 최신 v${payload.version}`;
        const modal = document.getElementById("versionUpdateModal");
        if (modal) modal.classList.remove("hidden");
      }
    } catch (error) {
      console.warn("Version check could not complete:", error);
    } finally {
      versionCheckInProgress = false;
    }
  }
  window.applyVersionUpdate = () => window.location.reload(true);
  checkForNewerVersion();
  setInterval(checkForNewerVersion, 5 * 60 * 1000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkForNewerVersion();
  });

  function getSnsPriceRatio(menu) {
    if (!menu) return 1;
    const recommended = Math.max(1, Number(menu.recommendedPrice) || Number(menu.basePrice) || Number(menu.price) || 1);
    return Math.max(0, Number(menu.price) || 0) / recommended;
  }
  function isSignaturePriceExempt(menu) {
    return Boolean(menu && menu.isCustom && (menu.isSignature === true || menu.id === state.signatureMenuId));
  }
  function getActiveSnsComplaint(menuId) {
    if (!Array.isArray(state.snsComplaints)) state.snsComplaints = [];
    return state.snsComplaints.find(complaint =>
      complaint && String(complaint.menuId) === String(menuId) && complaint.resolved !== true
    );
  }
  window.cleanupSnsComplaints = () => {
    if (!Array.isArray(state.snsComplaints)) state.snsComplaints = [];
    if (!Array.isArray(state.menus)) state.menus = [];
    state.snsComplaints = state.snsComplaints.filter(complaint => {
      if (!complaint || complaint.resolved === true) return false;
      const menu = state.menus.find(item => item && String(item.id) === String(complaint.menuId));
      return Boolean(menu && menu.unlocked && !isSignaturePriceExempt(menu) && getSnsPriceRatio(menu) > 1.25);
    });
  };
  function getSnsComplaintAge(complaint) {
    return Math.max(0, (Number(state.day) || 1) - (Number(complaint && complaint.day) || 1));
  }
  window.getSnsTrafficPenaltyMultiplier = () => (
    state.snsComplaints.some(complaint => complaint && complaint.resolved !== true && getSnsComplaintAge(complaint) >= 2)
      ? 0.85
      : 1
  );
  window.getSnsTakeoutDemandMultiplier = () => (
    state.snsComplaints.some(complaint => complaint && complaint.resolved !== true && getSnsComplaintAge(complaint) >= 4)
      ? 0.35
      : 1
  );
  window.updateSnsSentimentHud = () => {
    window.cleanupSnsComplaints();
    const warning = document.getElementById("snsSentimentWarning");
    if (!warning) return;
    const activeBoycott = state.snsComplaints.some(complaint =>
      complaint && complaint.resolved !== true && getSnsComplaintAge(complaint) >= 4
    );
    warning.classList.toggle("hidden", !activeBoycott);
  };
  window.getSnsPriceDemandMultiplier = menu => {
    if (isSignaturePriceExempt(menu)) return 1;
    const ratio = getSnsPriceRatio(menu);
    if (ratio >= 1.8) return 0.62;
    if (ratio >= 1.4) return 0.82;
    if (ratio >= 1 && ratio <= 1.25) return 1.08;
    return 1;
  };

  function maybePostPriceFeedback(menu) {
    if (!Array.isArray(state.snsPosts)) state.snsPosts = [];
    if (!Array.isArray(state.snsComplaints)) state.snsComplaints = [];
    if (!state.priceFeedbackByMenu || typeof state.priceFeedbackByMenu !== "object") state.priceFeedbackByMenu = {};
    const ratio = getSnsPriceRatio(menu);
    const exempt = isSignaturePriceExempt(menu);
    const type = !exempt && ratio >= 1.8 ? "strong_complaint"
      : !exempt && ratio >= 1.4 ? "complaint"
      : ratio >= 1 && ratio <= 1.25 ? "value_praise" : "";
    if (!type) return;
    const menuId = String(menu.id || menu.name);
    if (type !== "value_praise" && getActiveSnsComplaint(menuId)) return;
    const lastDay = Number(state.priceFeedbackByMenu[menuId]);
    const day = Math.max(1, Number(state.day) || 1);
    if (Number.isFinite(lastDay) && day - lastDay < 8) return;
    state.priceFeedbackByMenu[menuId] = day;

    const loc = typeof getCurrentLocation === "function" ? getCurrentLocation() : { name: "우리 동네" };
    const isComplaint = type !== "value_praise";
    const strong = type === "strong_complaint";
    const recommended = Math.round(Number(menu.recommendedPrice) || Number(menu.basePrice) || Number(menu.price) || 0);
    const post = {
      user: isComplaint ? (strong ? "@price_watch_cafe" : "@daily_cafe_review") : "@value_cafe_log",
      badge: isComplaint ? (strong ? "소비자 가격 항의" : "가격 부담 후기") : "가성비 추천",
      mood: isComplaint ? `💬 '${menu.name}' 가격은 조금 부담돼요` : `💛 '${menu.name}' 가성비 최고!`,
      photoTheme: isComplaint ? "coffee" : "interior",
      timeLabel: "방금 전",
      tag: `#${String(menu.name || "").replace(/\s/g, "")} #${String(loc.name || "").replace(/\s/g, "")} #카페그램`,
      text: isComplaint
        ? `${menu.name} 판매가가 권장가 ${recommended.toLocaleString()}원보다 ${ratio.toFixed(1)}배 높아요. ${strong ? "이 가격은 너무 과하다는 의견이 많습니다." : "맛은 좋지만 가격이 부담스럽다는 후기가 올라왔어요."}`
        : `${menu.name} 가격이 적정해서 부담 없이 즐기기 좋아요. 합리적인 가격 덕분에 동네 가성비 메뉴로 추천합니다!`,
      likes: isComplaint ? Math.floor(Math.random() * 18) + 4 : Math.floor(Math.random() * 36) + 14,
      comments: isComplaint
        ? [strong ? "@cafe_price_check: 권장가의 거의 두 배라니 너무 비싸요." : "@coffee_lover: 맛있지만 가격이 살짝 부담돼요.", "@neighborhood_eats: 가격을 조금만 조정해주시면 좋겠어요."]
        : ["@budget_brunch: 가격도 맛도 만족스러워요!", "@daily_drink: 친구에게도 추천할게요 ☕"],
      liked: false,
      replied: false,
      priceComplaint: isComplaint,
      menuId: String(menu.id || "")
    };
    state.snsPosts.unshift(post);
    if (state.snsPosts.length > 20) state.snsPosts.pop();
    if (isComplaint) {
      const penalty = strong ? 3 : 1;
      state.snsComplaints.unshift({
        menuId: post.menuId,
        menuName: menu.name,
        day,
        severity: type,
        lastPenaltyDay: day,
        resolved: false,
        boycottTriggered: false
      });
      state.snsComplaints = state.snsComplaints.slice(0, 20);
      if (typeof window.addReputation === "function") window.addReputation(-penalty);
      enqueueCompactToast(`${strong ? "폭리 항의" : "가격 부담 항의"}: '${menu.name}' 주문율과 평판이 하락했습니다.`, "rose");
    } else {
      state.snsViralBoostTicks = Math.min(90, (Number(state.snsViralBoostTicks) || 0) + 18);
      state.snsFollowers = (Number(state.snsFollowers) || 128) + 8;
      enqueueCompactToast(`가성비 칭찬: '${menu.name}' 자연 바이럴 보너스!`, "emerald");
    }
    if (typeof pushPhoneNotification === "function") pushPhoneNotification("sns", "📸 새 가격 후기");
    if (typeof activePhoneApp !== "undefined" && activePhoneApp === "sns") {
      const modal = document.getElementById("phoneModal");
      if (modal && !modal.classList.contains("hidden") && typeof renderPhoneApp === "function") renderPhoneApp();
    }
    window.updateSnsSentimentHud();
  }
  window.maybePostPriceFeedback = maybePostPriceFeedback;

  function tryCafeSetUpsell(baseMenu, creditCash = true) {
    if (!Array.isArray(state.menus)) state.menus = [];
    if (Math.random() >= 0.18 || !baseMenu) return 0;
    const baseCategory = baseMenu.category === "dessert" ? "dessert" : "drink";
    const complementaryCategory = baseCategory === "dessert" ? "drink" : "dessert";
    const candidates = state.menus.filter(menu =>
      menu && menu.unlocked && menu.id !== baseMenu.id
      && (menu.category === "dessert" ? "dessert" : "drink") === complementaryCategory
      && economy.canMakeMenu(menu)
    );
    if (!candidates.length) return 0;
    const menu = candidates[Math.floor(Math.random() * candidates.length)];
    economy.consumeMenuIngredients(menu);
    const amount = Math.round(Math.max(0, Number(economy.calculateMenuSalePrice(menu)) || 0) * 0.9);
    if (!amount) return 0;
    if (creditCash) state.cash = (Number(state.cash) || 0) + amount;
    if (typeof window.recordSeasonFinance === "function") window.recordSeasonFinance("sales", amount);
    recordRealismSale(amount);
    menu.soldCount = (Number(menu.soldCount) || 0) + 1;
    maybePostPriceFeedback(menu);
    return amount;
  }
  window.tryCafeSetUpsell = tryCafeSetUpsell;

  function notifyTakeoutOrder() {
    if (!Array.isArray(state.passersby)) state.passersby = [];
    state.passersby.push({ startedAt: Date.now(), seed: Math.random(), type: "takeout" });
    state.passersby = state.passersby.slice(-8);
  }
  window.notifyTakeoutOrder = notifyTakeoutOrder;
  window.notifyDeliveryPickup = ({ packageCount = 1 } = {}) => {
    if (!Array.isArray(state.passersby)) state.passersby = [];
    state.passersby.push({ startedAt: Date.now(), seed: Math.random(), type: "delivery" });
    state.passersby = state.passersby.slice(-8);
    if (typeof window.queueCafeRoomPickupBags === "function") window.queueCafeRoomPickupBags(packageCount);
    if (typeof window.spawnCafeRoomRider === "function") window.spawnCafeRoomRider();
  };

  function openSnsPriceAdjustModal(menuId) {
    const menu = state.menus.find(item => String(item.id) === String(menuId));
    if (!menu) return;
    const modal = document.getElementById("snsPriceAdjustModal");
    const name = document.getElementById("snsPriceAdjustMenuName");
    const input = document.getElementById("snsPriceAdjustInput");
    const recommended = document.getElementById("snsPriceAdjustRecommended");
    if (!modal || !name || !input || !recommended) return;
    modal.dataset.menuId = String(menu.id);
    name.textContent = menu.name;
    input.value = String(Math.round(Number(menu.price) || 0));
    const recommendedPrice = Math.round(Number(menu.recommendedPrice) || Number(menu.basePrice) || Number(menu.price) || 0);
    recommended.textContent = getActiveSnsComplaint(menu.id)
      ? `권장 적정가 ${recommendedPrice.toLocaleString()}원 · 항의 해소 기준 ${Math.floor(recommendedPrice * 1.25).toLocaleString()}원 이하`
      : `권장 적정가 ${recommendedPrice.toLocaleString()}원`;
    modal.classList.remove("hidden");
    input.focus();
    input.select();
  }
  window.openSnsPriceAdjustModal = openSnsPriceAdjustModal;
  window.closeSnsPriceAdjustModal = () => {
    const modal = document.getElementById("snsPriceAdjustModal");
    if (modal) modal.classList.add("hidden");
  };
  window.saveSnsMenuPrice = () => {
    const modal = document.getElementById("snsPriceAdjustModal");
    const input = document.getElementById("snsPriceAdjustInput");
    const menu = modal ? state.menus.find(item => String(item.id) === modal.dataset.menuId) : null;
    const price = input ? Number(input.value) : NaN;
    if (!menu || !Number.isInteger(price) || price < 100 || price > 100000) {
      if (typeof showToast === "function") showToast("판매가는 100원~100,000원 사이의 정수로 입력해 주세요.", "rose");
      return;
    }
    const complaint = getActiveSnsComplaint(menu.id);
    const recommendedPrice = Math.max(1, Number(menu.recommendedPrice) || Number(menu.basePrice) || Number(menu.price) || 1);
    if (complaint && (price >= Number(menu.price) || price > Math.floor(recommendedPrice * 1.25))) {
      if (typeof showToast === "function") showToast("SNS 항의는 판매가를 낮춰 권장 적정가의 1.25배 이하로 조정해야 해결됩니다.", "rose");
      return;
    }
    menu.price = price;
    menu.priceIncrease = Math.max(0, price - (Number(menu.basePrice) || Number(menu.recommendedPrice) || price));
    if (complaint) {
      complaint.resolved = true;
      complaint.resolvedDay = Math.max(1, Number(state.day) || 1);
      if (typeof showToast === "function") showToast(`'${menu.name}' 가격 조정으로 SNS 항의가 해결됐습니다.`, "emerald");
    }
    window.closeSnsPriceAdjustModal();
    if (typeof updateHUD === "function") updateHUD();
    if (typeof renderPhoneApp === "function") renderPhoneApp();
    if (typeof saveCloudProgress === "function") saveCloudProgress(false);
    showToast(`'${menu.name}' 판매가를 ${price.toLocaleString()}원으로 조정했습니다.`, "emerald");
    window.updateSnsSentimentHud();
    if (typeof window.recordHandsOnTutorialAction === "function") window.recordHandsOnTutorialAction("menu");
  };

  window.openSnsComplaintDiagnosis = () => {
    window.cleanupSnsComplaints();
    const modal = document.getElementById("snsComplaintDiagnosisModal");
    const content = document.getElementById("snsComplaintDiagnosisContent");
    if (!modal || !content) return;
    content.innerHTML = state.snsComplaints.length ? state.snsComplaints.map(complaint => {
      const menu = state.menus.find(item => item && String(item.id) === String(complaint.menuId));
      const recommended = menu ? Math.max(1, Number(menu.recommendedPrice) || Number(menu.basePrice) || Number(menu.price)) : 0;
      const overpricedBy = menu ? Math.max(0, Number(menu.price) - recommended) : 0;
      const age = getSnsComplaintAge(complaint);
      const activePenalty = age >= 4 ? "매장 방문율 -15%, 테이크아웃 주문율 -65%, 매일 평판 -1 및 단골 이탈 위험"
        : age >= 2 ? "매장 방문율 -15%, 매일 평판 -1"
          : "현재 추가 방문 페널티 없음 (2일 방치 시 시작)";
      return `<article class="rounded-xl border border-rose-900/70 bg-rose-950/30 p-3"><b class="text-rose-200">${escapeHtml(menu ? menu.name : complaint.menuName || "삭제된 메뉴")}</b><p class="mt-1 text-stone-300">판매가 ${menu ? Number(menu.price).toLocaleString() : 0}원 · 권장 상한가 ${recommended.toLocaleString()}원 · ${overpricedBy.toLocaleString()}원 초과</p><p class="mt-1 text-stone-400">항의 방치 ${age}일 · 적용 페널티: ${activePenalty}</p></article>`;
    }).join("") : `<p class="rounded-xl bg-emerald-950/40 p-3 text-emerald-200">현재 활성화된 SNS 가격 항의가 없습니다.</p>`;
    modal.classList.remove("hidden");
  };
  window.closeSnsComplaintDiagnosis = () => {
    const modal = document.getElementById("snsComplaintDiagnosisModal");
    if (modal) modal.classList.add("hidden");
  };
  window.resolveAllSnsComplaints = () => {
    window.cleanupSnsComplaints();
    let adjusted = 0;
    state.snsComplaints.forEach(complaint => {
      const menu = state.menus.find(item => item && String(item.id) === String(complaint.menuId));
      if (!menu || isSignaturePriceExempt(menu)) return;
      menu.price = Math.max(1, Number(menu.recommendedPrice) || Number(menu.basePrice) || Number(menu.price));
      menu.priceIncrease = Math.max(0, menu.price - (Number(menu.basePrice) || menu.price));
      adjusted++;
    });
    state.snsComplaints = [];
    window.closeSnsComplaintDiagnosis();
    if (adjusted) showToast(`${adjusted}개 메뉴의 가격을 권장가로 조정하고 항의를 해결했습니다.`, "emerald");
    if (typeof updateHUD === "function") updateHUD();
    if (typeof saveCloudProgress === "function") saveCloudProgress(false);
  };
  window.navigateToSnsMenu = () => {
    window.closeSnsComplaintDiagnosis();
    const modal = document.getElementById("posModal");
    if (modal) modal.classList.remove("hidden");
    if (typeof window.switchPosTab === "function") window.switchPosTab("menu");
  };

  function drawPasserbyHead(ctx, x, headY, seed, isNight, weather, cupRaised, riderHelmet = false) {
    const scale = 1 + (seed % 3) * 0.08;
    const radius = 8 * scale;
    const hair = ["#292524", "#44403c", "#78350f", "#1e293b"][Math.floor(seed * 1000) % 4];
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(x, headY, radius, Math.PI, 0);
    ctx.lineTo(x + radius, headY + 2);
    ctx.quadraticCurveTo(x, headY + 8, x - radius, headY + 2);
    ctx.fill();
    if (seed > 0.7) {
      ctx.fillStyle = isNight ? "#1e293b" : "#334155";
      ctx.beginPath();
      ctx.ellipse(x, headY - 5, radius + 3, 3, 0, Math.PI, 0);
      ctx.fill();
    }
    if (riderHelmet) {
      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.arc(x, headY - 2, radius + 3, Math.PI, 0);
      ctx.lineTo(x + radius + 5, headY + 1);
      ctx.lineTo(x - radius - 5, headY + 1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#1f2937";
      ctx.fillRect(x - radius - 4, headY + 1, (radius + 4) * 2, 2);
    }
    if (weather === "rain") {
      ctx.fillStyle = isNight ? "rgba(30, 41, 59, 0.92)" : "rgba(59, 130, 246, 0.88)";
      ctx.beginPath();
      ctx.arc(x, headY - 8, radius + 9, Math.PI, 0);
      ctx.quadraticCurveTo(x, headY - 13, x - radius - 9, headY - 8);
      ctx.fill();
      ctx.strokeStyle = "rgba(226, 232, 240, 0.65)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, headY - 8);
      ctx.lineTo(x, headY + 4);
      ctx.stroke();
    }
    if (cupRaised) {
      const cupY = headY + 5;
      ctx.fillStyle = isNight ? "#fef3c7" : "#fff7ed";
      ctx.fillRect(x + 10, cupY, 8, 8);
      ctx.fillStyle = "#92400e";
      ctx.fillRect(x + 11, cupY + 1, 6, 2);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(x + 12, cupY - 2, 4, 2);
    }
  }
  window.drawCafePassersby = (ctx, w, h, sec, isNight, weather) => {
    if (!ctx || !w || !h) return;
    const top = h * 0.81;
    const bottom = h * 0.98;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, w, bottom - top);
    ctx.clip();
    ctx.globalAlpha = isNight ? 0.88 : 0.95;
    const ambientPeriod = Math.floor(sec / 5.5);
    const ambientPhase = (sec % 5.5) / 5.5;
    const direction = ambientPeriod % 2 === 0 ? 1 : -1;
    const ambientX = direction > 0 ? -20 + ambientPhase * (w + 40) : w + 20 - ambientPhase * (w + 40);
    drawPasserbyHead(ctx, ambientX, h * 0.91, (ambientPeriod * 0.37) % 1, isNight, weather, false);

    const active = (typeof window.getCafePasserbyEvents === "function" ? window.getCafePasserbyEvents() : [])
      .filter(event => Date.now() - Number(event.startedAt) < 5200);
    active.forEach(event => {
      const elapsed = Math.max(0, (Date.now() - Number(event.startedAt)) / 1000);
      const pickupX = w * 0.68;
      const x = elapsed < 1.25 ? pickupX : Math.min(w + 30, pickupX + (elapsed - 1.25) * 62);
      const deliveryPickup = event.type === "delivery";
      drawPasserbyHead(ctx, x, h * 0.91, Number(event.seed) || 0.5, isNight, weather, elapsed >= 1.25 && !deliveryPickup, deliveryPickup);
    });
    ctx.restore();
  };
  window.getCafePasserbyEvents = () => {
    if (!Array.isArray(state.passersby)) state.passersby = [];
    const now = Date.now();
    state.passersby = state.passersby.filter(event => now - Number(event.startedAt) < 5200);
    return state.passersby;
  };
function addFreshnessStock(ingredientId, units) {
  if (!state.freshness || typeof state.freshness !== "object") state.freshness = {};
  const amount = Math.max(0, Math.round((Number(units) || 0) * 10) / 10);
  if (!amount) return;
  const ingredient = getIngredientById(ingredientId);
  const unitCost = ingredient && ingredient.packUnits
    ? (typeof economy !== "undefined" ? economy.getIngredientPrice(ingredientId) / ingredient.packUnits : ingredient.unitCost)
    : 0;
  state.freshness[ingredientId] = Array.isArray(state.freshness[ingredientId]) ? state.freshness[ingredientId] : [];
  state.freshness[ingredientId].push({ units: amount, ageDays: 0, unitCost: Math.max(0, Number(unitCost) || 0), discarded: false });
}
window.addFreshnessStock = addFreshnessStock;

function consumeFreshnessIngredients(ingredientIds) {
  if (!state.freshness || typeof state.freshness !== "object") state.freshness = {};
  (Array.isArray(ingredientIds) ? ingredientIds : []).forEach(id => {
    const batches = Array.isArray(state.freshness[id]) ? state.freshness[id] : [];
    let remaining = 1;
    for (let i = 0; i < batches.length && remaining > 0; i++) {
      const used = Math.min(remaining, batches[i].units);
      batches[i].units = Math.max(0, Math.round((batches[i].units - used) * 10) / 10);
      remaining -= used;
    }
    state.freshness[id] = batches.filter(batch => batch.units > 1e-9);
  });
}
window.consumeFreshnessIngredients = consumeFreshnessIngredients;

function recordRealismSale(amount) {
  const roasterDiscount = state && state.roomDecor && (state.roomDecor.left || []).includes("room_left_roaster") ? 0.03 : 0;
  const cost = Math.round(Math.max(0, Number(amount) || 0) * (REALISM_COGS_RATE - roasterDiscount));
  if (cost && typeof window.recordSeasonFinance === "function") window.recordSeasonFinance("costOfGoods", -cost);
}
window.recordRealismSale = recordRealismSale;

function getMenuDiversityTrafficMultiplier() {
  const minimum = typeof window.getMenuDiversityMinimum === "function" ? window.getMenuDiversityMinimum() : 3;
  return (state.menus || []).filter(menu => menu && menu.unlocked).length < minimum ? 0.75 : 1;
}
window.getMenuDiversityTrafficMultiplier = getMenuDiversityTrafficMultiplier;

function getDividendEligibleShares(asset) {
  ensureV106State();
  const lots = state.stockHoldDays[asset.code] || [];
  return lots.reduce((sum, lot) => sum + (lot.days >= STOCK_DIVIDEND_HOLD_DAYS ? lot.shares : 0), 0);
}
window.getDividendEligibleShares = getDividendEligibleShares;

function updateStockLots(asset, soldShares) {
  const lots = state.stockHoldDays[asset.code] || [];
  let remaining = Math.max(0, Number(soldShares) || 0);
  for (let i = 0; i < lots.length && remaining > 0; i++) {
    const removed = Math.min(remaining, lots[i].shares);
    lots[i].shares -= removed;
    remaining -= removed;
  }
  state.stockHoldDays[asset.code] = lots.filter(lot => lot.shares > 1e-9);
}

if (typeof economy !== "undefined" && economy && typeof economy.tradeAsset === "function") {
  const originalTradeAsset = economy.tradeAsset;
  economy.tradeAsset = (type, idx, dir, amount) => {
    ensureV106State();
    const stock = type === "stock";
    const asset = stock ? state.stocks[idx] : state.coins[idx];
    const beforeShares = asset ? Number(asset.owned) || 0 : 0;
    const beforeCash = Number(state.cash) || 0;
    originalTradeAsset(type, idx, dir, amount);
    if (!stock || !asset) return;

    const sharesAfter = Math.max(0, Number(asset.owned) || 0);
    if (dir > 0 && sharesAfter > beforeShares) {
      state.stockHoldDays[asset.code] = state.stockHoldDays[asset.code] || [];
      state.stockHoldDays[asset.code].push({ shares: sharesAfter - beforeShares, days: 0 });
    } else if (dir < 0 && sharesAfter < beforeShares) {
      const soldShares = beforeShares - sharesAfter;
      updateStockLots(asset, soldShares);
      const proceeds = Math.round(soldShares * Number(asset.price));
      const fee = Math.round(proceeds * STOCK_SALE_TAX_RATE);
      state.cash -= fee;
      asset.realized = (Number(asset.realized) || 0) - fee;
      if (typeof window.recordSeasonFinance === "function") window.recordSeasonFinance("stockTaxes", -fee);
      showToast(`주식 매도 수수료·양도세 4% -${fee.toLocaleString()}원`, "amber");
    }
    if (Number(state.cash) !== beforeCash) updateHUD();
  };
}

function applyDailyRealismOperations() {
  ensureV106State();
  if (typeof window.cleanupSnsComplaints === "function") window.cleanupSnsComplaints();
  const currentDay = Math.max(1, Number(state.day) || 1);
  state.snsComplaints.forEach(complaint => {
    if (!complaint || complaint.resolved === true) return;
    const menu = state.menus.find(item => item && String(item.id) === String(complaint.menuId));
    if (menu && getSnsPriceRatio(menu) <= 1.25) {
      complaint.resolved = true;
      complaint.resolvedDay = currentDay;
      return;
    }

    const ageDays = getSnsComplaintAge(complaint);
    if (ageDays >= 2 && Number(complaint.lastPenaltyDay || complaint.day || 0) < currentDay) {
      if (typeof window.addReputation === "function") window.addReputation(-1);
      complaint.lastPenaltyDay = currentDay;
      if (!window.isOfflineSettlement) showToast(`SNS 가격 항의를 ${ageDays}일째 방치 중입니다. 매장 전체 방문율 -15% · 평판이 추가 하락합니다.`, "rose");
    }
    if (ageDays >= 4 && complaint.boycottTriggered !== true) {
      complaint.boycottTriggered = true;
      if (Array.isArray(state.regulars) && state.regulars.length) {
        const departedIndex = Math.floor(Math.random() * state.regulars.length);
        const departedRegular = state.regulars.splice(departedIndex, 1)[0];
        if (departedRegular && typeof window.addReputation === "function") window.addReputation(-2);
      }
      if (!window.isOfflineSettlement) showToast(`불매 여론 확산: '${complaint.menuName || "문제 메뉴"}' 가격 조정이 필요합니다. 테이크아웃 주문과 단골이 줄었습니다.`, "rose");
    }
  });
  window.updateSnsSentimentHud();
  REALISM_DAILY_STAFF.forEach(staff => {
    if (window.isOfflineSettlement && window.offlineCashProtectionTriggered) return;
    if (!state.employees || !state.employees[staff.id]) return;
    const dailyWage = Math.round(staff.salary / 16);
    state.cash = (Number(state.cash) || 0) - dailyWage;
    if (typeof window.recordSeasonFinance === "function") window.recordSeasonFinance("payroll", -dailyWage);
    if (window.isOfflineSettlement && state.cash < 0) {
      state.cash = 0;
      window.offlineCashProtectionTriggered = true;
      return;
    }
  });
  if (window.isOfflineSettlement && window.offlineCashProtectionTriggered) return;

  Object.keys(state.stockHoldDays).forEach(code => {
    (state.stockHoldDays[code] || []).forEach(lot => { lot.days += 1; });
  });

  const discarded = [];
  Object.entries(FRESH_INGREDIENT_LIFE).forEach(([id, shelfLife]) => {
    const batches = state.freshness[id] || [];
    batches.forEach(batch => {
      batch.ageDays += 1;
      if (!batch.discarded && batch.ageDays >= shelfLife && batch.units > 0) {
        const loss = Math.round(batch.units * 0.30 * 10) / 10;
        batch.units = Math.max(0, Math.round((batch.units - loss) * 10) / 10);
        batch.discarded = true;
        state.ingredientStock[id] = Math.max(0, Math.round(((Number(state.ingredientStock[id]) || 0) - loss) * 10) / 10);
        const lossCost = Math.round(loss * batch.unitCost);
        if (typeof window.recordSeasonFinance === "function") window.recordSeasonFinance("spoilage", -lossCost);
        const info = getIngredientById(id);
        discarded.push(`${info ? info.name : id} ${loss.toFixed(1)}${info ? info.unitLabel || "잔" : "잔"} 폐기`);
      }
    });
    state.freshness[id] = batches.filter(batch => batch.units > 1e-9);
  });
  if (discarded.length && !window.isOfflineSettlement) showToast(`🧊 유통기한 폐기: ${discarded.join(", ")}`, "amber");

  if (getMenuDiversityTrafficMultiplier() < 1) {
    if (typeof window.addReputation === "function") window.addReputation(-1);
    const minimum = typeof window.getMenuDiversityMinimum === "function" ? window.getMenuDiversityMinimum() : 3;
    if (!window.isOfflineSettlement) showToast(`메뉴 다양성 부족 (판매 메뉴 ${minimum}종 미만) · 방문율과 평판이 하락합니다.`, "rose");
  }
}
window.applyDailyRealismOperations = applyDailyRealismOperations;

function calculateProgressiveIncomeTax(profit) {
  let taxable = Math.max(0, Number(profit) || 0);
  let tax = 0;
  const brackets = [
    { cap: 1000000, rate: 0.10 },
    { cap: 5000000, rate: 0.15 },
    { cap: Infinity, rate: 0.20 }
  ];
  let previousCap = 0;
  brackets.forEach(bracket => {
    const amount = Math.min(taxable, bracket.cap - previousCap);
    if (amount > 0) tax += amount * bracket.rate;
    taxable -= amount;
    previousCap = bracket.cap;
  });
  return Math.round(tax);
}

function applyRealismSeasonTaxes() {
  const finance = state.seasonFinance || {};
  const grossSales = Math.max(0, (Number(finance.sales) || 0) + (Number(finance.deliverySales) || 0) + (Number(finance.deliveryTips) || 0));
  const cardFee = Math.round(grossSales * 0.02);
  const vat = Math.round(grossSales * 0.09);
  if (cardFee) {
    state.cash -= cardFee;
    window.recordSeasonFinance("cardFees", -cardFee);
    if (window.isOfflineSettlement && state.cash < 0) {
      state.cash = 0;
      window.offlineCashProtectionTriggered = true;
      return;
    }
  }
  if (vat) {
    state.cash -= vat;
    window.recordSeasonFinance("vat", -vat);
    if (window.isOfflineSettlement && state.cash < 0) {
      state.cash = 0;
      window.offlineCashProtectionTriggered = true;
      return;
    }
  }

  const exempt = new Set(["cardFees", "vat", "incomeTax"]);
  const profitBeforeIncomeTax = Object.entries(finance)
    .filter(([key]) => !exempt.has(key))
    .reduce((sum, [, value]) => sum + (Number(value) || 0), 0) - cardFee - vat;
  const incomeTax = calculateProgressiveIncomeTax(profitBeforeIncomeTax);
  if (incomeTax) {
    state.cash -= incomeTax;
    window.recordSeasonFinance("incomeTax", -incomeTax);
    if (window.isOfflineSettlement && state.cash < 0) {
      state.cash = 0;
      window.offlineCashProtectionTriggered = true;
    }
  }
}
window.applyRealismSeasonTaxes = applyRealismSeasonTaxes;

function simulateOfflineOrders(orderCount, menus) {
  ensureV106State();
  const pool = (Array.isArray(menus) ? menus : []).filter(menu => menu && menu.unlocked);
  if (!pool.length) return 0;
  let sales = 0;
  for (let i = 0; i < orderCount; i++) {
    const available = pool.filter(menu => economy.canMakeMenu(menu));
    if (!available.length) continue;
    const weights = available.map(menu => Math.max(0.1, Number(menu.popularity) || 1) * (typeof economy.getMenuDemandMultiplier === "function" ? economy.getMenuDemandMultiplier(menu) : 1));
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
    let pick = Math.random() * totalWeight;
    let menu = available[0];
    for (let index = 0; index < available.length; index++) {
      pick -= weights[index];
      if (pick <= 0) {
        menu = available[index];
        break;
      }
    }
    if (!economy.canMakeMenu(menu)) continue;
    economy.consumeMenuIngredients(menu);
    const price = Math.max(0, Number(economy.calculateMenuSalePrice(menu)) || 0);
    sales += price;
    menu.soldCount = (Number(menu.soldCount) || 0) + 1;
    recordRealismSale(price);
    if (typeof window.maybePostPriceFeedback === "function") window.maybePostPriceFeedback(menu);
    if (typeof window.tryCafeSetUpsell === "function") {
      sales += window.tryCafeSetUpsell(menu, false);
    }
  }
  if (sales) {
    state.cash = (Number(state.cash) || 0) + sales;
    if (typeof window.recordSeasonFinance === "function") window.recordSeasonFinance("sales", sales);
  }
  return sales;
}
window.simulateOfflineOrders = simulateOfflineOrders;

ensureV106State();
