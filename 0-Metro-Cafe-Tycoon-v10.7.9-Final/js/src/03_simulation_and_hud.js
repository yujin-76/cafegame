// 게임 시간 · 날씨 · 경제 연결 · HUD

    // ==================== 스마트폰 통합 알림 & 배지 매니저 ====================
    function ensurePhoneAlerts() {
      if (!state.phoneAlerts || typeof state.phoneAlerts !== "object") {
        state.phoneAlerts = {
          lastTargetApp: "msg",
          lastLabel: "",
          unreadMsg: 0,
          unreadSns: false,
          unreadStock: false,
          unreadCoin: false,
          unreadMarket: false
        };
      }
      if (!Array.isArray(state.messages)) state.messages = [];
      state.phoneAlerts.unreadMsg = state.messages.filter(m => m && m.unread).length;
      return state.phoneAlerts;
    }

    function syncPhoneBadges() {
      const pa = ensurePhoneAlerts();
      const outerBadge = document.getElementById("phoneBadge");
      const badgeMsg = document.getElementById("badgeMsg");
      const badgeSns = document.getElementById("badgeSns");
      const badgeStock = document.getElementById("badgeStock");
      const badgeCoin = document.getElementById("badgeCoin");
      const badgeMarket = document.getElementById("badgeMarket");
      const tabletBadge = document.getElementById("tabletBadge");

      if (badgeMsg) {
        if (pa.unreadMsg > 0) {
          badgeMsg.textContent = pa.unreadMsg > 9 ? "9+" : String(pa.unreadMsg);
          badgeMsg.classList.remove("hidden");
        } else {
          badgeMsg.classList.add("hidden");
        }
      }
      if (badgeSns) badgeSns.classList.toggle("hidden", !pa.unreadSns);
      if (badgeStock) badgeStock.classList.toggle("hidden", !pa.unreadStock);
      if (badgeCoin) badgeCoin.classList.toggle("hidden", !pa.unreadCoin);
      if (badgeMarket) badgeMarket.classList.toggle("hidden", !pa.unreadMarket);

      const hasTabletAlerts = pa.unreadStock || pa.unreadCoin || pa.unreadMarket;
      if (tabletBadge) tabletBadge.classList.toggle("hidden", !hasTabletAlerts);
      const hasAny = pa.unreadMsg > 0 || pa.unreadSns;
      if (outerBadge) {
        if (hasAny) {
          let label = pa.lastLabel;
          if (!label) {
            if (pa.unreadMsg > 0) label = `💬 새 문자 ${pa.unreadMsg}`;
            else if (pa.unreadSns) label = "📸 카페그램";
          }
          outerBadge.textContent = label;
          outerBadge.classList.remove("hidden");
        } else {
          outerBadge.classList.add("hidden");
          pa.lastLabel = "";
        }
      }
    }

    function pushPhoneNotification(appKey, shortLabel) {
      const pa = ensurePhoneAlerts();
      const phoneEl = document.getElementById("phoneModal");
      const isPhoneOpen = phoneEl && !phoneEl.classList.contains("hidden");

      if (isPhoneOpen && activePhoneApp === appKey) {
        if (appKey === "msg") {
          state.messages.forEach(m => { m.unread = false; });
        }
        syncPhoneBadges();
        return;
      }

      pa.lastTargetApp = appKey;
      pa.lastLabel = shortLabel;
      if (appKey === "msg") pa.unreadMsg = state.messages.filter(m => m && m.unread).length;
      if (appKey === "sns") pa.unreadSns = true;
      if (appKey === "stock") pa.unreadStock = true;
      if (appKey === "coin") pa.unreadCoin = true;
      if (appKey === "market") pa.unreadMarket = true;
      syncPhoneBadges();
    }

    window.clearPhoneAppAlert = (appKey) => {
      const pa = ensurePhoneAlerts();
      if (appKey === "msg") {
        state.messages.forEach(m => { m.unread = false; });
        pa.unreadMsg = 0;
      } else if (appKey === "sns") {
        pa.unreadSns = false;
      } else if (appKey === "stock") {
        pa.unreadStock = false;
      } else if (appKey === "coin") {
        pa.unreadCoin = false;
      } else if (appKey === "market") {
        pa.unreadMarket = false;
      }
      if (pa.lastTargetApp === appKey) {
        pa.lastLabel = "";
      }
      syncPhoneBadges();
    };

    window.openPhoneFromAlert = () => {
      const pa = ensurePhoneAlerts();
      const target = pa.lastLabel ? pa.lastTargetApp : activePhoneApp;
      openModal("phoneModal");
      if (target) {
        switchPhoneApp(target);
      }
    };

    window.pushPhoneNotification = pushPhoneNotification;
    window.syncPhoneBadges = syncPhoneBadges;

    function getCurrentLocation() {
      return METRO_LOCATIONS.find(l => l.id === state.hqLocationId) || METRO_LOCATIONS[0];
    }

    // 현재 플레이어가 창밖으로 보고 있는 매장 위치를 반환합니다.
    // 방문 중인 지점이 없거나 저장된 위치 ID가 유효하지 않으면 본점으로 돌아갑니다.
    function getViewingLocation() {
      const viewLocationId = state.activeViewLocationId || state.hqLocationId;
      return METRO_LOCATIONS.find(l => l.id === viewLocationId) || getCurrentLocation();
    }

    const economy = createEconomySystem({
      getState: () => state,
      getFurnitureCatalog: () => FURNITURE_CATALOG,
      getCurrentLocation,
      visitorPool: VISITOR_POOL,
      showToast,
      spawnFloatingText,
      updateHUD,
      renderPhoneApp,
      renderPosModal,
      getPendingRegularOffer: () => pendingRegularOffer,
      setPendingRegularOffer: (value) => { pendingRegularOffer = value; },
      addReputation,
      getMetroLocations: () => METRO_LOCATIONS,
      getNetWorth: () => calculateNetWorth()
    });

    function calculateMenuSalePrice(menu) { return economy.calculateMenuSalePrice(menu); }
    function tickAutoBrew() { return economy.tickAutoBrew(); }
    function processCustomerOrder(customer) { return economy.processCustomerOrder(customer); }

    function advanceDayAndWeather() {
      state.day += 1;
      if (typeof window.updateStartupSupportHud === "function") window.updateStartupSupportHud();
      if (typeof window.applyDailyRealismOperations === "function") window.applyDailyRealismOperations();
      if (window.isOfflineSettlement && window.offlineCashProtectionTriggered) return;
      if ((state.hqAdaptationDays || 0) > 0) {
        state.hqAdaptationDays = Math.max(0, state.hqAdaptationDays - 1);
        showToast(state.hqAdaptationDays > 0
          ? `🏗️ 신규 상권 적응기 ${state.hqAdaptationDays}일 남음 · 손님 유입 -20%`
          : "🏗️ 신규 상권 적응기가 끝났습니다. 손님 유입이 정상화됩니다.", "amber");
      }
      if (Number(state.regionAdaptDays) > 0) state.regionAdaptDays = Math.max(0, Number(state.regionAdaptDays) - 1);

      const currentRequest = state.activeRecipeRequest;
      if (currentRequest && currentRequest.status === "active" && state.day - currentRequest.createdDay >= 7) {
        currentRequest.status = "expired";
      }
      if ((!state.activeRecipeRequest || state.activeRecipeRequest.status !== "active") && state.day > 1 && state.day % 5 === 0) {
        const dessertRequests = {
          0: ["fresh_strawberry", "mascarpone_cheese", "cake_flour"],
          1: ["heavy_cream", "vanilla_bean_paste", "fresh_strawberry"],
          2: ["chestnut_paste", "almond_flour", "french_butter"],
          3: ["sweet_potato_puree", "valrhona_chocolate", "heavy_cream"]
        };
        const drinkRequests = {
          0: ["strawberry_base", "jeju_matcha", "whipping_cream"],
          1: ["mango_puree", "lemon_syrup", "sparkling_water"],
          2: ["cinnamon_powder", "red_bean", "hazelnut_syrup"],
          3: ["choco_sauce", "whipping_cream", "pistachio_paste"]
        };
        const category = state.day % 10 === 0 ? "dessert" : "drink";
        const pool = (category === "dessert" ? dessertRequests : drinkRequests)[state.seasonIdx] || [];
        const shuffled = pool.slice().sort(() => Math.random() - 0.5);
        const ingredients = shuffled.slice(0, 2);
        const names = ingredients.map(id => getIngredientById(id)?.name || id).join(" + ");
        state.activeRecipeRequest = {
          status: "active",
          category,
          ingredients,
          createdDay: state.day,
          rewardCash: 1200000,
          rewardRep: 8,
          rewardFollowers: 250
        };
        state.messages = Array.isArray(state.messages) ? state.messages : [];
        state.messages.unshift({
          id: `msg_recipe_request_${Date.now()}`,
          category: "notice",
          unread: true,
          sender: "맞춤 신메뉴 의뢰",
          time: `${state.day}일차`,
          text: `7일 안에 ${category === "dessert" ? "디저트" : "음료"} 신메뉴를 출시해 주세요. 필수 재료: ${names}. 달성 보상 1,200,000원 · 평판 +8 · 팔로워 +250`
        });
        pushPhoneNotification("msg", "💬 맞춤 신메뉴 의뢰");
        showToast(`📩 맞춤 신메뉴 의뢰 도착! 필수 조합: ${names}`, "amber");
      }
      let seasonChanged = false;

      if ((state.day - 1) % 16 === 0) {
        state.seasonIdx = (state.seasonIdx + 1) % 4;
        seasonChanged = true;
        const s = SEASONS[state.seasonIdx];
        showToast(`${s.icon} 계절이 '${s.name}'(으)로 바뀌었습니다! (16일 주기)`, "amber");
        addReputation(-1);
      }

      const prevWeather = state.weather || "clear";
      const r = Math.random();
      if (state.seasonIdx === 3) {
        const snowThresh = prevWeather === "snow" ? 0.34 : 0.20;
        const cloudThresh = snowThresh + (prevWeather === "cloudy" ? 0.34 : 0.24);
        if (r < snowThresh) state.weather = "snow";
        else if (r < cloudThresh) state.weather = "cloudy";
        else state.weather = "clear";
      } else if (state.seasonIdx === 1) {
        const rainThresh = prevWeather === "rain" ? 0.32 : 0.20;
        const cloudThresh = rainThresh + (prevWeather === "cloudy" ? 0.32 : 0.22);
        if (r < rainThresh) state.weather = "rain";
        else if (r < cloudThresh) state.weather = "cloudy";
        else state.weather = "clear";
      } else {
        const rainThresh = prevWeather === "rain" ? 0.26 : 0.15;
        const cloudThresh = rainThresh + (prevWeather === "cloudy" ? 0.34 : 0.24);
        if (r < rainThresh) state.weather = "rain";
        else if (r < cloudThresh) state.weather = "cloudy";
        else state.weather = "clear";
      }

      if (!window.isOfflineSettlement) SoundEngine.syncWeatherAudio();

      if (seasonChanged) {
        const loc = getCurrentLocation();
        const ownsHqBuilding = state.buildings.includes(state.hqLocationId);
        const baseRentCost = ownsHqBuilding ? 0 : loc.rent;
        const supportActive = (typeof window.isStartupSupportActive === "function" && window.isStartupSupportActive())
          || (state.startupSupportEligible === true && state.day === STARTUP_SUPPORT_DAYS + 1);
        const rentSupportDiscount = supportActive ? Math.round(baseRentCost * 0.70) : 0;
        const rentCost = baseRentCost - rentSupportDiscount;
        state.lastRentSupportDiscount = rentSupportDiscount;

        let rentalIncome = 0;
        let dividendIncome = 0;
        state.branches.forEach(bid => { rentalIncome += getBranchSeasonIncome(bid); });
        state.buildings.forEach(bldId => { rentalIncome += getBuildingSeasonIncome(bldId); });
        state.stocks.forEach(st => {
          dividendIncome += Math.round(st.price * st.owned * st.div);
        });
        const passiveIncome = rentalIncome + dividendIncome;

        // v10.5: 지점별 월세 · 지점 인건비 · 본사 물류비 · 총자산 누진세 (v10.4 이하 세이브도 다음 정산부터 동일 적용)
        const fixed = economy.calculateSeasonFixedCosts();
        const netMonthly = passiveIncome - rentCost - fixed.total;
        state.cash += netMonthly;
        if (typeof window.recordSeasonFinance === "function") {
          window.recordSeasonFinance("branchRent", -fixed.branchRent);
          window.recordSeasonFinance("branchLabor", -fixed.branchLabor);
          window.recordSeasonFinance("logistics", -fixed.logistics);
          window.recordSeasonFinance("wealthTax", -fixed.wealthTax);
          window.recordSeasonFinance("rentalIncome", rentalIncome);
          window.recordSeasonFinance("dividends", dividendIncome);
          window.recordSeasonFinance("rent", -rentCost);
        }
        state.messages.unshift({
          id: `msg_month_${state.day}_${Date.now()}`,
          category: "notice",
          unread: true,
          sender: "계절·월간 정산 알림",
          time: `${state.day}일차`,
          text: `본점 월세 -${rentCost.toLocaleString()}원${rentSupportDiscount ? ` (새싹 지원 ${rentSupportDiscount.toLocaleString()}원 감면)` : ""} / 지점 월세·인건비·물류비 -${(fixed.branchRent + fixed.branchLabor + fixed.logistics).toLocaleString()}원 / 자산세 -${fixed.wealthTax.toLocaleString()}원 / 지점·건물·배당 +${passiveIncome.toLocaleString()}원 (순변동 ${netMonthly >= 0 ? "+" : ""}${netMonthly.toLocaleString()}원)`
        });
        pushPhoneNotification("msg", "💬 월간·계절 정산 문자");
        showToast(`📅 16일 주기 월간·계절 정산 완료! 순변동 ${netMonthly >= 0 ? "+" : ""}${netMonthly.toLocaleString()}원`, "sky");
        if (window.isOfflineSettlement && state.cash < 0) {
          state.cash = 0;
          window.offlineCashProtectionTriggered = true;
          return;
        }
      }
      if (seasonChanged && typeof window.settleSeasonFinance === "function") {
        window.settleSeasonFinance();
      }
    }

    const OFFLINE_MIN_MS = 60 * 1000;
    const OFFLINE_REPORT_MIN_MS = 5 * 60 * 1000;
    const OFFLINE_MAX_MS = 8 * 60 * 60 * 1000;

    function renderOfflineReport(report) {
      const modal = document.getElementById("offlineReportModal");
      const summary = document.getElementById("offlineReportSummary");
      if (!modal || !summary) return;
      if (report.invalidClock) {
        summary.innerHTML = `<div class="rounded-xl bg-rose-950/60 p-4 text-center text-sm font-bold text-rose-200">기기 시간이 마지막 저장 시각보다 이전입니다. 시간 역행에 따른 오프라인 영업·정산은 무효 처리했습니다.</div>`;
        modal.classList.remove("hidden");
        return;
      }
      const hours = Math.floor(report.elapsedMs / 3600000);
      const minutes = Math.floor((report.elapsedMs % 3600000) / 60000);
      const duration = hours ? `${hours}시간 ${minutes}분` : `${minutes}분`;
      const deliveries = report.deliveries.length
        ? report.deliveries.map(item => `<div class="text-left text-xs text-stone-300">📦 ${escapeHtml(item)}</div>`).join("")
        : `<div class="text-xs text-stone-500">도착 완료된 식자재가 없습니다.</div>`;
      const expenseLabels = {
        costOfGoods: "식자재 원가",
        payroll: "직원 일당",
        rent: "본점 월세",
        subscriptionFees: "자동 보충 구독료",
        cardFees: "카드 수수료",
        vat: "부가세",
        incomeTax: "누진 소득세",
        insurance: "보험료",
        branchRent: "지점 월세",
        branchLabor: "지점 인건비",
        logistics: "본사 물류비",
        wealthTax: "자산세",
        spoilage: "식자재 폐기 손실",
        stockTaxes: "주식 매도 수수료·양도세"
      };
      const expenseDetails = Object.entries(report.expenseDetails || {})
        .filter(([, amount]) => amount > 0)
        .map(([key, amount]) => `<div class="flex justify-between pl-2 text-[10px]"><span class="text-stone-500">${expenseLabels[key] || key}</span><span class="text-stone-400">-${Math.round(amount).toLocaleString()}원</span></div>`)
        .join("");
      summary.innerHTML = `
        ${report.temporarilyClosed ? `<div class="rounded-xl border border-amber-500/50 bg-amber-950/50 p-3 text-center text-xs font-bold text-amber-100">자금 보호를 위해 일부 시간 동안 임시 휴업 처리되었으며, 기본 메뉴 판매 및 식자재 외상 발주로 즉시 재개할 수 있습니다</div>` : ""}
        <div class="rounded-xl bg-stone-950 p-3 text-center">
          <div class="text-xs text-stone-400">오프라인 경과 시간</div>
          <div class="mt-1 text-xl font-black text-sky-200">${duration}</div>
          ${report.capped ? `<div class="mt-1 text-[10px] text-amber-300">정산은 최대 ${Math.floor(report.processedMs / 3600000)}시간까지만 반영했습니다.</div>` : ""}
          <div class="mt-3 space-y-1 text-left text-xs">
            <div class="flex justify-between"><span class="text-stone-400">총매출</span><b class="text-emerald-200">${(report.sales || 0).toLocaleString()}원</b></div>
            <div class="flex justify-between"><span class="text-stone-400">총지출 (원가·급여·월세·세금 등)</span><b class="text-rose-200">${(report.expenses || 0).toLocaleString()}원</b></div>
            ${expenseDetails}
            ${report.otherIncome ? `<div class="mt-1 flex justify-between border-t border-stone-800 pt-1"><span class="text-stone-400">임대·배당 수입</span><b class="text-emerald-200">+${report.otherIncome.toLocaleString()}원</b></div>` : ""}
          </div>
          <div class="mt-2 border-t border-stone-800 pt-2 text-xs text-stone-400">최종 순손익 (임대·배당 및 정기 정산 포함)</div>
          <div class="mt-1 text-lg font-black ${report.net >= 0 ? "text-emerald-300" : "text-rose-300"}">${report.net >= 0 ? "+" : ""}${report.net.toLocaleString()}원</div>
        </div>
        <div class="space-y-1"><div class="text-[11px] font-black text-amber-200">도착 식자재</div>${deliveries}</div>`;
      modal.classList.remove("hidden");
    }

    window.closeOfflineReport = () => {
      const modal = document.getElementById("offlineReportModal");
      if (modal) modal.classList.add("hidden");
    };

    async function processOfflineProgress(now = Date.now()) {
      if (!state || !state.playerId) return null;
      const timestamp = Number(state.lastActiveAt);
      if (Number.isFinite(timestamp) && timestamp > 0 && now < timestamp) {
        const invalidReport = { elapsedMs: 0, processedMs: 0, capped: false, deliveries: [], sales: 0, expenses: 0, net: 0, invalidClock: true };
        renderOfflineReport(invalidReport);
        return invalidReport;
      }
      const elapsedRaw = Number.isFinite(timestamp) && timestamp > 0 ? now - timestamp : 0;
      state.lastActiveAt = now;
      if (elapsedRaw < OFFLINE_MIN_MS) {
        if (!window.isServerVersionNewer) {
          try { localStorage.setItem("metroCafeLocalSave", JSON.stringify(window.serializeCafeState())); } catch (e) { console.warn("Local timestamp save failed:", e); }
        }
        return null;
      }

      const elapsedMs = Math.min(elapsedRaw, OFFLINE_MAX_MS);
      const elapsedSeconds = Math.floor(elapsedMs / 1000);
      const deliveries = [];
      state.pendingDeliveries = Array.isArray(state.pendingDeliveries) ? state.pendingDeliveries : [];
      state.ingredientStock = state.ingredientStock && typeof state.ingredientStock === "object" ? state.ingredientStock : {};
      state.pendingDeliveries = state.pendingDeliveries.filter(delivery => {
        if (!delivery || typeof delivery !== "object") return false;
        const remaining = Number(delivery.remainingSec);
        delivery.remainingSec = (Number.isFinite(remaining) ? remaining : 0) - elapsedSeconds;
        if (delivery.remainingSec > 0) return true;
        (Array.isArray(delivery.items) ? delivery.items : []).forEach(item => {
          if (!item || typeof item !== "object" || typeof item.id !== "string") return;
          const rawUnits = Number(item.units);
          const units = Number.isFinite(rawUnits) ? Math.max(0, rawUnits) : 0;
          state.ingredientStock[item.id] = Math.round(((Number(state.ingredientStock[item.id]) || 0) + units) * 10) / 10;
          if (typeof window.addFreshnessStock === "function") window.addFreshnessStock(item.id, units);
          deliveries.push(`${item.name || item.id} +${units}잔`);
        });
        return false;
      });

      const employees = state.employees || {};
      const interior = (state.upgrades || []).find(upgrade => upgrade.id === "interior");
      const campaignBoost = typeof window.getActiveCampaignTrafficBoost === "function" ? window.getActiveCampaignTrafficBoost() : 0;
      let trafficBoost = 1 + (employees.marketing ? 0.08 : 0) + campaignBoost;
      if ((Number(state.hqAdaptationDays) || 0) > 0 || (Number(state.regionAdaptDays) || 0) > 0) trafficBoost *= 0.8;
      const baseDemand = 0.028 + (Number(state.reputation) || 0) * 0.001 + (Number(interior && interior.level) || 0) * 0.015;
      const diversityTraffic = typeof window.getMenuDiversityTrafficMultiplier === "function" ? window.getMenuDiversityTrafficMultiplier() : 1;
      const traffic = Math.min(0.26 + campaignBoost * 0.4, baseDemand * trafficBoost) * diversityTraffic;
      const staffEfficiency = employees.barista ? 1.3 : 1;
      const menus = (state.menus || []).filter(menu => menu && menu.unlocked);
      let offlineSales = 0;
      const speed = typeof gameSpeed === "number" && Number.isFinite(gameSpeed) ? Math.max(0.25, gameSpeed) : 1;
      const minutesPerSecond = 8 * speed;
      state.cash = Number.isFinite(Number(state.cash)) ? Number(state.cash) : 0;
      let remainingSeconds = elapsedSeconds;
      let processedSeconds = 0;
      let temporarilyClosed = state.cash < 0;
      if (temporarilyClosed) remainingSeconds = 0;
      let fractionalOrders = 0;
      let accounting = { expenses: 0, otherIncome: 0, expenseDetails: {} };
      if (typeof window.beginOfflineExpenseCapture === "function") window.beginOfflineExpenseCapture();
      window.isOfflineSettlement = true;
      window.offlineCashProtectionTriggered = false;
      try {
        while (remainingSeconds > 0) {
          const currentMinute = Number(state.minuteOfDay);
          state.minuteOfDay = Number.isFinite(currentMinute) && currentMinute >= 0 && currentMinute < 1440 ? currentMinute : 480;
          const secondsToClose = Math.max(0.001, (1440 - state.minuteOfDay) / minutesPerSecond);
          const segmentSeconds = Math.min(remainingSeconds, secondsToClose);
          const orderCount = segmentSeconds * traffic * staffEfficiency + fractionalOrders;
          const wholeOrders = Math.floor(orderCount);
          fractionalOrders = orderCount - wholeOrders;
          if (wholeOrders > 0 && menus.length && typeof window.simulateOfflineOrders === "function") {
            offlineSales += window.simulateOfflineOrders(wholeOrders, menus);
          }
          state.minuteOfDay += segmentSeconds * minutesPerSecond;
          remainingSeconds = Math.max(0, remainingSeconds - segmentSeconds);
          processedSeconds += segmentSeconds;
          if (state.minuteOfDay >= 1440 - 1e-7) {
            state.minuteOfDay = 0;
            advanceDayAndWeather();
          }
          if (window.offlineCashProtectionTriggered) {
            temporarilyClosed = true;
            remainingSeconds = 0;
            break;
          }
          if (state.cash < 0) {
            state.cash = 0;
            temporarilyClosed = true;
            remainingSeconds = 0;
          }
        }
        if (typeof window.simulateOfflineDeliveries === "function") {
          offlineSales += window.simulateOfflineDeliveries(processedSeconds);
        }
      } finally {
        window.isOfflineSettlement = false;
        window.offlineCashProtectionTriggered = false;
        if (typeof window.endOfflineExpenseCapture === "function") accounting = window.endOfflineExpenseCapture();
      }

      const expenses = accounting.expenses;
      const report = {
        elapsedMs: elapsedRaw,
        processedMs: Math.round(processedSeconds * 1000),
        capped: elapsedRaw > OFFLINE_MAX_MS,
        temporarilyClosed,
        deliveries,
        sales: Math.round(offlineSales),
        expenses,
        otherIncome: accounting.otherIncome,
        expenseDetails: accounting.expenseDetails,
        net: Math.round(offlineSales + accounting.otherIncome - expenses)
      };
      if (elapsedRaw >= OFFLINE_REPORT_MIN_MS) {
        await saveCloudProgress(false);
        renderOfflineReport(report);
      } else {
        await saveCloudProgress(false);
      }
      updateHUD();
      return report;
    }
    window.processOfflineProgress = processOfflineProgress;

    function formatAmPmTime(minuteOfDay) {
      const totalMins = ((Math.floor(Number(minuteOfDay) || 0) % 1440) + 1440) % 1440;
      const h24 = Math.floor(totalMins / 60);
      const m = String(totalMins % 60).padStart(2, "0");
      const period = h24 < 12 ? "AM" : "PM";
      const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
      return `${period} ${String(h12).padStart(2, "0")}:${m}`;
    }

    function getWeatherLabel() {
      if (state.weather === "clear") return "☀️ 맑음";
      if (state.weather === "cloudy") return "⛅ 구름조금";
      if (state.weather === "rain") return "🌧️ 비 내림";
      return "❄️ 눈 내림";
    }

    window.toggleGameSpeed = () => {
      gameSpeed = gameSpeed === 1 ? 2 : 1;
      const btn = document.getElementById("speedToggleBtn");
      const icon = document.getElementById("speedIcon");
      const label = document.getElementById("speedLabel");
      if (btn && icon && label) {
        if (gameSpeed === 2) {
          btn.className = "bg-amber-500/25 hover:bg-amber-500/35 border border-amber-400/70 text-amber-200 px-2.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1 shadow transition";
          icon.textContent = "⏩";
          label.textContent = "2x";
        } else {
          btn.className = "bg-stone-800/85 hover:bg-stone-700 border border-stone-600/50 text-stone-200 px-2.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1 transition";
          icon.textContent = "▶️";
          label.textContent = "1x";
        }
      }
      showToast(gameSpeed === 2 ? "⏩ 2배속 모드 활성화! 시간과 손님이 빠르게 움직입니다." : "▶️ 기본 1배속 모드로 전환되었습니다.", gameSpeed === 2 ? "amber" : "sky");
    };

    function updateHUD() {
      const loc = getCurrentLocation();
      const season = SEASONS[state.seasonIdx];
      const amPmTime = formatAmPmTime(state.minuteOfDay);

      const viewLoc = getViewingLocation();
      const isBranchView = viewLoc.id !== loc.id;
      document.getElementById("hudCafeName").textContent = state.cafeName || "내 카페";
      document.getElementById("hudLocationBadge").textContent = isBranchView
        ? `🏪 ${viewLoc.region} ${viewLoc.name} (지점 창밖)`
        : `👑 ${loc.region} ${loc.name}`;
      document.getElementById("hudSeasonWeather").innerHTML = `
        <span id="hudDateDisplay" class="shrink-0">${season.icon} ${season.name} · ${state.day}일차</span>
        <span id="hudWeatherDisplay" class="hud-mobile-weather">${getWeatherLabel()}</span>
        <span id="hudTimeDisplay" class="font-bold text-amber-200 shrink-0">${amPmTime}</span>
      `;
      if (typeof window.updateStartupSupportHud === "function") window.updateStartupSupportHud();
      if (typeof window.renderHandsOnTutorial === "function") window.renderHandsOnTutorial();
      if (typeof window.updateSnsSentimentHud === "function") window.updateSnsSentimentHud();
      document.getElementById("scenicBadgeText").textContent = `${season.icon} ${season.name} · ${getWeatherLabel()} (${amPmTime}) · 돌아가기`;
      document.getElementById("phoneClock").textContent = amPmTime;

      document.getElementById("hudCash").textContent = `${state.cash.toLocaleString()}원`;
      const repGrade = getReputationGrade(state.reputation);
      const repEl = document.getElementById("hudReputation");
      repEl.textContent = `★ ${state.reputation.toLocaleString()} (${repGrade})`;
      repEl.title = state.reputation >= MAX_REPUTATION
        ? "최고 평판 ★1,000 달성!"
        : `상한 ★1,000 · 현재 구간 효율 ${Math.round(getReputationGainMultiplier(state.reputation) * 100)}%`;
      const totalUnits = Number(economy.getTotalIngredientUnits().toFixed(1));
      const maxCap = economy.getMaxIngredientCapacity();
      const dlvCount = (state.pendingDeliveries || []).length;
      document.getElementById("hudStock").textContent = dlvCount > 0
        ? `창고 ${totalUnits}/${maxCap}단위 (🚚${dlvCount})`
        : `창고 ${totalUnits}/${maxCap}단위 · 원두∞`;
      const hiredCount = state.employees ? Object.values(state.employees).filter(Boolean).length : 0;
      document.getElementById("hudRegulars").textContent = `${hiredCount}명 · ${1 + state.branches.length}개점`;
      if (typeof window.updateDeliveryBadge === "function") window.updateDeliveryBadge();
      if (typeof window.updateCafeRoomControls === "function") window.updateCafeRoomControls();
      if (typeof window.updatePropertyAccess === "function") window.updatePropertyAccess();

      document.getElementById("radioSeasonText").textContent = `${season.icon} ${season.name} (16일마다 계절 순환)`;
      document.getElementById("radioWeatherText").textContent = `${getWeatherLabel()}`;
      SoundEngine.syncAuto();
      syncPhoneBadges();
      if (typeof window.updateToastHistoryBadge === "function") window.updateToastHistoryBadge();
      if (typeof window.renderGuideQuestBanner === "function") window.renderGuideQuestBanner();
      if (typeof window.syncPatchNotesBadge === "function") window.syncPatchNotesBadge();
    }

