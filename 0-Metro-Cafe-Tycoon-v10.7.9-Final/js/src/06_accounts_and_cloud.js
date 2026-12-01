// 계정 · Firebase Firestore 직접 저장/불러오기 · 랭킹 (4자리 PIN 방식)
    function escapeHtml(value) {
      return String(value == null ? "" : value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      })[character]);
    }

    function normalizedCafeNameKey(cafeName) {
      return String(cafeName || "").trim().replace(/\s+/g, "").toLowerCase();
    }

    function calculateNetWorth() {
      let total = state.cash - Math.max(0, Number(state.emergencyLoanBalance) || 0);
      // 지점·건물은 취득 당시 장부가로 평가 (v10.5 가격 개편으로 기존 보유자의 자산이 부풀려지지 않도록 함)
      (Array.isArray(state.branches) ? state.branches : []).forEach(id => {
        const l = METRO_LOCATIONS.find(x => x.id === id);
        if (l) total += getPropertyBookValue("branch", l);
      });
      (Array.isArray(state.buildings) ? state.buildings : []).forEach(id => {
        const l = METRO_LOCATIONS.find(x => x.id === id);
        if (l) total += getPropertyBookValue("building", l);
      });
      (Array.isArray(state.stocks) ? state.stocks : []).forEach(s => { total += s.price * s.owned; });
      (Array.isArray(state.coins) ? state.coins : []).forEach(c => { total += Math.round(c.price * c.owned); });
      return Math.round(total);
    }

    function migrateLoadedMenuState(loaded) {
      const savedMenus = Array.isArray(state.menus) ? state.menus : [];
      const savedAmericano = savedMenus.find(menu => menu && menu.id === "americano" && !menu.isCustom);
      const customMenus = savedMenus.filter(menu => menu && menu.isCustom && typeof menu.id === "string");
      state.menus = [
        { ...MENU_CATALOG[0], ...(savedAmericano || {}), id: "americano", isCustom: false, unlocked: true },
        ...customMenus
      ];

      const requestedSignatureId = loaded.signatureMenuId
        || (savedMenus.find(menu => menu && menu.isSignature && menu.isCustom) || {}).id;
      state.signatureMenuId = customMenus.some(menu => menu.id === requestedSignatureId) ? requestedSignatureId : null;
      state.menus.forEach(menu => {
        menu.isSignature = menu.isCustom === true && menu.id === state.signatureMenuId;
      });
    }

    function buildPublicCafeProfile() {
      const locationId = METRO_LOCATIONS.some(location => location.id === state.hqLocationId)
        ? state.hqLocationId
        : "incheon_guwol";
      const placementKeys = [
        "slotLeft", "slotCenter", "slotRight",
        "slotFrontLeft", "slotFrontCenter", "slotFrontRight",
        "decorLeft", "decorRight", "decorFrontLeft", "decorFrontRight", "decorWallRight", "hallRug"
      ];
      const placedFurniture = {};
      placementKeys.forEach(key => {
        const value = state.placedFurniture && state.placedFurniture[key];
        placedFurniture[key] = typeof value === "string" ? value : null;
      });
      const menus = (Array.isArray(state.menus) ? state.menus : [])
        .filter(menu => menu && menu.unlocked)
        .map(menu => {
          const price = Math.max(0, Math.round(Number(menu.price) || 0));
          const basePrice = Math.max(0, Math.round(Number(menu.basePrice ?? menu.launchPrice ?? price) || 0));
          return {
            id: String(menu.id || ""),
            name: String(menu.name || "이름 없는 메뉴").slice(0, 40),
            price,
            basePrice,
            priceIncrease: Math.max(0, price - basePrice),
            icon: String(menu.icon || "☕").slice(0, 8),
            category: menu.category === "dessert" ? "dessert" : "drink",
            tierBadge: String(menu.tierBadge || "").slice(0, 20),
            isSignature: state.signatureMenuId === menu.id
          };
        })
        .sort((a, b) => Number(b.isSignature) - Number(a.isSignature));
      return {
        playerId: String(state.playerId),
        cafeName: String(state.cafeName || "이름 없는 카페").slice(0, 40),
        nickname: String(state.nickname || "사장님").slice(0, 24),
        hqLocationId: locationId,
        placedFurniture,
        floorColor: /^#[0-9a-f]{6}$/i.test(state.floorColor || "") ? state.floorColor : "#784b2b",
        wallColor: /^#[0-9a-f]{6}$/i.test(state.wallColor || "") ? state.wallColor : "#3d2213",
        menus,
        updatedAt: Date.now()
      };
    }

    async function syncPublicCafeProfile() {
      const profile = buildPublicCafeProfile();
      const profileRef = doc(db, "publicCafes", state.playerId);
      await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(profileRef);
        const likes = snapshot.exists() ? Math.max(0, Number(snapshot.data().likes) || 0) : 0;
        transaction.set(profileRef, { ...profile, likes }, { merge: true });
      });
    }

    function getLikedCafeIds() {
      try {
        const value = JSON.parse(localStorage.getItem(`metroCafeLikes:${state.playerId}`) || "[]");
        return Array.isArray(value) ? value.filter(id => typeof id === "string") : [];
      } catch {
        return [];
      }
    }

    let visitingCafeStatus = "";

    function updateVisitingCafeBanner() {
      if (!visitingCafe) return;
      const title = document.getElementById("visitingCafeTitle");
      const status = document.getElementById("visitingCafeStatus");
      const likeButton = document.getElementById("visitLikeButton");
      if (title) title.textContent = `🏠 ${visitingCafe.cafeName} · ${visitingCafe.nickname}의 카페`;
      if (status) status.textContent = visitingCafeStatus;
      if (likeButton) {
        const alreadyLiked = getLikedCafeIds().includes(visitingCafe.playerId);
        likeButton.textContent = alreadyLiked ? `❤️ 좋아요 완료 · ${visitingCafe.likes || 0}` : `❤️ 좋아요 · ${visitingCafe.likes || 0}`;
        likeButton.disabled = alreadyLiked;
        likeButton.classList.toggle("opacity-50", alreadyLiked);
      }
    }

    window.visitCafe = async playerId => {
      if (!db) return showToast("카페 방문은 Firebase 연결이 필요합니다.", "rose");
      if (typeof playerId !== "string" || !/^[a-z0-9_]{4,16}$/.test(playerId)) {
        return showToast("카페 아이디 형식이 올바르지 않습니다.", "rose");
      }
      if (playerId === state.playerId) return showToast("내 카페는 방문 모드로 열 수 없습니다.", "amber");
      try {
        const snapshot = await getDoc(doc(db, "publicCafes", playerId));
        if (!snapshot.exists()) return showToast("아직 방문할 수 있도록 공개된 카페가 아닙니다.", "amber");
        const profile = snapshot.data();
        const locationId = METRO_LOCATIONS.some(location => location.id === profile.hqLocationId)
          ? profile.hqLocationId
          : "incheon_guwol";
        visitingCafe = {
          playerId,
          cafeName: String(profile.cafeName || "이름 없는 카페"),
          nickname: String(profile.nickname || "사장님"),
          hqLocationId: locationId,
          activeViewLocationId: locationId,
          placedFurniture: profile.placedFurniture && typeof profile.placedFurniture === "object"
            ? profile.placedFurniture
            : {},
          floorColor: /^#[0-9a-f]{6}$/i.test(profile.floorColor || "") ? profile.floorColor : "#784b2b",
          wallColor: /^#[0-9a-f]{6}$/i.test(profile.wallColor || "") ? profile.wallColor : "#3d2213",
          menus: Array.isArray(profile.menus) ? profile.menus.slice(0, 20) : [],
          likes: Math.max(0, Number(profile.likes) || 0),
          minuteOfDay: Number(state.minuteOfDay) || 720,
          seasonIdx: Number(state.seasonIdx) || 0,
          weather: state.weather || "clear"
        };
        visitingCafeStatus = "";
        document.getElementById("visitingCafeBanner").classList.remove("hidden");
        document.getElementById("visitedCafeMenuModal").classList.add("hidden");
        document.body.classList.add("visiting-cafe");
        updateVisitingCafeBanner();
        document.getElementById("rankModal").classList.add("hidden");
      } catch (error) {
        console.error("Could not load public cafe:", error);
        showToast("카페 정보를 불러오지 못했습니다. Firebase 규칙을 확인하세요.", "rose");
      }
    };

    window.showVisitedCafeMenu = () => {
      if (!visitingCafe) return;
      const menuList = document.getElementById("visitedCafeMenuList");
      const menuItems = visitingCafe.menus
        .filter(menu => menu && typeof menu.name === "string")
        .map(menu => `
          <div class="flex items-center justify-between gap-3 rounded-xl border border-stone-800 bg-stone-950 p-3">
            <div class="min-w-0">
              <div class="font-bold text-amber-100">${menu.isSignature ? "⭐ " : ""}${escapeHtml(menu.icon || (menu.category === "dessert" ? "🍰" : "☕"))} ${escapeHtml(menu.name)}${menu.category === "dessert" ? `<span class="ml-1 rounded-full border border-rose-500/40 bg-rose-400/10 px-1.5 py-0.5 text-[9px] font-black text-rose-200">디저트</span>` : ""}${menu.isSignature ? `<span class="ml-1 rounded-full border border-amber-500/40 bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-black text-amber-200">시그니처</span>` : ""}</div>
              ${menu.isSignature ? `<div class="mt-1 text-[10px] text-amber-300">출시가 ${Math.max(0, Math.round(Number(menu.basePrice ?? menu.price) || 0)).toLocaleString()}원 → 유행가 ${Math.max(0, Math.round(Number(menu.price) || 0)).toLocaleString()}원 (+${Math.max(0, Math.round(Number(menu.priceIncrease) || 0)).toLocaleString()}원)</div>` : ""}
              ${menu.tierBadge ? `<div class="mt-1 text-[10px] text-stone-400">${escapeHtml(menu.tierBadge)}</div>` : ""}
            </div>
            <span class="shrink-0 font-black text-emerald-300">${Math.max(0, Math.round(Number(menu.price) || 0)).toLocaleString()}원</span>
          </div>
        `).join("");
      menuList.innerHTML = menuItems || `<p class="py-8 text-center text-sm text-stone-400">아직 공개된 메뉴가 없습니다.</p>`;
      document.getElementById("visitedCafeMenuTitle").textContent = `${visitingCafe.cafeName} 메뉴판`;
      document.getElementById("visitedCafeMenuModal").classList.remove("hidden");
    };

    window.likeVisitedCafe = async () => {
      if (!visitingCafe || !db) return;
      const playerId = visitingCafe.playerId;
      const likedIds = getLikedCafeIds();
      if (likedIds.includes(playerId)) return showToast("이 카페에는 이미 좋아요를 눌렀습니다.", "amber");
      try {
        const profileRef = doc(db, "publicCafes", playerId);
        const likes = await runTransaction(db, async transaction => {
          const snapshot = await transaction.get(profileRef);
          if (!snapshot.exists()) throw new Error("방문 중인 카페 정보를 찾을 수 없습니다.");
          const nextLikes = Math.max(0, Number(snapshot.data().likes) || 0) + 1;
          transaction.set(profileRef, { likes: nextLikes }, { merge: true });
          return nextLikes;
        });
        likedIds.push(playerId);
        localStorage.setItem(`metroCafeLikes:${state.playerId}`, JSON.stringify(likedIds));
        visitingCafe.likes = likes;
        visitingCafeStatus = "좋아요를 남겼어요.";
        updateVisitingCafeBanner();
      } catch (error) {
        console.error("Could not like public cafe:", error);
        visitingCafeStatus = "좋아요를 저장하지 못했습니다. Firebase 규칙을 확인하세요.";
        updateVisitingCafeBanner();
      }
    };

    window.returnToMyCafe = () => {
      visitingCafe = null;
      visitingCafeStatus = "";
      document.body.classList.remove("visiting-cafe");
      document.getElementById("visitingCafeBanner").classList.add("hidden");
      document.getElementById("visitedCafeMenuModal").classList.add("hidden");
      updateHUD();
    };

    function renderLedgerModal() {
      const loc = getCurrentLocation();
      const ownsHqBuilding = state.buildings.includes(state.hqLocationId);
      document.getElementById("ledgerPlayerId").textContent = state.playerId || "-";
      document.getElementById("ledgerNickname").textContent = state.nickname || "-";
      document.getElementById("ledgerCash").textContent = `${state.cash.toLocaleString()}원`;
      document.getElementById("ledgerNetWorth").textContent = `${calculateNetWorth().toLocaleString()}원`;
      document.getElementById("ledgerRent").textContent = ownsHqBuilding ? "0원 (자가 건물)" : `-${loc.rent.toLocaleString()}원`;
    }

    window.switchOnboardTab = (tab) => {
      const isNew = tab === "new";
      document.getElementById("onboardNewForm").classList.toggle("hidden", !isNew);
      document.getElementById("onboardLoadForm").classList.toggle("hidden", isNew);
      document.getElementById("tabNewBtn").className = isNew
        ? "py-2 rounded-xl text-xs font-extrabold bg-amber-600 text-white transition"
        : "py-2 rounded-xl text-xs font-bold text-stone-400 hover:text-white transition";
      document.getElementById("tabLoadBtn").className = !isNew
        ? "py-2 rounded-xl text-xs font-extrabold bg-sky-600 text-white transition"
        : "py-2 rounded-xl text-xs font-bold text-stone-400 hover:text-white transition";
    };

    window.fillRandomCafeName = () => {
      const adj = ["달빛", "연남", "오후세시", "구름", "한강뷰", "골목길", "창가자리", "버터크림", "소금빵", "노을빛"];
      const noun = ["로스터스", "커피방앗간", "다방", "에스프레소바", "산책카페", "테라스", "브루잉하우스"];
      const name = `${adj[Math.floor(Math.random() * adj.length)]} ${noun[Math.floor(Math.random() * noun.length)]}`;
      document.getElementById("regCafeName").value = name;
    };

    window.handleVerifyAndOpenMap = async () => {
      if (window.isServerVersionNewer) {
        showToast("새 버전이 확인되어 이 버전에서는 매장을 개업할 수 없습니다.", "rose");
        return;
      }
      const playerId = document.getElementById("regPlayerId").value.trim().toLowerCase();
      const nickname = document.getElementById("regNickname").value.trim();
      const pin = document.getElementById("regPin").value.trim();
      const cafeName = document.getElementById("regCafeName").value.trim();
      const errEl = document.getElementById("onboardNewError");
      const btn = document.getElementById("createCafeBtn");

      if (!/^[a-z0-9_]{4,16}$/.test(playerId)) {
        errEl.textContent = "고유 아이디는 영문 소문자·숫자·밑줄(_) 4~16자로 입력하세요.";
        return;
      }
      if (!nickname || nickname.length < 2) {
        errEl.textContent = "사장님 닉네임을 2글자 이상 입력하세요.";
        return;
      }
      if (!/^[0-9]{4}$/.test(pin)) {
        errEl.textContent = "4자리 숫자 PIN을 입력하세요.";
        return;
      }
      if (!cafeName || cafeName.length < 2) {
        errEl.textContent = "카페 상호명을 2글자 이상 입력하세요.";
        return;
      }

      btn.disabled = true;
      btn.textContent = "아이디 및 상호명 중복 확인 중...";
      errEl.textContent = "";

      try {
        if (db) {
          const userSnap = await getDoc(doc(db, "cafeUsers", playerId));
          if (userSnap.exists()) {
            errEl.textContent = "이미 사용 중인 사장님 아이디입니다. 다른 아이디를 입력해 주세요.";
            return;
          }
          const nameKey = normalizedCafeNameKey(cafeName);
          const nameSnap = await getDoc(doc(db, "cafeNames", nameKey));
          if (nameSnap.exists()) {
            errEl.textContent = "이미 등록된 카페 상호명입니다. 다른 이름을 입력해 주세요.";
            return;
          }
        }

        pendingSignupData = { playerId, nickname, pin, cafeName };
        isInitialLocationSelection = true;
        selectedMapLocId = "incheon_guwol";

        document.getElementById("onboardingModal").classList.add("hidden");
        document.getElementById("initialMapBanner").classList.remove("hidden");
        document.getElementById("mapCloseBtn").classList.add("hidden");
        openModal("mapModal");
        focusMapRegion("all");
      } catch (e) {
        console.error(e);
        errEl.textContent = `중복 확인 중 오류가 발생했습니다: ${e && e.message ? e.message : "Firebase 설정을 확인하세요."}`;
      } finally {
        btn.disabled = false;
        btn.textContent = "중복 확인 후 지도에서 상권 고르기 →";
      }
    };

    window.confirmInitialLocation = async (locId) => {
      if (window.isServerVersionNewer) {
        showToast("새 버전이 확인되어 매장 저장이 차단되었습니다. 지금 업데이트해 주세요.", "rose");
        return;
      }
      if (!pendingSignupData) return;
      const locObj = METRO_LOCATIONS.find(l => l.id === locId);
      if (!locObj || getOpeningDeposit(locObj) > 8000000) {
        return showToast("초기 자본금(800만 원) 이내의 상권을 선택해 주세요!", "rose");
      }

      const { playerId, nickname, pin, cafeName } = pendingSignupData;
      state.playerId = playerId;
      state.nickname = nickname;
      state.pin = pin;
      state.cafeName = cafeName;
      state.hqLocationId = locObj.id;
      state.activeViewLocationId = locObj.id;
      state.cash = 8000000 - getOpeningDeposit(locObj);
      state.emergencyLoanBalance = 0;
      state.emergencyLoanInstallmentsRemaining = 0;
      state.v1071CashRescueDone = true;
      state.day = 1;
      state.seasonIdx = 0;
      state.reputation = 15;
      state.repProgress = 0;
      state.tutorialCompleted = false;
      state.tutorialRewardPaid = false;
      state.handsOnTutorial = { active: false, step: 0, phase: "" };
      state.startupSupportEligible = true;
      state.startupSupportEndingNoticeShown = false;
      state.startupCreditBalance = 0;
      state.lastRentSupportDiscount = 0;
      state.ingredientStock = {
        milk: 15,
        vanilla_syrup: 15,
        whipping_cream: 15,
        strawberry_base: 15,
        lemon_syrup: 15,
        fresh_strawberry: 15
      };
      state.freshness = {};
      state.hqDepositPaid = getOpeningDeposit(locObj);
      state.gameVersion = GAME_VERSION;
      state.lastActiveAt = Date.now();
      state.minuteOfDay = 480;
      selectedMapLocId = locObj.id;
      if (typeof window.ensureV106State === "function") window.ensureV106State();
      window.setCafeStateReady(true);

      try {
        if (db) {
          const nameKey = normalizedCafeNameKey(cafeName);
          await setDoc(doc(db, "cafeNames", nameKey), {
            playerId,
            cafeName,
            createdAt: Date.now()
          }, { merge: true });
          await saveCloudProgress(false);
        } else {
          setCloudStatus("기기 로컬 저장 중 · Firebase 설정이 필요합니다.", "not-configured");
        }
      } catch (e) {
        console.error("Initial cloud save failed:", e);
        setCloudStatus("매장은 열었지만 Firebase 저장에 실패했습니다.", "error");
      }

      if (!window.isServerVersionNewer) {
        localStorage.setItem("metroCafeSession", JSON.stringify({ playerId }));
        localStorage.setItem("metroCafeLocalSave", JSON.stringify(window.serializeCafeState()));
      }
      isInitialLocationSelection = false;
      pendingSignupData = null;

      document.getElementById("initialMapBanner").classList.add("hidden");
      document.getElementById("mapCloseBtn").classList.remove("hidden");
      closeModal("mapModal");
      window.setCafeStateReady(true);

      updateHUD();
      showToast(`🎉 '${locObj.region} ${locObj.name}'에 '${state.cafeName}' 개업 완료!`, "amber");
      if (typeof openTutorialModal === "function") {
        openTutorialModal(false);
      }
      setTimeout(() => spawnCustomer(), 2500);
    };

    window.handleLoadCafe = async () => {
      if (window.isServerVersionNewer) {
        showToast("새 버전이 확인되어 매장 저장·정산이 차단되었습니다. 지금 업데이트해 주세요.", "rose");
        return;
      }
      const playerId = document.getElementById("loginPlayerId").value.trim().toLowerCase();
      const pin = document.getElementById("loginPin").value.trim();
      const errEl = document.getElementById("onboardLoadError");
      const btn = document.getElementById("loadCafeBtn");
      const previouslyReady = window.isCafeStateReady();

      if (!/^[a-z0-9_]{4,16}$/.test(playerId) || !/^[0-9]{4}$/.test(pin)) {
        errEl.textContent = "사장님 아이디와 4자리 숫자 PIN을 정확히 입력하세요.";
        return;
      }

      btn.disabled = true;
      btn.textContent = "로그인 중...";
      errEl.textContent = "";
      window.setCafeStateReady(false);
      let loadedSuccessfully = false;

      try {
        let loaded = null;
        if (db) {
          const snap = await getDoc(doc(db, "cafeUsers", playerId));
          if (!snap.exists()) {
            errEl.textContent = "존재하지 않는 사장님 아이디입니다.";
            return;
          }
          const data = snap.data();
          if (String(data.pin || "") !== pin) {
            errEl.textContent = "4자리 PIN 번호가 일치하지 않습니다.";
            return;
          }
          loaded = data.saveState ? JSON.parse(data.saveState) : null;
        } else {
          const localRaw = localStorage.getItem("metroCafeLocalSave");
          if (localRaw) {
            const parsed = JSON.parse(localRaw);
            if (parsed.playerId === playerId && String(parsed.pin || "") === pin) {
              loaded = parsed;
            }
          }
        }

        if (!loaded) {
          errEl.textContent = "저장된 매장 데이터를 찾을 수 없습니다. Firebase 설정을 확인하세요.";
          return;
        }

        if (db) {
          try {
            const localRaw = localStorage.getItem("metroCafeLocalSave");
            const localSave = localRaw ? JSON.parse(localRaw) : null;
            if (localSave && localSave.playerId === playerId && String(localSave.pin || "") === pin
              && Number(localSave.lastActiveAt) > Number(loaded.lastActiveAt || 0)) {
              loaded = localSave;
            }
          } catch (e) {
            console.warn("Local save freshness check failed:", e);
          }
        }

        state = { ...state, ...loaded, playerId, pin };
        // v10.5: 저장된 버전 정보가 없으면 v10.4 이하 세이브로 간주 (기본값 "10.5"가 덮어쓰지 않도록 명시 지정)
        state.gameVersion = (loaded && typeof loaded.gameVersion === "string") ? loaded.gameVersion : "10.4";
        state.hqDepositPaid = (loaded && loaded.hqDepositPaid !== undefined) ? loaded.hqDepositPaid : null;
        migrateLoadedMenuState(loaded);
        state.marketPriceVersion = Number(loaded.marketPriceVersion) || 0;
        ensureMarket(false);
        if (!state.branchConcepts || typeof state.branchConcepts !== "object") state.branchConcepts = {};
        // v10.5 신규 필드 기본값 초기화 + 구버전 세이브 마이그레이션 (branchLevels, lastActiveAt, seenPatchVersion 등이 undefined여도 안전)
        if (typeof ensureExpansionState === "function") ensureExpansionState();
        if (typeof window.ensureV106State === "function") window.ensureV106State();
        if (typeof window.ensureV1071State === "function") window.ensureV1071State();
        if (typeof window.ensureRoomDecorState === "function") window.ensureRoomDecorState();
        if (typeof window.normalizePendingIngredientDeliveries === "function") window.normalizePendingIngredientDeliveries();
        if (!state.ownedFurniture) state.ownedFurniture = ["table_wood_2"];
        if (!state.placedFurniture) {
          state.placedFurniture = { slotLeft: "table_wood_2", slotCenter: "table_wood_2", slotRight: "table_wood_2", decorLeft: null, decorRight: null };
        }
        if (!("decorWallRight" in state.placedFurniture)) state.placedFurniture.decorWallRight = null;
        if (!/^#[0-9a-f]{6}$/i.test(state.floorColor || "")) state.floorColor = "#784b2b";
        if (!/^#[0-9a-f]{6}$/i.test(state.wallColor || "")) state.wallColor = "#3d2213";
        state.floorPaintOwned = state.floorPaintOwned === true;
        state.wallPaintOwned = state.wallPaintOwned === true;
        const savedMinuteOfDay = Number(state.minuteOfDay);
        if (!Number.isFinite(savedMinuteOfDay) || savedMinuteOfDay < 0 || savedMinuteOfDay >= 1440) {
          state.minuteOfDay = 480;
        } else {
          state.minuteOfDay = savedMinuteOfDay;
        }
        selectedMapLocId = state.hqLocationId;

        ["onboardingModal", "loginModal", "startOverlay"].forEach(id => {
          const overlay = document.getElementById(id);
          if (overlay) {
            overlay.classList.add("hidden");
            overlay.style.display = "none";
          }
        });
        if (!window.isServerVersionNewer && typeof window.processOfflineProgress === "function") {
          await window.processOfflineProgress();
        }
        window.setCafeStateReady(true);
        if (!window.isServerVersionNewer) {
          localStorage.setItem("metroCafeSession", JSON.stringify({ playerId }));
          localStorage.setItem("metroCafeLocalSave", JSON.stringify(window.serializeCafeState()));
          saveCloudProgress(false).catch(error => console.error("Login cloud save failed:", error));
        }
        SoundEngine.syncWeatherAudio();
        updateHUD();
        setCloudStatus("클라우드 저장을 불러왔습니다.", "synced");
        showToast(`☁️ '${state.cafeName}' 매장 데이터를 성공적으로 불러왔습니다!`, "sky");
        if (typeof window.consumeV105MigrationNotice === "function" && window.consumeV105MigrationNotice()) {
          showToast("📢 v10.7.12 렌더링 긴급 복구 업데이트가 적용됩니다.", "amber");
        }
        loadedSuccessfully = true;
      } catch (e) {
        console.error(e);
        setCloudStatus("매장 불러오기 실패 · Firebase 설정을 확인하세요.", "error");
        errEl.textContent = `불러오기 실패: ${e && e.message ? e.message : "아이디와 PIN을 확인하세요."}`;
      } finally {
        if (!loadedSuccessfully) {
          window.setCafeStateReady(previouslyReady);
          btn.disabled = false;
          btn.textContent = "☁️ 클라우드에서 매장 불러오기";
        }
      }
    };

    async function saveCloudProgress(notify = false) {
      if (!window.isCafeStateReady()) return false;
      if (window.isServerVersionNewer) {
        if (notify) showToast("새 버전이 확인되어 이 버전에서는 저장할 수 없습니다. 지금 업데이트해 주세요.", "rose");
        return false;
      }
      if (!state.playerId) return false;
      state.lastActiveAt = Date.now();
      const serializedState = JSON.stringify(window.serializeCafeState());
      try {
        localStorage.setItem("metroCafeLocalSave", serializedState);
        localSaveSequence++;
      } catch (e) {
        console.error("Local save failed:", e);
        setCloudStatus("기기 저장 실패 · 저장 공간을 확인해 주세요.", "error");
        if (notify) showToast("⚠️ 기기 저장에 실패했습니다. 저장 공간을 확인해 주세요.", "rose");
        return false;
      }

      if (!db) {
        setCloudStatus("기기에 저장됨 · Firebase 설정 후 클라우드 동기화 가능", "not-configured");
        if (notify) showToast("💾 이 기기에 저장했습니다. js/firebase-config.js 설정 시 클라우드 동기화됩니다.", "amber");
        return true;
      }
      try {
        setCloudStatus("Firebase에 저장 중...", "saving");
        const netWorth = calculateNetWorth();
        await setDoc(doc(db, "cafeUsers", state.playerId), {
          playerId: state.playerId,
          pin: state.pin || "",
          nickname: state.nickname,
          cafeName: state.cafeName,
          saveState: serializedState,
          updatedAt: Date.now()
        }, { merge: true });

        if (window.isServerVersionNewer) return false;
        await setDoc(doc(db, "rankings", state.playerId), {
          playerId: state.playerId,
          nickname: state.nickname,
          cafeName: state.cafeName,
          hqLocationId: state.hqLocationId,
          netWorth,
          updatedAt: Date.now()
        }, { merge: true });
      } catch (e) {
        console.error("Cloud save failed:", e);
        setCloudStatus("클라우드 저장 실패 · 기기 저장은 유지됩니다.", "error");
        if (notify) showToast("⚠️ 클라우드 저장에 실패했습니다. 네트워크와 Firestore 규칙을 확인하세요.", "rose");
        return false;
      }

      let profileSyncFailed = false;
      if (window.isServerVersionNewer) return false;
      try {
        await syncPublicCafeProfile();
      } catch (e) {
        profileSyncFailed = true;
        console.error("Public cafe profile sync failed:", e);
      }
      setCloudStatus(
        profileSyncFailed
          ? "클라우드 저장 완료 · 공개 카페 프로필 동기화 실패"
          : `최근 클라우드 동기화: ${new Date().toLocaleTimeString()}`,
        profileSyncFailed ? "partial" : "synced"
      );
      if (notify) {
        showToast(
          profileSyncFailed
            ? "☁️ 게임 저장은 완료했지만 공개 카페 정보 동기화에 실패했습니다."
            : "☁️ 클라우드에 안전하게 저장되었습니다!",
          profileSyncFailed ? "amber" : "emerald"
        );
      }
      return true;
    }

    let localSaveSequence = 0;
    window.manualCloudSave = async () => {
      const previousSequence = localSaveSequence;
      const cloudSaved = await saveCloudProgress(false);
      if (localSaveSequence !== previousSequence) {
        showToast(
          `${cloudSaved ? "💾 저장 완료" : "💾 기기 저장 완료 · 클라우드 동기화 실패"} · ${new Date().toLocaleTimeString()}`,
          cloudSaved ? "emerald" : "amber"
        );
      } else {
        showToast("⚠️ 저장하지 못했습니다. 로그인 상태와 저장 공간을 확인해 주세요.", "rose");
      }
    };
    window.saveGame = () => saveCloudProgress(false);

    function saveOnBackground() {
      if (!window.isCafeStateReady() || window.isServerVersionNewer || !state || !state.playerId) return;
      state.lastActiveAt = Date.now();
      try {
        localStorage.setItem("metroCafeLocalSave", JSON.stringify(window.serializeCafeState()));
      } catch (e) {
        console.error("Background local save failed:", e);
      }
      saveCloudProgress(false);
    }

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        saveOnBackground();
      } else if (window.isCafeStateReady() && state && state.playerId && typeof window.processOfflineProgress === "function") {
        window.processOfflineProgress().catch(error => {
          console.error("Offline settlement failed:", error);
          showToast("오프라인 정산에 실패했습니다. 저장 데이터를 확인해 주세요.", "rose");
        });
      }
    });
    window.addEventListener("pagehide", saveOnBackground);

    window.logoutAndSwitchAccount = () => {
      localStorage.removeItem("metroCafeSession");
      window.setCafeStateReady(false);
      state.playerId = "";
      const loadButton = document.getElementById("loadCafeBtn");
      if (loadButton) {
        loadButton.disabled = false;
        loadButton.textContent = "☁️ 클라우드에서 매장 불러오기";
      }
      closeModal("ledgerModal");
      const onboarding = document.getElementById("onboardingModal");
      onboarding.style.display = "";
      onboarding.classList.remove("hidden");
      switchOnboardTab("load");
    };

    const LOCAL_RANKINGS_KEY = "metroCafeLocalRankings";
    const RANKING_FETCH_TIMEOUT_MS = 8000;

    function normalizeRankingRow(value, fallbackId = "") {
      const row = value && typeof value === "object" ? value : {};
      const rawWorth = row.netWorth ?? row.totalAssets ?? row.money ?? 0;
      const netWorth = Number(rawWorth);
      return {
        playerId: String(row.playerId || fallbackId || ""),
        nickname: String(row.nickname || "사장님"),
        cafeName: String(row.cafeName || "이름 없는 카페"),
        hqLocationId: String(row.hqLocationId || ""),
        reputation: Math.max(0, Number(row.reputation) || 0),
        netWorth: Number.isFinite(netWorth) ? netWorth : 0,
        updatedAt: Number(row.updatedAt) || 0
      };
    }

    function readLocalRankingRows() {
      let rows = [];
      try {
        const cached = JSON.parse(localStorage.getItem(LOCAL_RANKINGS_KEY) || "[]");
        if (Array.isArray(cached)) rows = cached.map(row => normalizeRankingRow(row));
        const saved = JSON.parse(localStorage.getItem("metroCafeLocalSave") || "null");
        if (saved && typeof saved === "object" && saved.playerId) {
          const current = normalizeRankingRow({
            playerId: saved.playerId,
            nickname: saved.nickname,
            cafeName: saved.cafeName,
            hqLocationId: saved.hqLocationId,
            reputation: saved.reputation,
            netWorth: Number(saved.cash) || 0,
            updatedAt: saved.lastActiveAt
          });
          const existingIndex = rows.findIndex(row => row.playerId === current.playerId);
          if (existingIndex >= 0) rows[existingIndex] = { ...rows[existingIndex], ...current };
          else rows.push(current);
        }
        if (state && state.playerId) {
          const current = normalizeRankingRow({
            playerId: state.playerId,
            nickname: state.nickname,
            cafeName: state.cafeName,
            hqLocationId: state.hqLocationId,
            reputation: state.reputation,
            netWorth: calculateNetWorth(),
            updatedAt: Date.now()
          });
          const existingIndex = rows.findIndex(row => row.playerId === current.playerId);
          if (existingIndex >= 0) rows[existingIndex] = current;
          else rows.push(current);
        }
      } catch (error) {
        console.warn("Local ranking cache could not be read:", error);
      }
      return rows;
    }

    function writeLocalRankingRows(rows) {
      try {
        localStorage.setItem(LOCAL_RANKINGS_KEY, JSON.stringify(rows.slice(0, 100)));
      } catch (error) {
        console.warn("Local ranking cache could not be saved:", error);
      }
    }

    function withRankingTimeout(promise) {
      let timer;
      return Promise.race([
        promise,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("Ranking request timed out")), RANKING_FETCH_TIMEOUT_MS);
        })
      ]).finally(() => clearTimeout(timer));
    }

    function renderRankingRows(listEl, rows, publicCafes, notice = "") {
      if (!rows.length) {
        listEl.innerHTML = `<div class="text-center text-stone-400 py-8">${notice ? `${escapeHtml(notice)}<br>` : ""}아직 표시할 랭킹 기록이 없습니다.</div>`;
        return;
      }
      const sorted = rows
        .map(row => normalizeRankingRow(row))
        .sort((a, b) => b.netWorth - a.netWorth || b.reputation - a.reputation);
      listEl.innerHTML = `${notice ? `<div class="rounded-xl border border-amber-800/60 bg-amber-950/30 p-2 text-center text-[10px] text-amber-200">${escapeHtml(notice)}</div>` : ""}
        ${sorted.slice(0, 30).map((r, idx) => {
          const isMe = Boolean(state.playerId) && r.playerId === state.playerId;
          const publicCafe = publicCafes.get(r.playerId);
          const loc = METRO_LOCATIONS.find(l => l.id === r.hqLocationId);
          const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}위`;
          return `
            <div class="bg-stone-950 border ${isMe ? "border-amber-500" : "border-stone-800"} rounded-2xl p-3 flex items-center justify-between">
              <div class="flex items-center gap-2.5 min-w-0">
                <span class="font-black text-amber-300 w-7 text-center shrink-0">${medal}</span>
                <div class="truncate">
                  <div class="font-extrabold text-white truncate">${escapeHtml(r.cafeName)} ${isMe ? "<span class='text-amber-400'>(나)</span>" : ""}</div>
                  <div class="text-[11px] text-stone-400">${escapeHtml(r.nickname)} · ${loc ? escapeHtml(loc.name) : "수도권"} · 평판 ${Math.round(r.reputation)}</div>
                </div>
              </div>
              <div class="flex shrink-0 flex-col items-end gap-1">
                <div class="font-black text-emerald-400">${r.netWorth.toLocaleString()}원</div>
                ${!isMe && r.playerId && publicCafe ? `<button onclick="visitCafe(this.dataset.playerId)" data-player-id="${escapeHtml(r.playerId)}" class="rounded-lg bg-violet-700 px-2 py-1 text-[10px] font-bold text-white hover:bg-violet-600">🚪 놀러가기</button>` : ""}
                ${publicCafe ? `<span class="text-[10px] text-rose-300">❤️ ${Math.max(0, Number(publicCafe.likes) || 0)}</span>` : ""}
              </div>
            </div>
          `;
        }).join("")}`;
    }

    async function loadRankings() {
      const listEl = document.getElementById("rankingList");
      if (!listEl) return;
      listEl.innerHTML = `<div class="text-center text-stone-400 py-8">실시간 전국 랭킹 불러오는 중...</div>`;
      const localRows = readLocalRankingRows();
      const publicCafes = new Map();
      try {
        if (!db) throw new Error("Firebase is not configured");
        // Unordered collection reads avoid requiring Firestore orderBy indexes.
        const snap = await withRankingTimeout(getDocs(collection(db, "rankings")));
        const rows = [];
        snap.forEach(docSnap => rows.push(normalizeRankingRow(docSnap.data(), docSnap.id)));
        const merged = new Map(localRows.map(row => [row.playerId, row]));
        rows.forEach(row => merged.set(row.playerId, row));
        const sortedRows = [...merged.values()].sort((a, b) => b.netWorth - a.netWorth);
        writeLocalRankingRows(sortedRows);
        try {
          const publicSnap = await withRankingTimeout(getDocs(collection(db, "publicCafes")));
          publicSnap.forEach(docSnap => publicCafes.set(docSnap.id, docSnap.data() || {}));
        } catch (error) {
          console.warn("Public cafe profiles unavailable for ranking:", error);
        }
        renderRankingRows(listEl, sortedRows, publicCafes);
      } catch (error) {
        console.error("Ranking load failed; showing local records:", error);
        const localRowsWithCurrent = readLocalRankingRows();
        renderRankingRows(
          listEl,
          localRowsWithCurrent,
          publicCafes,
          state.playerId ? "실시간 연결이 지연되거나 제한되어 저장된 랭킹 기록을 표시합니다." : "로그인하지 않아 기기에 저장된 랭킹 기록만 표시합니다."
        );
      }
    }
