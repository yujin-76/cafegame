// 경제 시스템: 매출, 재료 창고·장바구니 배달, 나만의 메뉴 개발·SNS 흥행, 주식·코인 거래
import { INGREDIENT_CATALOG, getIngredientById, evaluateCustomRecipe, evaluateCustomDessertRecipe } from "./ingredients.js";

export const MAX_CAFE_MENUS = 20;
const roundIngredientQty = value => Math.max(0, Math.round((Number(value) || 0) * 10) / 10);

export function createEconomySystem(deps) {
  const {
    getState, getCurrentLocation, visitorPool, showToast,
    spawnFloatingText, updateHUD, renderPhoneApp, renderPosModal,
    getPendingRegularOffer, setPendingRegularOffer, addReputation,
    getMetroLocations, getNetWorth
  } = deps;

  function applyRep(rawDelta, opts = {}) {
    if (typeof addReputation === "function") return addReputation(rawDelta, opts);
    const state = getState();
    state.reputation = Math.max(1, Math.min(1000, Math.round((state.reputation || 10) + rawDelta)));
    return rawDelta;
  }

  function ensureIngredientState() {
    const state = getState();
    if (!state.ingredientStock || typeof state.ingredientStock !== "object") {
      // 개업 기본 지급 식자재 (우유 15, 바닐라시럽 10, 레몬청 10)
      state.ingredientStock = {
        milk: 15,
        vanilla_syrup: 10,
        lemon_syrup: 10
      };
    }
    INGREDIENT_CATALOG.forEach(ingredient => {
      if (state.ingredientStock[ingredient.id] === undefined) state.ingredientStock[ingredient.id] = 0;
      state.ingredientStock[ingredient.id] = roundIngredientQty(state.ingredientStock[ingredient.id]);
    });
    if (!Array.isArray(state.ingredientCart)) state.ingredientCart = [];
    if (!Array.isArray(state.pendingDeliveries)) state.pendingDeliveries = [];
    if (!state.ingredientCaps || typeof state.ingredientCaps !== "object") state.ingredientCaps = {};
  }

  function ensureStorageUpgradeEntry() {
    const state = getState();
    if (Array.isArray(state.upgrades)) state.upgrades = state.upgrades.filter(upgrade => upgrade.id !== "storage");
  }

  function ensureMenuPrice(menu) {
    if (!menu || typeof menu !== "object") return 0;
    const storedBase = Number(menu.basePrice);
    const launchPrice = Number(menu.launchPrice);
    const currentPrice = Number(menu.price);
    const basePrice = Number.isFinite(storedBase) && storedBase > 0
      ? storedBase
      : Number.isFinite(launchPrice) && launchPrice > 0
        ? launchPrice
        : Number.isFinite(currentPrice) && currentPrice > 0 ? currentPrice : 0;
    menu.basePrice = Math.round(basePrice);
    menu.price = Math.max(menu.basePrice, Number.isFinite(currentPrice) && currentPrice > 0
      ? Math.round(currentPrice)
      : menu.basePrice);
    menu.priceIncrease = menu.price - menu.basePrice;
    return menu.basePrice;
  }

  function getMenuBasePrice(menu) {
    return ensureMenuPrice(menu);
  }

  function increaseSignatureMenuPrice() {
    const state = getState();
    const menu = (state.menus || []).find(item =>
      item.id === state.signatureMenuId && item.isCustom && item.unlocked
    );
    if (!menu) return null;

    const basePrice = ensureMenuPrice(menu);
    const priceCap = Math.floor(basePrice * 1.5);
    if (menu.price + 100 > priceCap) return null;

    const oldPrice = menu.price;
    menu.price = Math.min(priceCap, oldPrice + (Math.floor(Math.random() * 3) + 1) * 100);
    menu.priceIncrease = menu.price - basePrice;
    return {
      menuId: menu.id,
      name: menu.name,
      basePrice,
      oldPrice,
      newPrice: menu.price,
      increase: menu.price - oldPrice
    };
  }

  function getRecipeKey(menu) {
    const ingredients = Array.isArray(menu.ingredients) ? [...menu.ingredients].sort() : [];
    return `${menu.category === "dessert" ? "dessert" : "drink"}:${menu.useCoffee ? "coffee" : "no-coffee"}:${ingredients.join("+")}`;
  }

  function recordDiscoveredRecipe(menu) {
    if (!menu || !menu.isCustom) return;
    const state = getState();
    if (!Array.isArray(state.discoveredRecipes)) state.discoveredRecipes = [];
    const key = getRecipeKey(menu);
    menu.recipeKey = key;
    if (state.discoveredRecipes.some(recipe => recipe && recipe.key === key)) return;
    state.discoveredRecipes.push({
      key,
      name: String(menu.name || "이름 없는 레시피"),
      category: menu.category === "dessert" ? "dessert" : "drink",
      icon: menu.icon || (menu.category === "dessert" ? "🍰" : "☕"),
      ingredients: Array.isArray(menu.ingredients) ? [...menu.ingredients] : [],
      discoveredDay: Math.max(1, Number(menu.createdDay) || Number(state.day) || 1)
    });
  }

  function ensureRecipeBook() {
    const state = getState();
    if (!Array.isArray(state.discoveredRecipes)) state.discoveredRecipes = [];
    (state.menus || []).filter(menu => menu && menu.isCustom).forEach(recordDiscoveredRecipe);
    return state.discoveredRecipes;
  }

  function getRecipeMasteryBonuses() {
    const count = ensureRecipeBook().length;
    return {
      count,
      productionSpeed: count >= 5 ? 0.05 : 0,
      ingredientDiscount: count >= 10 ? 0.05 : 0,
      demandBonus: count >= 20 ? 0.05 : 0,
      salesBonus: count >= 30 ? 0.05 : 0,
      title: count >= 30 ? "비밀 레시피 마스터" : ""
    };
  }

  function calculateRelocationQuote(oldLocation, newLocation, oldBuildingOwned = false, newBuildingOwned = false) {
    if (!oldLocation || !newLocation) return null;
    const state = getState();
    const equipmentLevel = (state.upgrades || [])
      .filter(upgrade => ["auto_drip", "grinder", "roaster", "kitchen_pro"].includes(upgrade.id))
      .reduce((sum, upgrade) => sum + Math.max(0, Number(upgrade.level) || 0), 0);
    // v10.5: 이사 시 반환되는 보증금은 "실제로 낸 보증금"(hqDepositPaid) 기준입니다. 기존 세이브는 v10.4 보증금을 사용합니다.
    const paidDeposit = Number(state.hqDepositPaid);
    const legacyOldDeposit = Math.max(0, Number(oldLocation.legacyDeposit !== undefined ? oldLocation.legacyDeposit : oldLocation.deposit) || 0);
    const oldDeposit = oldBuildingOwned ? 0
      : (state.hqLocationId === oldLocation.id && state.hqDepositPaid !== null && state.hqDepositPaid !== undefined && Number.isFinite(paidDeposit) && paidDeposit >= 0
        ? paidDeposit : legacyOldDeposit);
    const terminationPenalty = Math.round(oldDeposit * 0.2);
    const depositRefund = oldDeposit - terminationPenalty;
    const newDeposit = newBuildingOwned ? 0 : Math.max(0, Number(newLocation.deposit) || 0);
    const rebuildCost = equipmentLevel * 25000;
    const totalCost = newDeposit + terminationPenalty + rebuildCost - depositRefund;
    return {
      oldDeposit,
      terminationPenalty,
      depositRefund,
      newDeposit,
      monthlyRent: newBuildingOwned ? 0 : Math.max(0, Number(newLocation.rent) || 0),
      rebuildCost,
      totalCost,
      equipmentLevel
    };
  }

  function relocateHeadquarters(oldLocation, newLocation, oldBuildingOwned = false, newBuildingOwned = false) {
    const state = getState();
    const quote = calculateRelocationQuote(oldLocation, newLocation, oldBuildingOwned, newBuildingOwned);
    if (!quote || oldLocation.id === newLocation.id) return { ok: false, quote };
    if (state.cash < quote.totalCost) return { ok: false, quote };

    const getMacroRegion = location => {
      if (location.mapGroup) return location.mapGroup;
      if (location.region === "서울") return "seoul";
      if (location.region === "경기" || location.region === "인천") return "capital";
      if (location.region === "충청" || location.region === "강원") return "chungcheong_gangwon";
      return "yeongnam_honam_jeju";
    };
    const enteringNewRegion = getMacroRegion(oldLocation) !== getMacroRegion(newLocation);
    state.cash -= quote.totalCost;
    state.hqDepositPaid = quote.newDeposit;
    state.hqLocationId = newLocation.id;
    state.activeViewLocationId = newLocation.id;
    state.hqAdaptationDays = 3;
    state.branches = (Array.isArray(state.branches) ? state.branches : []).filter(id => id !== newLocation.id);
    if (enteringNewRegion) {
      if (!Array.isArray(state.branches)) state.branches = [];
      if (!state.branches.includes(oldLocation.id)) state.branches.push(oldLocation.id);
      state.regionAdaptDays = 3;
      state.reputation = 10;
      state.repProgress = 0;
    } else {
      state.regionAdaptDays = Math.max(0, Number(state.regionAdaptDays) || 0);
      applyRep(-5, { ignoreStaffProtection: true });
    }
    return { ok: true, quote };
  }

  function getMaxIngredientCapacity() {
    const state = getState();
    const shelfBonus = state.roomDecor && (state.roomDecor.left || []).includes("room_left_cold_shelf") ? 20 : 0;
    return INGREDIENT_CATALOG.length * (80 + shelfBonus);
  }

  function getIngredientCapacity(ingredientId) {
    const state = getState();
    if (!state.ingredientCaps || typeof state.ingredientCaps !== "object") state.ingredientCaps = {};
    const cap = Number(state.ingredientCaps[ingredientId]);
    const baseCap = Number.isFinite(cap) && cap > 0 ? cap : 80;
    return baseCap + (state.roomDecor && (state.roomDecor.left || []).includes("room_left_cold_shelf") ? 20 : 0);
  }

  function getCommittedIngredientUnits(ingredientId) {
    ensureIngredientState();
    const state = getState();
    const stock = Number(state.ingredientStock[ingredientId]) || 0;
    const incoming = (state.pendingDeliveries || []).reduce((sum, delivery) => {
      return sum + (delivery.items || []).filter(item => item.id === ingredientId)
        .reduce((itemSum, item) => itemSum + (Number(item.units) || 0), 0);
    }, 0);
    const cart = (state.ingredientCart || []).filter(item => item.id === ingredientId)
      .reduce((sum, item) => {
        const info = getIngredientById(item.id);
        return sum + (info ? info.packUnits * item.qty : 0);
      }, 0);
    return stock + incoming + cart;
  }

  function getIngredientPrice(ingredientId) {
    const info = getIngredientById(ingredientId);
    if (!info) return 0;
    const seasonal = {
      0: ["strawberry_base", "fresh_strawberry", "lemon_syrup", "jeju_matcha"],
      1: ["mango_puree", "lemon_syrup", "sparkling_water"],
      2: ["cinnamon_powder", "red_bean", "caramel_sauce", "chestnut_paste", "almond_flour"],
      3: ["choco_sauce", "whipping_cream", "pistachio_paste", "valrhona_chocolate", "heavy_cream", "sweet_potato_puree"]
    };
    const inSeason = (seasonal[getState().seasonIdx] || []).includes(ingredientId);
    const seasonalIngredient = Object.values(seasonal).some(items => items.includes(ingredientId));
    if (!seasonalIngredient) return info.price;
    return Math.round(info.price * (inSeason ? 0.88 : 1.15));
  }

  function getSeasonalMenuBonus(menu) {
    const seasonal = {
      0: ["strawberry_base", "fresh_strawberry", "jeju_matcha", "mascarpone_cheese"],
      1: ["mango_puree", "lemon_syrup", "sparkling_water", "grapefruit_syrup", "fresh_strawberry"],
      2: ["cinnamon_powder", "red_bean", "hazelnut_syrup", "almond_flour", "chestnut_paste"],
      3: ["choco_sauce", "valrhona_chocolate", "whipping_cream", "heavy_cream", "sweet_potato_puree"]
    };
    const preferred = seasonal[getState().seasonIdx] || [];
    return (menu.ingredients || []).some(id => preferred.includes(id)) ? 0.12 : 0;
  }

  function getMenuDemandMultiplier(menu) {
    const state = getState();
    const seasonalMultiplier = getSeasonalMenuBonus(menu) > 0 ? 1.35 : 1;
    let ageMultiplier = 1;
    if (menu && menu.isCustom) {
      const createdDay = Math.max(1, Number(menu.createdDay) || Number(state.day) || 1);
      const ageDays = Math.max(0, (Number(state.day) || createdDay) - createdDay);
      if (ageDays > 16) ageMultiplier = Math.max(0.45, 1 - (ageDays - 16) * 0.025);
    }
    const signatureMultiplier = menu && menu.id === state.signatureMenuId ? 1.15 : 1;
    const priceMultiplier = typeof window.getSnsPriceDemandMultiplier === "function"
      ? window.getSnsPriceDemandMultiplier(menu)
      : 1;
    return seasonalMultiplier * ageMultiplier * signatureMultiplier * (1 + getRecipeMasteryBonuses().demandBonus) * priceMultiplier;
  }

  function getTotalIngredientUnits() {
    ensureIngredientState();
    const state = getState();
    return Object.values(state.ingredientStock).reduce((a, b) => a + (Number(b) || 0), 0);
  }

  function getPendingDeliveryUnits() {
    ensureIngredientState();
    const state = getState();
    return (state.pendingDeliveries || []).reduce((sum, d) => {
      const u = (d.items || []).reduce((s, it) => s + (Number(it.units) || 0), 0);
      return sum + u;
    }, 0);
  }

  function getCartUnits() {
    ensureIngredientState();
    const state = getState();
    return (state.ingredientCart || []).reduce((sum, c) => {
      const info = getIngredientById(c.id);
      return sum + (info ? info.packUnits * c.qty : 0);
    }, 0);
  }

  // 해당 메뉴를 현재 재료 창고 재고로 만들 수 있는지 확인 (원두는 항상 있음!)
  function canMakeMenu(menu) {
    ensureIngredientState();
    const state = getState();
    const reqs = menu.ingredients || [];
    if (reqs.length === 0) return true; // 아메리카노처럼 원두만 쓰는 메뉴는 항상 제조 가능
    return reqs.every(ingId => (state.ingredientStock[ingId] || 0) >= 1);
  }

  function consumeMenuIngredients(menu) {
    ensureIngredientState();
    const state = getState();
    const reqs = menu.ingredients || [];
    reqs.forEach(ingId => {
      if ((state.ingredientStock[ingId] || 0) > 0) {
        state.ingredientStock[ingId] = roundIngredientQty(state.ingredientStock[ingId] - 1);
      }
    });
    if (typeof window.consumeFreshnessIngredients === "function") window.consumeFreshnessIngredients(reqs);
  }

  function calculateMenuSalePrice(menu) {
    const basePrice = ensureMenuPrice(menu);
    if (!menu || basePrice <= 0) return 0;
    const state = getState();
    const loc = getCurrentLocation();
    const grinderLv = state.upgrades.find(u => u.id === "grinder")?.level || 0;
    const kitchenProLv = (state.upgrades.find(u => u.id === "kitchen_pro") || {}).level || 0;
    let bonusMult = 1 + (grinderLv * 0.10) + (kitchenProLv * 0.03);
    if (state.placedFurniture && typeof deps.getFurnitureCatalog === "function") {
      const cat = deps.getFurnitureCatalog();
      Object.values(state.placedFurniture).forEach(fid => {
        if (!fid) return;
        const item = cat.find(x => x.id === fid);
        if (item && item.tipBonus) bonusMult += item.tipBonus;
      });
    }
    if ((state.roomDecor?.right || []).includes("room_right_display")) bonusMult += 0.05;
    bonusMult += getSeasonalMenuBonus(menu);
    bonusMult += getRecipeMasteryBonuses().salesBonus;
    if (menu.id === state.signatureMenuId) bonusMult += 0.10;
    return Math.round(menu.price * loc.mult * bonusMult);
  }

  // 원두는 항상 상시 구비되어 있으므로 자동 추출 머신은 언제든 원두로 가동됨
  function tickAutoBrew() {
    const state = getState();
    const autoLv = Math.max(1, state.upgrades.find(u => u.id === "auto_drip")?.level || 1);
    if (Math.random() < Math.min(0.92, 0.35 + autoLv * 0.06)) {
      let randomEarned = Math.floor(Math.random() * 901) + 100;
      state.cash += randomEarned;
      if (typeof window.recordSeasonFinance === "function") window.recordSeasonFinance("sales", randomEarned);
      spawnFloatingText(`자동추출 +${randomEarned.toLocaleString()}원`, window.innerWidth * 0.36, window.innerHeight * 0.62, "#6ee7b7");
    }
  }

  function triggerCustomMenuViral(menu) {
    const state = getState();
    const loc = getCurrentLocation();
    const signaturePriceChange = menu.id === state.signatureMenuId ? increaseSignatureMenuPrice() : null;
    menu.isTrending = true;
    menu.viralCount = (menu.viralCount || 0) + 1;
    state.snsViralBoostTicks = Math.min(90, (state.snsViralBoostTicks || 0) + 40);
    state.snsFollowers = (state.snsFollowers || 128) + Math.floor(Math.random() * 85) + 45;
    applyRep(3);

    const ingNames = (menu.ingredients || [])
      .map(id => getIngredientById(id)?.name)
      .filter(Boolean)
      .join(" + ");

    state.snsPosts.unshift({
      user: "@seoul_trend_pick",
      badge: "🔥 실시간 SNS 떡상",
      mood: `🏆 '${menu.name}' 대박 유행중!`,
      photoTheme: "viral",
      timeLabel: "방금 전",
      tag: `#${menu.name.replace(/\s/g, "")} #${loc.name.replace(/\s/g, "")} #카페신메뉴떡상`,
      text: `요즘 ${loc.name}에서 난리 난 '${menu.name}' 드셔보셨나요?! (${ingNames || "시그니처 블렌드"}) 비주얼이랑 맛 조합이 미쳐서 오픈런 해야 함 🔥${signaturePriceChange ? ` 대표 시그니처 '${signaturePriceChange.name}' 판매가도 +${signaturePriceChange.increase.toLocaleString()}원 올라 ${signaturePriceChange.newPrice.toLocaleString()}원이 됐어요!` : ""}`,
      likes: Math.floor(Math.random() * 220) + 110,
      comments: [
        "@coffee_zip: 이거 진짜 인생음료 등극함 ㅠㅠ",
        "@dessert_queen: 오늘 퇴근하고 바로 달려갑니다!"
      ],
      liked: false,
      replied: false
    });
    if (state.snsPosts.length > 15) state.snsPosts.pop();

    showToast(signaturePriceChange
      ? `🔥 대표 시그니처 '${signaturePriceChange.name}' SNS 입소문! 판매가 +${signaturePriceChange.increase.toLocaleString()}원 · 현재 ${signaturePriceChange.newPrice.toLocaleString()}원`
      : `🔥 대박! '${menu.name}' 메뉴가 카페그램에서 유행하기 시작했습니다! (팔로워 급증)`, "amber");
  }

  function processCustomerOrder(customer) {
    const state = getState();
    ensureIngredientState();

    // 해당 메뉴의 재료가 다 떨어졌는지 확인 (원두만 쓰는 메뉴는 항상 가능)
    if (!canMakeMenu(customer.menu)) {
      const missingNames = (customer.menu.ingredients || [])
        .filter(id => (state.ingredientStock[id] || 0) <= 0)
        .map(id => getIngredientById(id)?.name || id);
      applyRep(-1);
      customer.bubbleText = `${missingNames[0] || "재료"} 품절이네요 😢 (-★1)`;
      spawnFloatingText(`품절 실망 (-★1)`, window.innerWidth * customer.x, window.innerHeight * 0.56, "#fb7185");
      updateHUD();
      showToast(`⚠️ '${customer.menu.name}' 재료(${missingNames.join(", ")}) 품절로 손님이 발길을 돌렸습니다! (평판 -1)`, "rose");
      return;
    }

    // 재료 차감 및 판매 정산
    consumeMenuIngredients(customer.menu);
    let earned = calculateMenuSalePrice(customer.menu);
    state.cash += earned;
    if (typeof window.recordSeasonFinance === "function") window.recordSeasonFinance("sales", earned);
    if (typeof window.recordRealismSale === "function") window.recordRealismSale(earned, customer.menu);
    customer.menu.soldCount = (customer.menu.soldCount || 0) + 1;
    if (typeof window.maybePostPriceFeedback === "function") window.maybePostPriceFeedback(customer.menu);
    if (typeof window.tryCafeSetUpsell === "function") earned += window.tryCafeSetUpsell(customer.menu, true);
    if (typeof window.syncStartupCreditBalance === "function") window.syncStartupCreditBalance();

    // 진행 중인 단체 케이터링/납품 의뢰 카운트 반영
    if (state.activeCateringOrder && state.activeCateringOrder.status === "accepted") {
      const catOrd = state.activeCateringOrder;
      if (!catOrd.menuId || customer.menu.id === catOrd.menuId) {
        catOrd.delivered = (catOrd.delivered || 0) + 1;
        if (catOrd.delivered >= catOrd.targetQty) {
          catOrd.status = "completed";
          state.cash += catOrd.rewardCash;
          applyRep(catOrd.rewardRep);
          const msgObj = (state.messages || []).find(m => m.id === catOrd.msgId);
          if (msgObj) {
            msgObj.resolved = true;
            msgObj.resultText = `✅ 납품 완료! 보수 +${catOrd.rewardCash.toLocaleString()}원 · 평판 상승`;
          }
          showToast(`🎉 단체 납품 의뢰 완료! 보수 +${catOrd.rewardCash.toLocaleString()}원이 입금되었습니다!`, "emerald");
          state.activeCateringOrder = null;
        }
      }
    }

    // 맛 등급에 따른 평판·SNS 바이럴·반응 분기 (구간별 체감 적용)
    if (customer.menu.tier === "flop") {
      // 맛이 없어서 혹평 & 평판 하락
      applyRep(-2);
      customer.mood = "sad";
      customer.bubbleText = `+${earned.toLocaleString()}원... 음, 다시는 안 시킬 듯 🤢`;
      spawnFloatingText(`+${earned.toLocaleString()}원 (혹평 -★2)`, window.innerWidth * customer.x, window.innerHeight * 0.56, "#fb7185");
      if (customer.menu.soldCount === 1 || Math.random() < 0.35) {
        showToast(`📉 '${customer.menu.name}' 맛 평가가 최악입니다! 손님들이 외면해 평판이 떨어집니다.`, "rose");
      }
    } else {
      const baseRepGain = customer.menu.tier === "hit" ? 0.42 : 0.14;
      applyRep(baseRepGain);
      const viralProb = customer.menu.viralChance || 0;
      if (viralProb > 0 && Math.random() < viralProb) {
        triggerCustomMenuViral(customer.menu);
      }

      if (customer.visitor.isGeneral) {
        customer.bubbleText = customer.menu.isTrending
          ? `+${earned.toLocaleString()}원 · SNS 유행 메뉴 역시 최고! 🔥`
          : `+${earned.toLocaleString()}원 · ${customer.menu.category === "dessert" ? "맛있게 먹을게요!" : "맛있게 마실게요!"}`;
        spawnFloatingText(`+${earned.toLocaleString()}원`, window.innerWidth * customer.x, window.innerHeight * 0.56, "#34d399");
      } else {
        const vid = customer.visitor.id;
        state.visitorCounts[vid] = (state.visitorCounts[vid] || 0) + 1;
        const visits = state.visitorCounts[vid];
        customer.bubbleText = `+${earned.toLocaleString()}원 (${customer.visitor.name} ${visits}회차)`;
        spawnFloatingText(`+${earned.toLocaleString()}원`, window.innerWidth * customer.x, window.innerHeight * 0.56, "#34d399");

      }
    }
    updateHUD();
    if (typeof window.recordHandsOnTutorialAction === "function") window.recordHandsOnTutorialAction("served");
  }

  function processTakeoutOrder() {
    const state = getState();
    ensureIngredientState();
    const available = state.menus.filter(menu => menu && menu.unlocked && canMakeMenu(menu));
    if (!available.length) return false;
    const weights = available.map(menu => Math.max(0.1, Number(menu.popularity) || 1) * getMenuDemandMultiplier(menu));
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

    consumeMenuIngredients(menu);
    const earned = calculateMenuSalePrice(menu);
    state.cash += earned;
    if (typeof window.syncStartupCreditBalance === "function") window.syncStartupCreditBalance();
    if (typeof window.recordSeasonFinance === "function") window.recordSeasonFinance("sales", earned);
    if (typeof window.recordRealismSale === "function") window.recordRealismSale(earned, menu);
    menu.soldCount = (Number(menu.soldCount) || 0) + 1;
    if (typeof window.maybePostPriceFeedback === "function") window.maybePostPriceFeedback(menu);
    if (typeof window.tryCafeSetUpsell === "function") window.tryCafeSetUpsell(menu, true);
    if (typeof window.notifyTakeoutOrder === "function") window.notifyTakeoutOrder();
    showToast(`🥡 포장 주문 완료: '${menu.name}'`, "emerald");
    updateHUD();
    if (typeof window.recordHandsOnTutorialAction === "function") window.recordHandsOnTutorialAction("served");
    return true;
  }

  function unlockMenu(idx) {
    const state = getState();
    const m = state.menus[idx];
    if (!m) return;
    if (m.unlocked) return;
    const menuSlotLimit = typeof window.getUnlockedMenuSlots === "function" ? window.getUnlockedMenuSlots() : MAX_CAFE_MENUS;
    if (state.menus.filter(menu => menu.unlocked).length >= menuSlotLimit) {
      return showToast(`현재 평판으로는 메뉴 ${menuSlotLimit}칸까지 운영할 수 있습니다.`, "rose");
    }
    if (state.cash < m.cost) {
      if (typeof window.showFundsWarning === "function") window.showFundsWarning(`메뉴 개발비 ${m.cost.toLocaleString()}원이 부족합니다.`);
      return showToast("자금이 부족합니다!", "rose");
    }
    state.cash -= m.cost;
    m.unlocked = true;
    applyRep(5);
    showToast(`☕ 기본 메뉴 '${m.name}' 출시 완료!`, "emerald");
    if (typeof window.recordHandsOnTutorialAction === "function") window.recordHandsOnTutorialAction("menu");
    updateHUD();
    renderPosModal();
  }

  // 사장님이 직접 재료를 조합해 나만의 신메뉴 출시
  function createCustomMenu({ name, ingredientIds, useCoffee, customPrice, category = "drink" }) {
    const state = getState();
    const cleanName = (name || "").trim();
    const isDessert = category === "dessert";
    const menuSlotLimit = typeof window.getUnlockedMenuSlots === "function" ? window.getUnlockedMenuSlots() : MAX_CAFE_MENUS;
    if (state.menus.filter(menu => menu.unlocked).length >= menuSlotLimit) {
      return showToast(`현재 평판으로는 메뉴 ${menuSlotLimit}칸까지 운영할 수 있습니다.`, "rose");
    }
    if (!cleanName || cleanName.length < 2) {
      return showToast("신메뉴 이름을 2글자 이상 입력해 주세요!", "rose");
    }
    if (!Array.isArray(ingredientIds) || ingredientIds.length === 0) {
      return showToast("최소 1가지 이상의 재료를 선택해 주세요!", "rose");
    }
    const ingredients = ingredientIds.map(getIngredientById);
    if (ingredients.some(item => !item || (item.category === "dessert") !== isDessert)) {
      return showToast(isDessert ? "디저트 재료만 조합할 수 있습니다." : "음료 레시피에는 음료 재료만 사용할 수 있습니다.", "rose");
    }
    if (state.menus.some(m => String(m.name || "").trim().toLocaleLowerCase() === cleanName.toLocaleLowerCase())) {
      return showToast("이미 같은 이름의 메뉴가 존재합니다!", "rose");
    }

    const devCost = 150000;
    if (state.cash < devCost) {
      return showToast(`신메뉴 레시피 개발비(${devCost.toLocaleString()}원)가 부족합니다!`, "rose");
    }

    const enteredPrice = Number(customPrice);
    const minPrice = isDessert ? 2000 : 1500;
    const maxPrice = isDessert ? 20000 : 15000;
    if (!Number.isFinite(enteredPrice) || !Number.isInteger(enteredPrice) || enteredPrice < minPrice || enteredPrice > maxPrice) {
      return showToast(`판매가는 ${minPrice.toLocaleString()}원~${maxPrice.toLocaleString()}원 사이의 정수로 입력해 주세요.`, "rose");
    }

    const useEspresso = !isDessert && Boolean(useCoffee);
    const evalRes = isDessert
      ? evaluateCustomDessertRecipe(ingredientIds)
      : evaluateCustomRecipe(ingredientIds, useEspresso);
    const salePrice = enteredPrice;
    const ingNames = ingredientIds.map(id => getIngredientById(id)?.name).filter(Boolean).join(" + ");

    state.cash -= devCost;
    const newMenu = {
      id: `custom_${Date.now()}`,
      name: cleanName,
      price: salePrice,
      basePrice: salePrice,
      recommendedPrice: Math.max(minPrice, Number(evalRes.suggestedPrice) || salePrice),
      priceIncrease: 0,
      createdDay: Math.max(1, Number(state.day) || 1),
      cost: devCost,
      unlocked: true,
      isCustom: true,
      category: isDessert ? "dessert" : "drink",
      icon: isDessert ? evalRes.icon : "☕",
      useCoffee: useEspresso,
      ingredients: [...ingredientIds],
      tier: evalRes.tier, // hit | normal | flop
      tierBadge: evalRes.badge,
      popularity: evalRes.popularity,
      viralChance: evalRes.viralChance,
      isTrending: false,
      soldCount: 0,
      desc: `${isDessert ? "베이커리·디저트 · " : useEspresso ? "에스프레소 원두 + " : ""}${ingNames} · ${evalRes.summary}`
    };

    state.menus.unshift(newMenu);
    recordDiscoveredRecipe(newMenu);
    const request = state.activeRecipeRequest;
    if (request && request.status === "active"
      && request.category === newMenu.category
      && (request.ingredients || []).every(id => ingredientIds.includes(id))) {
      request.status = "completed";
      request.completedDay = state.day;
      const rewardCash = Number(request.rewardCash) || 1200000;
      state.cash += rewardCash;
      state.snsFollowers = (state.snsFollowers || 0) + (Number(request.rewardFollowers) || 250);
      applyRep(Number(request.rewardRep) || 8);
      state.messages = Array.isArray(state.messages) ? state.messages : [];
      state.messages.unshift({
        id: `msg_recipe_request_${Date.now()}`,
        category: "notice",
        unread: true,
        sender: "맞춤 신메뉴 의뢰",
        time: `${state.day}일차`,
        text: `'${newMenu.name}'이 의뢰 조건을 달성했습니다! 보상 ${rewardCash.toLocaleString()}원 · 평판 +${Number(request.rewardRep) || 8} · 팔로워 +${Number(request.rewardFollowers) || 250}`
      });
      if (typeof window.pushPhoneNotification === "function") window.pushPhoneNotification("msg", "💬 신메뉴 의뢰 완료");
      showToast(`🎉 맞춤 신메뉴 의뢰 완료! 보상 ${rewardCash.toLocaleString()}원과 평판·팔로워 보너스를 받았습니다.`, "emerald");
    }

    if (evalRes.tier === "hit") {
      applyRep(4);
      showToast(`✨ ${isDessert ? "황금 디저트 레시피" : "황금 레시피"} 탄생! '${cleanName}' 출시! SNS 유행 가능성이 매우 높습니다!`, "emerald");
    } else if (evalRes.tier === "flop") {
      showToast(`⚠️ '${cleanName}' 출시 완료... 하지만 재료 궁합이 심상치 않습니다!`, "rose");
    } else {
      applyRep(2);
      showToast(`${isDessert ? "🍰" : "☕"} 나만의 신메뉴 '${cleanName}' 출시 완료!`, "sky");
    }

    updateHUD();
    renderPosModal();
    if (typeof window.recordHandsOnTutorialAction === "function") window.recordHandsOnTutorialAction("menu");
    return true;
  }

  function deleteCustomMenu(menuId) {
    const state = getState();
    const idx = state.menus.findIndex(m => m.id === menuId && m.isCustom);
    if (idx === -1) return;
    const removed = state.menus.splice(idx, 1)[0];
    if (state.signatureMenuId === menuId) state.signatureMenuId = null;
    showToast(`🗑️ '${removed.name}' 메뉴를 메뉴판에서 내렸습니다.`, "amber");
    updateHUD();
    renderPosModal();
  }

  function renameCustomMenu(menuId, newName) {
    const state = getState();
    const menu = state.menus.find(item => item.id === menuId && item.isCustom);
    if (!menu) return false;
    const cleanName = String(newName || "").trim();
    if (cleanName.length < 2 || cleanName.length > 18) {
      showToast("메뉴 이름은 2~18자로 입력해 주세요.", "rose");
      return false;
    }
    const normalizedName = cleanName.toLocaleLowerCase();
    if (state.menus.some(item => item.id !== menuId && item.name.trim().toLocaleLowerCase() === normalizedName)) {
      showToast("이미 같은 이름의 메뉴가 존재합니다!", "rose");
      return false;
    }
    menu.name = cleanName;
    showToast(`메뉴 이름을 '${cleanName}'(으)로 변경했습니다.`, "emerald");
    updateHUD();
    renderPosModal();
    return true;
  }

  function buyUpgrade(idx) {
    const state = getState();
    const u = state.upgrades[idx];
    if (!u) return;
    if (u.id === "storage") {
      return showToast("식자재는 전체 창고 제한 없이 재료별 보유 상한으로 관리합니다.", "sky");
    }
    const cost = Math.round(u.baseCost * Math.pow(1.45, u.level));
    if (state.cash < cost) {
      if (typeof window.showFundsWarning === "function") window.showFundsWarning(`업그레이드 비용 ${cost.toLocaleString()}원이 부족합니다.`);
      return showToast("자금이 부족합니다!", "rose");
    }
    u.level += 1;
    state.cash -= cost;
    if (u.id === "interior") applyRep(6);
    if (u.id === "storage") {
      showToast(`🧊 창고 확장 완료! Lv.${u.level} (최대 보관 용량 ${getMaxIngredientCapacity()}잔)`, "emerald");
    } else {
      showToast(`⚙️ '${u.name}' Lv.${u.level} 강화 완료!`, "sky");
    }
    updateHUD();
    renderPosModal();
    if (typeof renderPhoneApp === "function") renderPhoneApp();
  }

  function upgradeWarehouseFromPhone() {
    showToast("창고 확장 업그레이드는 제거되었습니다. 재료별 최대 보유량을 확인하세요.", "sky");
  }

  // 장바구니 담기 / 수량 변경 / 비우기
  function addToIngredientCart(ingId, delta = 1) {
    ensureIngredientState();
    const state = getState();
    const item = getIngredientById(ingId);
    if (!item) return;

    if (delta > 0) {
      const usedAfter = getCommittedIngredientUnits(ingId) + (item.packUnits * delta);
      const cap = getIngredientCapacity(ingId);
      if (usedAfter > cap) {
        const remain = Math.max(0, cap - getCommittedIngredientUnits(ingId));
        showToast(`🧊 ${item.name} 보유 상한에 도달합니다. (남은 ${remain}잔 / 상한 ${cap}잔)`, "rose");
        return;
      }
    }

    const existing = state.ingredientCart.find(c => c.id === ingId);
    if (existing) {
      existing.qty += delta;
      if (existing.qty <= 0) {
        state.ingredientCart = state.ingredientCart.filter(c => c.id !== ingId);
      }
    } else if (delta > 0) {
      state.ingredientCart.push({ id: ingId, qty: delta });
    }
    renderPhoneApp();
  }

  function clearIngredientCart() {
    ensureIngredientState();
    const state = getState();
    state.ingredientCart = [];
    renderPhoneApp();
  }

  function getIngredientOrderQuote() {
    ensureIngredientState();
    const state = getState();
    const supportActive = typeof window.isStartupSupportActive === "function" && window.isStartupSupportActive();
    let subtotal = (state.ingredientCart || []).reduce((sum, entry) => {
      return sum + getIngredientPrice(entry.id) * Math.max(0, Number(entry.qty) || 0);
    }, 0);
    subtotal = Math.round(subtotal * (1 - getRecipeMasteryBonuses().ingredientDiscount));
    const supportDiscount = supportActive ? Math.round(subtotal * 0.30) : 0;
    subtotal = Math.max(0, subtotal - supportDiscount);
    const deliveryFee = supportActive ? 0 : (subtotal >= 30000 ? 0 : 2500);
    return {
      subtotal,
      supportDiscount,
      deliveryFee,
      totalCost: subtotal + deliveryFee,
      supportActive
    };
  }

  // 장바구니 일괄 결제 -> 즉시 입고되지 않고 배달 트럭이 출발(약 18~28초 소요)
  function checkoutIngredientCart() {
    ensureIngredientState();
    const state = getState();
    if (state.ingredientCart.length === 0) {
      return showToast("장바구니가 비어 있습니다! 재료를 담아주세요.", "amber");
    }

    let subtotal = 0;
    const orderItems = [];
    state.ingredientCart.forEach(entry => {
      const info = getIngredientById(entry.id);
      if (info && entry.qty > 0) {
        subtotal += getIngredientPrice(entry.id) * entry.qty;
        orderItems.push({
          id: info.id,
          name: info.name,
          icon: info.icon,
          qty: entry.qty,
          units: info.packUnits * entry.qty
        });
      }
    });

    const overCap = orderItems.find(item => getCommittedIngredientUnits(item.id) > getIngredientCapacity(item.id));
    if (overCap) {
      return showToast(`🧊 ${overCap.name} 재료의 개별 보유 상한(${getIngredientCapacity(overCap.id)}잔)을 초과합니다.`, "rose");
    }

    const quote = getIngredientOrderQuote();
    subtotal = quote.subtotal;
    const deliveryFee = quote.deliveryFee;
    const totalCost = quote.totalCost;

    const minimumCash = -1000000;
    if (state.cash - totalCost < minimumCash) {
      if (typeof window.showFundsWarning === "function") window.showFundsWarning(`식자재 발주에 ${totalCost.toLocaleString()}원이 필요합니다.`);
      return showToast(`발주 결제 금액(${totalCost.toLocaleString()}원)이 부족합니다!`, "rose");
    }

    state.cash -= totalCost;
    if (typeof window.syncStartupCreditBalance === "function") window.syncStartupCreditBalance();
    state.ingredientCart = [];
    state.ingredientOrdersMade = (state.ingredientOrdersMade || 0) + 1;
    if (typeof window.recordHandsOnTutorialAction === "function") window.recordHandsOnTutorialAction("order");

    // 현실감 있는 배달 시간 (18~26초, 게임 2배속이면 체감 더 빠름)
    const deliverySeconds = Math.floor(Math.random() * 9) + 18;
    const orderNo = `DLV-${String(Math.floor(Math.random() * 9000) + 1000)}`;
    state.pendingDeliveries.push({
      orderNo,
      items: orderItems,
      totalCost,
      remainingSec: deliverySeconds,
      totalSec: deliverySeconds
    });

    showToast(`🚚 식자재 발주 완료! (${orderItems.length}종 · 약 ${deliverySeconds}초 후 매장 도착 예정)`, "sky");
    updateHUD();
    renderPhoneApp();

    if (typeof window.showPurchaseConfirmModal === "function") {
      const itemSummary = orderItems.map(it => `${it.icon} ${it.name} ${it.qty}팩`).join(", ");
      window.showPurchaseConfirmModal({
        icon: "🚚",
        title: "식자재 발주 결제 완료!",
        summary: `주문 내역: <b>${itemSummary}</b><br/>총 결제 금액: <b>-${totalCost.toLocaleString()}원</b> (약 ${deliverySeconds}초 후 도착)`,
        promptText: "부족한 다른 식자재도 계속 추가 주문하시겠습니까?",
        stayLabel: "📦 추가 발주하기",
        doneLabel: "확인 (닫기)"
      });
    }
  }

  // 매 초마다 호출되어 배송중인 식자재 도착 처리
  function tickDeliveries() {
    ensureIngredientState();
    const state = getState();
    if (state.pendingDeliveries.length === 0) return false;

    let arrivedAny = false;
    for (let i = state.pendingDeliveries.length - 1; i >= 0; i--) {
      const d = state.pendingDeliveries[i];
      const remaining = Number(d.remainingSec === undefined ? d.eta : d.remainingSec);
      d.remainingSec = Number.isFinite(remaining) ? remaining - 1 : 0;
      if (remaining <= 0.5 || d.remainingSec <= 0) {
        const items = Array.isArray(d.items) ? d.items : [];
        const summaryItems = [];
        items.forEach(it => {
          if (!it || typeof it.id !== "string") return;
          const ingredient = getIngredientById(it.id);
          const units = Number.isFinite(Number(it.units))
            ? roundIngredientQty(it.units)
            : roundIngredientQty((Number(it.qty) || 0) * (ingredient ? ingredient.packUnits : 1));
          state.ingredientStock[it.id] = roundIngredientQty((state.ingredientStock[it.id] || 0) + units);
          if (typeof window.addFreshnessStock === "function") window.addFreshnessStock(it.id, units);
          if (d.warehouseAutoOrder && state.deliveryAutoOrderPending) state.deliveryAutoOrderPending[it.id] = false;
          summaryItems.push(`${it.icon || ""}${it.name || it.id} +${units}잔`);
        });
        const summary = summaryItems.join(", ");
        showToast(`📦 [배달 도착] 주문(${d.orderNo}) 식자재가 냉장 창고에 입고되었습니다! (${summary})`, "emerald");
        if (typeof window.pushPhoneNotification === "function") {
          window.pushPhoneNotification("market", "📦 식자재 도착");
        }
        state.pendingDeliveries.splice(i, 1);
        arrivedAny = true;
      }
    }
    return arrivedAny;
  }

  function normalizePendingIngredientDeliveries() {
    ensureIngredientState();
    const state = getState();
    const queue = state.pendingDeliveries.filter(delivery => delivery && typeof delivery === "object");
    const flushAll = queue.length >= 10;
    const keep = [];
    queue.forEach(delivery => {
      const remaining = Number(delivery.remainingSec === undefined ? delivery.eta : delivery.remainingSec);
      if (!flushAll && Number.isFinite(remaining) && remaining > 1) {
        keep.push(delivery);
        return;
      }
      (Array.isArray(delivery.items) ? delivery.items : []).forEach(item => {
        if (!item || typeof item.id !== "string") return;
        const ingredient = getIngredientById(item.id);
        const units = Number.isFinite(Number(item.units))
          ? roundIngredientQty(item.units)
          : roundIngredientQty((Number(item.qty) || 0) * (ingredient ? ingredient.packUnits : 1));
        state.ingredientStock[item.id] = roundIngredientQty((state.ingredientStock[item.id] || 0) + units);
        if (typeof window.addFreshnessStock === "function") window.addFreshnessStock(item.id, units);
        if (delivery.warehouseAutoOrder && state.deliveryAutoOrderPending) state.deliveryAutoOrderPending[item.id] = false;
      });
    });
    state.pendingDeliveries = keep;
    if (state.deliveryAutoOrderPending && typeof state.deliveryAutoOrderPending === "object") {
      Object.keys(state.deliveryAutoOrderPending).forEach(id => {
        state.deliveryAutoOrderPending[id] = keep.some(delivery =>
          delivery.warehouseAutoOrder && (delivery.items || []).some(item => item && item.id === id)
        );
      });
    }
    return queue.length - keep.length;
  }
  window.normalizePendingIngredientDeliveries = normalizePendingIngredientDeliveries;

  // 매매: 주식/코인
  function tradeAsset(type, idx, dir, amt) {
    const state = getState();
    const isStock = type === "stock";
    const a = isStock ? state.stocks[idx] : state.coins[idx];
    if (!a) return;
    if (typeof a.cost !== "number") a.cost = a.price * a.owned;
    if (typeof a.realized !== "number") a.realized = 0;

    if (dir > 0) {
      if (isStock) {
        const qty = Math.max(1, Math.floor(Number(amt) || 1));
        const total = a.price * qty;
        if (state.cash < total) {
          if (typeof window.showFundsWarning === "function") window.showFundsWarning(`주식 매수에 ${total.toLocaleString()}원이 필요합니다.`);
          return showToast("현금이 부족합니다!", "rose");
        }
        state.cash -= total;
        a.owned += qty;
        a.cost += total;
        showToast(`📈 ${a.name} ${qty}주 매수 (${total.toLocaleString()}원)`, "rose");
      } else {
        const won = Math.max(1000, Math.floor(Number(amt) || 100000));
        if (state.cash < won) {
          if (typeof window.showFundsWarning === "function") window.showFundsWarning(`코인 매수에 ${won.toLocaleString()}원이 필요합니다.`);
          return showToast(`현금이 부족합니다! (필요 ${won.toLocaleString()}원)`, "rose");
        }
        state.cash -= won;
        a.owned += won / a.price;
        a.cost += won;
        showToast(`🪙 ${a.name} ${won.toLocaleString()}원 매수`, "rose");
      }
    } else {
      if (a.owned <= 0) return showToast(isStock ? "보유 주식이 없습니다!" : "보유 코인이 없습니다!", "rose");
      let sellQty;
      if (isStock) {
        sellQty = amt === "all" ? a.owned : Math.min(a.owned, Math.max(1, Math.floor(Number(amt) || 1)));
      } else {
        const ratio = Math.min(1, Math.max(0.01, Number(amt) || 1));
        sellQty = ratio >= 0.999 ? a.owned : a.owned * ratio;
      }
      const proceeds = Math.round(sellQty * a.price);
      const costPart = a.owned > 0 ? a.cost * (sellQty / a.owned) : 0;
      const profit = Math.round(proceeds - costPart);
      state.cash += proceeds;
      a.realized += profit;
      a.cost = Math.max(0, a.cost - costPart);
      a.owned = isStock ? a.owned - sellQty : (a.owned - sellQty < 1e-9 ? 0 : a.owned - sellQty);
      if (a.owned === 0) a.cost = 0;
      const sign = profit >= 0 ? "+" : "";
      showToast(`${profit >= 0 ? "🔴" : "🔵"} ${a.name} 매도 · 실현손익 ${sign}${profit.toLocaleString()}원`, profit >= 0 ? "rose" : "sky");
    }
    updateHUD();
    renderPhoneApp();
  }

  // ==================== v10.5 운영 규칙: 구독료 · 지점 고정비 · 누진 자산세 ====================
  const BRANCH_COST_RULES = {
    rentRatio: 0.30,          // 지점 월세 = 상권 월세 × 30% (상가 건물 매입 지역은 면제)
    laborRatio: 0.22,         // 지점 운영 인건비 = 기존 상권 월세 × 22% × 지점 수 가산
    laborStepPerBranch: 0.08, // 지점이 늘 때마다 인건비 +8%
    logisticsBase: 150000,    // 본사 물류비 = 지점 수 × (150,000 + 40,000 × 지점 수)
    logisticsStep: 40000,
    managerLaborCut: 0.15,    // 지점·상권 총괄 매니저: 인건비 -15%
    managerLogisticsCut: 0.20 // 지점·상권 총괄 매니저: 물류비 -20%
  };
  // 총자산 구간별 누진 세율 (16일 정산마다 해당 구간 초과분에 한계세율 적용)
  const WEALTH_TAX_BRACKETS = [
    { from: 0,              rate: 0 },
    { from: 100000000,      rate: 0.003 },
    { from: 500000000,      rate: 0.006 },
    { from: 2000000000,     rate: 0.010 },
    { from: 10000000000,    rate: 0.015 }
  ];

  // 구독 품목 수별 품목당 구독료: 1~2종 0원, 3~5종 2,000원, 6~8종 4,000원 ... (3개 구간마다 2배)
  function getSubscriptionFeePerItem(activeCount) {
    const n = Math.max(0, Math.floor(Number(activeCount) || 0));
    return n < 3 ? 0 : 2000 * Math.pow(2, Math.floor(n / 3) - 1);
  }

  function hasBranchManager() {
    const state = getState();
    return !!(state.employees && state.employees.branch_manager);
  }

  function calculateWealthTax(netWorth) {
    const worth = Math.max(0, Math.round(Number(netWorth) || 0));
    let tax = 0;
    let topRate = 0;
    for (let i = 0; i < WEALTH_TAX_BRACKETS.length; i++) {
      const lower = WEALTH_TAX_BRACKETS[i].from;
      const upper = i + 1 < WEALTH_TAX_BRACKETS.length ? WEALTH_TAX_BRACKETS[i + 1].from : Infinity;
      if (worth > lower) {
        tax += (Math.min(worth, upper) - lower) * WEALTH_TAX_BRACKETS[i].rate;
        topRate = WEALTH_TAX_BRACKETS[i].rate;
      }
    }
    return { tax: Math.round(tax), topRate, netWorth: worth };
  }

  // 16일 정산 고정비 계산. opts.extraBranchId: 해당 지점을 추가로 개설했다고 가정한 시뮬레이션
  function calculateSeasonFixedCosts(opts = {}) {
    const state = getState();
    const locations = typeof getMetroLocations === "function" ? getMetroLocations() : [];
    const manager = hasBranchManager();
    const buildings = Array.isArray(state.buildings) ? state.buildings : [];
    const hqId = state.hqLocationId;
    let branchIds = (Array.isArray(state.branches) ? state.branches : []).filter(id => id !== hqId);
    if (opts.extraBranchId && opts.extraBranchId !== hqId && !branchIds.includes(opts.extraBranchId)) {
      branchIds = branchIds.concat(opts.extraBranchId);
    }
    const count = branchIds.length;
    const laborScale = 1 + BRANCH_COST_RULES.laborStepPerBranch * Math.max(0, count - 1);
    let branchRent = 0;
    let branchLabor = 0;
    branchIds.forEach(id => {
      const loc = locations.find(item => item.id === id);
      if (!loc) return;
      if (!buildings.includes(id)) branchRent += Math.round((Number(loc.rent) || 0) * BRANCH_COST_RULES.rentRatio);
      const laborBase = Number(loc.legacyRent !== undefined ? loc.legacyRent : loc.rent) || 0;
      branchLabor += Math.round(laborBase * BRANCH_COST_RULES.laborRatio * laborScale * (manager ? 1 - BRANCH_COST_RULES.managerLaborCut : 1));
    });
    const logistics = count > 0
      ? Math.round(count * (BRANCH_COST_RULES.logisticsBase + BRANCH_COST_RULES.logisticsStep * count) * (manager ? 1 - BRANCH_COST_RULES.managerLogisticsCut : 1))
      : 0;
    const netWorth = typeof getNetWorth === "function" ? (Number(getNetWorth()) || 0) : 0;
    const taxInfo = calculateWealthTax(netWorth);
    return {
      branchCount: count,
      branchRent,
      branchLabor,
      logistics,
      wealthTax: taxInfo.tax,
      taxRate: taxInfo.topRate,
      netWorth: taxInfo.netWorth,
      total: branchRent + branchLabor + logistics + taxInfo.tax
    };
  }

  // 새 지점 1개를 추가할 때 늘어나는 16일 정산 고정비 (세금 제외)
  function estimateMarginalBranchCost(locId) {
    const base = calculateSeasonFixedCosts();
    const next = calculateSeasonFixedCosts({ extraBranchId: locId });
    const rent = next.branchRent - base.branchRent;
    const labor = next.branchLabor - base.branchLabor;
    const logistics = next.logistics - base.logistics;
    return { rent, labor, logistics, total: rent + labor + logistics };
  }

  function takeEmergencyLoan() {
    const state = getState();
    const balance = Math.max(0, Number(state.emergencyLoanBalance) || 0);
    if ((Number(state.cash) || 0) >= 100000) {
      showToast("긴급 대출은 보유 현금이 100,000원 미만일 때 신청할 수 있습니다.", "amber");
      return false;
    }
    state.cash = (Number(state.cash) || 0) + 500000;
    state.emergencyLoanBalance = balance + 500000;
    state.emergencyLoanInstallmentsRemaining = 4;
    showToast(`🏦 긴급 경영안정 대출 500,000원이 입금되었습니다. 누적 대출 ${state.emergencyLoanBalance.toLocaleString()}원은 16일 정산 때 분할 상환됩니다.`, "emerald");
    updateHUD();
    return true;
  }

  return {
    getSubscriptionFeePerItem,
    hasBranchManager,
    calculateWealthTax,
    calculateSeasonFixedCosts,
    estimateMarginalBranchCost,
    BRANCH_COST_RULES,
    WEALTH_TAX_BRACKETS,
    ensureIngredientState,
    ensureStorageUpgradeEntry,
    getMaxIngredientCapacity,
    getIngredientCapacity,
    getCommittedIngredientUnits,
    getIngredientPrice,
    getSeasonalMenuBonus,
    getMenuDemandMultiplier,
    getRecipeMasteryBonuses,
    ensureRecipeBook,
    calculateRelocationQuote,
    relocateHeadquarters,
    getMenuBasePrice,
    increaseSignatureMenuPrice,
    getTotalIngredientUnits,
    getPendingDeliveryUnits,
    getCartUnits,
    getIngredientOrderQuote,
    upgradeWarehouseFromPhone,
    canMakeMenu,
    consumeMenuIngredients,
    calculateMenuSalePrice,
    tickAutoBrew,
    processCustomerOrder,
    processTakeoutOrder,
    unlockMenu,
    createCustomMenu,
    deleteCustomMenu,
    renameCustomMenu,
    buyUpgrade,
    addToIngredientCart,
    clearIngredientCart,
    checkoutIngredientCart,
    tickDeliveries,
    tradeAsset,
    takeEmergencyLoan
  };
}
