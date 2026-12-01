// 알림 효과 · 자동 저장 · 게임 루프 · HTML onclick 호환
    function showToast(msg, tone = "amber") {
      if (window.isOfflineSettlement) return;
      if (typeof window.enqueueCompactToast === "function") {
        window.enqueueCompactToast(msg, tone);
        return;
      }
      const container = document.getElementById("toastContainer");
      const el = document.createElement("div");
      const colors = {
        amber: "bg-stone-900/95 border-amber-500/60 text-amber-100",
        emerald: "bg-stone-900/95 border-emerald-500/60 text-emerald-200",
        sky: "bg-stone-900/95 border-sky-500/60 text-sky-200",
        rose: "bg-stone-900/95 border-rose-500/60 text-rose-200",
        purple: "bg-stone-900/95 border-purple-500/60 text-purple-200"
      };
      el.className = `${colors[tone] || colors.amber} border backdrop-blur-md px-4 py-2.5 rounded-2xl text-xs font-bold shadow-xl text-center transition-all`;
      el.textContent = msg;
      container.appendChild(el);
      setTimeout(() => {
        el.style.opacity = "0";
        setTimeout(() => el.remove(), 350);
      }, 3000);
    }

    function spawnFloatingText(text, x, y, color) {
      const canvas = document.getElementById("cafeSceneCanvas");
      const bounds = canvas ? canvas.getBoundingClientRect() : { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
      const maxLeft = Math.max(bounds.left + 8, bounds.right - 120);
      const left = Math.min(maxLeft, Math.max(bounds.left + 8, x - 35));
      const top = Math.min(bounds.bottom - 42, Math.max(bounds.top + 44, y));
      const el = document.createElement("div");
      el.className = "floating-coin text-xs sm:text-sm";
      el.style.left = `${left}px`;
      el.style.top = `${top}px`;
      el.style.color = color;
      el.textContent = text;
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 1100);
    }

    // 주소 접속 시 자동 로그인을 건너뛰고 항상 로그인/개업 화면부터 시작하도록 설정
    (function initAlwaysLoginScreen() {
      try {
        localStorage.removeItem("metroCafeSession");
      } catch (e) {
        console.warn("Session clear warning:", e);
      }
      const onboardEl = document.getElementById("onboardingModal");
      if (onboardEl) {
        onboardEl.classList.remove("hidden");
      }
      if (typeof switchOnboardTab === "function") {
        switchOnboardTab("load");
      }
    })();

    let secondCounter = 0;
    let simAccumulator = 0;

    function runOneSimStep() {
      secondCounter++;

      if ((state.snsViralBoostTicks || 0) > 0) {
        state.snsViralBoostTicks = Math.max(0, state.snsViralBoostTicks - 1);
      }

      if ((state.pendingDeliveries || []).length > 0) {
        const arrived = economy.tickDeliveries();
        if (activePhoneApp === "market" && !document.getElementById("phoneModal").classList.contains("hidden")) {
          renderPhoneApp();
        }
        if (arrived && activePosTab === "menu" && !document.getElementById("posModal").classList.contains("hidden")) {
          refreshPosInventoryDisplay();
        }
      }

      const interiorLv = state.upgrades.find(u => u.id === "interior")?.level || 0;
      if (secondCounter % 8 === 0) {
        const employees = state.employees || {};
        const cleaning = (employees.barista ? 0.6 : 0) + (employees.branch_manager ? 0.6 : 0) + (employees.marketing ? 0.2 : 0);
        state.cleanliness = Math.max(0, Math.min(100, (Number(state.cleanliness) || 0) - 0.5 + cleaning));
        if (state.cleanliness < 25 && secondCounter % 120 === 0) {
          addReputation(-1);
          showToast("🧹 매장 청결도가 낮아 손님 평가가 하락했습니다. 직원을 고용해 청결을 관리하세요.", "rose");
        }
      }
      let trafficBoost = 1.0;
      const entranceDecor = state.roomDecor?.left || [];
      const eventDecor = state.roomDecor?.right || [];
      if (entranceDecor.includes("room_left_menu_board")) trafficBoost += 0.08;
      if (["rain", "snow"].includes(state.weather) && eventDecor.includes("room_right_display")) trafficBoost += 0.08;
      if ((state.snsViralBoostTicks || 0) > 0) trafficBoost += 0.25;
      if (state.employees && state.employees.marketing) trafficBoost += 0.08;
      if (typeof window.getActiveCampaignTrafficBoost === "function") trafficBoost += window.getActiveCampaignTrafficBoost();
      if ((state.hqAdaptationDays || 0) > 0 || (Number(state.regionAdaptDays) || 0) > 0) trafficBoost *= 0.8;

      const campaignCapBonus = typeof window.getActiveCampaignTrafficBoost === "function" ? window.getActiveCampaignTrafficBoost() * 0.4 : 0;
      const diversityTraffic = typeof window.getMenuDiversityTrafficMultiplier === "function" ? window.getMenuDiversityTrafficMultiplier() : 1;
      const snsTrafficPenalty = typeof window.getSnsTrafficPenaltyMultiplier === "function" ? window.getSnsTrafficPenaltyMultiplier() : 1;
      const spawnChance = Math.min(0.26 + campaignCapBonus, (0.028 + state.reputation * 0.001 + interiorLv * 0.015) * trafficBoost) * diversityTraffic * snsTrafficPenalty;
      if (Math.random() < spawnChance) {
        const seatCount = typeof getActiveSeatSlots === "function" ? getActiveSeatSlots().length : 6;
        const fullCapacity = activeCustomers.length >= Math.min(6, seatCount);
        const takeoutMultiplier = typeof window.getSnsTakeoutDemandMultiplier === "function" ? window.getSnsTakeoutDemandMultiplier() : 1;
        const takeoutSold = Math.random() < 0.18 * takeoutMultiplier
          && typeof economy.processTakeoutOrder === "function"
          && economy.processTakeoutOrder();
        if (takeoutSold && typeof window.spawnTakeoutCustomer === "function") window.spawnTakeoutCustomer();
        if (!takeoutSold && !fullCapacity) {
          spawnCustomer();
        } else if (!takeoutSold) {
          const minute = Number(state.minuteOfDay) || 0;
          const peakTime = (minute >= 660 && minute <= 840) || (minute >= 1020 && minute <= 1200);
          const kitchenLevel = (state.upgrades || []).find(upgrade => upgrade.id === "kitchen_pro");
          const slowService = !(state.employees && state.employees.barista) && !(kitchenLevel && kitchenLevel.level >= 2);
          const waitingComfort = eventDecor.includes("room_right_waiting_bench") ? 0.12 : 0;
          if (peakTime && slowService && Math.random() < 0.35 - waitingComfort) {
            addReputation(-0.15);
            if (secondCounter % 75 === 0) {
              showToast("🚶 피크타임 대기 손님이 길어진 대기 시간에 이탈했습니다. 바리스타·주방 설비를 보강하세요.", "rose");
            }
          }
        }
      }

      if (secondCounter % 3 === 0) {
        tickAutoBrew();
      }
      if (typeof window.tickAutoSubscriptions === "function") window.tickAutoSubscriptions();
      if (typeof window.tickDeliverySystem === "function") window.tickDeliverySystem();
      if (typeof runEmployeeAutomation === "function") runEmployeeAutomation();

      // 손님 자발적 카페그램 후기 생성 (가끔씩 피드가 살아 숨쉬듯 갱신)
      if (secondCounter % 38 === 0 && state.reputation >= 12) {
        const loc = getCurrentLocation();
        const unlocked = state.menus.filter(m => m.unlocked);
        const m = unlocked[Math.floor(Math.random() * unlocked.length)] || state.menus[0];
        const handles = ["@seoul_cafe_log", "@incheon_foodie", "@gg_coffee_trip", "@latte_art_kr", "@weekend_brunch"];
        const reviews = [
          `${loc.name}에서 제일 아늑한 카페 발견! '${m.name}' 밸런스가 진짜 좋네요 ☕`,
          `통유리 창밖 보면서 멍때리기 최고인 ${state.cafeName}… 재방문 의사 200% ✨`,
          `사장님이 원두 관리에 진심이신 듯! ${m.name} 향이 너무 깊어요 👍`
        ];
        state.snsPosts.unshift({
          user: handles[Math.floor(Math.random() * handles.length)],
          badge: "손님 방문후기",
          mood: `☕ ${m.name} 인증샷`,
          photoTheme: "coffee",
          timeLabel: "방금 전",
          tag: `#${loc.name.replace(/\s/g, "")}맛집 #${state.cafeName.replace(/\s/g, "")}`,
          text: reviews[Math.floor(Math.random() * reviews.length)],
          likes: Math.floor(Math.random() * 28) + 8,
          comments: [],
          liked: false,
          replied: false
        });
        if (state.snsPosts.length > 15) state.snsPosts.pop();
        state.snsFollowers = (state.snsFollowers || 128) + Math.floor(Math.random() * 8) + 3;
        if (activePhoneApp === "sns" && !document.getElementById("phoneModal").classList.contains("hidden")) {
          renderPhoneApp();
        }
      }

      marketTick();

      // 주기적으로 문자 이벤트 수신 (개업 첫 문자는 빠르게, 이후 수신 간격은 완화)
      if ((secondCounter === 16 || (secondCounter > 20 && secondCounter % 105 === 0)) && typeof triggerRandomSmsEvent === "function") {
        triggerRandomSmsEvent();
      }

      // 단체 납품 의뢰 기한 초과 체크
      if (state.activeCateringOrder && state.activeCateringOrder.status === "accepted" && state.day > state.activeCateringOrder.dueDay) {
        const expired = state.activeCateringOrder;
        const msgObj = (state.messages || []).find(m => m.id === expired.msgId);
        if (msgObj) {
          msgObj.resolved = true;
          msgObj.resultText = "⏰ 납품 기한 초과로 의뢰 취소됨 (평판 -2)";
        }
        addReputation(-2);
        showToast(`⏰ 단체 납품 의뢰('${expired.menuName}') 기한이 지나 취소되었습니다. (평판 -2)`, "rose");
        state.activeCateringOrder = null;
      }

      if (secondCounter % 25 === 0) {
        saveCloudProgress(false);
      }

      updateHUD();
    }

    let lastFrameTime = performance.now();
    function mainLoop(now) {
      const dt = Math.min(0.1, (now - lastFrameTime) / 1000);
      lastFrameTime = now;

      try {
        if (state.playerId && !window.isForcedVersionPause) {
          const spd = typeof gameSpeed === "number" ? gameSpeed : 1;
          const minuteOfDay = Number(state.minuteOfDay);
          state.minuteOfDay = Number.isFinite(minuteOfDay) ? minuteOfDay : 480;
          state.minuteOfDay += 8 * dt * spd;
          while (state.minuteOfDay >= 1440) {
            state.minuteOfDay -= 1440;
            advanceDayAndWeather();
          }

          simAccumulator += dt * spd;
          while (simAccumulator >= 1.0) {
            simAccumulator -= 1.0;
            runOneSimStep();
          }
        }
        if (!window.isForcedVersionPause) updateCustomers(dt);
        try {
          cafeRenderer.draw(now);
        } catch (error) {
          console.error(error);
        }
        if (typeof window.cleanupSnsComplaints === "function") window.cleanupSnsComplaints();
      } catch (error) {
        console.error(error);
      } finally {
        requestAnimationFrame(mainLoop);
      }
    }
    requestAnimationFrame(mainLoop);


// Preserve compatibility with the existing HTML onclick="..." handlers.
Object.assign(window, {
  updateAudioUI,
  spawnCustomer,
  updateCustomers,
  getCurrentLocation,
  calculateMenuSalePrice,
  tickAutoBrew,
  processCustomerOrder,
  advanceDayAndWeather,
  getWeatherLabel,
  updateHUD,
  renderPosModal,
  renderPhoneApp,
  marketTick,
  renderMarketApp,
  applyMapTransform,
  renderMetroPins,
  updateSelectedLocationPanel,
  calculateNetWorth,
  renderLedgerModal,
  saveCloudProgress,
  loadRankings,
  showToast,
  spawnFloatingText,
  mainLoop
});
