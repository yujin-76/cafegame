// 전국 상권 지도 · 본점 · 지점 · 건물
// ==================== 전국 지도 핀치 줌 & 드래그 ====================
    const MAP_BASE_W = 1200;
    const MAP_BASE_H = 900;
    let activeMapRegionFilter = "all";

    const mapState = {
      x: -140,
      y: -120,
      scale: 0.78,
      isDragging: false,
      startX: 0,
      startY: 0,
      lastPinchDist: 0
    };

    let pendingMapAction = null;

    function showMapActionConfirm({ icon, title, summary, confirmLabel, onConfirm, canConfirm = true }) {
      const modal = document.getElementById("mapActionConfirmModal");
      const confirmButton = document.getElementById("mapActionConfirmButton");
      if (!modal || !confirmButton) {
        showToast("확인 창을 열 수 없어 작업을 진행하지 않았습니다.", "rose");
        return;
      }
      pendingMapAction = canConfirm && typeof onConfirm === "function" ? onConfirm : null;
      document.getElementById("mapActionConfirmIcon").textContent = icon || "🗺️";
      document.getElementById("mapActionConfirmTitle").textContent = title || "상권 작업 확인";
      document.getElementById("mapActionConfirmSummary").innerHTML = summary || "";
      confirmButton.textContent = confirmLabel || "확정";
      confirmButton.disabled = !canConfirm;
      modal.classList.remove("hidden");
    }

    window.confirmMapAction = () => {
      const action = pendingMapAction;
      pendingMapAction = null;
      document.getElementById("mapActionConfirmModal")?.classList.add("hidden");
      if (action) action();
    };

    window.cancelMapAction = () => {
      pendingMapAction = null;
      document.getElementById("mapActionConfirmModal")?.classList.add("hidden");
    };

    function getMinMapScale() {
      const vp = document.getElementById("metroMapViewport");
      const vw = (vp && vp.clientWidth) || window.innerWidth || 800;
      const vh = (vp && vp.clientHeight) || (window.innerHeight * 0.62) || 500;
      // 화면의 약 72% 이상을 채우도록 최소 축소 배율 제한 (너무 작게 축소되는 현상 방지)
      const fitScale = Math.max((vw * 0.72) / MAP_BASE_W, (vh * 0.72) / MAP_BASE_H);
      const floorScale = vw < 640 ? 0.58 : 0.72;
      return Math.min(1.4, Math.max(floorScale, Number(fitScale.toFixed(2))));
    }

    function getMaxMapScale() {
      return 2.0;
    }

    function clampMapPosition(scale) {
      const vp = document.getElementById("metroMapViewport");
      const vw = (vp && vp.clientWidth) || window.innerWidth || 800;
      const vh = (vp && vp.clientHeight) || (window.innerHeight * 0.62) || 500;
      const scaledW = MAP_BASE_W * scale;
      const scaledH = MAP_BASE_H * scale;
      const padX = Math.min(140, vw * 0.25);
      const padY = Math.min(110, vh * 0.22);

      if (scaledW <= vw) {
        mapState.x = (vw - scaledW) / 2;
      } else {
        const minX = vw - scaledW - padX;
        const maxX = padX;
        mapState.x = Math.min(maxX, Math.max(minX, mapState.x));
      }

      if (scaledH <= vh) {
        mapState.y = (vh - scaledH) / 2;
      } else {
        const minY = vh - scaledH - padY;
        const maxY = padY;
        mapState.y = Math.min(maxY, Math.max(minY, mapState.y));
      }
    }

    function snapPx(val) {
      return Math.round(val * 2) / 2;
    }

    function applyMapTransform() {
      const minScale = getMinMapScale();
      const maxScale = getMaxMapScale();
      mapState.scale = Math.min(maxScale, Math.max(minScale, mapState.scale));
      clampMapPosition(mapState.scale);

      const el = document.getElementById("metroMapTransform");
      if (!el) return;

      // 확대 시 글씨가 덜 뭉개지도록 핀 스케일은 과도하게 키우거나 줄이지 않고 깔끔한 범위 유지
      const pinScale = Math.max(0.78, Math.min(1.08, 1 / Math.pow(mapState.scale, 0.35)));
      const sx = snapPx(mapState.x);
      const sy = snapPx(mapState.y);
      const sc = Number(mapState.scale.toFixed(3));
      el.style.transform = `translate3d(${sx}px, ${sy}px, 0) scale(${sc})`;

      document.querySelectorAll(".metro-pin-btn").forEach(btn => {
        const isSel = btn.dataset.selected === "1";
        const pScale = Number((pinScale * (isSel ? 1.08 : 1)).toFixed(3));
        btn.style.transform = `translate(-50%, -50%) scale(${pScale})`;
      });
    }

    window.zoomMapBy = (delta) => {
      const vp = document.getElementById("metroMapViewport");
      const cx = (vp && vp.clientWidth ? vp.clientWidth : window.innerWidth) / 2;
      const cy = (vp && vp.clientHeight ? vp.clientHeight : window.innerHeight * 0.65) / 2;
      const minScale = getMinMapScale();
      const maxScale = getMaxMapScale();
      const prevScale = mapState.scale;
      const nextScale = Math.min(maxScale, Math.max(minScale, prevScale + delta));
      if (Math.abs(nextScale - prevScale) < 0.0001) return;

      mapState.x = cx - ((cx - mapState.x) / prevScale) * nextScale;
      mapState.y = cy - ((cy - mapState.y) / prevScale) * nextScale;
      mapState.scale = nextScale;
      applyMapTransform();
    };

    window.focusMapRegion = (region) => {
      const vp = document.getElementById("metroMapViewport");
      const vw = (vp && vp.clientWidth) || window.innerWidth;
      const vh = (vp && vp.clientHeight) || window.innerHeight * 0.65;
      const minScale = getMinMapScale();

      const presets = {
        all: { tx: 625, ty: 480, s: Math.max(minScale, vw < 640 ? 0.62 : 0.8) },
        seoul: { tx: 550, ty: 385, s: vw < 640 ? 1.15 : 1.38 },
        incheon: { tx: 270, ty: 420, s: vw < 640 ? 1.0 : 1.25 },
        gyeonggi_south: { tx: 580, ty: 575, s: vw < 640 ? 0.95 : 1.2 },
        gyeonggi_north: { tx: 560, ty: 290, s: vw < 640 ? 0.95 : 1.2 },
        capital: { tx: 520, ty: 430, s: vw < 640 ? 0.72 : 0.92 },
        chungcheong_gangwon: { tx: 790, ty: 480, s: vw < 640 ? 0.82 : 1.05 },
        yeongnam_honam_jeju: { tx: 690, ty: 740, s: vw < 640 ? 0.72 : 0.92 }
      };
      activeMapRegionFilter = region === "seoul" ? "seoul"
        : ["incheon", "gyeonggi_south", "gyeonggi_north", "capital"].includes(region) ? "capital"
          : ["chungcheong_gangwon", "yeongnam_honam_jeju"].includes(region) ? region : "all";
      const p = presets[region] || presets.all;
      mapState.scale = Math.max(minScale, p.s);
      mapState.x = vw / 2 - p.tx * mapState.scale;
      mapState.y = vh / 2 - p.ty * mapState.scale;
      applyMapTransform();
      renderMetroPins();
    };

    function getMapLocationGroup(loc) {
      if (loc.mapGroup) return loc.mapGroup;
      if (loc.region === "서울") return "seoul";
      if (loc.region === "경기" || loc.region === "인천") return "capital";
      return "yeongnam_honam_jeju";
    }

    (function initMapGestures() {
      const vp = document.getElementById("metroMapViewport");

      vp.addEventListener("mousedown", e => {
        if (e.target.closest("button")) return;
        mapState.isDragging = true;
        mapState.startX = e.clientX - mapState.x;
        mapState.startY = e.clientY - mapState.y;
      });
      window.addEventListener("mousemove", e => {
        if (!mapState.isDragging) return;
        mapState.x = e.clientX - mapState.startX;
        mapState.y = e.clientY - mapState.startY;
        applyMapTransform();
      });
      window.addEventListener("mouseup", () => { mapState.isDragging = false; });

      vp.addEventListener("wheel", e => {
        e.preventDefault();
        zoomMapBy(e.deltaY < 0 ? 0.14 : -0.14);
      }, { passive: false });

      vp.addEventListener("touchstart", e => {
        if (e.touches.length === 1) {
          mapState.isDragging = true;
          mapState.startX = e.touches[0].clientX - mapState.x;
          mapState.startY = e.touches[0].clientY - mapState.y;
        } else if (e.touches.length === 2) {
          mapState.isDragging = false;
          mapState.lastPinchDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
        }
      }, { passive: true });

      vp.addEventListener("touchmove", e => {
        e.preventDefault();
        if (e.touches.length === 1 && mapState.isDragging) {
          mapState.x = e.touches[0].clientX - mapState.startX;
          mapState.y = e.touches[0].clientY - mapState.startY;
          applyMapTransform();
        } else if (e.touches.length === 2) {
          const dist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          if (mapState.lastPinchDist > 0) {
            const diff = (dist - mapState.lastPinchDist) * 0.004;
            zoomMapBy(diff);
          }
          mapState.lastPinchDist = dist;
        }
      }, { passive: false });

      vp.addEventListener("touchend", () => {
        mapState.isDragging = false;
        mapState.lastPinchDist = 0;
      });

      window.addEventListener("resize", () => {
        applyMapTransform();
      });
    })();

    function renderMetroPins() {
      const layer = document.getElementById("metroPinsLayer");
      layer.innerHTML = METRO_LOCATIONS.map(loc => {
        const group = getMapLocationGroup(loc);
        const visible = activeMapRegionFilter === "all" || group === activeMapRegionFilter;
        const isHq = state.hqLocationId === loc.id;
        const isBranch = state.branches.includes(loc.id);
        const isBld = state.buildings.includes(loc.id);
        const isSel = selectedMapLocId === loc.id;
        const isRecStart = isInitialLocationSelection && RECOMMENDED_START_IDS.includes(loc.id);

        let badgeBg = "bg-stone-900/95 border-stone-500 text-stone-100";
        let icon = "📍";
        if (isRecStart) {
          badgeBg = "bg-amber-950/95 border-amber-400 text-amber-200 font-extrabold pin-recommend-glow";
          icon = "✨";
        } else if (!isInitialLocationSelection && isHq) {
          badgeBg = "bg-amber-500 border-white text-stone-950 font-black";
          icon = "👑";
        } else if (!isInitialLocationSelection && isBld) {
          badgeBg = "bg-purple-600 border-purple-200 text-white";
          icon = "🏢";
        } else if (!isInitialLocationSelection && isBranch) {
          badgeBg = "bg-emerald-600 border-emerald-200 text-white";
          icon = "🏪";
        }

        return `
          <button onclick="selectMapLocation('${loc.id}')"
            data-selected="${isSel ? "1" : "0"}"
            style="left:${loc.x}px; top:${loc.y}px; display:${visible ? "block" : "none"};"
            class="metro-pin-btn absolute px-1.5 py-0.5 rounded-full border shadow-md text-[10px] leading-none whitespace-nowrap transition-colors ${badgeBg} ${isSel ? "ring-2 ring-white z-30" : isRecStart ? "z-20" : "z-10"}">
            ${icon} ${loc.name}${isBranch ? ` Lv${Number(state.branchLevels && state.branchLevels[loc.id]) || 1}` : ""} <span class="opacity-80 text-[9px]">${loc.mult}x</span>
          </button>
        `;
      }).join("");
      applyMapTransform();
    }

    window.selectMapLocation = (locId) => {
      selectedMapLocId = locId;
      renderMetroPins();
      updateSelectedLocationPanel();
      if ((state.buildings || []).includes(locId) && typeof window.openBuildingManagementPanel === "function") {
        window.openBuildingManagementPanel(locId);
      }
    };

    function updateSelectedLocationPanel() {
      const loc = METRO_LOCATIONS.find(l => l.id === selectedMapLocId) || METRO_LOCATIONS[0];
      const isHq = state.hqLocationId === loc.id;
      const isBranch = state.branches.includes(loc.id);
      const isBld = state.buildings.includes(loc.id);
      const isRecStart = isInitialLocationSelection && RECOMMENDED_START_IDS.includes(loc.id);

      document.getElementById("selLocRegion").textContent = loc.region;
      document.getElementById("selLocName").textContent = loc.name;
      document.getElementById("selLocOwned").textContent = isInitialLocationSelection
        ? (isRecStart ? "✨ 추천 초기 상권" : getOpeningDeposit(loc) <= 8000000 ? "✅ 개업 가능 상권" : "🔒 초기 자본 초과")
        : (isHq ? "👑 본점 운영중" : isBld ? "🏢 건물주 소유" : isBranch ? "🏪 직영점 운영" : "미진출 상권");
      document.getElementById("selLocStats").textContent = isInitialLocationSelection
        ? `매출배율 ${loc.mult}배 · 개업 보증금 ${formatWonShort(getOpeningDeposit(loc))} · 월세 ${formatWonShort(loc.rent)} (16일 정산)`
        : `매출배율 ${loc.mult}배 · 이사 보증금 ${formatWonShort(loc.deposit)} · 월세 ${formatWonShort(loc.rent)} · 지점개설 ${formatWonShort(getBranchOpenPrice(loc))} · 건물매입 ${formatWonShort(getBuildingBuyPrice(loc))}`;

      const actBox = document.getElementById("selLocActions");
      if (isInitialLocationSelection) {
        const openingDeposit = getOpeningDeposit(loc);
        const canAfford = openingDeposit <= 8000000;
        const remainCash = 8000000 - openingDeposit;
        actBox.innerHTML = canAfford
          ? `<button onclick="confirmInitialLocation('${loc.id}')" class="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-stone-950 text-xs sm:text-sm font-black shadow-lg">
              ✨ 이 상권에서 카페 개업하기 (보증금 ${(openingDeposit/10000).toLocaleString()}만 · 잔여 ${(remainCash/10000).toLocaleString()}만)
             </button>`
          : `<span class="px-3 py-2 rounded-xl bg-stone-800 text-rose-400 text-xs font-bold">
              보증금 부족 (초기 자본 800만 원 이하 상권을 선택하세요)
             </span>`;
        return;
      }

      const currentViewId = state.activeViewLocationId || state.hqLocationId;
      let btns = "";
      if (isBld) {
        btns += `<button type="button" onclick="openBuildingManagementPanel('${loc.id}')" class="w-full rounded-xl border border-purple-400/50 bg-purple-950/60 px-3 py-2 text-left text-xs font-black text-purple-100">🏢 보유 건물 관리 · 월세 면제 / 임대수익 / 리모델링 / 지점 운영 / 매각</button>`;
      }
      if ((isHq || isBranch) && currentViewId !== loc.id) {
        btns += `<button onclick="visitStoreView('${loc.id}')" class="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold">🪟 이 매장 화면으로 이동</button>`;
      }
      if (!isHq) {
        btns += `<button onclick="moveHq('${loc.id}')" class="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold">본점 이사 (보증금 ${formatWonShort(loc.deposit)})</button>`;
      }
      if (!isHq && !isBranch) {
        btns += `<button onclick="buyBranch('${loc.id}')" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold">지점 개설 (${formatWonShort(getBranchOpenPrice(loc))})</button>`;
      }
      if (!isBld) {
        btns += `<button onclick="buyBuilding('${loc.id}')" class="px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-extrabold">건물 통매입 (${formatWonShort(getBuildingBuyPrice(loc))})</button>`;
      }
      if (isBranch) {
        const level = Math.max(1, Math.min(3, Number(state.branchLevels && state.branchLevels[loc.id]) || 1));
        const income = getBranchSeasonIncome(loc.id);
        const nextIncome = level < 3 ? getBranchSeasonIncome(loc.id, level + 1) : income;
        const cost = level < 3 ? getBranchRemodelCost(loc, level) : 0;
        btns += `<div class="w-full rounded-xl border border-amber-500/30 bg-stone-950/80 p-2 text-left">
          <div class="text-[11px] font-black text-amber-200">🏆 지점 플래그십 리모델링 · Lv.${level} ${["", "일반점", "플래그십", "랜드마크"][level]}</div>
          <div class="mt-1 text-[10px] text-stone-400">현재 16일 수익 ${income.toLocaleString()}원${level < 3 ? ` → 승급 후 약 ${nextIncome.toLocaleString()}원` : " · 최고 등급"}</div>
          ${level < 3 ? `<button onclick="upgradeBranchFlagship('${loc.id}')" class="mt-1 rounded-lg bg-amber-500 px-2.5 py-1.5 text-[10px] font-black text-stone-950">Lv.${level + 1} 승급 투자 ${formatWonShort(cost)}</button>` : ""}
        </div>`;
      }
      actBox.innerHTML = btns;
    }

    window.visitStoreView = (locId) => {
      const loc = METRO_LOCATIONS.find(l => l.id === locId);
      if (!loc) return;
      showMapActionConfirm({
        icon: "🪟",
        title: "매장 화면 전환",
        summary: `<b>${loc.region} ${loc.name}</b> 지점 화면으로 전환할까요?`,
        confirmLabel: "화면 전환",
        onConfirm: () => {
          state.activeViewLocationId = locId;
          closeModal("mapModal");
          updateHUD();
          showToast(`🪟 '${loc.region} ${loc.name}' 지점 화면으로 전환했습니다.`, "sky");
        }
      });
    };

    window.moveHq = (locId) => {
      const loc = METRO_LOCATIONS.find(l => l.id === locId);
      const oldLoc = getCurrentLocation();
      if (!loc || loc.id === oldLoc.id) return;
      const oldBuildingOwned = (state.buildings || []).includes(oldLoc.id);
      const newBuildingOwned = (state.buildings || []).includes(loc.id);
      const quote = economy.calculateRelocationQuote(oldLoc, loc, oldBuildingOwned, newBuildingOwned);
      if (!quote) return showToast("이사 비용을 계산하지 못했습니다.", "rose");
      const oldGroup = getMapLocationGroup(oldLoc);
      const newGroup = getMapLocationGroup(loc);
      const newRegion = oldGroup !== newGroup;
      const remaining = state.cash - quote.totalCost;
      const canAfford = remaining >= 0;
      showMapActionConfirm({
        icon: "🚚",
        title: "본점 이전 확인",
        summary: `
          <div class="space-y-1">
            <div class="font-black text-amber-200">${loc.region} ${loc.name}</div>
            <div>신규 보증금 <b>${quote.newDeposit.toLocaleString()}원</b> · 월세 <b>${quote.monthlyRent.toLocaleString()}원</b></div>
            <div>기존 보증금 반환 <b class="text-emerald-300">+${quote.depositRefund.toLocaleString()}원</b> · 해지·이전 위약금 <b class="text-rose-300">-${quote.terminationPenalty.toLocaleString()}원</b></div>
            <div>설비 재시공비 <b>-${quote.rebuildCost.toLocaleString()}원</b> (설비 Lv. ${quote.equipmentLevel})</div>
            <div>초기 적응 페널티 <b class="text-rose-300">${newRegion ? "지역 평판 초기화 · 기존 본점은 직영 지점 전환 · 3일간 신규 상권 적응기" : "평판 -5 · 3일간 손님 유입 -20%"}</b></div>
            <div class="mt-2 border-t border-stone-800 pt-2">이사 후 예상 잔액 <b class="${canAfford ? "text-emerald-300" : "text-rose-300"}">${remaining.toLocaleString()}원</b></div>
            ${canAfford ? "" : `<div class="text-rose-300">현재 자금으로는 이사를 확정할 수 없습니다.</div>`}
          </div>`,
        confirmLabel: "이사 확정",
        canConfirm: canAfford,
        onConfirm: () => {
          const result = economy.relocateHeadquarters(oldLoc, loc, oldBuildingOwned, newBuildingOwned);
          if (!result.ok) return showToast("이사 비용을 감당할 수 없습니다. 자금을 확인해 주세요.", "rose");
          if (!state.branchLevels || typeof state.branchLevels !== "object") state.branchLevels = {};
          if (newRegion) state.branchLevels[oldLoc.id] = Math.max(1, Number(state.branchLevels[oldLoc.id]) || 1);
          showToast(`🚚 '${loc.region} ${loc.name}' 상권으로 본점을 이전했습니다. ${newRegion ? "기존 본점은 직영 지점으로 전환되고, 지역 평판이 초기화되었습니다. " : ""}3일간 신규 오픈 적응기가 적용됩니다.`, "amber");
          updateHUD();
          renderMetroPins();
          updateSelectedLocationPanel();
          saveCloudProgress(false);
        }
      });
    };


    // ==================== v10.5 부동산 헬퍼 (가격 · 평판 조건 · 수익 · 장부가) ====================
    const BRANCH_OPEN_MIN_REPUTATION_RATIO = 0.55; // 직영 지점 개설 조건: 본점 평판 55% 이상 (상한 ★1,000 기준 ★550)
    const BRANCH_OPEN_PRICE_STEP = 0.15;           // 보유 지점 1개당 개설비 +15% (점진 상승)
    const BRANCH_MANAGER_PURCHASE_DISCOUNT = 0.10; // 지점·상권 총괄 매니저: 지점·건물 매입 -10%
    const BRANCH_MANAGER_INCOME_BONUS = 0.25;      // 지점·상권 총괄 매니저: 16일 정산 수익 +25%

    function formatWonShort(amount) {
      const value = Math.round(Number(amount) || 0);
      if (Math.abs(value) >= 100000000) {
        const eok = value / 100000000;
        return `${eok >= 100 ? Math.round(eok).toLocaleString() : eok.toFixed(eok >= 10 ? 1 : 2).replace(/\.?0+$/, "")}억`;
      }
      return `${Math.round(value / 10000).toLocaleString()}만`;
    }

    function getOpeningDeposit(loc) {
      if (!loc) return 0;
      const value = Number(loc.openingDeposit !== undefined ? loc.openingDeposit : loc.deposit);
      return Number.isFinite(value) ? value : 0;
    }

    function hasBranchManagerHired() {
      return !!(state.employees && state.employees.branch_manager);
    }

    function getBranchRepRequirement() {
      return Math.ceil(MAX_REPUTATION * BRANCH_OPEN_MIN_REPUTATION_RATIO);
    }

    function getBranchOpenPrice(loc) {
      if (!loc) return 0;
      const owned = Array.isArray(state.branches) ? state.branches.filter(id => id !== state.hqLocationId).length : 0;
      const scaled = loc.branchPrice * (1 + BRANCH_OPEN_PRICE_STEP * owned);
      return Math.round(scaled * (hasBranchManagerHired() ? 1 - BRANCH_MANAGER_PURCHASE_DISCOUNT : 1) / 10000) * 10000;
    }

    function getBuildingBuyPrice(loc) {
      if (!loc) return 0;
      return Math.round(loc.buildingPrice * (hasBranchManagerHired() ? 1 - BRANCH_MANAGER_PURCHASE_DISCOUNT : 1) / 10000) * 10000;
    }

    // 이미 보유한 자산은 "취득 당시 가격(장부가)"으로 평가합니다. 기록이 없는 v10.4 이하 자산은 기존 가격을 그대로 사용합니다.
    function getPropertyBookValue(kind, loc) {
      if (!loc) return 0;
      const recorded = state.propertyCosts && Number(state.propertyCosts[`${kind}:${loc.id}`]);
      if (Number.isFinite(recorded) && recorded > 0) return recorded;
      if (kind === "branch") return Number(loc.legacyBranchPrice !== undefined ? loc.legacyBranchPrice : loc.branchPrice) || 0;
      return Number(loc.legacyBuildingPrice !== undefined ? loc.legacyBuildingPrice : loc.buildingPrice) || 0;
    }

    function getIncomeBaseRent(loc) {
      return Number(loc.legacyRent !== undefined ? loc.legacyRent : loc.rent) || 0;
    }

    function getBranchSeasonIncome(locId, levelOverride) {
      const loc = METRO_LOCATIONS.find(l => l.id === locId);
      if (!loc) return 0;
      const concept = typeof window.getBranchConceptMultiplier === "function" ? window.getBranchConceptMultiplier(locId) : 1;
      const rawLevel = levelOverride !== undefined ? levelOverride : (state.branchLevels && state.branchLevels[locId]);
      const level = Math.max(1, Math.min(3, Number(rawLevel) || 1));
      const remodelMultiplier = [0, 1, 1.8, 3][level];
      return Math.round(getIncomeBaseRent(loc) * 1.45 * concept * remodelMultiplier * (hasBranchManagerHired() ? 1 + BRANCH_MANAGER_INCOME_BONUS : 1));
    }
    function getBranchRemodelCost(loc, currentLevel) {
      const base = currentLevel === 1 ? 30000000 : 100000000;
      return Math.round(base * Math.max(1, Number(loc.mult) / 1.5) / 1000000) * 1000000;
    }
    window.upgradeBranchFlagship = (locId) => {
      const loc = METRO_LOCATIONS.find(item => item.id === locId);
      if (!loc || !(state.branches || []).includes(locId) || locId === state.hqLocationId) return;
      if (!state.branchLevels || typeof state.branchLevels !== "object") state.branchLevels = {};
      const currentLevel = Math.max(1, Math.min(3, Number(state.branchLevels[locId]) || 1));
      if (currentLevel >= 3) return showToast("이미 최고 등급 랜드마크 지점입니다.", "amber");
      const nextLevel = currentLevel + 1;
      const cost = getBranchRemodelCost(loc, currentLevel);
      const currentIncome = getBranchSeasonIncome(locId);
      const nextIncome = getBranchSeasonIncome(locId, nextLevel);
      const canAfford = Number(state.cash) >= cost;
      showMapActionConfirm({
        icon: "🏆",
        title: `지점 플래그십 Lv.${nextLevel} 승급`,
        summary: `<div class="space-y-1"><div class="font-black text-amber-200">${loc.region} ${loc.name} · ${["", "일반점", "플래그십", "랜드마크"][currentLevel]} → ${["", "일반점", "플래그십", "랜드마크"][nextLevel]}</div>
          <div>리모델링 투자 <b>-${cost.toLocaleString()}원</b></div>
          <div>16일 정산 수익 <b>${currentIncome.toLocaleString()}원 → <span class="text-emerald-300">${nextIncome.toLocaleString()}원</span></b></div>
          <div class="mt-2 border-t border-stone-800 pt-2">투자 후 잔액 <b class="${canAfford ? "text-emerald-300" : "text-rose-300"}">${(state.cash - cost).toLocaleString()}원</b></div>
          ${canAfford ? "" : `<div class="text-rose-300">리모델링 투자 자금이 부족합니다.</div>`}</div>`,
        confirmLabel: "리모델링 확정",
        canConfirm: canAfford,
        onConfirm: () => {
          if (Number(state.cash) < cost) return showToast("리모델링 자금이 부족합니다.", "rose");
          state.cash -= cost;
          state.branchLevels[locId] = nextLevel;
          updateHUD();
          renderMetroPins();
          updateSelectedLocationPanel();
          saveCloudProgress(false);
          showToast(`🏆 ${loc.name} 지점을 ${["", "일반점", "플래그십", "랜드마크"][nextLevel]}로 리모델링했습니다!`, "emerald");
        }
      });
    };

    function getBuildingSeasonIncome(locId) {
      const loc = METRO_LOCATIONS.find(l => l.id === locId);
      if (!loc) return 0;
      const recordedValue = state.propertyCosts && Number(state.propertyCosts[`building:${locId}`]);
      const isOwned = Array.isArray(state.buildings) && state.buildings.includes(locId);
      const bookValue = Number.isFinite(recordedValue) && recordedValue > 0
        ? recordedValue
        : isOwned ? getPropertyBookValue("building", loc) : getBuildingBuyPrice(loc);
      const managerMultiplier = hasBranchManagerHired() ? 1 + BRANCH_MANAGER_INCOME_BONUS : 1;
      const buildingLevel = Math.max(1, Math.min(3, Number(state.buildingLevels && state.buildingLevels[locId]) || 1));
      return Math.round(bookValue * 0.02 * (1 + (buildingLevel - 1) * 0.15) * managerMultiplier);
    }
    window.getBranchSeasonIncome = getBranchSeasonIncome;
    window.getBuildingSeasonIncome = getBuildingSeasonIncome;

    function recordPropertyCost(kind, locId, price) {
      if (!state.propertyCosts || typeof state.propertyCosts !== "object") state.propertyCosts = {};
      state.propertyCosts[`${kind}:${locId}`] = Math.round(price);
    }

    window.buyBranch = (locId) => {
      const loc = METRO_LOCATIONS.find(l => l.id === locId);
      if (!loc || (state.branches || []).includes(locId)) return;
      const price = getBranchOpenPrice(loc);
      const repNeed = getBranchRepRequirement();
      const repOk = (Number(state.reputation) || 0) >= repNeed;
      const canAfford = state.cash >= price;
      const income = getBranchSeasonIncome(locId);
      const upkeep = economy.estimateMarginalBranchCost(locId);
      const ownedCount = (state.branches || []).filter(id => id !== state.hqLocationId).length;
      const buildingHere = (state.buildings || []).includes(locId);
      const canOpen = repOk && canAfford;
      showMapActionConfirm({
        icon: "🏪",
        title: "직영 지점 개설 확인",
        summary: `<div class="space-y-1"><div class="font-black text-amber-200">${loc.region} ${loc.name}</div>
          <div>개설비 <b>-${price.toLocaleString()}원</b> <span class="text-[10px] text-stone-400">(기본 ${loc.branchPrice.toLocaleString()}원 · 보유 지점 ${ownedCount}개 +${Math.round(BRANCH_OPEN_PRICE_STEP * ownedCount * 100)}%${hasBranchManagerHired() ? " · 총괄 매니저 -10%" : ""})</span></div>
          <div>예상 16일 정산 수익 <b class="text-emerald-300">+${income.toLocaleString()}원</b></div>
          <div class="text-[11px] text-rose-200">추가 고정비(16일마다): 지점 월세 ${buildingHere ? "면제(건물주)" : "+" + upkeep.rent.toLocaleString() + "원"} · 지점 인건비 +${upkeep.labor.toLocaleString()}원 · 본사 물류비 증가분 +${upkeep.logistics.toLocaleString()}원</div>
          <div class="text-[11px] ${repOk ? "text-stone-400" : "text-rose-300 font-bold"}">개설 조건: 본점 평판 55% 이상(★${repNeed.toLocaleString()}) · 현재 ★${(Number(state.reputation) || 0).toLocaleString()} ${repOk ? "✅" : "🔒"}</div>
          <div class="mt-2 border-t border-stone-800 pt-2">결제 후 잔액 <b class="${canAfford ? "text-emerald-300" : "text-rose-300"}">${(state.cash - price).toLocaleString()}원</b></div>
          ${repOk ? "" : `<div class="text-rose-300">본점 평판이 부족해 지점을 개설할 수 없습니다.</div>`}${canAfford ? "" : `<div class="text-rose-300">지점 인수 자금이 부족합니다.</div>`}</div>`,
        confirmLabel: "개설 확정",
        canConfirm: canOpen,
        onConfirm: () => {
          const finalPrice = getBranchOpenPrice(loc);
          if ((state.branches || []).includes(locId)) return showToast("이미 운영 중인 지점입니다.", "rose");
          if ((Number(state.reputation) || 0) < repNeed) return showToast(`본점 평판 ★${repNeed.toLocaleString()} 이상이어야 지점을 개설할 수 있습니다.`, "rose");
          if (state.cash < finalPrice) {
            if (typeof window.showFundsWarning === "function") window.showFundsWarning(`지점 개설비 ${finalPrice.toLocaleString()}원이 부족합니다.`);
            return showToast("지점 인수 상태나 자금을 다시 확인해 주세요.", "rose");
          }
          state.cash -= finalPrice;
          if (!Array.isArray(state.branches)) state.branches = [];
          state.branches.push(locId);
          if (!state.branchLevels || typeof state.branchLevels !== "object") state.branchLevels = {};
          state.branchLevels[locId] = 1;
          recordPropertyCost("branch", locId, finalPrice);
          showToast(`🏪 '${loc.name}' 직영 지점을 오픈했습니다!`, "emerald");
          updateHUD();
          renderMetroPins();
          updateSelectedLocationPanel();
          saveCloudProgress(false);

          if (typeof window.showPurchaseConfirmModal === "function") {
            window.showPurchaseConfirmModal({
              icon: "🏪",
              title: `'${loc.region} ${loc.name}' 직영 지점 인수 완료!`,
              summary: `개설비: <b>-${finalPrice.toLocaleString()}원</b><br/>매 16일 정산마다 지점 수익이 입금되고, 지점 월세·인건비·본사 물류비가 함께 정산됩니다.`,
              promptText: "전국 다른 상권의 지점이나 건물도 계속 추가 매입하시겠습니까?",
              stayLabel: "🗺️ 지도에서 추가 매입",
              doneLabel: "매장으로 돌아가기",
              onDone: () => closeModal("mapModal")
            });
          }
        }
      });
    };

    window.buyBuilding = (locId) => {
      const loc = METRO_LOCATIONS.find(l => l.id === locId);
      if (!loc || (state.buildings || []).includes(locId)) return;
      const price = getBuildingBuyPrice(loc);
      const income = getBuildingSeasonIncome(locId);
      const canAfford = state.cash >= price;
      showMapActionConfirm({
        icon: "🏢",
        title: "상가 건물 매입 확인",
        summary: `<div class="space-y-1"><div class="font-black text-amber-200">${loc.region} ${loc.name}</div>
          <div>매입 금액 <b>-${price.toLocaleString()}원</b> <span class="text-[10px] text-stone-400">${hasBranchManagerHired() ? "(총괄 매니저 -10% 적용)" : ""}</span></div>
          <div>예상 16일 정산 수익 <b class="text-emerald-300">+${income.toLocaleString()}원</b> · 해당 상권 본점·지점 월세 면제</div>
          <div class="mt-2 border-t border-stone-800 pt-2">결제 후 잔액 <b class="${canAfford ? "text-emerald-300" : "text-rose-300"}">${(state.cash - price).toLocaleString()}원</b></div>${canAfford ? "" : `<div class="text-rose-300">건물 매입 자금이 부족합니다.</div>`}</div>`,
        confirmLabel: "매입 확정",
        canConfirm: canAfford,
        onConfirm: () => {
          const finalPrice = getBuildingBuyPrice(loc);
          if ((state.buildings || []).includes(locId)) return showToast("이미 보유한 건물입니다.", "rose");
          if (state.cash < finalPrice) {
            if (typeof window.showFundsWarning === "function") window.showFundsWarning(`건물 매입비 ${finalPrice.toLocaleString()}원이 부족합니다.`);
            return showToast("건물 매입 상태나 자금을 다시 확인해 주세요.", "rose");
          }
          state.cash -= finalPrice;
          if (!Array.isArray(state.buildings)) state.buildings = [];
          state.buildings.push(locId);
          recordPropertyCost("building", locId, finalPrice);
          showToast(`🏢 '${loc.name}' 상가 건물주가 되었습니다!`, "purple");
          updateHUD();
          renderMetroPins();
          updateSelectedLocationPanel();
          saveCloudProgress(false);

          if (typeof window.showPurchaseConfirmModal === "function") {
            window.showPurchaseConfirmModal({
              icon: "🏢",
              title: `'${loc.region} ${loc.name}' 상가 건물 매입 완료!`,
              summary: `매입 금액: <b>-${finalPrice.toLocaleString()}원</b><br/>월세 면제 및 16일 주기 임대수익이 발생합니다. (총자산 누진세 대상)`,
              promptText: "다른 상권의 부동산이나 지점도 계속 매입하시겠습니까?",
              stayLabel: "🗺️ 지도에서 추가 매입",
              doneLabel: "매장으로 돌아가기",
              onDone: () => closeModal("mapModal")
            });
          }
        }
      });
    };
