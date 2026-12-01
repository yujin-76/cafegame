function ensureBuildingManagementState() {
  if (!Array.isArray(state.buildings)) state.buildings = [];
  if (!state.buildingLevels || typeof state.buildingLevels !== "object" || Array.isArray(state.buildingLevels)) {
    state.buildingLevels = {};
  }
  state.buildings.forEach(id => {
    state.buildingLevels[id] = Math.max(1, Math.min(3, Math.floor(Number(state.buildingLevels[id]) || 1)));
  });
}

function getBuildingManagementModal() {
  let modal = document.getElementById("buildingManagementModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "buildingManagementModal";
    modal.className = "hidden fixed inset-0 z-[10010] flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.innerHTML = `<section class="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-purple-500/50 bg-stone-950 shadow-2xl"><header class="flex items-center justify-between border-b border-stone-800 px-4 py-3"><h2 class="font-black text-purple-200">🏢 보유 건물 관리</h2><button type="button" class="rounded-lg bg-stone-800 px-3 py-1.5 text-xs font-bold" onclick="closeBuildingManagementPanel()">닫기</button></header><div id="buildingManagementContent" class="overflow-y-auto p-3"></div></section>`;
    modal.addEventListener("click", event => {
      if (event.target === modal) closeBuildingManagementPanel();
    });
    document.body.appendChild(modal);
  }
  return modal;
}

function getBuildingBookValue(loc) {
  const recorded = Number(state.propertyCosts && state.propertyCosts[`building:${loc.id}`]);
  return Number.isFinite(recorded) && recorded > 0
    ? recorded
    : Number(loc.legacyBuildingPrice !== undefined ? loc.legacyBuildingPrice : loc.buildingPrice) || 0;
}

function renderBuildingManagementPanel(loc) {
  ensureBuildingManagementState();
  const level = Math.max(1, Number(state.buildingLevels[loc.id]) || 1);
  const income = typeof window.getBuildingSeasonIncome === "function" ? window.getBuildingSeasonIncome(loc.id) : 0;
  const nextLevel = Math.min(3, level + 1);
  const upgradeCost = level < 3 ? Math.round((Number(loc.buildingPrice) || 0) * 0.15 * level / 10000) * 10000 : 0;
  const isHq = state.hqLocationId === loc.id;
  const isBranch = (state.branches || []).includes(loc.id);
  const branchAction = isHq
    ? `<div class="rounded-xl bg-stone-900 p-3 text-xs text-stone-300">현재 본점으로 운영 중입니다. 건물 보유로 본점 월세가 면제됩니다.</div>`
    : isBranch
      ? `<button type="button" onclick="upgradeBranchFlagship('${loc.id}')" class="w-full rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-black text-white">🏪 직영점 관리 · 플래그십 리모델링</button>`
      : `<button type="button" onclick="buyBranch('${loc.id}')" class="w-full rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-black text-white">🏪 이 건물에 직영 지점 오픈</button>`;
  return `<div class="space-y-2.5">
    <div class="rounded-2xl border border-purple-800/60 bg-purple-950/30 p-3"><div class="font-black text-white">${loc.region} ${loc.name}</div><div class="mt-1 text-[10px] text-stone-400">건물주 · Lv.${level} ${["", "기본", "리모델링", "랜드마크"][level]}</div></div>
    <div class="grid grid-cols-2 gap-2 text-[10px]"><div class="rounded-xl bg-stone-900 p-3">해당 지역 월세<b class="mt-1 block text-emerald-300">면제</b></div><div class="rounded-xl bg-stone-900 p-3">다른 층 임대 수익<b class="mt-1 block text-amber-200">+${income.toLocaleString()}원 / 16일</b><span class="mt-1 block text-stone-500">정기 정산 때 자동 입금</span></div></div>
    <section class="rounded-xl border border-stone-800 bg-stone-900 p-3"><div class="text-xs font-black text-amber-200">🛠️ 증축 · 리모델링</div><p class="mt-1 text-[10px] text-stone-400">건물 등급이 오를 때마다 임대 수익이 15% 증가합니다.</p>${level < 3 ? `<button type="button" onclick="upgradeOwnedBuilding('${loc.id}')" class="mt-2 w-full rounded-lg bg-amber-500 px-3 py-2 text-xs font-black text-stone-950">Lv.${nextLevel} 개선 · ${upgradeCost.toLocaleString()}원</button>` : `<div class="mt-2 text-xs font-bold text-emerald-300">최고 등급입니다.</div>`}</section>
    ${branchAction}
    <button type="button" onclick="openVvipSecretLounge()" class="w-full rounded-xl border border-amber-400/50 bg-amber-950/50 px-3 py-2.5 text-xs font-black text-amber-100">👑 VVIP 시크릿 라운지</button>
    <button type="button" onclick="sellOwnedBuilding('${loc.id}')" class="w-full rounded-xl bg-rose-950/60 px-3 py-2.5 text-xs font-black text-rose-200">건물 매각 · 예상 ${Math.round(getBuildingBookValue(loc) * 0.9).toLocaleString()}원</button>
  </div>`;
}

window.openBuildingManagementPanel = locId => {
  ensureBuildingManagementState();
  const loc = METRO_LOCATIONS.find(item => item.id === locId);
  if (!loc || !state.buildings.includes(locId)) return;
  const modal = getBuildingManagementModal();
  modal.querySelector("#buildingManagementContent").innerHTML = renderBuildingManagementPanel(loc);
  modal.classList.remove("hidden");
};
window.closeBuildingManagementPanel = () => {
  document.getElementById("buildingManagementModal")?.classList.add("hidden");
};

window.upgradeOwnedBuilding = locId => {
  ensureBuildingManagementState();
  const loc = METRO_LOCATIONS.find(item => item.id === locId);
  const currentLevel = Math.max(1, Number(state.buildingLevels[locId]) || 1);
  if (!loc || !state.buildings.includes(locId)) return;
  if (currentLevel >= 3) return showToast("이미 최고 등급 건물입니다.", "amber");
  const nextLevel = currentLevel + 1;
  const cost = Math.round((Number(loc.buildingPrice) || 0) * 0.15 * currentLevel / 10000) * 10000;
  const currentIncome = window.getBuildingSeasonIncome(locId);
  const nextIncome = Math.round(currentIncome * (1 + 0.15 / (1 + (currentLevel - 1) * 0.15)));
  showMapActionConfirm({
    icon: "🏢",
    title: `건물 리모델링 Lv.${nextLevel}`,
    summary: `<div class="space-y-1"><div>${loc.region} ${loc.name}</div><div>투자 비용 <b>-${cost.toLocaleString()}원</b></div><div>16일 임대 수익 <b>${currentIncome.toLocaleString()}원 → ${nextIncome.toLocaleString()}원</b></div></div>`,
    confirmLabel: "리모델링 확정",
    canConfirm: Number(state.cash) >= cost,
    onConfirm: () => {
      if (Number(state.cash) < cost) return showToast("리모델링 자금이 부족합니다.", "rose");
      state.cash -= cost;
      state.buildingLevels[locId] = nextLevel;
      if (typeof window.recordSeasonFinance === "function") window.recordSeasonFinance("supplies", -cost);
      window.openBuildingManagementPanel(locId);
      updateHUD();
      saveCloudProgress(false);
      showToast(`🏢 ${loc.name} 건물을 Lv.${nextLevel}로 리모델링했습니다.`, "emerald");
    }
  });
};

window.sellOwnedBuilding = locId => {
  ensureBuildingManagementState();
  const loc = METRO_LOCATIONS.find(item => item.id === locId);
  if (!loc || !state.buildings.includes(locId)) return;
  const refund = Math.round(getBuildingBookValue(loc) * 0.9);
  showMapActionConfirm({
    icon: "🏢",
    title: "보유 건물 매각",
    summary: `<div class="space-y-1"><div>${loc.region} ${loc.name}</div><div>매각 대금 <b class="text-emerald-300">+${refund.toLocaleString()}원</b></div><div class="text-rose-300">매각 후 해당 지역의 월세 면제와 임대 수익이 종료됩니다.</div></div>`,
    confirmLabel: "매각 확정",
    onConfirm: () => {
      state.buildings = state.buildings.filter(id => id !== locId);
      delete state.buildingLevels[locId];
      if (state.propertyCosts) delete state.propertyCosts[`building:${locId}`];
      state.cash = (Number(state.cash) || 0) + refund;
      window.closeBuildingManagementPanel();
      renderMetroPins();
      updateSelectedLocationPanel();
      updateHUD();
      saveCloudProgress(false);
      showToast(`🏢 ${loc.name} 건물을 ${refund.toLocaleString()}원에 매각했습니다.`, "amber");
    }
  });
};

window.openVvipSecretLounge = () => {
  ensureBuildingManagementState();
  if (!state.buildings.length) return showToast("건물을 한 채 이상 통매입하면 VVIP 라운지가 해금됩니다.", "amber");
  let modal = document.getElementById("vvipSecretLoungeModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "vvipSecretLoungeModal";
    modal.className = "hidden fixed inset-0 z-[10020] flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.addEventListener("click", event => {
      if (event.target === modal) modal.classList.add("hidden");
    });
    document.body.appendChild(modal);
  }
  const properties = state.buildings.map(id => METRO_LOCATIONS.find(loc => loc.id === id)).filter(Boolean);
  const income = properties.reduce((sum, loc) => sum + window.getBuildingSeasonIncome(loc.id), 0);
  modal.innerHTML = `<section class="w-full max-w-md rounded-3xl border border-amber-400/60 bg-stone-950 p-4 shadow-2xl"><div class="flex items-center justify-between"><h2 class="font-black text-amber-200">👑 VVIP 시크릿 라운지</h2><button type="button" onclick="document.getElementById('vvipSecretLoungeModal').classList.add('hidden')" class="rounded-lg bg-stone-800 px-3 py-1.5 text-xs font-bold">닫기</button></div><p class="mt-2 text-xs text-stone-300">건물주 전용 · 보유 ${properties.length}채 · 다음 16일 정산 임대 수익 ${income.toLocaleString()}원</p><div class="mt-3 max-h-[55dvh] space-y-2 overflow-y-auto">${properties.map(loc => `<button type="button" onclick="document.getElementById('vvipSecretLoungeModal').classList.add('hidden');openBuildingManagementPanel('${loc.id}')" class="w-full rounded-xl border border-stone-800 bg-stone-900 p-3 text-left text-xs font-bold text-amber-100">🏢 ${loc.region} ${loc.name}<span class="float-right text-emerald-300">관리</span></button>`).join("")}</div></section>`;
  modal.classList.remove("hidden");
};

window.updatePropertyAccess = () => {
  ensureBuildingManagementState();
  const button = document.getElementById("vvipLoungeBtn");
  if (button) button.classList.toggle("hidden", state.buildings.length === 0);
};
