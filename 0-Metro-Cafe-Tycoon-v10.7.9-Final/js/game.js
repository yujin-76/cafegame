// 초기화 · Firebase 연결 · 게임 데이터와 상태
import { createCafeRenderer, drawRoomDecor } from "./graphics.js";
    import { createEconomySystem, MAX_CAFE_MENUS } from "./economy.js";
    import { FURNITURE_CATALOG, ROOM_DECOR_CATALOG, ROOM_WALLPAPER_PRESETS, ROOM_FLOOR_PRESETS, getFurnitureById, getFurnitureSeatAnchors } from "./furniture.js";
    import { INGREDIENT_CATALOG, INGREDIENT_CATEGORIES, getIngredientById, evaluateCustomRecipe, evaluateCustomDessertRecipe } from "./ingredients.js";
    import { firebaseConfig } from "./firebase-config.js";

    import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
    import { getFirestore, doc, getDoc, setDoc, collection, getDocs, runTransaction } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

    let db = null;
    let firebaseConnectionState = "not-configured";

    function setCloudStatus(message, status = firebaseConnectionState) {
      firebaseConnectionState = status;
      const statusEl = document.getElementById("cloudStatusText");
      if (statusEl) {
        statusEl.textContent = message;
        statusEl.dataset.firebaseStatus = status;
      }
    }

    function hasFirebaseWebConfig(config) {
      const requiredKeys = ["apiKey", "authDomain", "projectId", "appId"];
      return requiredKeys.every(key => {
        const value = typeof config[key] === "string" ? config[key].trim() : "";
        return value && !/^(YOUR_|CHANGE_ME|DUMMY)/i.test(value);
      });
    }

    window.getFirebaseConnectionState = () => firebaseConnectionState;
    window.setCloudStatus = setCloudStatus;

    if (hasFirebaseWebConfig(firebaseConfig)) {
      try {
        const app = initializeApp(firebaseConfig);
        db = getFirestore(app);
        setCloudStatus("Firebase Firestore 연결 준비 완료", "initialized");
      } catch (e) {
        setCloudStatus("Firebase 초기화 실패 · 설정값을 확인하세요.", "error");
        console.error("Firebase initialization failed:", e);
      }
    } else {
      setCloudStatus("Firebase 설정 필요 · js/firebase-config.js를 입력하세요.", "not-configured");
    }

    // ==================== 전국 42개 주요 상권 데이터 & 추천 4곳 ====================
    const RECOMMENDED_START_IDS = ["incheon_guwol", "incheon_bupyeong", "gg_suwon", "seoul_sillim"];

    const METRO_LOCATIONS = [
      { id: "incheon_guwol", region: "인천", name: "구월동 로데오", x: 265, y: 505, mult: 1.15, deposit: 4000000, rent: 900000, branchPrice: 18000000, buildingPrice: 95000000 },
      { id: "incheon_bupyeong", region: "인천", name: "부평 문화의거리", x: 325, y: 445, mult: 1.25, deposit: 4500000, rent: 1050000, branchPrice: 22000000, buildingPrice: 110000000 },
      { id: "incheon_songdo", region: "인천", name: "송도 센트럴파크", x: 235, y: 575, mult: 1.60, deposit: 9500000, rent: 2100000, branchPrice: 45000000, buildingPrice: 240000000 },
      { id: "incheon_cheongna", region: "인천", name: "청라 커낼웨이", x: 240, y: 380, mult: 1.35, deposit: 6000000, rent: 1350000, branchPrice: 28000000, buildingPrice: 145000000 },
      { id: "incheon_yeongjong", region: "인천", name: "영종도 을왕리", x: 135, y: 445, mult: 1.50, deposit: 7500000, rent: 1600000, branchPrice: 36000000, buildingPrice: 185000000 },
      { id: "incheon_ganghwa", region: "인천", name: "강화도 조양방직", x: 155, y: 245, mult: 1.40, deposit: 5800000, rent: 1200000, branchPrice: 29000000, buildingPrice: 140000000 },

      { id: "seoul_hongdae", region: "서울", name: "홍대·연남동", x: 455, y: 360, mult: 2.15, deposit: 18000000, rent: 3800000, branchPrice: 85000000, buildingPrice: 480000000 },
      { id: "seoul_seongsu", region: "서울", name: "성수동 카페거리", x: 605, y: 375, mult: 2.35, deposit: 22000000, rent: 4500000, branchPrice: 110000000, buildingPrice: 620000000 },
      { id: "seoul_gangnam", region: "서울", name: "강남역 테헤란로", x: 580, y: 465, mult: 2.60, deposit: 30000000, rent: 6200000, branchPrice: 150000000, buildingPrice: 880000000 },
      { id: "seoul_apgujeong", region: "서울", name: "압구정 로데오", x: 590, y: 412, mult: 2.50, deposit: 28000000, rent: 5800000, branchPrice: 140000000, buildingPrice: 820000000 },
      { id: "seoul_jamsil", region: "서울", name: "잠실 송리단길", x: 660, y: 435, mult: 2.10, deposit: 17500000, rent: 3600000, branchPrice: 82000000, buildingPrice: 460000000 },
      { id: "seoul_yeouido", region: "서울", name: "여의도 더현대", x: 460, y: 415, mult: 2.05, deposit: 16500000, rent: 3500000, branchPrice: 78000000, buildingPrice: 430000000 },
      { id: "seoul_itaewon", region: "서울", name: "이태원·한남동", x: 530, y: 405, mult: 2.20, deposit: 19500000, rent: 4100000, branchPrice: 92000000, buildingPrice: 520000000 },
      { id: "seoul_ikseon", region: "서울", name: "종로 익선동", x: 525, y: 345, mult: 1.95, deposit: 14500000, rent: 3100000, branchPrice: 68000000, buildingPrice: 370000000 },
      { id: "seoul_euljiro", region: "서울", name: "을지로 힙지로", x: 555, y: 372, mult: 1.90, deposit: 13500000, rent: 2900000, branchPrice: 64000000, buildingPrice: 350000000 },
      { id: "seoul_bukchon", region: "서울", name: "삼청동·북촌", x: 515, y: 310, mult: 1.85, deposit: 13000000, rent: 2750000, branchPrice: 60000000, buildingPrice: 330000000 },
      { id: "seoul_kondae", region: "서울", name: "건대입구", x: 645, y: 390, mult: 1.80, deposit: 12000000, rent: 2600000, branchPrice: 56000000, buildingPrice: 310000000 },
      { id: "seoul_sinchon", region: "서울", name: "신촌·이대", x: 485, y: 345, mult: 1.70, deposit: 10500000, rent: 2300000, branchPrice: 48000000, buildingPrice: 265000000 },
      { id: "seoul_magok", region: "서울", name: "마곡 식물원", x: 395, y: 375, mult: 1.65, deposit: 9500000, rent: 2050000, branchPrice: 44000000, buildingPrice: 240000000 },
      { id: "seoul_mokdong", region: "서울", name: "목동 오목교", x: 420, y: 425, mult: 1.60, deposit: 9000000, rent: 1950000, branchPrice: 42000000, buildingPrice: 225000000 },
      { id: "seoul_sillim", region: "서울", name: "신림 샤로수길", x: 495, y: 468, mult: 1.50, deposit: 5500000, rent: 1300000, branchPrice: 32000000, buildingPrice: 175000000 },
      { id: "seoul_nowon", region: "서울", name: "노원 문화의거리", x: 615, y: 280, mult: 1.45, deposit: 5200000, rent: 1200000, branchPrice: 29000000, buildingPrice: 155000000 },
      { id: "seoul_hyehwa", region: "서울", name: "대학로 혜화", x: 565, y: 322, mult: 1.75, deposit: 11000000, rent: 2400000, branchPrice: 50000000, buildingPrice: 280000000 },
      { id: "seoul_garosu", region: "서울", name: "신사 가로수길", x: 552, y: 432, mult: 2.30, deposit: 21000000, rent: 4400000, branchPrice: 105000000, buildingPrice: 590000000 },

      { id: "gg_suwon", region: "경기", name: "수원 행궁동", x: 540, y: 675, mult: 1.65, deposit: 5500000, rent: 1250000, branchPrice: 34000000, buildingPrice: 185000000 },
      { id: "gg_pangyo", region: "경기", name: "성남 판교", x: 625, y: 535, mult: 2.25, deposit: 20000000, rent: 4200000, branchPrice: 98000000, buildingPrice: 550000000 },
      { id: "gg_bundang", region: "경기", name: "분당 정자동", x: 645, y: 585, mult: 1.95, deposit: 15000000, rent: 3200000, branchPrice: 72000000, buildingPrice: 390000000 },
      { id: "gg_ilsan", region: "경기", name: "고양 일산호수", x: 385, y: 285, mult: 1.55, deposit: 7800000, rent: 1700000, branchPrice: 38000000, buildingPrice: 200000000 },
      { id: "gg_bucheon", region: "경기", name: "부천 상동", x: 375, y: 445, mult: 1.40, deposit: 6200000, rent: 1400000, branchPrice: 30000000, buildingPrice: 160000000 },
      { id: "gg_anyang", region: "경기", name: "안양 범계", x: 495, y: 535, mult: 1.45, deposit: 5000000, rent: 1150000, branchPrice: 28000000, buildingPrice: 150000000 },
      { id: "gg_hanam", region: "경기", name: "하남 미사", x: 735, y: 410, mult: 1.60, deposit: 8500000, rent: 1850000, branchPrice: 40000000, buildingPrice: 215000000 },
      { id: "gg_namyangju", region: "경기", name: "남양주 팔당", x: 785, y: 350, mult: 1.75, deposit: 10500000, rent: 2250000, branchPrice: 49000000, buildingPrice: 260000000 },
      { id: "gg_uijeongbu", region: "경기", name: "의정부 행복로", x: 585, y: 215, mult: 1.35, deposit: 5500000, rent: 1250000, branchPrice: 26000000, buildingPrice: 138000000 },
      { id: "gg_gimpo", region: "경기", name: "김포 라베니체", x: 315, y: 330, mult: 1.50, deposit: 7200000, rent: 1550000, branchPrice: 35000000, buildingPrice: 180000000 },
      { id: "gg_yongin", region: "경기", name: "용인 보정동", x: 635, y: 650, mult: 1.65, deposit: 8800000, rent: 1900000, branchPrice: 42000000, buildingPrice: 220000000 },

      { id: "daejeon_dunsan", region: "충청", name: "대전 둔산동", x: 665, y: 625, mult: 1.65, deposit: 12000000, rent: 2600000, branchPrice: 62000000, buildingPrice: 340000000, mapGroup: "chungcheong_gangwon" },
      { id: "daegu_dongseongro", region: "대구", name: "대구 동성로", x: 790, y: 660, mult: 1.85, deposit: 16000000, rent: 3400000, branchPrice: 82000000, buildingPrice: 450000000, mapGroup: "yeongnam_honam_jeju" },
      { id: "gwangju_chungjangro", region: "광주", name: "광주 충장로", x: 485, y: 710, mult: 1.60, deposit: 11500000, rent: 2500000, branchPrice: 58000000, buildingPrice: 315000000, mapGroup: "yeongnam_honam_jeju" },
      { id: "gangneung_anggoak", region: "강원", name: "강릉 안목해변 커피거리", x: 905, y: 390, mult: 2.15, deposit: 26000000, rent: 5400000, branchPrice: 138000000, buildingPrice: 760000000, mapGroup: "chungcheong_gangwon", waterfront: "ocean" },
      { id: "busan_haeundae", region: "부산", name: "해운대·광안리", x: 915, y: 745, mult: 2.55, deposit: 38000000, rent: 7800000, branchPrice: 195000000, buildingPrice: 1080000000, mapGroup: "yeongnam_honam_jeju", waterfront: "ocean" },
      { id: "busan_jeonpo", region: "부산", name: "전포 카페거리", x: 850, y: 715, mult: 2.25, deposit: 30000000, rent: 6200000, branchPrice: 155000000, buildingPrice: 860000000, mapGroup: "yeongnam_honam_jeju" },
      { id: "jeju_aewol", region: "제주", name: "애월 해안도로", x: 350, y: 825, mult: 2.70, deposit: 42000000, rent: 8600000, branchPrice: 220000000, buildingPrice: 1250000000, mapGroup: "yeongnam_honam_jeju", waterfront: "ocean" }
    ];

    // ==================== v10.5 부동산 가격 개편 (Money Sink) ====================
    // 기존(v10.4) 원본 수치는 legacy* 필드로 보존합니다.
    //  - 보증금·월세: 2.5~3.0배 / 직영 지점 개설비: 3~4배 / 상가 건물 매입가: 3.5~5배
    //  - 상권 매출배율(mult)이 높을수록(강남·성수 등) 각 구간의 상단 배수를 적용합니다.
    //  - 신규 가입 초기 개업 보증금은 시작 자본(800만 원)에 맞춰 기존 값(openingDeposit)을 유지합니다.
    //  - 지점·건물의 16일 정산 수익은 기존 월세(legacyRent) 기준을 유지해 수익 인플레이션 없이 "지출"만 키웁니다.
    const GAME_VERSION = "10.7.10";
    (function applyRealEstateRepriceV105() {
      const mults = METRO_LOCATIONS.map(l => l.mult);
      const lo = Math.min(...mults);
      const hi = Math.max(...mults);
      const roundTo = (value, unit) => Math.round(value / unit) * unit;
      METRO_LOCATIONS.forEach(loc => {
        if (loc.legacyDeposit !== undefined) return; // 중복 적용 방지
        const t = hi > lo ? (loc.mult - lo) / (hi - lo) : 0;
        loc.legacyDeposit = loc.deposit;
        loc.legacyRent = loc.rent;
        loc.legacyBranchPrice = loc.branchPrice;
        loc.legacyBuildingPrice = loc.buildingPrice;
        loc.openingDeposit = loc.deposit;
        loc.deposit = roundTo(loc.legacyDeposit * (2.5 + 0.5 * t), 100000);
        loc.rent = roundTo(loc.legacyRent * (2.5 + 0.5 * t), 10000);
        loc.branchPrice = roundTo(loc.legacyBranchPrice * (3 + t), 1000000);
        loc.buildingPrice = roundTo(loc.legacyBuildingPrice * (3.5 + 1.5 * t), 5000000);
      });
    })();


    const MENU_CATALOG = [
      { id: "americano", name: "하우스 아메리카노", price: 1400, basePrice: 1400, priceIncrease: 0, cost: 0, unlocked: true, useCoffee: true, ingredients: [], popularity: 1.15, desc: "상시 구비된 스페셜티 원두로 내린 깔끔한 아메리카노 (원두 상시 무료)" }
    ];

    const UPGRADE_CATALOG = [
      { id: "auto_drip", name: "소형 브루잉 머신 (자동 추출)", baseCost: 600000, level: 1, max: 10, desc: "주기적으로 자동 커피 추출 (100~1,000원 랜덤 매출)" },
      { id: "interior", name: "원목 감성 인테리어 & 좌석", baseCost: 800000, level: 0, max: 10, desc: "매장 평판 상승 및 손님 방문 빈도 증가" },
      { id: "grinder", name: "코니컬 버 정밀 그라인더", baseCost: 1200000, level: 0, max: 8, desc: "메뉴판 가격은 유지하면서 판매 정산 매출 +10%" },
      { id: "roaster", name: "자체 소형 로스터기", baseCost: 2500000, level: 0, max: 5, desc: "단골 승격 속도 및 분위기 보너스" },
      { id: "kitchen_pro", name: "하이엔드 주방 설비 (프로 라인)", baseCost: 6000000, level: 0, max: 10, desc: "고급 주방 라인으로 판매 정산 매출 +3%/Lv (Lv.10 최대 +30%) · 중후반 재투자처" }
    ];

    // 일반 수도권 유동인구 손님 외형 풀 (매번 다채로운 시민들이 방문)
    const CROWD_APPEARANCES = [
      { label: "출근길 직장인", hairStyle: "short", hairColor: "#1c1917", skinColor: "#fed7aa", topColor: "#334155", accessory: "glasses" },
      { label: "대학생", hairStyle: "messy", hairColor: "#292524", skinColor: "#ffedd5", topColor: "#2563eb", accessory: "none" },
      { label: "동네 산책객", hairStyle: "bob", hairColor: "#451a03", skinColor: "#fed7aa", topColor: "#16a34a", accessory: "none" },
      { label: "외근 비즈니스맨", hairStyle: "short", hairColor: "#0f172a", skinColor: "#fdba74", topColor: "#1e293b", accessory: "none" },
      { label: "쇼핑 나들이객", hairStyle: "long", hairColor: "#7c2d12", skinColor: "#ffedd5", topColor: "#e11d48", accessory: "ribbon" },
      { label: "카공족 수험생", hairStyle: "messy", hairColor: "#1c1917", skinColor: "#ffedd5", topColor: "#4f46e5", accessory: "glasses" },
      { label: "주말 데이트객", hairStyle: "long", hairColor: "#5c2d16", skinColor: "#fed7aa", topColor: "#d97706", accessory: "none" },
      { label: "동네 어르신", hairStyle: "silver", hairColor: "#e7e5e4", skinColor: "#fed7aa", topColor: "#57534e", accessory: "glasses" },
      { label: "패션 피플", hairStyle: "bob", hairColor: "#9a3412", skinColor: "#ffedd5", topColor: "#9333ea", accessory: "beret" },
      { label: "IT 개발자", hairStyle: "messy", hairColor: "#292524", skinColor: "#fdba74", topColor: "#0d9488", accessory: "glasses" },
      { label: "운동 후 휴식객", hairStyle: "short", hairColor: "#1c1917", skinColor: "#fdba74", topColor: "#ea580c", accessory: "none" },
      { label: "원두 애호가", hairStyle: "short", hairColor: "#44403c", skinColor: "#fed7aa", topColor: "#78350f", accessory: "beard" }
    ];

    // 엄격한 조건(누적 재방문 + 매장 평판 + 메뉴 해금)을 충족해야 승격되는 VIP 단골 유형 8종
    const VISITOR_POOL = [
      { id: "v_art", name: "미대생 단골", avatar: "🎨", hairStyle: "messy", hairColor: "#292524", skinColor: "#fed7aa", topColor: "#d97706", accessory: "beret", neededVisits: 10, minRep: 25, favMenuId: "americano", fav: "하우스 아메리카노", perk: "메뉴 판매 단가 +10%", bonusType: "price", bonusVal: 0.10 },
      { id: "v_freelancer", name: "노트북 카공 단골", avatar: "💻", hairStyle: "long", hairColor: "#451a03", skinColor: "#ffedd5", topColor: "#0284c7", accessory: "glasses", neededVisits: 12, minRep: 35, favMenuId: "americano", fav: "하우스 아메리카노", perk: "손님 방문 속도 +14%", bonusType: "traffic", bonusVal: 0.14 },
      { id: "v_bookshop", name: "독립서점 단골", avatar: "📚", hairStyle: "short", hairColor: "#1c1917", skinColor: "#fdba74", topColor: "#059669", accessory: "beard", neededVisits: 14, minRep: 45, favMenuId: "americano", fav: "하우스 아메리카노", perk: "매장 평판 월 +4 보너스", bonusType: "rep", bonusVal: 4 },
      { id: "v_blogger", name: "디저트 리뷰어 단골", avatar: "📷", hairStyle: "bob", hairColor: "#7c2d12", skinColor: "#ffedd5", topColor: "#db2777", accessory: "ribbon", neededVisits: 16, minRep: 65, favCustomMenu: true, fav: "직접 만든 커스텀 메뉴", perk: "SNS 바이럴 단가 +15%", bonusType: "price", bonusVal: 0.15 },
      { id: "v_barista", name: "원두 감별사 단골", avatar: "☕", hairStyle: "silver", hairColor: "#d6d3d1", skinColor: "#fed7aa", topColor: "#6d28d9", accessory: "apron", neededVisits: 18, minRep: 85, favCustomMenu: true, fav: "직접 만든 커스텀 메뉴", perk: "자동 추출 수익 +300원 추가", bonusType: "auto", bonusVal: 300 },
      { id: "v_office", name: "대기업 팀장 단골", avatar: "💼", hairStyle: "short", hairColor: "#0f172a", skinColor: "#fdba74", topColor: "#1e3a8a", accessory: "glasses", neededVisits: 20, minRep: 110, favMenuId: "americano", fav: "하우스 아메리카노", perk: "단체 주문 단가 +12%", bonusType: "price", bonusVal: 0.12 },
      { id: "v_musician", name: "인디 뮤지션 단골", avatar: "🎸", hairStyle: "messy", hairColor: "#451a03", skinColor: "#ffedd5", topColor: "#b91c1c", accessory: "beret", neededVisits: 22, minRep: 140, favMenuId: "americano", fav: "하우스 아메리카노", perk: "손님 유입 속도 +16%", bonusType: "traffic", bonusVal: 0.16 },
      { id: "v_sommelier", name: "미식 칼럼니스트 단골", avatar: "🏅", hairStyle: "silver", hairColor: "#cbd5e1", skinColor: "#fed7aa", topColor: "#0f766e", accessory: "glasses", neededVisits: 25, minRep: 180, favCustomMenu: true, fav: "직접 만든 커스텀 메뉴", perk: "프리미엄 단가 +20%", bonusType: "price", bonusVal: 0.20 }
    ];


    // ==================== 평판 성장 & 등급 시스템 (상한 1000 · 구간별 감쇠 · 소수점 누적) ====================
    const MAX_REPUTATION = 1000;

    function getReputationGrade(rep = state.reputation) {
      const r = Number(rep) || 0;
      if (r < 40) return "초보카페";
      if (r < 120) return "동네맛집";
      if (r < 280) return "로컬핫플";
      if (r < 520) return "수도권명소";
      if (r < 800) return "메가랜드마크";
      return "전설의성지";
    }

    // 현재 평판이 높을수록 상승 효율이 완만해지는 체감 계수
    function getReputationGainMultiplier(rep = state.reputation) {
      const r = Number(rep) || 0;
      if (r < 100) return 1.0;
      if (r < 250) return 0.65;
      if (r < 450) return 0.42;
      if (r < 700) return 0.25;
      if (r < 900) return 0.14;
      return 0.08;
    }

    // 평판 증감 처리 (소수점 포인트를 누적해 정수 평판으로 반영)
    function addReputation(rawDelta, options = {}) {
      const { bypassDiminish = false, minFloor = 1, ignoreStaffProtection = false } = options;
      const employees = state.employees || {};
      const staffProtection = ignoreStaffProtection || rawDelta >= 0
        ? 0
        : Math.min(0.45, (employees.barista ? 0.15 : 0) + (employees.branch_manager ? 0.15 : 0) + (employees.marketing ? 0.15 : 0));
      rawDelta = rawDelta < 0 ? rawDelta * (1 - staffProtection) : rawDelta;
      const cur = Math.max(minFloor, Math.min(MAX_REPUTATION, Math.floor(Number(state.reputation) || 10)));
      if (typeof state.repProgress !== "number" || Number.isNaN(state.repProgress)) {
        state.repProgress = 0;
      }

      if (rawDelta >= 0) {
        if (cur >= MAX_REPUTATION) {
          state.reputation = MAX_REPUTATION;
          state.repProgress = 0;
          return 0;
        }
        const mult = bypassDiminish ? 1.0 : getReputationGainMultiplier(cur);
        state.repProgress += rawDelta * mult;
        const gained = Math.floor(state.repProgress + 1e-9);
        if (gained > 0) {
          state.repProgress = Math.max(0, state.repProgress - gained);
          const nextRep = Math.min(MAX_REPUTATION, cur + gained);
          const actual = nextRep - cur;
          state.reputation = nextRep;
          if (nextRep >= MAX_REPUTATION) state.repProgress = 0;
          return actual;
        }
        state.reputation = cur;
        return 0;
      } else {
        // 감점은 그대로 반영
        const loss = Math.abs(rawDelta);
        state.repProgress = 0;
        const nextRep = Math.max(minFloor, Math.round(cur - loss));
        state.reputation = nextRep;
        return nextRep - cur;
      }
    }
    window.addReputation = addReputation;
    window.getReputationGrade = getReputationGrade;

    let state = {
      playerId: "",
      nickname: "",
      pin: "",
      cafeName: "",
      cash: 8000000,
      reputation: 15,
      tutorialCompleted: false,
      repProgress: 0,
      stock: 35,
      maxStock: 100,
      ingredientStock: { milk: 15, vanilla_syrup: 10, lemon_syrup: 10 },
      ingredientCaps: {},
      ingredientSubscriptions: {},
      ingredientOrdersMade: 0,
      employees: {},
      cleanliness: 100,
      discoveredRecipes: [],
      activeRecipeRequest: null,
      hqAdaptationDays: 0,
      creatorReviewClaims: [],
      guideQuestStep: 0,
      seasonFinance: null,
      seasonReports: [],
      ingredientCart: [],
      pendingDeliveries: [],
      deliveryServiceEnabled: true,
      hqLocationId: "incheon_guwol",
      activeViewLocationId: null,
      branches: [],
      branchConcepts: {},
      branchLevels: {},
      propertyCosts: {},
      hqDepositPaid: null,
      activeCampaigns: {},
      lastActiveAt: 0,
      regionAdaptDays: 0,
      seenPatchVersion: "",
      gameVersion: "10.6-part1",
      freshness: {},
      stockHoldDays: {},
      buildings: [],
      buildingLevels: {},
      menus: JSON.parse(JSON.stringify(MENU_CATALOG)),
      signatureMenuId: null,
      upgrades: JSON.parse(JSON.stringify(UPGRADE_CATALOG)),
      ownedFurniture: ["table_wood_2", "rug_warm_amber"],
      placedFurniture: {
        slotLeft: "table_wood_2",
        slotCenter: "table_wood_2",
        slotRight: "table_wood_2",
        slotFrontLeft: "table_wood_2",
        slotFrontCenter: null,
        slotFrontRight: "table_wood_2",
        decorLeft: null,
        decorRight: null,
        decorFrontLeft: null,
        decorFrontRight: null,
        decorWallRight: null,
        hallRug: "rug_warm_amber"
      },
      floorColor: "#784b2b",
      wallColor: "#3d2213",
      floorPaintOwned: false,
      wallPaintOwned: false,
      visitorCounts: {},
      regulars: [],
      day: 1,
      minuteOfDay: 480,
      seasonIdx: 0,
      weather: "clear",
      stocks: [
        { code: "STAR", name: "별다방홀딩스", price: 42000, owned: 0, div: 0.015 },
        { code: "BEAN", name: "대한원두유통", price: 18500, owned: 0, div: 0.012 },
        { code: "HAN", name: "한강리츠부동산", price: 65000, owned: 0, div: 0.020 },
        { code: "ROAS", name: "로스트테크", price: 128000, owned: 0, div: 0.012 },
        { code: "SEOL", name: "서울프라임리테일", price: 245000, owned: 0, div: 0.018 },
        { code: "MEGA", name: "메가푸드그룹", price: 380000, owned: 0, div: 0.015 },
        { code: "NOVA", name: "노바에스프레소", price: 520000, owned: 0, div: 0.010 }
      ],
      coins: [
        { code: "BTC", name: "비트코인", price: 85000000, owned: 0 },
        { code: "CAFE", name: "카페토큰", price: 18000, owned: 0 },
        { code: "DOGE", name: "시바라떼코인", price: 12000, owned: 0 },
        { code: "ETH", name: "이더리움", price: 5200000, owned: 0 },
        { code: "SOL", name: "솔라나", price: 280000, owned: 0 },
        { code: "BEANX", name: "원두체인", price: 48000, owned: 0 },
        { code: "ROAST", name: "로스터코인", price: 125000, owned: 0 }
      ],
      marketPriceVersion: 3,
      market: { tick: 0, nid: 1, lastNewsTick: 0, news: [] },
      phoneAlerts: {
        lastTargetApp: "msg",
        lastLabel: "",
        unreadMsg: 0,
        unreadSns: false,
        unreadStock: false,
        unreadCoin: false,
        unreadMarket: false
      },
      activeCateringOrder: null,
      messages: [
        {
          id: "msg_welcome",
          category: "notice",
          unread: false,
          sender: "부동산 김실장",
          time: "개업일",
          text: "사장님 개업 축하드립니다! 처음엔 동네 손님들이 한두 분씩 천천히 찾아오실 거예요. 메뉴를 개발하고 평판을 쌓아보세요!"
        }
      ],
      snsFollowers: 128,
      snsViralBoostTicks: 0,
      snsPosts: [
        { user: "@metro_cafe_guide", badge: "수도권 핫플", mood: "✨ 감성", photoTheme: "sunset", tag: "#신상카페 #통유리뷰 #수도권카페", text: "창밖 노을이랑 따뜻한 원목 인테리어 조합이 미쳤어요… 커피 향까지 완벽한 아지트 발견 ☕", likes: 42, comments: ["분위기 대박이네요!", "주말에 바로 가봐야겠어요"], liked: false }
      ]
    };

    let cafeStateReady = false;
    function serializeCafeState(source = state) {
      const ancestors = new WeakSet();
      const historyKeys = new Set(["toastHistory", "messages", "seasonReports", "snsPosts", "completedOrders", "completedDeliveries"]);
      function copy(value, key = "") {
        if (value === null || typeof value === "string" || typeof value === "boolean") return value;
        if (typeof value === "number") return Number.isFinite(value) ? value : null;
        if (typeof value !== "object" || (typeof Node !== "undefined" && value instanceof Node)) return undefined;
        if (ancestors.has(value)) return undefined;
        ancestors.add(value);
        let result;
        if (Array.isArray(value)) {
          const entries = historyKeys.has(key) ? value.slice(0, 30) : value;
          result = entries.map(item => copy(item)).filter(item => item !== undefined);
        } else {
          const prototype = Object.getPrototypeOf(value);
          if (prototype !== Object.prototype && prototype !== null) {
            ancestors.delete(value);
            return undefined;
          }
          result = {};
          Object.keys(value).forEach(name => {
            const item = copy(value[name], name);
            if (item !== undefined) result[name] = item;
          });
        }
        ancestors.delete(value);
        return result;
      }
      return copy(source) || {};
    }
    window.serializeCafeState = () => serializeCafeState();
    window.isCafeStateReady = () => cafeStateReady;
    window.setCafeStateReady = ready => { cafeStateReady = ready === true; };

    const SEASONS = [
      { name: "봄", icon: "🌸", color: "#f9a8d4" },
      { name: "여름", icon: "🌿", color: "#4ade80" },
      { name: "가을", icon: "🍁", color: "#fb923c" },
      { name: "겨울", icon: "❄️", color: "#7dd3fc" }
    ];

    let pendingRegularOffer = null;
    let activePosTab = "menu";
    let activePhoneApp = "msg";
    let selectedMapLocId = "incheon_guwol";
    let isInitialLocationSelection = false;
    let pendingSignupData = null;
    let visitingCafe = null;

    // 캔버스 및 손님·날씨 파티클 초기화
    let scenicMode = false;
    let gameSpeed = 1;
    let activeCustomers = [];
    const cafeRenderer = createCafeRenderer({
      canvas: document.getElementById("cafeSceneCanvas"),
      getState: () => visitingCafe || state,
      getScenicMode: () => scenicMode,
      getCustomers: () => visitingCafe ? [] : activeCustomers
    });



// 배경음 · 라디오 · 날씨 사운드
    // ==================== Web Audio API: 오리지널 BGM 4곡 + 빗소리 + 겨울 종소리 ====================
    // 곡 파일은 assets/audio/*.mp3 (가사 없는 연주곡). 파일을 못 불러오면 예전 신스 코드음으로 자동 대체됩니다.
    const BGM_TRACKS = [
      { id: "morning", name: "Morning Cafe",   icon: "☀️", file: "assets/audio/morning-cafe.mp3",   mood: "기타·전기피아노의 산뜻한 아침",   when: "아침 06~12시" },
      { id: "rainy",   name: "Rainy Day",      icon: "🌧️", file: "assets/audio/rainy-day.mp3",      mood: "느리고 포근한 로파이 피아노",     when: "비 오는 날" },
      { id: "dessert", name: "Sweet Dessert",  icon: "🍰", file: "assets/audio/sweet-dessert.mp3",  mood: "마림바가 통통 튀는 달콤한 오후",  when: "낮·저녁 12~21시" },
      { id: "jazz",    name: "Midnight Jazz",  icon: "🎷", file: "assets/audio/midnight-jazz.mp3",  mood: "브러시 드럼과 스윙, 깊은 밤",     when: "밤 21~06시" }
    ];
    const RADIO_PREF_KEY = "metroCafeRadioPref";
    const BGM_FADE_SEC = 1.4;
    const BGM_BUS_GAIN = 1.35;

    const SoundEngine = {
      ctx: null,
      masterGain: null,
      musicBus: null,
      isPlaying: false,
      volume: 0.6,
      rainGain: null,

      mode: "auto",          // "auto"(날씨·시간대 추천) | "manual"(직접 선택)
      currentId: null,       // 지금 재생 중인 곡 id
      manualId: "morning",   // 직접 고른 곡
      loading: false,
      fallback: false,       // MP3 로드 실패 → 신스 코드음으로 대체 중
      buffers: {},           // id -> AudioBuffer
      pending: {},           // id -> Promise
      voice: null,           // { src, gain }
      playToken: 0,
      chordTimer: null,
      bellTimer: null,
      chordIndex: 0,

      init() {
        if (this.ctx) return;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.volume;
        this.masterGain.connect(this.ctx.destination);
        this.musicBus = this.ctx.createGain();
        this.musicBus.gain.value = BGM_BUS_GAIN;
        this.musicBus.connect(this.masterGain);
        this.setupRainGenerator();
        this.loadPrefs();
      },

      // ---------- 설정 저장 (게임 저장 데이터와 분리) ----------
      loadPrefs() {
        try {
          const p = JSON.parse(localStorage.getItem(RADIO_PREF_KEY) || "null");
          if (p && (p.mode === "auto" || p.mode === "manual")) this.mode = p.mode;
          if (p && BGM_TRACKS.some(t => t.id === p.trackId)) this.manualId = p.trackId;
        } catch (e) { /* 저장소 사용 불가 시 기본값 */ }
      },
      savePrefs() {
        try {
          localStorage.setItem(RADIO_PREF_KEY, JSON.stringify({ mode: this.mode, trackId: this.manualId }));
        } catch (e) { /* 무시 */ }
      },

      getTrack(id) { return BGM_TRACKS.find(t => t.id === id) || null; },

      // 날씨·시간대에 어울리는 곡
      recommendTrackId() {
        if (state.weather === "rain") return "rainy";
        const h = Math.floor((((Number(state.minuteOfDay) || 0) % 1440) + 1440) % 1440 / 60);
        if (h >= 21 || h < 6) return "jazz";
        if (h < 12) return "morning";
        return "dessert";
      },
      wantedTrackId() { return this.mode === "auto" ? this.recommendTrackId() : this.manualId; },

      // ---------- 빗소리 ----------
      setupRainGenerator() {
        const bufferSize = this.ctx.sampleRate * 3;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          data[i] = (lastOut + (0.04 * white)) / 1.04;
          lastOut = data[i];
          data[i] *= 2.5;
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = 650;
        filter.Q.value = 0.7;

        this.rainGain = this.ctx.createGain();
        this.rainGain.gain.value = 0.0;

        noise.connect(filter);
        filter.connect(this.rainGain);
        this.rainGain.connect(this.masterGain);
        noise.start();
      },

      // ---------- MP3 불러오기 (한 번만 내려받고 캐시) ----------
      loadBuffer(id) {
        if (this.buffers[id]) return Promise.resolve(this.buffers[id]);
        if (this.pending[id]) return this.pending[id];
        const track = this.getTrack(id);
        if (!track) return Promise.resolve(null);
        this.pending[id] = fetch(track.file)
          .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); })
          .then(ab => new Promise((resolve, reject) => this.ctx.decodeAudioData(ab, resolve, reject)))
          .then(buf => { this.buffers[id] = buf; return buf; })
          .catch(err => { console.warn(`BGM 로드 실패 (${id}):`, err); return null; })
          .finally(() => { delete this.pending[id]; });
        return this.pending[id];
      },

      // ---------- 곡 재생 (크로스페이드) ----------
      async playTrack(id) {
        if (!this.ctx) return;
        const token = ++this.playToken;
        this.currentId = id;
        this.loading = !this.buffers[id];
        updateAudioUI();

        const buf = await this.loadBuffer(id);
        if (token !== this.playToken || !this.isPlaying) return; // 그새 다른 곡/정지로 바뀜
        this.loading = false;

        this.stopVoice(BGM_FADE_SEC);
        this.stopFallback();

        if (!buf) {
          this.startFallback();
        } else {
          this.fallback = false;
          const now = this.ctx.currentTime;
          const src = this.ctx.createBufferSource();
          const gain = this.ctx.createGain();
          src.buffer = buf;
          src.loop = true;
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(1.0, now + BGM_FADE_SEC);
          src.connect(gain);
          gain.connect(this.musicBus);
          src.start(now);
          this.voice = { src, gain };
        }
        updateAudioUI();
        // 다음 곡을 미리 받아 두면 전환이 빨라집니다
        this.prefetchNext();
      },

      prefetchNext() {
        BGM_TRACKS.forEach(t => { if (t.id !== this.currentId) this.loadBuffer(t.id); });
      },

      stopVoice(fadeSec) {
        const v = this.voice;
        if (!v) return;
        this.voice = null;
        const now = this.ctx.currentTime;
        try {
          v.gain.gain.cancelScheduledValues(now);
          v.gain.gain.setValueAtTime(v.gain.gain.value, now);
          v.gain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
          v.src.stop(now + fadeSec + 0.05);
        } catch (e) { /* 이미 멈춘 경우 */ }
      },

      // ---------- 파일을 못 불러왔을 때의 예비 신스 코드음 ----------
      startFallback() {
        this.fallback = true;
        this.playWarmChord();
        this.chordTimer = setInterval(() => this.playWarmChord(), 3800);
      },
      stopFallback() {
        clearInterval(this.chordTimer);
        this.chordTimer = null;
        this.fallback = false;
      },

      playWarmChord() {
        if (!this.isPlaying || !this.ctx) return;
        const chords = [
          [261.63, 329.63, 392.00, 493.88],
          [220.00, 261.63, 329.63, 392.00],
          [174.61, 220.00, 261.63, 329.63],
          [196.00, 246.94, 293.66, 349.23]
        ];
        const chord = chords[this.chordIndex % chords.length];
        this.chordIndex++;
        const now = this.ctx.currentTime;
        chord.forEach((freq, idx) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + idx * 0.09);
          gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
          gain.gain.linearRampToValueAtTime(0.045, now + idx * 0.09 + 0.35);
          gain.gain.exponentialRampToValueAtTime(0.0008, now + 3.6);
          osc.connect(gain);
          gain.connect(this.masterGain);
          osc.start(now + idx * 0.09);
          osc.stop(now + 3.8);
        });
      },

      // ---------- 눈 오는 날 은은한 종소리 (곡 위에 살짝 얹힘) ----------
      playSnowBell() {
        if (!this.isPlaying || !this.ctx || state.weather !== "snow") return;
        const bellNotes = [1046.5, 1174.66, 1318.5, 1567.98];
        const note = bellNotes[Math.floor(Math.random() * bellNotes.length)];
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(note, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.02, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 1.9);
      },

      // ---------- 날씨 / 자동 추천 동기화 ----------
      syncWeatherAudio() {
        if (!this.ctx || !this.rainGain) return;
        const now = this.ctx.currentTime;
        if (this.isPlaying && state.weather === "rain") {
          this.rainGain.gain.setTargetAtTime(0.28, now, 0.8);
        } else {
          this.rainGain.gain.setTargetAtTime(0.0, now, 0.8);
        }
        this.syncAuto();
      },

      // 자동 모드: 날씨·시간대가 바뀌면 어울리는 곡으로 부드럽게 전환
      syncAuto() {
        if (!this.isPlaying || this.mode !== "auto" || this.loading) return;
        const want = this.recommendTrackId();
        if (want !== this.currentId) this.playTrack(want);
      },

      // ---------- 라디오 조작 ----------
      start() {
        this.isPlaying = true;
        clearInterval(this.bellTimer);
        this.bellTimer = setInterval(() => this.playSnowBell(), 7000);
        this.playTrack(this.wantedTrackId());
        this.syncWeatherAudio();
      },
      stop() {
        this.isPlaying = false;
        this.playToken++;
        this.loading = false;
        clearInterval(this.bellTimer);
        this.stopFallback();
        this.stopVoice(0.6);
        this.syncWeatherAudio();
      },

      toggle() {
        this.init();
        if (this.ctx.state === "suspended") this.ctx.resume();
        if (this.isPlaying) this.stop(); else this.start();
        updateAudioUI();
      },

      selectTrack(id) {
        if (!this.getTrack(id)) return;
        this.init();
        if (this.ctx.state === "suspended") this.ctx.resume();
        this.mode = "manual";
        this.manualId = id;
        this.savePrefs();
        if (!this.isPlaying) {
          this.start();                      // 곡을 고르면 바로 재생 시작
        } else if (id !== this.currentId) {
          this.playTrack(id);
        }
        updateAudioUI();
      },

      setAuto() {
        this.init();
        if (this.ctx.state === "suspended") this.ctx.resume();
        this.mode = "auto";
        this.savePrefs();
        if (!this.isPlaying) this.start();
        else if (this.recommendTrackId() !== this.currentId) this.playTrack(this.recommendTrackId());
        updateAudioUI();
      },

      step(dir) {
        const base = this.currentId || this.manualId;
        const idx = BGM_TRACKS.findIndex(t => t.id === base);
        const next = BGM_TRACKS[(idx + dir + BGM_TRACKS.length) % BGM_TRACKS.length];
        this.selectTrack(next.id);
      },

      setVolume(val) {
        this.volume = val / 100;
        if (this.masterGain && this.ctx) {
          this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
        }
      }
    };

    // ---------- 화면 갱신 (HUD 버튼 + 라디오 모달) ----------
    function updateAudioUI() {
      const icon = document.getElementById("bgmIcon");
      const label = document.getElementById("bgmLabel");
      const radioBtn = document.getElementById("radioPowerBtn");
      const track = SoundEngine.getTrack(SoundEngine.currentId);
      const on = SoundEngine.isPlaying;

      if (on) {
        if (icon) icon.textContent = "🔊";
        if (label) label.textContent = track ? `♪ ${track.name}` : "BGM 켜짐";
        if (radioBtn) radioBtn.textContent = "🔇 배경음 끄기";
      } else {
        if (icon) icon.textContent = "🔇";
        if (label) label.textContent = "BGM 켜기";
        if (radioBtn) radioBtn.textContent = "🔊 배경음 켜기";
      }

      const nowTitle = document.getElementById("radioNowTitle");
      const nowSub = document.getElementById("radioNowSub");
      const eq = document.getElementById("radioEq");
      const nowIcon = document.getElementById("radioNowIcon");
      if (nowTitle && nowSub) {
        if (!on) {
          nowTitle.textContent = "라디오가 꺼져 있어요";
          nowSub.textContent = "아래에서 곡을 고르면 바로 재생됩니다";
          if (nowIcon) nowIcon.textContent = "📻";
        } else if (SoundEngine.loading) {
          nowTitle.textContent = track ? track.name : "불러오는 중";
          nowSub.textContent = "음악을 불러오는 중…";
          if (nowIcon) nowIcon.textContent = track ? track.icon : "📻";
        } else if (SoundEngine.fallback) {
          nowTitle.textContent = "기본 배경음";
          nowSub.textContent = "음원 파일을 불러오지 못해 기본 신스음으로 재생 중 (Live Server로 실행해 주세요)";
          if (nowIcon) nowIcon.textContent = "🎹";
        } else {
          nowTitle.textContent = track ? track.name : "-";
          nowSub.textContent = (track ? track.mood : "") + (SoundEngine.mode === "auto" ? " · 자동 추천 중" : "");
          if (nowIcon) nowIcon.textContent = track ? track.icon : "📻";
        }
      }
      if (eq) eq.classList.toggle("eq-paused", !on || SoundEngine.loading);

      const list = document.getElementById("radioTrackList");
      if (list) {
        const rec = on || SoundEngine.mode === "auto" ? SoundEngine.recommendTrackId() : null;
        list.innerHTML = BGM_TRACKS.map(t => {
          const active = on && t.id === SoundEngine.currentId && !SoundEngine.fallback;
          const picked = SoundEngine.mode === "manual" && t.id === SoundEngine.manualId;
          const cls = active
            ? "border-amber-400 bg-amber-900/40"
            : "border-stone-700 bg-stone-950 hover:border-amber-600/60 hover:bg-stone-900";
          const badge = active ? '<span class="text-[10px] font-extrabold text-amber-300">▶ 재생 중</span>'
            : (t.id === rec && SoundEngine.mode === "auto" ? '<span class="text-[10px] font-bold text-emerald-300">추천</span>'
              : (picked ? '<span class="text-[10px] font-bold text-sky-300">선택됨</span>' : ""));
          return `<button type="button" onclick="selectRadioTrack('${t.id}')" aria-pressed="${active}"
            class="w-full text-left flex items-center gap-3 px-3 py-2 rounded-xl border ${cls} transition">
            <span class="text-xl shrink-0">${t.icon}</span>
            <span class="min-w-0 flex-1">
              <span class="block text-xs font-extrabold text-amber-100 truncate">${t.name}</span>
              <span class="block text-[10px] text-stone-400 truncate">${t.mood} · ${t.when}</span>
            </span>
            ${badge}
          </button>`;
        }).join("");
      }

      const autoBtn = document.getElementById("radioAutoBtn");
      if (autoBtn) {
        const auto = SoundEngine.mode === "auto";
        autoBtn.className = "flex-1 py-2 rounded-xl border text-xs font-extrabold transition " +
          (auto ? "border-emerald-400 bg-emerald-900/50 text-emerald-200" : "border-stone-700 bg-stone-950 text-stone-300 hover:border-emerald-500/60");
        autoBtn.textContent = auto ? "🎯 자동 추천 켜짐" : "🎯 자동 추천";
        autoBtn.setAttribute("aria-pressed", auto ? "true" : "false");
      }
    }

    window.toggleAudio = () => SoundEngine.toggle();
    window.selectRadioTrack = (id) => SoundEngine.selectTrack(id);
    window.setRadioAuto = () => SoundEngine.setAuto();
    window.radioNext = () => SoundEngine.step(1);
    window.radioPrev = () => SoundEngine.step(-1);
    window.updateMasterVolume = (val) => {
      document.getElementById("volPercentText").textContent = `${val}%`;
      SoundEngine.setVolume(val);
    };
    // 모달을 처음 열기 전에도 곡 목록이 보이도록 초기 렌더 (저장된 선택도 반영)
    SoundEngine.loadPrefs();
    document.addEventListener("DOMContentLoaded", () => updateAudioUI());
    if (document.readyState !== "loading") updateAudioUI();


// 손님 생성 · 이동 · 주문 · 퇴장 (6개 홀 테이블 동선)
    const HALL_SEAT_SLOTS = [
      { id: "slotLeft", x: 0.23, yRatio: 0.615, label: "창가 왼쪽 자리" },
      { id: "slotCenter", x: 0.50, yRatio: 0.615, label: "창가 중앙 자리" },
      { id: "slotRight", x: 0.77, yRatio: 0.615, label: "창가 오른쪽 자리" },
      { id: "slotFrontLeft", x: 0.25, yRatio: 0.75, label: "홀 앞쪽 왼쪽 자리" },
      { id: "slotFrontCenter", x: 0.50, yRatio: 0.75, label: "홀 앞쪽 중앙 자리" },
      { id: "slotFrontRight", x: 0.75, yRatio: 0.75, label: "홀 앞쪽 오른쪽 자리" }
    ];

    function getActiveSeatSlots() {
      const placed = state.placedFurniture || {};
      const active = HALL_SEAT_SLOTS.filter(s => Boolean(placed[s.id]));
      return active.length ? active : HALL_SEAT_SLOTS.slice(0, 3);
    }

    function getCustomerSeatPosition(slotId, seatSide) {
      const slot = HALL_SEAT_SLOTS.find(seat => seat.id === slotId);
      if (!slot) return null;
      const anchor = getFurnitureSeatAnchors(state.placedFurniture?.[slotId])[seatSide];
      const width = Math.max(1, window.innerWidth);
      const height = Math.max(1, window.innerHeight);
      const yRatio = slot.yRatio + (anchor.y - 10) / height;
      const tableDepth = 0.82 + Math.max(0, Math.min(1, (slot.yRatio - 0.53) / 0.47)) * 0.18;
      const characterDepth = 0.82 + Math.max(0, Math.min(1, (yRatio - 0.53) / 0.47)) * 0.18;
      const tableScreenX = width * 0.5 + (slot.x * width - width * 0.5) * tableDepth;
      const x = 0.5 + (tableScreenX - width * 0.5 + anchor.x) / (width * characterDepth);
      return { x, yRatio, seatType: anchor.seatType };
    }

    function getMainHallWorldXAtScreenX(screenXRatio, yRatio) {
      const depth = Math.max(0, Math.min(1, (yRatio - 0.53) / 0.47));
      const perspective = 0.82 + depth * 0.18;
      return 0.5 + (screenXRatio - 0.5) / perspective;
    }

    function setHallEntryRoute(customer) {
      const targetX = customer.isTakeout ? customer.targetX : customer.seatX;
      const targetY = customer.isTakeout ? customer.targetYRatio : customer.seatYRatio;
      const aisleY = 0.70;
      const side = targetX < 0.5 ? 1 : -1;
      const sideX = Math.max(0.06, Math.min(0.94, targetX + side * 0.105));
      customer.routeWaypoints = [
        { x: 0.50, y: 0.74 },
        { x: 0.50, y: aisleY },
        { x: sideX, y: aisleY },
        { x: sideX, y: targetY },
        { x: targetX, y: targetY }
      ];
    }

    function setHallExitRoute(customer) {
      const doorExitX = getMainHallWorldXAtScreenX(25 / Math.max(1, window.innerWidth), 0.74);
      customer.routeWaypoints = [{ x: doorExitX, y: 0.74 }];
    }

    function advanceCustomerRoute(customer, dt, speed) {
      const waypoint = customer.routeWaypoints && customer.routeWaypoints[0];
      if (!waypoint) return true;
      const dx = waypoint.x - customer.x;
      const dy = waypoint.y - customer.yRatio;
      const distance = Math.hypot(dx, dy);
      if (distance <= 0.012) {
        customer.x = waypoint.x;
        customer.yRatio = waypoint.y;
        customer.routeWaypoints.shift();
        return !customer.routeWaypoints.length;
      }
      const step = Math.min(distance, speed * dt);
      customer.x += dx / distance * step;
      customer.yRatio += dy / distance * step;
      return false;
    }

    function spawnCustomer() {
      const availableSeats = getActiveSeatSlots();
      const maxCap = Math.min(6, availableSeats.length);
      if (activeCustomers.filter(customer => !customer.isTakeout && !customer.isCafeEventVisitor).length >= maxCap) return;

      const unlockedMenus = state.menus.filter(m => m.unlocked);
      // 재료가 준비된 메뉴 우선 + 맛/트렌드 인기도(popularity)에 따른 가중치 선택 (맛없는 괴식 메뉴는 거의 안 시킴!)
      const availableMenus = unlockedMenus.filter(m => typeof economy !== "undefined" ? economy.canMakeMenu(m) : true);
      const candidateMenus = availableMenus.length > 0 ? availableMenus : unlockedMenus;
      const weightedPool = candidateMenus.map(m => {
        let w = typeof m.popularity === "number" ? m.popularity : 1.0;
        if (m.isTrending) w *= 2.1; // SNS 유행 중이면 손님 주문 폭주!
        if (typeof economy !== "undefined") w *= economy.getMenuDemandMultiplier(m);
        return { menu: m, weight: Math.max(0.05, w) };
      });
      const totalWeight = weightedPool.reduce((s, x) => s + x.weight, 0);
      let rPick = Math.random() * totalWeight;
      let chosenMenu = weightedPool[0]?.menu || state.menus[0];
      for (const item of weightedPool) {
        rPick -= item.weight;
        if (rPick <= 0) {
          chosenMenu = item.menu;
          break;
        }
      }

      // 수도권의 수많은 일반 시민 손님(82%)과 단골 후보 손님(18%)이 자연스럽게 섞여 방문
      const isSpecialCandidate = Math.random() < 0.18;
      let visitor;
      if (isSpecialCandidate) {
        const candidates = VISITOR_POOL.filter(v => !activeCustomers.some(c => c.visitor.id === v.id));
        const pool = candidates.length ? candidates : VISITOR_POOL;
        visitor = pool[Math.floor(Math.random() * pool.length)];
      } else {
        // 현재 홀에 이미 있는 손님들과 겹치지 않는 외형을 우선 선택
        const usedLabels = new Set(activeCustomers.map(c => c.visitor?.name));
        const unusedApps = CROWD_APPEARANCES.filter(a => !usedLabels.has(a.label));
        const appPool = unusedApps.length > 0 ? unusedApps : CROWD_APPEARANCES;
        const app = appPool[Math.floor(Math.random() * appPool.length)];
        const appIdx = CROWD_APPEARANCES.indexOf(app);
        visitor = {
          id: `general_crowd_${appIdx >= 0 ? appIdx : Math.floor(Math.random() * 12)}`,
          appearanceIndex: appIdx >= 0 ? appIdx : 0,
          isGeneral: true,
          name: app.label,
          hairStyle: app.hairStyle,
          hairColor: app.hairColor,
          skinColor: app.skinColor,
          topColor: app.topColor,
          accessory: app.accessory
        };
      }

      // 비어 있는 테이블 슬롯 우선 배정
      const freeSlots = availableSeats.filter(s => !activeCustomers.some(c => c.slotId === s.id));
      const chosenSlot = (freeSlots.length ? freeSlots : availableSeats)[Math.floor(Math.random() * (freeSlots.length ? freeSlots.length : availableSeats.length))];
      const seatSide = Math.random() < 0.5 ? "leftSeat" : "rightSeat";
      const seatPosition = getCustomerSeatPosition(chosenSlot.id, seatSide);

      const entranceGreetings = [
        "안녕하세용! 입장 ✨",
        "홀 인테리어가 너무 예뻐요~ ☕",
        "오늘도 들렀어요! 😊",
        "넓은 홀 자리 잡을게요! 🪑"
      ];

      activeCustomers.push({
        visitor,
        menu: chosenMenu,
        x: 0.105,
        yRatio: 0.74,
        targetX: chosenSlot.x,
        targetYRatio: chosenSlot.yRatio,
        seatX: seatPosition.x,
        seatYRatio: seatPosition.yRatio,
        seatSide,
        seatType: seatPosition.seatType,
        slotId: chosenSlot.id,
        room: "left",
        roomStage: "left_entry",
        routeWaypoints: [],
        state: "entering", // entering -> ordering -> sitting -> leaving
        timer: 0,
        orderOrdered: false,
        isSipping: false,
        sipTimer: 0,
        mood: "happy",
        bubbleText: entranceGreetings[Math.floor(Math.random() * entranceGreetings.length)]
      });
    }
    window.getCafeRoomCustomers = () => activeCustomers;
    window.spawnCafeRoomEventCustomers = () => {
      activeCustomers.filter(customer => customer.isCafeEventVisitor).forEach(customer => {
        activeCustomers.splice(activeCustomers.indexOf(customer), 1);
      });
      CROWD_APPEARANCES.slice(0, 4).forEach((appearance, index) => {
        activeCustomers.push({
          visitor: {
            id: `cafe_event_${Date.now()}_${index}`,
            appearanceIndex: index,
            isGeneral: true,
            name: appearance.label,
            hairStyle: appearance.hairStyle,
            hairColor: appearance.hairColor,
            skinColor: appearance.skinColor,
            topColor: appearance.topColor,
            accessory: appearance.accessory
          },
          isCafeEventVisitor: true,
          state: "entering",
          roomStage: "event_left",
          x: 0.08,
          yRatio: 0.91,
          timer: 0,
          eventExitRequested: false,
          mood: "happy",
          bubbleText: ""
        });
      });
    };
    window.finishCafeRoomEventCustomers = () => {
      activeCustomers.filter(customer => customer.isCafeEventVisitor).forEach(customer => {
        customer.eventExitRequested = true;
      });
    };
    window.spawnTakeoutCustomer = () => {
      if (activeCustomers.filter(customer => customer.isTakeout).length >= 2) return;
      const appearance = CROWD_APPEARANCES[Math.floor(Math.random() * CROWD_APPEARANCES.length)];
      const visitor = {
        id: `takeout_${Date.now()}`,
        appearanceIndex: Math.max(0, CROWD_APPEARANCES.indexOf(appearance)),
        isGeneral: true,
        name: appearance.label,
        hairStyle: appearance.hairStyle,
        hairColor: appearance.hairColor,
        skinColor: appearance.skinColor,
        topColor: appearance.topColor,
        accessory: appearance.accessory
      };
      const counterWidth = Math.min(290, Math.max(185, window.innerWidth * 0.31));
      activeCustomers.push({
        visitor,
        menu: null,
        x: 0.105,
        yRatio: 0.74,
        targetX: Math.max(0.12, 0.5 - counterWidth / (2 * Math.max(1, window.innerWidth)) - 0.04),
        targetYRatio: 0.70,
        room: "left",
        roomStage: "left_entry",
        routeWaypoints: [],
        state: "entering",
        timer: 0,
        isTakeout: true,
        hasPickupBag: false,
        isSipping: false,
        mood: "happy",
        bubbleText: "🛍️ 포장 주문 대기"
      });
    };

    function updateCustomers(rawDt) {
      const dt = rawDt * (typeof gameSpeed === "number" ? gameSpeed : 1);
      for (let i = activeCustomers.length - 1; i >= 0; i--) {
        const c = activeCustomers[i];
        const masterySpeed = typeof economy !== "undefined" ? economy.getRecipeMasteryBonuses().productionSpeed : 0;
        c.timer += dt * (state.employees && state.employees.barista ? 1.3 : 1) * (1 + masterySpeed);
        if (typeof c.yRatio !== "number") c.yRatio = 0.62;
        if (typeof c.seatYRatio !== "number") c.seatYRatio = 0.62;
        if (c.isCafeEventVisitor) {
          if (c.roomStage === "event_left") {
            c.x = Math.min(0.90, c.x + 0.17 * dt);
            if (c.x >= 0.90) {
              c.roomStage = "event_center";
              c.x = 0.01;
              c.yRatio = 0.91;
            }
          } else if (c.roomStage === "event_center") {
            c.x = Math.min(0.99, c.x + 0.17 * dt);
            if (c.x >= 0.99) {
              c.roomStage = "event_right";
              c.x = 0.99;
              c.yRatio = 0.91;
              c.targetX = 0.20 + (c.visitor.appearanceIndex % 4) * 0.13;
              c.routeWaypoints = [{ x: c.targetX, y: 0.91 }];
              c.timer = 0;
            }
          } else if (c.roomStage === "event_right") {
            if (c.routeWaypoints?.length) {
              advanceCustomerRoute(c, dt, 0.13);
            } else if (c.eventExitRequested) {
              c.roomStage = "event_right_exit_travel";
              c.routeWaypoints = [
                { x: c.x, y: 0.91 },
                { x: 0.99, y: 0.91 }
              ];
            }
          } else if (c.roomStage === "event_right_exit_travel") {
            if (advanceCustomerRoute(c, dt, 0.13)) {
              c.roomStage = "event_center_exit";
              c.x = 0.99;
              c.yRatio = 0.91;
            }
          } else if (c.roomStage === "event_center_exit") {
            c.x = Math.max(0.01, c.x - 0.17 * dt);
            if (c.x <= 0.01) {
              c.roomStage = "event_left_exit";
              c.x = 0.90;
            }
          } else if (c.roomStage === "event_left_exit") {
            c.x = Math.max(0.05, c.x - 0.17 * dt);
            if (c.x <= 0.05) activeCustomers.splice(i, 1);
          }
          continue;
        }
        if (c.slotId && c.seatSide) {
          const seatPosition = getCustomerSeatPosition(c.slotId, c.seatSide);
          if (seatPosition) {
            c.seatX = seatPosition.x;
            c.seatYRatio = seatPosition.yRatio;
            c.seatType = seatPosition.seatType;
            if (c.state === "ordering" || c.state === "sitting") {
              c.x = c.seatX;
              c.yRatio = c.seatYRatio;
            }
          }
        }

        if (c.roomStage === "left_entry") {
          c.room = "left";
          const roomExitX = Math.max(0, 1 - 25 / Math.max(1, window.innerWidth));
          c.x = Math.min(roomExitX, c.x + 0.20 * dt);
          c.yRatio = 0.74;
          if (c.x >= roomExitX) {
            c.roomStage = "hall_entry";
            c.room = "center";
            c.x = getMainHallWorldXAtScreenX(25 / Math.max(1, window.innerWidth), c.yRatio);
            c.yRatio = 0.74;
            setHallEntryRoute(c);
          }
          continue;
        }
        if (c.roomStage === "left_exit") {
          c.room = "left";
          const rightEntryX = Math.max(0, 1 - 25 / Math.max(1, window.innerWidth));
          c.x = Math.max(0.105, c.x - 0.20 * dt);
          const corridorProgress = Math.max(0, Math.min(1, (c.x - 0.105) / Math.max(0.001, rightEntryX - 0.105)));
          c.yRatio = 0.74 - 0.04 * corridorProgress;
          if (c.x <= 0.105) {
            c.exitDoorTimer = (Number(c.exitDoorTimer) || 0) + dt;
            if (c.exitDoorTimer >= 0.35) activeCustomers.splice(i, 1);
          }
          continue;
        }
        if (c.isTakeout && c.state === "takeout_waiting") {
          if (c.timer >= 1.8) {
            c.state = "leaving";
            c.roomStage = "hall_exit";
            c.targetX = 0.50;
            c.targetYRatio = 0.70;
            setHallExitRoute(c);
            c.timer = 0;
            c.hasPickupBag = true;
            c.bubbleText = "🛍️ 포장 픽업!";
          }
          continue;
        }

        if (c.state === "entering") {
          c.isSipping = false;
          if (!Array.isArray(c.routeWaypoints) || !c.routeWaypoints.length) setHallEntryRoute(c);
          if (advanceCustomerRoute(c, dt, 0.085)) {
            c.x = c.seatX;
            c.yRatio = c.seatYRatio;
            c.roomStage = "hall";
            c.routeWaypoints = [];
            if (c.isTakeout) {
              c.x = c.targetX;
              c.yRatio = c.targetYRatio;
              c.state = "takeout_waiting";
              c.timer = 0;
              c.bubbleText = "포장 주문 준비 중…";
              continue;
            }
            c.state = "ordering";
            c.timer = 0;
            c.mood = "excited";
            c.bubbleText = `${c.menu.name} 주문할게요! 🧾`;
          }
        } else if (c.state === "ordering") {
          c.isSipping = false;
          if (!c.orderOrdered && c.timer >= 1.8) {
            c.orderOrdered = true;
            processCustomerOrder(c);
          }
          if (c.timer >= 3.6) {
            c.state = "sitting";
            c.targetX = c.seatX;
            c.yRatio = c.seatYRatio;
            c.timer = 0;
            c.mood = "happy";
            c.bubbleText = "테이블에서 여유롭게 한 모금 ☕";
          }
        } else if (c.state === "sitting") {
          c.x = c.seatX;
          c.yRatio = c.seatYRatio;
          const cycle = c.timer % 4.5;
          c.isSipping = cycle > 1.5 && cycle < 3.3;

          if (c.timer > 6.5 && c.timer < 6.7) {
            c.mood = "love";
            const seasonComments = [
              "벚꽃 바람 보며 마시니 최고 🌸",
              "시원한 여름 하늘에 힐링돼요 🌿",
              "단풍 물든 창밖이 그림 같네요 🍁",
              "따뜻한 커피가 몸을 녹여줘요 ❄️"
            ];
            const weatherComments = {
              rain: "빗소리 들으며 마시는 커피 낭만 🌧️",
              snow: "눈 내리는 풍경이랑 딱이네요 ☃️",
              cloudy: "인테리어 가구가 아늑해서 좋아요 🕯️",
              clear: seasonComments[state.seasonIdx] || "창밖 풍경이랑 딱이네요 😊"
            };
            c.bubbleText = weatherComments[state.weather] || "인테리어가 정말 감성적이네요 😊";
          } else if (c.timer > 13.5 && c.timer < 13.7) {
            c.mood = "happy";
            c.bubbleText = `${c.menu.name} 풍미가 깊어요 😋`;
          }
          if (!c.photoCommented && (state.roomDecor?.left || []).includes("room_left_mirror_neon") && c.timer >= 9.5) {
            c.photoCommented = true;
            c.mood = "love";
            c.bubbleText = "🪞 커피 네온 포토존 예뻐요! 📸";
          }

          if (c.timer >= 19) {
            c.state = "leaving";
            c.roomStage = "hall_exit";
            c.isSipping = false;
            c.targetX = 0.50;
            c.targetYRatio = 0.74;
            setHallExitRoute(c);
            c.timer = 0;
            c.mood = "happy";
            c.bubbleText = "잘 마셨습니다! 다음에 또 올게요 👋";
          }
        } else if (c.state === "leaving") {
          c.isSipping = false;
          if (!Array.isArray(c.routeWaypoints) || !c.routeWaypoints.length) setHallExitRoute(c);
          if (advanceCustomerRoute(c, dt, 0.085)) {
            c.routeWaypoints = [];
            if (c.roomStage === "hall_exit") {
              c.roomStage = "left_exit";
              c.room = "left";
              c.x = Math.max(0, 1 - 25 / Math.max(1, window.innerWidth));
              c.yRatio = 0.70;
              c.exitDoorTimer = 0;
              c.targetX = 0.105;
              c.targetYRatio = c.yRatio;
            } else {
              activeCustomers.splice(i, 1);
            }
          }
        }
      }
    }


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



// 매장 UI · POS · 배팡 스타일 카페파트너스 가구몰 · 스마트폰 앱 · 홍보
    let shopState = {
      category: "all",       // all | table | decor | rug
      search: "",
      sort: "recommended",   // recommended | priceAsc | priceDesc | bonusDesc
      rocketOnly: false,
      unownedOnly: false,
      showPlacementDrawer: false,
      selectedProductId: null
    };

    let customMenuDraft = {
      open: false,
      name: "",
      mode: "drink",
      useCoffee: true,
      selectedIngredients: [],
      customPrice: ""
    };

    let marketUiState = {
      category: "all",       // all | base | syrup | fruit | topping
      search: "",
      subTab: "shop"         // shop | stock | delivery
    };

    const INTERIOR_PAINT_PRICES = { floor: 450000, wall: 550000 };
    const INTERIOR_PAINT_PRESETS = [
      { name: "라떼 베이지", color: "#c7a77b" },
      { name: "세이지", color: "#7b9276" },
      { name: "블루그레이", color: "#6d8496" },
      { name: "로즈", color: "#b8757e" },
      { name: "크림", color: "#e8d9bd" },
      { name: "차콜", color: "#41464c" }
    ];

    function isValidPaintColor(value) {
      return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
    }

    function isWallMountedDecor(item) {
      if (!item || item.category !== "decor") return false;
      return ["artwork", "clock", "mirror_arch", "neon_stand", "fireplace"].includes(item.renderStyle)
        || /벽|액자|거울|포스터|시계|네온|선반/.test(`${item.name || ""} ${item.desc || ""}`);
    }

    window.toggleScenicMode = (enable) => {
      scenicMode = enable;
      document.body.classList.toggle("scenic-mode", enable);
    };

    window.openModal = (id) => {
      document.getElementById(id).classList.remove("hidden");
      if (id === "posModal") renderPosModal();
      if (id === "phoneModal") {
        if (typeof clearPhoneAppAlert === "function") clearPhoneAppAlert(activePhoneApp);
        renderPhoneApp();
      }
      if (id === "mapModal") {
        renderMetroPins();
        updateSelectedLocationPanel();
      }
      if (id === "ledgerModal") renderLedgerModal();
      if (id === "rankModal") loadRankings();
    };

    window.closeModal = (id) => {
      document.getElementById(id).classList.add("hidden");
    };

    window.switchPosTab = (tab) => {
      activePosTab = tab;
      ["menu", "staff", "regulars"].forEach(t => {
        const btn = document.getElementById(`posTab${t.charAt(0).toUpperCase() + t.slice(1)}`);
        btn.className = t === tab ? "py-2 rounded-xl bg-amber-600 text-white" : "py-2 rounded-xl text-stone-400";
      });
      renderPosModal();
    };

    window.setShopCategory = (cat) => {
      shopState.category = cat;
      renderPosModal();
    };

    window.setShopSearch = (val) => {
      shopState.search = val;
      renderPosModal();
      const inp = document.getElementById("baepangSearchInput");
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    };

    window.requestEmergencyLoan = () => {
      if (typeof window.ensureV1071State === "function") window.ensureV1071State();
      const approved = economy.takeEmergencyLoan();
      renderPhoneApp();
      return approved;
    };

    window.setShopSort = (val) => {
      shopState.sort = val;
      renderPosModal();
    };

    window.toggleShopFilter = (key) => {
      shopState[key] = !shopState[key];
      renderPosModal();
    };

    window.togglePlacementDrawer = () => {
      shopState.showPlacementDrawer = !shopState.showPlacementDrawer;
      renderPosModal();
    };

    window.openProductDetail = (fid) => {
      shopState.selectedProductId = fid;
      renderPosModal();
    };

    window.closeProductDetail = () => {
      shopState.selectedProductId = null;
      renderPosModal();
    };

    function renderStarRating(rating) {
      const full = Math.floor(rating);
      return "★".repeat(full) + (rating - full >= 0.5 ? "½" : "");
    }

    function renderFurniturePreview(item, sizeClasses) {
      const label = String(item.name || "Furniture preview").replace(/&/g, "&amp;").replace(/"/g, "&quot;");
      return `<div class="${sizeClasses} flex items-center justify-center overflow-hidden"><canvas width="320" height="200" data-baepang-furniture="${item.id}" aria-label="${label}" class="h-full w-full object-contain"></canvas></div>`;
    }

    function drawBaepangFurniturePreviews() {
      if (typeof cafeRenderer === "undefined" || typeof cafeRenderer.drawFurniturePreview !== "function") return;
      document.querySelectorAll("canvas[data-baepang-furniture]").forEach(canvas => {
        const previewContext = canvas.getContext("2d");
        if (previewContext) cafeRenderer.drawFurniturePreview(previewContext, canvas.dataset.baepangFurniture);
      });
    }

    function renderBaepangFurnitureMall() {
      ensureFurnitureState();
      const roomDecorPanelHtml = typeof window.renderRoomDecorPanel === "function" ? window.renderRoomDecorPanel() : "";

      const ownedTables = FURNITURE_CATALOG.filter(f => f.category === "table" && state.ownedFurniture.includes(f.id));
      const ownedDecors = FURNITURE_CATALOG.filter(f => f.category === "decor" && state.ownedFurniture.includes(f.id));
      const ownedWallDecors = ownedDecors.filter(isWallMountedDecor);
      const ownedRugs = FURNITURE_CATALOG.filter(f => f.category === "rug" && state.ownedFurniture.includes(f.id));

      // 필터 및 정렬 적용
      let filtered = FURNITURE_CATALOG.filter(item => {
        if (shopState.category !== "all" && item.category !== shopState.category) return false;
        if (shopState.rocketOnly && !item.rocket) return false;
        if (shopState.unownedOnly && state.ownedFurniture.includes(item.id)) return false;
        if (shopState.search.trim()) {
          const q = shopState.search.trim().toLowerCase();
          const hay = `${item.name} ${item.brand || ""} ${item.desc} ${item.badge || ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      if (shopState.sort === "priceAsc") {
        filtered = [...filtered].sort((a, b) => a.price - b.price);
      } else if (shopState.sort === "priceDesc") {
        filtered = [...filtered].sort((a, b) => b.price - a.price);
      } else if (shopState.sort === "bonusDesc") {
        filtered = [...filtered].sort((a, b) => b.tipBonus - a.tipBonus);
      }

      const detailItem = shopState.selectedProductId
        ? FURNITURE_CATALOG.find(f => f.id === shopState.selectedProductId)
        : null;

      // 상품 상세 모달 뷰 (배팡 상품 상세페이지 감성)
      const detailOverlayHtml = detailItem ? (() => {
        const owned = state.ownedFurniture.includes(detailItem.id);
        const catName = detailItem.category === "table" ? "테이블·소파" : detailItem.category === "decor" ? "조명·플랜트·오브제" : "홀 러그·카펫";
        return `
          <div class="bg-white text-slate-900 rounded-2xl border-2 border-[#346aff] shadow-xl overflow-hidden mb-3">
            <div class="bg-[#346aff] text-white px-3.5 py-2 flex items-center justify-between">
              <span class="text-xs font-black tracking-tight">Baepang <span class="text-amber-300">카페파트너스</span> 상품상세</span>
              <button onclick="closeProductDetail()" class="text-xs bg-white/20 hover:bg-white/30 px-2.5 py-0.5 rounded-full font-bold">← 목록으로</button>
            </div>
            <div class="p-3.5 space-y-2.5">
              <div class="flex gap-3 items-start">
                <div class="w-20 h-20 rounded-2xl bg-gradient-to-br from-slate-100 to-amber-50 border border-slate-200 flex flex-col items-center justify-center shrink-0 relative">
                  ${renderFurniturePreview(detailItem, "w-full h-14 p-1")}
                  <span class="text-[9px] font-extrabold text-slate-500 mt-1">${catName}</span>
                </div>
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="text-[10px] font-bold text-[#346aff]">${detailItem.brand || "메트로리빙"} &gt;</span>
                    ${detailItem.badge ? `<span class="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 border border-rose-200">${detailItem.badge}</span>` : ""}
                  </div>
                  <h4 class="font-black text-sm text-slate-900 mt-0.5 leading-snug">${detailItem.name}</h4>
                  <div class="flex items-center gap-1.5 text-[11px] mt-1">
                    <span class="text-amber-400 font-black">${renderStarRating(detailItem.rating || 4.8)}</span>
                    <span class="font-bold text-slate-700">${(detailItem.rating || 4.8).toFixed(1)}</span>
                    <span class="text-slate-400">(${(detailItem.reviews || 120).toLocaleString()}개 상품평)</span>
                  </div>
                </div>
              </div>

              <div class="bg-slate-50 rounded-xl p-2.5 border border-slate-200">
                ${detailItem.price > 0 ? `
                  <div class="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <span class="font-extrabold text-rose-600">${detailItem.discountRate || 20}%</span>
                    <span class="line-through">${(detailItem.originalPrice || Math.round(detailItem.price * 1.25)).toLocaleString()}원</span>
                    <span class="text-[10px] bg-slate-200 text-slate-600 px-1.5 rounded">와우회원가</span>
                  </div>
                  <div class="flex items-center gap-2 mt-0.5">
                    <span class="text-lg font-black text-[#ae0000]">${detailItem.price.toLocaleString()}<span class="text-xs font-bold">원</span></span>
                    <span class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#e8f1ff] text-[#0073e9] text-[10px] font-black">🚀 로켓설치 · 내일(새벽) 도착보장</span>
                  </div>
                ` : `
                  <div class="text-base font-black text-emerald-700">0원 (개업 기본 제공 상품)</div>
                `}
                <div class="grid grid-cols-2 gap-1.5 mt-2 pt-2 border-t border-slate-200 text-[11px]">
                  <div class="bg-white rounded-lg px-2 py-1 border border-slate-200">
                    <span class="text-slate-500">메뉴 단가 보너스</span>
                    <div class="font-black text-[#0073e9]">+${Math.round((detailItem.tipBonus || 0) * 100)}% 상승</div>
                  </div>
                  <div class="bg-white rounded-lg px-2 py-1 border border-slate-200">
                    <span class="text-slate-500">매장 평판 상승</span>
                    <div class="font-black text-amber-600">+${detailItem.rep || 0} 점</div>
                  </div>
                </div>
              </div>

              <p class="text-xs text-slate-700 leading-relaxed bg-amber-50/70 border border-amber-200/80 rounded-xl p-2.5">
                📋 <b>상품 요약:</b> ${detailItem.desc}
              </p>

              <div class="flex gap-2">
                ${owned
                  ? `<button disabled class="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white font-black text-xs">✅ 구매 완료 (창고 보유중 · 배치 가능)</button>`
                  : `<button onclick="buyFurniture('${detailItem.id}', event)" class="flex-1 py-2.5 rounded-xl bg-[#346aff] hover:bg-[#2356e8] text-white font-black text-xs shadow">🚀 로켓설치 바로구매 (${detailItem.price.toLocaleString()}원)</button>`
                }
              </div>
            </div>
          </div>
        `;
      })() : "";

      const paintCard = (kind, label, description) => {
        const colorKey = kind === "floor" ? "floorColor" : "wallColor";
        const ownedKey = kind === "floor" ? "floorPaintOwned" : "wallPaintOwned";
        const fallback = kind === "floor" ? "#784b2b" : "#3d2213";
        const color = isValidPaintColor(state[colorKey]) ? state[colorKey] : fallback;
        const owned = state[ownedKey] === true;
        return `
          <div class="rounded-xl border border-slate-200 bg-white p-3 text-slate-900">
            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="text-sm font-black">${label}</div>
                <div class="mt-0.5 text-[10px] text-slate-500">${description}</div>
              </div>
              ${owned
                ? `<span class="rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-black text-emerald-700">구매 완료</span>`
                : `<button onclick="buyInteriorPaint('${kind}')" class="shrink-0 rounded-lg bg-[#346aff] px-2.5 py-1.5 text-[10px] font-black text-white hover:bg-blue-600">구매 ${(INTERIOR_PAINT_PRICES[kind]).toLocaleString()}원</button>`
              }
            </div>
            ${owned ? `
              <div class="mt-2 flex items-center gap-2">
                <input type="color" value="${color}" aria-label="${label} 색상 선택" onchange="setInteriorPaint('${kind}', this.value)" class="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-white p-0.5" />
                <span class="font-mono text-[11px] font-bold text-slate-600">${color.toUpperCase()}</span>
              </div>
              <div class="mt-2 flex flex-wrap gap-1.5">
                ${INTERIOR_PAINT_PRESETS.map(preset => `
                  <button type="button" title="${preset.name}" aria-label="${preset.name} 색상 적용" onclick="setInteriorPaint('${kind}', '${preset.color}')"
                    class="h-6 w-6 rounded-full border-2 ${color.toLowerCase() === preset.color.toLowerCase() ? "border-slate-900 ring-2 ring-blue-300" : "border-white shadow"}"
                    style="background-color:${preset.color}"></button>
                `).join("")}
              </div>
            ` : ""}
          </div>
        `;
      };
      const paintSectionHtml = `
        <section class="mb-3 rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-amber-50 p-3">
          <div class="mb-2">
            <h3 class="text-sm font-black text-slate-900">🎨 바닥·벽지 페인트</h3>
            <p class="text-[10px] text-slate-600">각 페인트를 구매한 뒤 컬러 피커 또는 추천 팔레트로 원하는 색을 적용하세요.</p>
          </div>
          <div class="grid gap-2 sm:grid-cols-2">
            ${paintCard("floor", "바닥 페인트", "마루 타일에 실시간 적용")}
            ${paintCard("wall", "벽면 페인트", "카페 내부 벽에 실시간 적용")}
          </div>
        </section>
      `;

      // 홀 가구 배치 패널 (접이식 토글)
      const placementPanelHtml = shopState.showPlacementDrawer ? `
        <div class="bg-slate-900 text-white border-2 border-[#346aff] rounded-2xl p-3 space-y-2.5 mb-3 shadow-lg">
          <div class="flex items-center justify-between gap-2">
            <span class="font-extrabold text-amber-300 text-xs">🏠 내 카페 홀 실시간 가구 배치 (총 12개 구역)</span>
            <button onclick="autoFillBestFurniture()" class="px-2.5 py-1 rounded-lg bg-[#346aff] hover:bg-blue-500 text-[10px] font-black text-white shrink-0">✨ 보유 최고급 자동배치</button>
          </div>

          <div class="text-[10px] text-slate-300 font-bold">🪟 안쪽 창가 라인 테이블 (3개 존)</div>
          <div class="grid grid-cols-3 gap-1.5 text-[11px]">
            ${[
              { key: "slotLeft", label: "창가 왼쪽" },
              { key: "slotCenter", label: "창가 중앙" },
              { key: "slotRight", label: "창가 오른쪽" }
            ].map(s => `
              <div class="bg-slate-800 border border-slate-700 rounded-xl p-2">
                <div class="text-slate-400 text-[10px] mb-1">${s.label}</div>
                <select onchange="placeFurniture('${s.key}', this.value)" class="w-full bg-slate-950 border border-slate-600 rounded-lg px-1.5 py-1 text-[11px] text-amber-100 outline-none">
                  <option value="">(비워두기)</option>
                  ${ownedTables.map(t => `<option value="${t.id}" ${state.placedFurniture[s.key] === t.id ? "selected" : ""}>${t.name}</option>`).join("")}
                </select>
              </div>
            `).join("")}
          </div>

          <div class="text-[10px] text-slate-300 font-bold">🪑 앞쪽 홀 플로어 테이블 (3개 존)</div>
          <div class="grid grid-cols-3 gap-1.5 text-[11px]">
            ${[
              { key: "slotFrontLeft", label: "앞쪽 왼쪽" },
              { key: "slotFrontCenter", label: "앞쪽 중앙" },
              { key: "slotFrontRight", label: "앞쪽 오른쪽" }
            ].map(s => `
              <div class="bg-slate-800 border border-slate-700 rounded-xl p-2">
                <div class="text-slate-400 text-[10px] mb-1">${s.label}</div>
                <select onchange="placeFurniture('${s.key}', this.value)" class="w-full bg-slate-950 border border-slate-600 rounded-lg px-1.5 py-1 text-[11px] text-amber-100 outline-none">
                  <option value="">(비워두기)</option>
                  ${ownedTables.map(t => `<option value="${t.id}" ${state.placedFurniture[s.key] === t.id ? "selected" : ""}>${t.name}</option>`).join("")}
                </select>
              </div>
            `).join("")}
          </div>

          <div class="text-[10px] text-slate-300 font-bold">🌿 코너 소품·조명·오브제 (5개 존) & 메인 러그</div>
          <div class="grid grid-cols-2 gap-1.5 text-[11px]">
            ${[
              { key: "decorLeft", label: "안쪽 좌측 코너" },
              { key: "decorRight", label: "안쪽 우측 코너" },
              { key: "decorFrontLeft", label: "앞쪽 좌측 포인트" },
              { key: "decorFrontRight", label: "앞쪽 우측 포인트" },
              { key: "decorWallRight", label: "창문 오른쪽 벽면" }
            ].map(s => `
              <div class="bg-slate-800 border border-slate-700 rounded-xl p-2">
                <div class="text-slate-400 text-[10px] mb-1">${s.label}</div>
                <select onchange="placeFurniture('${s.key}', this.value)" class="w-full bg-slate-950 border border-slate-600 rounded-lg px-1.5 py-1 text-[11px] text-emerald-200 outline-none">
                  <option value="">(비워두기)</option>
                  ${(s.key === "decorWallRight" ? ownedWallDecors : ownedDecors).map(d => `<option value="${d.id}" ${state.placedFurniture[s.key] === d.id ? "selected" : ""}>${d.name}</option>`).join("")}
                </select>
              </div>
            `).join("")}
          </div>

          <div class="bg-slate-800 border border-slate-700 rounded-xl p-2 text-[11px]">
            <div class="text-slate-400 text-[10px] mb-1">🧶 홀 중앙 메인 러그 · 카펫</div>
            <select onchange="placeFurniture('hallRug', this.value)" class="w-full bg-slate-950 border border-slate-600 rounded-lg px-2 py-1 text-[11px] text-sky-200 outline-none">
              <option value="">(러그 없이 원목 마루만 표시)</option>
              ${ownedRugs.map(r => `<option value="${r.id}" ${state.placedFurniture.hallRug === r.id ? "selected" : ""}>${r.name}</option>`).join("")}
            </select>
          </div>
        </div>
      ` : "";

      // 배팡 헤더 & 검색바 & 카테고리 바
      const baepangHeaderHtml = `
        <div class="bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-md overflow-hidden mb-3">
          <!-- 상단 로고 & 보유가구 배치 버튼 -->
          <div class="px-3.5 pt-3 pb-2 flex items-center justify-between gap-2 border-b border-slate-100">
            <div class="flex items-center gap-1.5">
              <span class="font-black text-base tracking-tighter">
                <span class="text-[#5c2d16]">Bae</span><span class="text-[#e60012]">p</span><span class="text-[#ff9900]">a</span><span class="text-[#8cc63f]">n</span><span class="text-[#00a0e9]">g</span>
              </span>
              <span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#346aff] text-white">카페파트너스</span>
              <span class="text-[10px] text-slate-500 font-bold hidden sm:inline">보유 ${state.ownedFurniture.length}/${FURNITURE_CATALOG.length}종</span>
            </div>
            <button onclick="togglePlacementDrawer()"
              class="px-2.5 py-1.5 rounded-xl ${shopState.showPlacementDrawer ? "bg-slate-900 text-amber-300" : "bg-[#346aff] hover:bg-blue-600 text-white"} text-[11px] font-black flex items-center gap-1 shadow-sm transition">
              <span>🏠</span>
              <span>${shopState.showPlacementDrawer ? "배치창 닫기" : `홀 가구배치 (${state.ownedFurniture.length}보유)`}</span>
            </button>
            <button type="button" onclick="openRoomDecorManager()" class="rounded-xl bg-violet-700 px-2.5 py-1.5 text-[10px] font-black text-white">🎨 방 꾸미기</button>
          </div>

          ${shopState.category === "paint" ? "" : `
            <!-- 배팡 블루 검색창 -->
            <div class="px-3 py-2 bg-slate-50">
              <div class="flex items-center bg-white border-2 border-[#346aff] rounded-xl px-2.5 py-1.5 shadow-inner">
                <span class="text-[#346aff] text-sm mr-1.5">🔍</span>
                <input id="baepangSearchInput" type="text" value="${shopState.search.replace(/"/g, "&quot;")}"
                  oninput="setShopSearch(this.value)"
                  placeholder="카페 인테리어 가구 215종 검색 (예: 마블, 소파, 피아노, 벚꽃...)"
                  class="w-full text-xs text-slate-900 placeholder-slate-400 outline-none bg-transparent font-medium" />
                ${shopState.search ? `<button onclick="setShopSearch('')" class="text-slate-400 hover:text-slate-700 text-xs font-bold px-1">✕</button>` : ""}
              </div>
            </div>
          `}

          <!-- 카테고리 탭 -->
          <div class="grid grid-cols-5 border-t border-slate-200 bg-white text-[11px] font-extrabold">
            ${[
              { id: "all", label: `전체 (${FURNITURE_CATALOG.length})` },
              { id: "table", label: `테이블·소파 (${FURNITURE_CATALOG.filter(f => f.category === "table").length})` },
              { id: "decor", label: `조명·소품 (${FURNITURE_CATALOG.filter(f => f.category === "decor").length})` },
              { id: "rug", label: `러그·카펫 (${FURNITURE_CATALOG.filter(f => f.category === "rug").length})` },
              { id: "paint", label: "🎨 페인트" }
            ].map(c => `
              <button onclick="setShopCategory('${c.id}')"
                class="py-2 text-center border-b-2 transition ${shopState.category === c.id ? "border-[#346aff] text-[#346aff] bg-blue-50/50" : "border-transparent text-slate-600 hover:bg-slate-50"}">
                ${c.label}
              </button>
            `).join("")}
          </div>

          ${shopState.category === "paint" ? "" : `
            <!-- 로켓 필터 & 정렬 바 -->
            <div class="px-3 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-1.5 flex-wrap text-[11px]">
              <div class="flex items-center gap-1.5">
                <button onclick="toggleShopFilter('rocketOnly')"
                  class="px-2 py-1 rounded-full border font-extrabold transition ${shopState.rocketOnly ? "bg-[#e8f1ff] border-[#0073e9] text-[#0073e9]" : "bg-white border-slate-300 text-slate-600"}">
                  🚀 로켓설치만
                </button>
                <button onclick="toggleShopFilter('unownedOnly')"
                  class="px-2 py-1 rounded-full border font-extrabold transition ${shopState.unownedOnly ? "bg-amber-100 border-amber-500 text-amber-800" : "bg-white border-slate-300 text-slate-600"}">
                  🛒 미보유만
                </button>
              </div>
              <select onchange="setShopSort(this.value)" class="bg-white border border-slate-300 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-700 outline-none">
                <option value="recommended" ${shopState.sort === "recommended" ? "selected" : ""}>배팡 랭킹순</option>
                <option value="priceAsc" ${shopState.sort === "priceAsc" ? "selected" : ""}>낮은 가격순</option>
                <option value="priceDesc" ${shopState.sort === "priceDesc" ? "selected" : ""}>높은 가격순</option>
                <option value="bonusDesc" ${shopState.sort === "bonusDesc" ? "selected" : ""}>매출보너스 높은순</option>
              </select>
            </div>
          `}
        </div>
      `;

      // 배팡 2열 그리드 상품 카드 리스트
      const productGridHtml = shopState.category === "paint" ? paintSectionHtml : filtered.length === 0 ? `
        <div class="bg-white text-slate-600 rounded-2xl p-6 text-center text-xs font-bold border border-slate-200">
          검색 조건에 맞는 가구가 없습니다. 검색어나 필터를 초기화해 보세요!
        </div>
      ` : `
        <div class="grid grid-cols-2 gap-2.5">
          ${filtered.map(f => {
            const owned = state.ownedFurniture.includes(f.id);
            const bonusPct = Math.round((f.tipBonus || 0) * 100);
            const catLabel = f.category === "table" ? "테이블" : f.category === "decor" ? "소품·조명" : "러그";
            return `
              <div class="bg-white text-slate-900 rounded-2xl border ${owned ? "border-emerald-500 ring-1 ring-emerald-400/40" : "border-slate-200 hover:border-[#346aff]"} shadow-sm overflow-hidden flex flex-col justify-between transition">
                <!-- 상품 썸네일 영역 (터치 시 상세보기) -->
                <div onclick="openProductDetail('${f.id}')" class="cursor-pointer">
                  <div class="relative h-24 bg-gradient-to-br from-slate-100 via-amber-50/60 to-slate-100 flex items-center justify-center border-b border-slate-100">
                    ${renderFurniturePreview(f, "h-full w-full p-1")}
                    ${f.badge ? `<span class="absolute top-2 left-2 text-[9px] font-black px-1.5 py-0.5 rounded bg-rose-600 text-white shadow-sm">${f.badge}</span>` : ""}
                    <span class="absolute top-2 right-2 text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-800/80 text-white">${catLabel}</span>
                    ${bonusPct > 0 ? `<span class="absolute bottom-1.5 right-1.5 text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-400 text-slate-950">단가 +${bonusPct}%</span>` : ""}
                  </div>

                  <!-- 상품 정보 영역 -->
                  <div class="p-2.5 pb-1.5">
                    <div class="text-[10px] text-slate-400 font-bold truncate">${f.brand || "메트로홈"}</div>
                    <div class="font-extrabold text-xs text-slate-900 line-clamp-2 leading-snug min-h-[2rem] mt-0.5">${f.name}</div>

                    <!-- 할인율 & 배팡가 -->
                    <div class="mt-1">
                      ${f.price > 0 ? `
                        <div class="flex items-center gap-1 text-[10px] leading-none">
                          <span class="font-black text-rose-600">${f.discountRate || 20}%</span>
                          <span class="text-slate-400 line-through">${(f.originalPrice || Math.round(f.price * 1.25)).toLocaleString()}원</span>
                        </div>
                        <div class="font-black text-sm text-[#ae0000] leading-tight mt-0.5">
                          ${f.price.toLocaleString()}<span class="text-[11px] font-bold">원</span>
                        </div>
                      ` : `
                        <div class="font-black text-sm text-emerald-700 leading-tight mt-1">기본 무료제공</div>
                      `}
                    </div>

                    <!-- 로켓설치 배지 -->
                    <div class="flex items-center gap-1 mt-1">
                      <span class="inline-flex items-center px-1.5 py-0.5 rounded bg-[#e8f1ff] text-[#0073e9] text-[9px] font-black">🚀 로켓설치</span>
                      <span class="text-[9px] text-emerald-700 font-bold">내일 도착</span>
                    </div>

                    <!-- 별점 & 리뷰 수 -->
                    <div class="flex items-center gap-1 text-[10px] mt-1">
                      <span class="text-amber-400 font-black">★★★★★</span>
                      <span class="text-slate-500 font-semibold">(${(f.reviews || 100).toLocaleString()})</span>
                    </div>
                  </div>
                </div>

                <!-- 하단 구매/배치 버튼 -->
                <div class="px-2.5 pb-2.5 pt-1">
                  ${owned
                    ? `<button onclick="openQuickPlaceFor('${f.id}')" class="w-full py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black transition">✅ 보유중 · 홀에 배치</button>`
                    : `<button onclick="buyFurniture('${f.id}', event)" class="w-full py-1.5 rounded-xl bg-[#346aff] hover:bg-blue-600 text-white text-[11px] font-black shadow-sm transition">🛒 로켓설치 구매</button>`
                  }
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;

      economy.ensureStorageUpgradeEntry();
      // 매장 설비 업그레이드 섹션
      const upgradesHtml = `
        <div class="bg-stone-950 border border-stone-800 rounded-2xl p-3 mt-3 space-y-2">
          <div class="font-extrabold text-xs text-sky-300">⚙️ 매장 자동화 · 추출 설비 업그레이드</div>
          ${state.upgrades.map((u, idx) => {
            const cost = Math.round(u.baseCost * Math.pow(1.45, u.level));
            const isMax = u.level >= u.max;
            return `
              <div class="bg-stone-900 border border-stone-800 rounded-xl p-2.5 flex items-center justify-between gap-2">
                <div>
                  <div class="font-extrabold text-white text-xs">${u.name} <span class="text-amber-400 text-[11px]">Lv.${u.level}/${u.max}</span></div>
                  <div class="text-[11px] text-stone-400 mt-0.5">${u.desc}</div>
                </div>
                ${isMax
                  ? `<span class="px-2.5 py-1 rounded-lg bg-stone-800 text-stone-400 text-[11px] font-bold shrink-0">MAX</span>`
                  : `<button onclick="buyUpgrade(${idx})" class="px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-extrabold shrink-0">${cost.toLocaleString()}원</button>`
                }
              </div>
            `;
          }).join("")}
        </div>
      `;

      const campaignHtml = typeof renderMarketingCampaignPanel === "function" ? renderMarketingCampaignPanel() : "";
      return roomDecorPanelHtml + baepangHeaderHtml + detailOverlayHtml + placementPanelHtml + productGridHtml + upgradesHtml + campaignHtml;
    }

    window.openRoomDecorManager = () => {
      activePosTab = "staff";
      window.openModal("posModal");
      renderPosModal(true);
      setTimeout(() => {
        const panel = document.getElementById("roomDecorManager");
        if (panel) panel.scrollIntoView({ block: "start", behavior: "smooth" });
      }, 0);
    };

    window.openQuickPlaceFor = (fid) => {
      ensureFurnitureState();
      const item = FURNITURE_CATALOG.find(f => f.id === fid);
      if (!item) return;
      if (item.category === "table") {
        const tableKeys = ["slotLeft", "slotCenter", "slotRight", "slotFrontLeft", "slotFrontCenter", "slotFrontRight"];
        const empty = tableKeys.find(k => !state.placedFurniture[k]);
        if (empty) {
          state.placedFurniture[empty] = fid;
          showToast(`🚀 '${item.name}' 빈 테이블 구역에 즉시 배치 완료!`, "emerald");
          updateHUD();
          renderPosModal();
          saveCloudProgress(false);
          return;
        }
      } else if (item.category === "decor") {
        const decorKeys = isWallMountedDecor(item)
          ? ["decorWallRight", "decorLeft", "decorRight", "decorFrontLeft", "decorFrontRight"]
          : ["decorLeft", "decorRight", "decorFrontLeft", "decorFrontRight"];
        const empty = decorKeys.find(k => !state.placedFurniture[k]);
        if (empty) {
          state.placedFurniture[empty] = fid;
          showToast(`🚀 '${item.name}' 코너 포인트에 즉시 배치 완료!`, "emerald");
          updateHUD();
          renderPosModal();
          saveCloudProgress(false);
          return;
        }
      } else if (item.category === "rug") {
        state.placedFurniture.hallRug = fid;
        showToast(`🚀 '${item.name}' 홀 중앙 러그로 교체 완료!`, "emerald");
        updateHUD();
        renderPosModal();
        saveCloudProgress(false);
        return;
      }
      shopState.showPlacementDrawer = true;
      renderPosModal();
      const box = document.getElementById("posContent");
      if (box) box.scrollTop = 0;
      showToast("🏠 상단 배치창에서 원하는 구역을 선택해 교체하세요!", "sky");
    };

    function renderPosModal(force = false) {
      const box = document.getElementById("posContent");
      const focusedInput = document.activeElement;
      if (!force && activePosTab === "menu" && focusedInput
        && (focusedInput.id === "customMenuNameInput" || focusedInput.id === "customMenuPriceInput")) {
        return;
      }
      const subSwitcher = document.getElementById("mobilePosSubSwitcher");
      if (subSwitcher) {
        subSwitcher.style.display = activePosTab === "menu" ? "" : "none";
      }
      if (activePosTab === "menu") {
        economy.ensureIngredientState();
        const isDessertMode = customMenuDraft.mode === "dessert";
        const recipeIngredients = INGREDIENT_CATALOG.filter(ing => (ing.category === "dessert") === isDessertMode);
        const previewEval = customMenuDraft.selectedIngredients.length > 0
          ? isDessertMode
            ? evaluateCustomDessertRecipe(customMenuDraft.selectedIngredients)
            : evaluateCustomRecipe(customMenuDraft.selectedIngredients, customMenuDraft.useCoffee)
          : null;

        const builderHtml = `
          <div class="bg-gradient-to-br from-stone-950 via-amber-950/25 to-stone-950 border border-amber-500/50 rounded-2xl p-3.5 space-y-2.5 shadow-lg">
            <div class="flex items-center justify-between gap-2">
              <div>
                <div class="font-extrabold text-sm text-amber-300 flex items-center gap-1.5">
                  <span>🧪 나만의 시그니처 메뉴 레시피 연구소</span>
                </div>
                <div class="text-[11px] text-stone-400 mt-0.5">원두는 항상 상시 구비! 재료를 조합해 출시하면 SNS 대박 유행 또는 혹평 판매부진이 갈립니다.</div>
              </div>
              <button onclick="toggleCustomMenuBuilder()"
                class="px-3 py-1.5 rounded-xl ${customMenuDraft.open ? "bg-stone-800 text-stone-300" : "bg-gradient-to-r from-amber-500 to-orange-500 text-stone-950"} text-xs font-black shrink-0 shadow">
                ${customMenuDraft.open ? "접기 ▲" : "+ 직접 만들기"}
              </button>
            </div>

            ${customMenuDraft.open ? `
              <div class="pt-2 border-t border-stone-800 space-y-2.5">
                <div class="grid grid-cols-2 gap-1 rounded-xl bg-stone-950 p-1">
                  <button type="button" onclick="toggleCustomMenuMode('drink')" class="rounded-lg py-2 text-xs font-black transition ${!isDessertMode ? "bg-amber-500 text-stone-950" : "text-stone-400"}">☕ 음료 만들기</button>
                  <button type="button" onclick="toggleCustomMenuMode('dessert')" class="rounded-lg py-2 text-xs font-black transition ${isDessertMode ? "bg-rose-500 text-white" : "text-stone-400"}">🍰 디저트 만들기</button>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label class="block text-[11px] font-bold text-amber-200 mb-1">1. 신메뉴 이름</label>
                    <input id="customMenuNameInput" type="text" maxlength="18"
                      value="${customMenuDraft.name.replace(/"/g, "&quot;")}"
                      oninput="setCustomMenuName(this.value)"
                      placeholder="${isDessertMode ? "예: 딸기 마스카포네 케이크" : "예: 소금크림 피스타치오 라떼"}"
                      class="w-full bg-stone-900 border border-stone-700 focus:border-amber-500 rounded-xl px-3 py-2 text-xs text-white outline-none" />
                  </div>
                  ${isDessertMode ? `
                    <div class="flex items-center rounded-xl border border-rose-900/50 bg-rose-950/20 px-3 py-2 text-xs font-bold text-rose-200">🍰 디저트 재료 조합 · 에스프레소 미사용</div>
                  ` : `
                  <div>
                    <label class="block text-[11px] font-bold text-amber-200 mb-1">2. 기본 에스프레소 원두</label>
                    <button type="button" onclick="toggleCustomMenuCoffee()"
                      class="w-full py-2 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-between transition ${customMenuDraft.useCoffee ? "bg-amber-950/60 border-amber-500 text-amber-200" : "bg-stone-900 border-stone-700 text-stone-400"}">
                      <span>☕ 에스프레소 샷 ${customMenuDraft.useCoffee ? "포함 (상시무료)" : "미포함 (논커피)"}</span>
                      <span class="text-[10px] px-1.5 py-0.5 rounded bg-black/40">${customMenuDraft.useCoffee ? "ON" : "OFF"}</span>
                    </button>
                  </div>
                  `}
                </div>

                <div>
                  <div class="flex items-center justify-between mb-1">
                    <label class="text-[11px] font-bold text-amber-200">${isDessertMode ? "2" : "3"}. ${isDessertMode ? "베이스·토핑 재료" : "들어갈 재료"} 선택 (최대 4가지 · 보유 재고 표시)</label>
                    <span class="text-[10px] text-stone-400">${customMenuDraft.selectedIngredients.length}/4개 선택됨</span>
                  </div>
                  <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1">
                    ${recipeIngredients.map(ing => {
                      const picked = customMenuDraft.selectedIngredients.includes(ing.id);
                      const stockQty = Number((Number(state.ingredientStock[ing.id]) || 0).toFixed(1));
                      const unitLabel = ing.unitLabel || "잔";
                      return `
                        <button type="button" onclick="toggleCustomIngredient('${ing.id}')"
                          class="p-2 rounded-xl border text-left transition flex items-center justify-between gap-1 ${picked ? "bg-amber-500/20 border-amber-400 text-amber-100" : "bg-stone-900/90 border-stone-800 hover:border-stone-600 text-stone-300"}">
                          <div class="min-w-0">
                            <div class="text-[11px] font-extrabold truncate">${ing.icon} ${ing.name}</div>
                            <div class="text-[10px] ${stockQty > 0 ? "text-emerald-400" : "text-rose-400"}">창고 <span data-pos-stock="${ing.id}" data-pos-unit="${unitLabel}">${stockQty}${unitLabel}</span></div>
                          </div>
                          <span class="text-xs font-black shrink-0">${picked ? "✓" : "+"}</span>
                        </button>
                      `;
                    }).join("")}
                  </div>
                </div>

                ${previewEval ? `
                  <div class="bg-stone-900/95 border ${previewEval.tier === "hit" ? "border-emerald-500/60" : previewEval.tier === "flop" ? "border-rose-500/60" : "border-sky-500/50"} rounded-xl p-2.5 space-y-1.5">
                    <div class="flex items-center justify-between flex-wrap gap-1">
                      <span class="text-xs font-black ${previewEval.tier === "hit" ? "text-emerald-300" : previewEval.tier === "flop" ? "text-rose-300" : "text-sky-300"}">
                        🔬 시음 테스트 결과: ${previewEval.badge}
                      </span>
                      <span class="text-[11px] font-bold text-stone-400">${isDessertMode ? "개당" : "잔당"} 원가 약 ${previewEval.unitCost.toLocaleString()}원</span>
                    </div>
                    <p class="text-[11px] text-stone-300 leading-relaxed">${previewEval.summary}</p>
                    <div class="flex items-center gap-2 pt-1">
                      <label class="text-[11px] font-bold text-amber-200 shrink-0">판매가 설정:</label>
                      <input id="customMenuPriceInput" type="number" step="1" min="${isDessertMode ? 2000 : 1500}" max="${isDessertMode ? 20000 : 15000}"
                        value="${customMenuDraft.customPrice || previewEval.suggestedPrice}"
                        oninput="setCustomMenuPrice(this.value)"
                        class="w-28 bg-stone-950 border border-stone-700 rounded-lg px-2.5 py-1 text-xs font-extrabold text-emerald-300 outline-none" />
                      <span class="text-[10px] text-stone-400">(추천 ${previewEval.suggestedPrice.toLocaleString()}원)</span>
                    </div>
                  </div>
                ` : `
                  <div class="text-[11px] text-stone-400 bg-stone-900/70 rounded-xl p-2.5 text-center">
                    위에서 ${isDessertMode ? "디저트 재료" : "재료"}를 1~4가지 터치하면 ${isDessertMode ? "베이커리 궁합과" : "바리스타 시음 예상과"} 추천 판매가가 즉시 분석됩니다!
                  </div>
                `}

                <div id="customMenuFeedback" class="hidden rounded-xl border border-rose-500/60 bg-rose-950/80 px-3 py-2 text-xs font-bold text-rose-200"></div>

                <button type="button" onclick="submitCustomMenu()"
                  class="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 active:scale-95 transition text-stone-950 font-black text-xs shadow-lg">
                  ✨ ${isDessertMode ? "디저트 레시피 확정 및 출시" : "레시피 확정 및 신메뉴 출시"} (개발비 150,000원)
                </button>
              </div>
            ` : ""}
          </div>
        `;

        const openedMenuCount = state.menus.filter(menu => menu.unlocked).length;
        const unlockedMenuSlots = typeof window.getUnlockedMenuSlots === "function"
          ? window.getUnlockedMenuSlots()
          : MAX_CAFE_MENUS;
        const menuCountHtml = `
          <div class="rounded-xl border border-amber-900/50 bg-stone-950 px-3 py-2 text-[11px] font-bold text-stone-300">
            운영 중인 메뉴 <span class="text-amber-300">${openedMenuCount} / ${Math.max(openedMenuCount, unlockedMenuSlots)}</span>
            <span class="ml-1 text-stone-500">· 평판 슬롯 ${unlockedMenuSlots}/${MAX_CAFE_MENUS}</span>
          </div>
        `;
        const recipeBook = economy.ensureRecipeBook();
        const mastery = economy.getRecipeMasteryBonuses();
        const recipeRequest = state.activeRecipeRequest;
        const recipeBookHtml = `
          <section class="rounded-2xl border border-violet-500/30 bg-violet-950/20 p-3 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <div><div class="text-xs font-black text-violet-200">📖 비밀 레시피 도감</div><div class="text-[10px] text-stone-400">발견 ${mastery.count}종 · 메뉴판에서 내려도 영구 보관</div></div>
              <span class="text-[10px] text-violet-200">마스터 보상 ${mastery.count >= 30 ? "30/30" : mastery.count >= 20 ? "20/30" : mastery.count >= 10 ? "10/30" : mastery.count >= 5 ? "5/30" : `${mastery.count}/5`}</span>
            </div>
            <div class="text-[10px] text-stone-300">5종 제조 속도 +5% · 10종 식자재 -5% · 20종 주문 수요 +5% · 30종 판매 보너스 +5%${mastery.title ? ` · 칭호: ${mastery.title}` : ""}</div>
            ${recipeBook.length ? `<div class="flex flex-wrap gap-1">${recipeBook.slice(-12).map(recipe => `<span title="${(recipe.ingredients || []).map(id => getIngredientById(id)?.name || id).join(" + ")}" class="rounded-lg border border-violet-900/70 bg-stone-950 px-2 py-1 text-[10px] text-violet-100">${recipe.icon || "☕"} ${recipe.name}</span>`).join("")}</div>` : `<div class="text-[10px] text-stone-500">첫 커스텀 음료나 디저트를 개발하면 여기에 기록됩니다.</div>`}
            ${recipeRequest && recipeRequest.status === "active" ? `<div class="rounded-xl border border-amber-700/40 bg-amber-950/30 p-2 text-[10px] text-amber-100">📩 맞춤 의뢰 · ${recipeRequest.category === "dessert" ? "디저트" : "음료"} · ${Math.max(0, 7 - (state.day - recipeRequest.createdDay))}일 남음<br/>필수 재료: ${(recipeRequest.ingredients || []).map(id => `${getIngredientById(id)?.icon || ""}${getIngredientById(id)?.name || id}`).join(" + ")}<br/>보상 ${Number(recipeRequest.rewardCash || 1200000).toLocaleString()}원 · 평판 +${recipeRequest.rewardRep || 8} · 팔로워 +${recipeRequest.rewardFollowers || 250}</div>` : ""}
          </section>
        `;
        const menuSlotDefinitions = state.menus.slice(0, MAX_CAFE_MENUS);
        const menuListHtml = [...menuSlotDefinitions]
          .sort((a, b) => Number(b.id === state.signatureMenuId) - Number(a.id === state.signatureMenuId))
          .map(m => {
          const idx = state.menus.indexOf(m);
          if (!m.unlocked && idx >= unlockedMenuSlots) {
            return `<div class="rounded-2xl border border-stone-800 bg-stone-950/80 p-3 text-center text-xs text-stone-500">🔒 평판 ${Math.min(100, (idx + 1) * 5)}% 달성 시 슬롯 개방</div>`;
          }
          const basePrice = economy.getMenuBasePrice(m);
          const currentPrice = Number(m.price) || basePrice;
          const priceIncrease = Math.max(0, currentPrice - basePrice);
          const isSignatureMenu = state.signatureMenuId === m.id;
          const reqs = m.ingredients || [];
          const canMake = economy.canMakeMenu(m);
          const reqBadges = reqs.length === 0
            ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-950/70 text-amber-300 border border-amber-700/40">☕ 상시 원두만 사용</span>`
            : reqs.map(ingId => {
                const info = getIngredientById(ingId);
                const qty = Number((Number(state.ingredientStock[ingId]) || 0).toFixed(1));
                return `<button onclick="selectOrderIngredient('${ingId}')" class="text-[10px] px-1.5 py-0.5 rounded ${qty > 0 ? "bg-stone-900 text-stone-200 border border-stone-700" : "bg-rose-950/80 text-rose-300 border border-rose-600/50"}">${info ? info.icon + info.name : ingId} (<span data-pos-stock="${ingId}" data-pos-unit="${info ? info.unitLabel || "잔" : "잔"}">${qty}${info ? info.unitLabel || "잔" : "잔"}</span>) · 발주</button>`;
              }).join(" ");

          return `
            <div class="bg-stone-950 border ${m.isTrending ? "border-pink-500/70 ring-1 ring-pink-500/30" : m.tier === "flop" ? "border-rose-900/60" : "border-stone-800"} rounded-2xl p-3 space-y-1.5">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <div class="font-extrabold text-amber-200 flex items-center gap-1.5 flex-wrap">
                    <span>${m.icon || (m.category === "dessert" ? "🍰" : "☕")}</span>
                    <span>${m.name}</span>
                    ${m.category === "dessert" ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full bg-rose-950 text-rose-200 border border-rose-800/60">디저트</span>` : ""}
                    ${m.unlocked ? `<span class="text-emerald-400 text-xs">(${currentPrice.toLocaleString()}원)</span>` : ""}
                    ${state.signatureMenuId === m.id ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 font-black border border-amber-400/40">⭐ 시그니처</span>` : ""}
                    ${m.unlocked && isSignatureMenu ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-950/70 text-amber-200 border border-amber-700/50">출시가 ${basePrice.toLocaleString()}원 → 유행가 ${currentPrice.toLocaleString()}원 (+${priceIncrease.toLocaleString()}원)</span>` : ""}
                    ${m.isTrending ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full bg-pink-500/20 text-pink-300 font-black">🔥 SNS 유행중</span>` : ""}
                    ${m.isCustom && m.tierBadge ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-stone-800 text-stone-300">${m.tierBadge}</span>` : ""}
                  </div>
                  <div class="text-[11px] text-stone-400 mt-0.5">${m.desc}</div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  ${m.unlocked
                    ? `<span data-menu-stock-status data-menu-id="${m.id}" class="px-2.5 py-1 rounded-xl ${canMake ? "bg-emerald-950 text-emerald-300 border border-emerald-700/40" : "bg-rose-950 text-rose-300 border border-rose-700/40"} text-xs font-bold">${canMake ? "판매중" : "재료부족"}</span>`
                    : `<button onclick="unlockMenu(${idx})" class="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold">개발 ${m.cost.toLocaleString()}원</button>`
                  }
                  ${m.isCustom ? `<button onclick="setSignatureMenu('${m.id}')" title="대표 시그니처 메뉴 지정 또는 해제" class="px-2 py-1 rounded-xl ${state.signatureMenuId === m.id ? "bg-amber-500/20 text-amber-200" : "bg-stone-800 text-amber-400"} text-xs font-bold">${state.signatureMenuId === m.id ? "⭐ 대표중" : "☆ 대표 지정"}</button><button onclick="renameCustomMenu('${m.id}')" title="메뉴 이름 변경" class="px-2 py-1 rounded-xl bg-stone-800 hover:bg-sky-900 text-sky-300 text-xs font-bold">✏️ 이름변경</button><button onclick="deleteCustomMenu('${m.id}')" title="메뉴 내리기" class="px-2 py-1 rounded-xl bg-stone-800 hover:bg-rose-900 text-stone-400 hover:text-white text-xs font-bold">✕</button>` : ""}
                </div>
              </div>
              <div class="flex items-center justify-between flex-wrap gap-1 pt-1 border-t border-stone-900">
                <div class="flex flex-wrap gap-1">${reqBadges}</div>
                ${m.unlocked ? `<span class="text-[10px] text-stone-500">누적 판매 ${m.soldCount || 0}${m.category === "dessert" ? "개" : "잔"}</span>` : ""}
              </div>
            </div>
          `;
        }).join("") + Array.from({ length: Math.max(0, MAX_CAFE_MENUS - menuSlotDefinitions.length) }, (_, offset) => {
          const slotIndex = menuSlotDefinitions.length + offset;
          return slotIndex < unlockedMenuSlots
            ? `<div class="rounded-2xl border border-dashed border-amber-700/50 bg-amber-950/10 p-3 text-center text-xs text-amber-200">＋ 열린 메뉴 슬롯 ${slotIndex + 1} · 메뉴판에서 새 메뉴를 등록하세요</div>`
            : `<div class="rounded-2xl border border-dashed border-stone-800 bg-stone-950/60 p-3 text-center text-xs text-stone-500">🔒 평판 ${Math.min(100, (slotIndex + 1) * 5)}% 달성 시 슬롯 개방</div>`;
        }).join("");

        box.innerHTML = `<div class="pos-management-grid"><div class="pos-menu-column">${builderHtml}${menuCountHtml}${recipeBookHtml}${menuListHtml}</div>${renderPosOrderPanel()}</div>`;
      } else if (activePosTab === "staff") {
        box.innerHTML = renderBaepangFurnitureMall();
        drawBaepangFurniturePreviews();
      } else if (activePosTab === "regulars") {
        box.innerHTML = renderCreatorReviewPanel();
      } else {
        box.innerHTML = `
          <div class="bg-stone-950 border border-amber-800/40 rounded-2xl p-3 text-xs text-stone-300 mb-2 leading-relaxed">
            수도권의 수많은 일반 손님 중 <b>① 누적 재방문 횟수</b>, <b>② 매장 최소 평판</b>, <b>③ 최애 시그니처 메뉴 개발</b> 조건을 모두 충족해야 VIP 단골로 승격됩니다. (보유 ${state.regulars.length}/8명)
          </div>
          ${VISITOR_POOL.map(v => {
            const visits = state.visitorCounts[v.id] || 0;
            const isReg = state.regulars.includes(v.id);
            const minRep = v.minRep || 30;
            const repOk = state.reputation >= minRep;
            const menuOk = v.favCustomMenu
              ? state.menus.some(m => m.isCustom && m.unlocked)
              : !v.favMenuId || Boolean(state.menus.find(m => m.id === v.favMenuId && m.unlocked));
            return `
              <div class="bg-stone-950 border ${isReg ? "border-amber-500/60" : "border-stone-800"} rounded-2xl p-3 flex items-center justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="text-2xl shrink-0">${v.avatar}</span>
                  <div class="min-w-0">
                    <div class="font-extrabold text-white flex items-center gap-1.5 flex-wrap">
                      <span>${v.name}</span>
                      ${isReg ? `<span class="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full">💖 VIP 단골</span>` : ""}
                    </div>
                    <div class="text-[11px] text-amber-300/90 mt-0.5">${v.perk}</div>
                    <div class="flex flex-wrap gap-1 mt-1 text-[10px]">
                      <span class="px-1.5 py-0.5 rounded ${repOk ? "bg-emerald-950 text-emerald-300" : "bg-stone-900 text-stone-400"}">평판 ★${minRep} ${repOk ? "✓" : ""}</span>
                      <span class="px-1.5 py-0.5 rounded ${menuOk ? "bg-emerald-950 text-emerald-300" : "bg-stone-900 text-stone-400"}">${v.fav} ${menuOk ? "✓" : "미개발"}</span>
                    </div>
                  </div>
                </div>
                <div class="text-right shrink-0">
                  <div class="text-xs font-extrabold ${isReg ? "text-amber-300" : "text-sky-300"}">${visits} / ${v.neededVisits}회</div>
                  <div class="text-[10px] text-stone-500 mt-0.5">누적 방문</div>
                </div>
              </div>
            `;
          }).join("")}
        `;
      }
    }

    function refreshPosInventoryDisplay() {
      if (activePosTab !== "menu") return;
      economy.ensureIngredientState();
      document.querySelectorAll("#posContent [data-pos-stock]").forEach(node => {
        const id = node.dataset.posStock;
        const ingredient = getIngredientById(id);
        if (!ingredient) return;
        node.textContent = `${Number((Number(state.ingredientStock[id]) || 0).toFixed(1))}${node.dataset.posUnit || ingredient.unitLabel || "잔"}`;
      });
      document.querySelectorAll("#posContent [data-menu-stock-status]").forEach(node => {
        const menu = state.menus.find(item => item.id === node.dataset.menuId);
        if (!menu || !menu.unlocked) return;
        const canMake = economy.canMakeMenu(menu);
        node.textContent = canMake ? "판매중" : "재료부족";
        node.className = `px-2.5 py-1 rounded-xl ${canMake ? "bg-emerald-950 text-emerald-300 border border-emerald-700/40" : "bg-rose-950 text-rose-300 border border-rose-700/40"} text-xs font-bold`;
      });
    }
    window.refreshPosInventoryDisplay = refreshPosInventoryDisplay;


    function ensureFurnitureState() {
      if (!state.ownedFurniture) state.ownedFurniture = ["table_wood_2", "rug_warm_amber"];
      if (!state.ownedFurniture.includes("rug_warm_amber")) state.ownedFurniture.push("rug_warm_amber");
      if (!state.placedFurniture) {
        state.placedFurniture = {
          slotLeft: "table_wood_2",
          slotCenter: "table_wood_2",
          slotRight: "table_wood_2",
          slotFrontLeft: "table_wood_2",
          slotFrontCenter: null,
          slotFrontRight: "table_wood_2",
          decorLeft: null,
          decorRight: null,
          decorFrontLeft: null,
          decorFrontRight: null,
          decorWallRight: null,
          hallRug: "rug_warm_amber"
        };
      }
      if (!("slotFrontLeft" in state.placedFurniture)) state.placedFurniture.slotFrontLeft = "table_wood_2";
      if (!("slotFrontCenter" in state.placedFurniture)) state.placedFurniture.slotFrontCenter = null;
      if (!("slotFrontRight" in state.placedFurniture)) state.placedFurniture.slotFrontRight = "table_wood_2";
      if (!("decorFrontLeft" in state.placedFurniture)) state.placedFurniture.decorFrontLeft = null;
      if (!("decorFrontRight" in state.placedFurniture)) state.placedFurniture.decorFrontRight = null;
      if (!("decorWallRight" in state.placedFurniture)) state.placedFurniture.decorWallRight = null;
      if (!("hallRug" in state.placedFurniture)) state.placedFurniture.hallRug = "rug_warm_amber";
      if (!isValidPaintColor(state.floorColor)) state.floorColor = "#784b2b";
      if (!isValidPaintColor(state.wallColor)) state.wallColor = "#3d2213";
      state.floorPaintOwned = state.floorPaintOwned === true;
      state.wallPaintOwned = state.wallPaintOwned === true;
    }


    // ==================== 인터랙티브 문자 이벤트 & 대응 처리 ====================

    // ==================== 초보자 튜토리얼 & '?' 도움말 시스템 ====================
    const TUTORIAL_STEPS = [
      {
        icon: "☕",
        badge: "기본 운영 · 상단 HUD",
        title: "1. 카페 개업과 매장 핵심 지표",
        summary: "손님이 찾아와 음료를 주문하면 자동으로 매출과 평판이 쌓입니다.",
        points: [
          { icon: "💰", title: "보유 자금 & 월말 정산", desc: "매 28일차마다 본점 월세가 빠져나가고, 지점·건물 임대수익과 주식 배당금이 정산됩니다." },
          { icon: "★", title: "매장 평판 (최대 ★1,000)", desc: "기본 음료만으로는 평판이 천천히 오릅니다. 시그니처·제철 메뉴와 좋은 리뷰를 쌓아 미식 평가단 심사를 열어보세요." },
          { icon: "⏩", title: "1x / 2x 배속 & 🪟 감상 모드", desc: "상단 버튼으로 시간 속도를 2배로 높이거나, UI를 숨기고 창밖 풍경과 카페를 감상할 수 있습니다." }
        ],
        tip: "초반에 지급되는 하우스 아메리카노는 본사 원두가 무료로 상시 공급되어 재료가 떨어지지 않습니다!"
      },
      {
        icon: "🧾",
        badge: "POS & 배팡 상점",
        title: "2. 신메뉴 개발 · 가구 배치 · 설비 강화",
        summary: "하단 [POS·메뉴]와 [배팡 상점]에서 카페의 수익성과 매력을 키우세요.",
        points: [
          { icon: "🍹", title: "기본 메뉴 해금 & 나만의 레시피", desc: "POS에서 라떼·아인슈페너를 열거나, 재료를 직접 조합해 나만의 신메뉴를 출시할 수 있습니다. 황금 레시피는 SNS 떡상 확률이 높습니다!" },
          { icon: "🪑", title: "가구 구매 & 홀 배치", desc: "배팡 상점에서 테이블·소품·러그를 구매해 배치하면 매장 평판과 팁 보너스가 올라갑니다." },
          { icon: "⚙️", title: "자동 추출 & 정밀 그라인더", desc: "브루잉 머신은 자동으로 수익을 벌어주고, 정밀 그라인더는 모든 메뉴 판매 단가를 올려줍니다." }
        ],
        tip: "궁합이 최악인 실패 레시피(flop)를 팔면 손님 혹평으로 평판이 깎이니 신중하게 조합해 보세요."
      },
      {
        icon: "📦",
        badge: "POS · 재료발주 & 자동 구독",
        title: "3. 메뉴와 식자재를 함께 운영",
        summary: "POS 우측 발주 패널에서 부족 재료를 바로 주문하고, 태블릿에서 자동 보충 구독을 설정하세요.",
        points: [
          { icon: "🧊", title: "전체 창고 한도 폐지", desc: "전체 용량 제한 없이 재료마다 최대 80잔까지 보유할 수 있습니다." },
          { icon: "🔁", title: "재료별 자동 보충 구독", desc: "태블릿 발주·구독 탭에서 기준 재고를 정하면 자동 주문합니다. 계절마다 구독료가 정산됩니다." },
          { icon: "🚚", title: "즉시 발주와 배송", desc: "POS에서 메뉴 재료 배지를 누르면 발주 패널이 해당 재료를 선택합니다. 결제하면 배송으로 입고됩니다." }
        ],
        tip: "3만 원 이상 한 번에 발주하면 배송비(2,500원)가 무료입니다."
      },
      {
        icon: "💬",
        badge: "스마트폰 · 문자함 & 카페그램",
        title: "4. 문자 이벤트 대응과 SNS 홍보",
        summary: "스마트폰 버튼 위에 뜨는 알림 라벨을 보고 새 소식에 바로 대응하세요.",
        points: [
          { icon: "🕵️", title: "문자 눈치게임 (선택형 보너스)", desc: "문자는 꼭 확인하지 않아도 불이익이 없지만, 발신번호와 내용을 보고 진짜 지원금과 사칭 스미싱을 구별하거나 단체 의뢰를 수락하면 쏠쏠한 보너스를 얻습니다." },
          { icon: "📦", title: "단체 납품 의뢰 & 쿠폰 답장", desc: "회사 단체 주문을 수락해 기한 내 판매량을 채우면 큰 보수를 받고, 손님 문의에 쿠폰을 보내면 평판 보너스를 얻습니다." },
          { icon: "📸", title: "카페그램 홍보 & 답글", desc: "홍보 캠페인(하루 최대 2회)을 열면 45초간 전 메뉴 판매 단가가 +15% 상승합니다." }
        ],
        tip: "알림 배지가 떠 있을 때 스마트폰 버튼을 누르면 해당 알림이 온 앱 탭으로 바로 열립니다."
      },
      {
        icon: "📈",
        badge: "태블릿 · 주식 & 코인",
        title: "5. 전 플레이어 공통 주식·코인 투자",
        summary: "모든 플레이어가 똑같은 실시간 시세와 속보를 보며 투자 경쟁을 펼칩니다.",
        points: [
          { icon: "🌐", title: "전 서버 실시간 동기화 시세", desc: "10초마다 갱신되는 가격, 최근 10분 차트, 속보와 루머가 모든 접속자에게 동일하게 적용됩니다." },
          { icon: "🔴", title: "차트 보는 법 (빨간점·파란점·노란선)", desc: "빨간점은 호재 뉴스, 파란점은 악재 뉴스 발생 시점입니다. 노란 가로 점선(내 평단)보다 현재가가 위에 있으면 수익 구간입니다." },
          { icon: "📣", title: "루머 주의", desc: "루머 뉴스는 사실로 밝혀지면 크게 움직이지만, 헛소문이면 반대로 급변할 수 있습니다." }
        ],
        tip: "배당주를 보유하면 매 28일차 월말 정산 때 배당금이 현금으로 들어옵니다."
      },
      {
        icon: "🗺️",
        badge: "상권 지도 · 경영장부 · 랭킹",
        title: "6. 수도권 확장과 실시간 순자산 랭킹",
        summary: "자금을 모아 수도권 주요 상권으로 확장하고 랭킹 상위권에 도전하세요.",
        points: [
          { icon: "🏢", title: "지점 개설 & 건물 매입", desc: "하단 [상권지도]에서 다른 역세권에 지점을 내거나 건물을 통째로 매입해 매달 임대 수익을 얻을 수 있습니다." },
          { icon: "⭐", title: "미식 평가단 & 크리에이터 심사", desc: "평판이 오르면 시그니처 메뉴·제철 메뉴·인테리어 미션이 열립니다. 심사를 완료해 보상과 평판을 받으세요." },
          { icon: "🏆", title: "실시간 랭킹 & 클라우드 저장", desc: "현금, 지점·건물 가치, 주식·코인 평가금액을 합산한 총 순자산으로 다른 사장님들과 순위를 겨룹니다." }
        ],
        tip: "언제든 상단 오른쪽 [?] 버튼을 누르면 이 가이드를 다시 열어볼 수 있습니다!"
      }
    ];

    let currentTutorialStep = 0;
    let isMandatoryOnboardingTutorial = false;

    function renderTutorialStep() {
      const step = TUTORIAL_STEPS[currentTutorialStep] || TUTORIAL_STEPS[0];
      const total = TUTORIAL_STEPS.length;

      const subEl = document.getElementById("tutStepSubtitle");
      if (subEl) {
        subEl.textContent = `STEP ${currentTutorialStep + 1} / ${total} · ${step.badge}`;
      }
      const counterEl = document.getElementById("tutCounterText");
      if (counterEl) {
        counterEl.textContent = `${currentTutorialStep + 1} / ${total}`;
      }

      const dotsEl = document.getElementById("tutStepDots");
      if (dotsEl) {
        dotsEl.innerHTML = TUTORIAL_STEPS.map((s, idx) => `
          <button onclick="goTutorialStep(${idx})"
            class="h-2 rounded-full transition-all ${idx === currentTutorialStep ? "w-7 bg-amber-400" : "w-2 bg-stone-700 hover:bg-stone-500"}"
            title="${s.title}"></button>
        `).join("");
      }

      const bodyEl = document.getElementById("tutBody");
      if (bodyEl) {
        bodyEl.innerHTML = `
          <div class="bg-gradient-to-br from-amber-950/60 via-stone-900 to-stone-900 border border-amber-500/40 rounded-2xl p-3.5 flex items-start gap-3">
            <div class="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-2xl shrink-0">
              ${step.icon}
            </div>
            <div>
              <div class="text-sm sm:text-base font-black text-white leading-snug">${step.title}</div>
              <p class="text-[11px] sm:text-xs text-amber-200/90 mt-1 leading-relaxed">${step.summary}</p>
            </div>
          </div>

          <div class="space-y-2">
            ${step.points.map(pt => `
              <div class="bg-stone-900 border border-stone-800 rounded-2xl p-3 flex items-start gap-2.5">
                <span class="text-base sm:text-lg shrink-0 mt-0.5">${pt.icon}</span>
                <div>
                  <div class="text-xs font-extrabold text-amber-300">${pt.title}</div>
                  <div class="text-[11px] text-stone-300 leading-relaxed mt-0.5">${pt.desc}</div>
                </div>
              </div>
            `).join("")}
          </div>

          <div class="bg-emerald-950/50 border border-emerald-700/50 rounded-2xl p-2.5 text-[11px] text-emerald-200 leading-relaxed">
            💡 <b>사장님 꿀팁:</b> ${step.tip}
          </div>
        `;
        bodyEl.scrollTop = 0;
      }

      const prevBtn = document.getElementById("tutPrevBtn");
      if (prevBtn) {
        prevBtn.disabled = currentTutorialStep === 0;
        prevBtn.className = currentTutorialStep === 0
          ? "px-3.5 py-2 rounded-xl bg-stone-900 text-stone-600 text-xs font-extrabold cursor-not-allowed"
          : "px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-extrabold transition";
      }

      const nextBtn = document.getElementById("tutNextBtn");
      const closeTopBtn = document.getElementById("tutCloseTopBtn");
      const isLast = currentTutorialStep === total - 1;
      if (nextBtn) {
        nextBtn.textContent = isLast ? "🎉 이해했어요! 시작하기" : "다음 →";
      }
      if (closeTopBtn) {
        // 처음 시작하는 필수 튜토리얼일 때는 끝까지 넘겨보도록 상단 닫기 숨김 (도움말 '?'로 연 경우엔 언제든 닫기 가능)
        closeTopBtn.classList.toggle("hidden", isMandatoryOnboardingTutorial && !isLast);
      }
    }

    window.openTutorialModal = (voluntary = true) => {
      isMandatoryOnboardingTutorial = !voluntary;
      currentTutorialStep = 0;
      renderTutorialStep();
      const modal = document.getElementById("tutorialModal");
      if (modal) modal.classList.remove("hidden");
    };

    window.closeTutorialModal = () => {
      if (isMandatoryOnboardingTutorial && currentTutorialStep < TUTORIAL_STEPS.length - 1) {
        return showToast("가이드 마지막 페이지까지 넘겨 확인해 주세요!", "amber");
      }
      isMandatoryOnboardingTutorial = false;
      const modal = document.getElementById("tutorialModal");
      if (modal) modal.classList.add("hidden");
      if (typeof state === "object" && state) {
        state.tutorialCompleted = true;
      }
    };

    window.goTutorialStep = (idx) => {
      currentTutorialStep = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, idx));
      renderTutorialStep();
    };

    window.prevTutorialStep = () => {
      if (currentTutorialStep > 0) {
        currentTutorialStep -= 1;
        renderTutorialStep();
      }
    };

    window.nextTutorialStep = () => {
      if (currentTutorialStep < TUTORIAL_STEPS.length - 1) {
        currentTutorialStep += 1;
        renderTutorialStep();
      } else {
        closeTutorialModal();
      }
    };

    window.resolveSmsAction = (msgId, action) => {
      const m = (state.messages || []).find(x => x.id === msgId);
      if (!m || m.resolved) return;

      if (action === "verify_open") {
        if (m.category === "scam") {
          const loss = Math.min(state.cash, m.scamLoss || 150000);
          state.cash = Math.max(0, state.cash - loss);
          m.resolved = true;
          m.resultText = `💸 피싱/사칭 사기 피해! (-${loss.toLocaleString()}원 인출됨)`;
          showToast(`🚨 사칭 링크/계좌에 속아 ${loss.toLocaleString()}원이 빠져나갔습니다!`, "rose");
        } else if (m.category === "legit_promo") {
          const bonus = m.rewardCash || 50000;
          state.cash += bonus;
          if (m.rewardRep) addReputation(m.rewardRep);
          m.resolved = true;
          m.resultText = `🎁 정상 지원·페이백 수령 완료 (+${bonus.toLocaleString()}원 입금)`;
          showToast(`🎁 정상 지원금/페이백 +${bonus.toLocaleString()}원이 입금되었습니다!`, "emerald");
        }
      } else if (action === "verify_block") {
        if (m.category === "scam") {
          const reward = 20000;
          state.cash += reward;
          addReputation(0.5);
          m.resolved = true;
          m.resultText = `🛡️ 피싱 사칭 간파 및 신고 포상 (+${reward.toLocaleString()}원)`;
          showToast(`🛡️ 사칭 문자를 정확히 걸러냈습니다! 신고 포상금 +${reward.toLocaleString()}원`, "emerald");
        } else if (m.category === "legit_promo") {
          m.resolved = true;
          m.resultText = "😅 정상 안내 문자를 차단해 혜택을 놓쳤습니다";
          showToast("앗, 실제 공식 지원금/거래처 안내 문자를 차단해 버렸습니다!", "amber");
        }
      } else if (action === "spam_delete") {
        state.messages = state.messages.filter(x => x.id !== msgId);
        showToast("🗑️ 광고 문자를 정리했습니다.", "sky");
      } else if (action === "order_accept") {
        if (state.activeCateringOrder && state.activeCateringOrder.status === "accepted") {
          return showToast("이미 진행 중인 단체 납품 의뢰가 있습니다! 먼저 완료해 주세요.", "rose");
        }
        const targetMenu = state.menus.find(x => x.id === m.menuId) || state.menus[0];
        if (!targetMenu.unlocked) {
          return showToast(`먼저 POS [메뉴 개발]에서 '${targetMenu.name}' 메뉴를 해금해야 수락할 수 있습니다!`, "rose");
        }
        const orderUnit = targetMenu.category === "dessert" ? "개" : "잔";
        state.activeCateringOrder = {
          msgId: m.id,
          menuId: targetMenu.id,
          menuName: targetMenu.name,
          targetQty: m.targetQty || 8,
          delivered: 0,
          rewardCash: m.rewardCash || 120000,
          rewardRep: m.rewardRep || 3,
          dueDay: state.day + 2,
          status: "accepted"
        };
        m.resolved = true;
        m.resultText = `✅ 의뢰 수락됨 (${targetMenu.name} ${m.targetQty}${orderUnit} 판매 시 보수 +${(m.rewardCash || 120000).toLocaleString()}원)`;
        showToast(`📦 단체 의뢰 수락! '${targetMenu.name}' ${m.targetQty}${orderUnit}을 판매하면 보수가 지급됩니다!`, "amber");
      } else if (action === "order_decline") {
        m.resolved = true;
        m.resultText = "패스함 (영향 없음)";
        showToast("단체 납품 의뢰를 넘겼습니다.", "sky");
      } else if (action === "claim_coupon") {
        const cost = 10000;
        if (state.cash < cost) return showToast("쿠폰 보상 자금(10,000원)이 부족합니다!", "rose");
        state.cash -= cost;
        addReputation(2);
        m.resolved = true;
        m.resultText = `🎟️ 쿠폰 발송 완료 (-10,000원 · 감사 후기로 평판 보너스!)`;
        showToast(`🎟️ 정중한 쿠폰 답장에 손님이 감동해 좋은 후기를 남겼습니다!`, "emerald");
      } else if (action === "claim_ignore") {
        m.resolved = true;
        m.resultText = "그냥 넘김 (변동 없음)";
        showToast("문자를 그냥 넘겼습니다.", "sky");
      }

      updateHUD();
      renderPhoneApp();
    };

    window.triggerRandomSmsEvent = () => {
      if (!Array.isArray(state.messages)) state.messages = [];
      const unlockedMenus = state.menus.filter(m => m.unlocked);
      const pickMenu = unlockedMenus[Math.floor(Math.random() * unlockedMenus.length)] || state.menus[0];

      const templates = [
        // 1) 사칭/피싱 (외부 단축 URL, 070 번호, 긴급 계좌변경 유도 등 단서가 본문 안에만 존재)
        () => ({
          category: "scam",
          sender: "070-8912-4410",
          shortAlert: "💬 새 문자 도착",
          scamLoss: 180000,
          text: "[국세청] 소상공인 부가세 과오납 환급금 482,000원 조회됨. 금일 18시까지 미확인 시 국고 환수: http://tax-refund-kr.site"
        }),
        () => ({
          category: "scam",
          sender: "010-9311-0824",
          shortAlert: "💬 새 문자 도착",
          scamLoss: 240000,
          text: "[카페 식자재 마켓] 전산 장애로 정산 입금 계좌가 긴급 변경되었습니다. 기존 계좌 입금 시 배송이 보류되니 안내 링크에서 확인해 주세요."
        }),
        // 2) 진짜 공식 지원금 / 진짜 거래처 페이백 (외부 수상한 링크 없음, 공식 대표번호/내부 정산)
        () => ({
          category: "legit_promo",
          sender: "1357 (중소기업통합콜센터)",
          shortAlert: "💬 새 문자 도착",
          rewardCash: 65000,
          rewardRep: 0.5,
          text: "[중소벤처기업부] 영세 소상공인 전기·가스요금 특별지원금 65,000원 지급 대상자로 선정되었습니다. 별도 사이트 접속 없이 즉시 계좌로 수령 가능합니다."
        }),
        () => ({
          category: "legit_promo",
          sender: "카페 식자재 마켓",
          shortAlert: "💬 새 문자 도착",
          rewardCash: 40000,
          rewardRep: 0,
          text: `[카페 식자재 마켓] '${state.cafeName}' 사장님, 우수 거래 매장 감사 페이백 40,000원이 적립되었습니다. 수령 버튼을 누르면 매장 자금으로 바로 입금됩니다.`
        }),
        // 3) 일반 광고 스팸 (누르든 말든 상관없는 배경 소음)
        () => ({
          category: "spam",
          sender: "(광고) 황금대출파트너",
          shortAlert: "💬 새 문자 도착",
          text: "(광고) 사장님! 서류 없이 5분 만에 최대 5천만 원 당일 승인! 무료수신거부 080-000-0000"
        }),
        // 4) 선택형 단체 납품 의뢰 (수락해서 달성하면 큰 이득, 패스해도 손해 없음)
        () => {
          const qty = 6 + Math.floor(Math.random() * 5);
          const reward = Math.round(pickMenu.price * qty * 1.65 / 1000) * 1000 + 35000;
          const unit = pickMenu.category === "dessert" ? "개" : "잔";
          return {
            category: "order",
            sender: "인근 스타트업 총무팀",
            shortAlert: "💬 새 문자 도착",
            menuId: pickMenu.id,
            targetQty: qty,
            rewardCash: reward,
            rewardRep: 3,
            text: `안녕하세요 사장님! 저희 회사 회의 간식으로 '${pickMenu.name}' ${qty}${unit} 주문하고 싶습니다. 수락하시면 매장 판매 실적으로 집계 후 보수 +${reward.toLocaleString()}원을 드릴게요!`
          };
        },
        // 5) 손님 아쉬움 문자 (쿠폰 보내면 평판 보너스, 넘겨도 감점 없음)
        () => ({
          category: "claim",
          sender: "010-4821-7730",
          shortAlert: "💬 새 문자 도착",
          text: "방금 포장해 간 음료 얼음이 조금 많이 녹아서 싱거웠어요 ㅠㅠ 다음엔 얼음 조금만 덜 넣어주시면 감사하겠습니다!"
        }),
        // 6) 미식 평가단 방문 힌트
        () => {
          const reg = VISITOR_POOL[Math.floor(Math.random() * VISITOR_POOL.length)];
          return {
            category: "regular",
            sender: `${reg.avatar} ${reg.name}`,
            shortAlert: "💬 새 문자 도착",
            text: `사장님, 카페 리뷰 콘텐츠를 준비 중이에요. 평판 ★${reg.minRep}을 달성하고 시그니처 메뉴와 인테리어를 다듬으면 미식 평가단 심사가 열립니다.`
          };
        },
        () => {
          const tips = [
            "여의도 쪽 지인한테 들었는데 곧 '별다방홀딩스' 관련 얘기가 돌 거라네요. 물론 헛소문일 수도 있으니 태블릿 주식 탭에서 확인해 보세요!",
            "요즘 커뮤니티에서 '시바라떼코인'이 조용히 꿈틀댄다는 말이 있더라고요. 태블릿 코인 차트 흐름 한 번 체크해 보세요!"
          ];
          return {
            category: "tip",
            sender: "010-2940-XXXX",
            shortAlert: "💬 새 문자 도착",
            text: tips[Math.floor(Math.random() * tips.length)]
          };
        }
      ];

      // 단체 의뢰가 이미 진행 중이면 order 템플릿 제외
      const pool = (state.activeCateringOrder && state.activeCateringOrder.status === "accepted")
        ? templates.filter((_, i) => i !== 5)
        : templates;

      const built = pool[Math.floor(Math.random() * pool.length)]();
      const msgObj = {
        id: `sms_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        unread: true,
        resolved: false,
        time: `${state.day}일차 ${formatAmPmTime(state.minuteOfDay)}`,
        ...built
      };

      state.messages.unshift(msgObj);
      if (state.messages.length > 25) state.messages.length = 25;

      if (typeof pushPhoneNotification === "function") {
        pushPhoneNotification("msg", built.shortAlert || "💬 새 문자 도착");
      }
    };

    window.showPurchaseConfirmModal = ({
      icon = "🛍️",
      title = "구매가 완료되었습니다!",
      summary = "",
      promptText = "다른 상품도 계속해서 추가 구매하시겠습니까?",
      stayLabel = "🛒 계속 추가 구매",
      doneLabel = "확인 (창 닫기)",
      onStay = null,
      onDone = null
    } = {}) => {
      const modal = document.getElementById("purchaseConfirmModal");
      if (!modal) return;
      const iconEl = document.getElementById("pcIcon");
      const titleEl = document.getElementById("pcTitle");
      const sumEl = document.getElementById("pcSummary");
      const balEl = document.getElementById("pcBalance");
      const promptEl = document.getElementById("pcPromptText");
      const stayBtn = document.getElementById("pcStayBtn");
      const doneBtn = document.getElementById("pcDoneBtn");

      if (iconEl) iconEl.textContent = icon;
      if (titleEl) titleEl.textContent = title;
      if (sumEl) sumEl.innerHTML = summary;
      if (balEl) balEl.textContent = `남은 보유 자금: ${(state.cash || 0).toLocaleString()}원`;
      if (promptEl) promptEl.textContent = promptText;
      if (stayBtn) stayBtn.textContent = stayLabel;
      if (doneBtn) doneBtn.textContent = doneLabel;

      if (stayBtn) {
        stayBtn.onclick = () => {
          modal.classList.add("hidden");
          if (typeof onStay === "function") onStay();
        };
      }
      if (doneBtn) {
        doneBtn.onclick = () => {
          modal.classList.add("hidden");
          if (typeof onDone === "function") onDone();
        };
      }
      modal.classList.remove("hidden");
    };

    function findAutoPlacementSlot(slotKeys) {
      const emptySlot = slotKeys.find(key => !state.placedFurniture[key]);
      if (emptySlot) return emptySlot;

      const grade = key => {
        const placed = getFurnitureById(state.placedFurniture[key]);
        return placed
          ? [Number(placed.tipBonus) || 0, Number(placed.rep) || 0, Number(placed.price) || 0]
          : [-1, -1, -1];
      };
      return slotKeys.reduce((weakestKey, key) => {
        const currentGrade = grade(key);
        const weakestGrade = grade(weakestKey);
        return currentGrade.some((value, index) => value < weakestGrade[index]
          && currentGrade.slice(0, index).every((prior, priorIndex) => prior === weakestGrade[priorIndex]))
          ? key
          : weakestKey;
      }, slotKeys[0]);
    }

    window.buyFurniture = (fid, evt) => {
      const item = FURNITURE_CATALOG.find(f => f.id === fid);
      if (!item) return;
      ensureFurnitureState();
      if (state.ownedFurniture.includes(fid)) return;
      if (state.cash < item.price) return showToast("가구 구매 자금이 부족합니다!", "rose");
      state.cash -= item.price;
      state.ownedFurniture.push(fid);
      addReputation(item.rep);

      if (item.category === "table") {
        const tableKeys = ["slotLeft", "slotCenter", "slotRight", "slotFrontLeft", "slotFrontCenter", "slotFrontRight"];
        const targetSlot = findAutoPlacementSlot(tableKeys);
        if (targetSlot) state.placedFurniture[targetSlot] = fid;
      } else if (item.category === "decor") {
        const decorKeys = isWallMountedDecor(item)
          ? ["decorWallRight", "decorLeft", "decorRight", "decorFrontLeft", "decorFrontRight"]
          : ["decorLeft", "decorRight", "decorFrontLeft", "decorFrontRight"];
        const targetSlot = findAutoPlacementSlot(decorKeys);
        if (targetSlot) state.placedFurniture[targetSlot] = fid;
      } else if (item.category === "rug") {
        state.placedFurniture.hallRug = fid;
      }

      showToast(`🚀 로켓설치 완료! '${item.name}' 홀 자동 배치 (평판 +${item.rep})`, "emerald");
      if (typeof window.flyToCartMotion === "function") {
        window.flyToCartMotion(evt, "#hudReputation", item.icon || "🪑", `+${item.rep}★`);
      }
      updateHUD();
      renderPosModal();
      saveCloudProgress(false);

      window.showPurchaseConfirmModal({
        icon: item.icon || "🪑",
        title: `'${item.name}' 구매 및 배치 완료!`,
        summary: `결제 금액: <b>-${item.price.toLocaleString()}원</b> · 매장 평판 <b>+${item.rep}</b> 상승<br/>카페 홀 슬롯에 자동으로 배치되었습니다.`,
        promptText: "배팡 상점에서 다른 가구나 인테리어를 계속 추가 구매하시겠습니까?",
        stayLabel: "🛒 계속 추가 구매",
        doneLabel: "홀 화면 보기",
        onStay: () => {
          shopState.detailId = null;
          renderPosModal();
        },
        onDone: () => {
          shopState.detailId = null;
          closeModal("posModal");
        }
      });
    };

    window.placeFurniture = (slotKey, fid) => {
      ensureFurnitureState();
      state.placedFurniture[slotKey] = fid || null;
      showToast("✨ 홀 가구 배치가 실시간 반영되었습니다!", "amber");
      updateHUD();
      saveCloudProgress(false);
    };

    window.buyInteriorPaint = (kind) => {
      if (kind !== "floor" && kind !== "wall") return;
      ensureFurnitureState();
      const ownedKey = kind === "floor" ? "floorPaintOwned" : "wallPaintOwned";
      const colorKey = kind === "floor" ? "floorColor" : "wallColor";
      if (state[ownedKey]) return showToast("이미 구매한 페인트입니다.", "amber");
      const price = INTERIOR_PAINT_PRICES[kind];
      if (state.cash < price) return showToast("페인트 구매 자금이 부족합니다.", "rose");
      state.cash -= price;
      state[ownedKey] = true;
      showToast(`${kind === "floor" ? "바닥" : "벽면"} 페인트를 구매했습니다. 원하는 색상을 골라보세요!`, "emerald");
      updateHUD();
      renderPosModal();
      saveCloudProgress(false);
    };

    window.setInteriorPaint = (kind, color) => {
      if (kind !== "floor" && kind !== "wall") return;
      if (!isValidPaintColor(color)) return showToast("색상 형식이 올바르지 않습니다.", "rose");
      ensureFurnitureState();
      const ownedKey = kind === "floor" ? "floorPaintOwned" : "wallPaintOwned";
      const colorKey = kind === "floor" ? "floorColor" : "wallColor";
      if (!state[ownedKey]) return showToast("먼저 해당 페인트를 구매하세요.", "amber");
      state[colorKey] = color.toLowerCase();
      updateHUD();
      renderPosModal();
      saveCloudProgress(false);
    };

    window.autoFillBestFurniture = () => {
      ensureFurnitureState();
      const bestTables = FURNITURE_CATALOG
        .filter(f => f.category === "table" && state.ownedFurniture.includes(f.id))
        .sort((a, b) => b.tipBonus - a.tipBonus);
      const bestDecors = FURNITURE_CATALOG
        .filter(f => f.category === "decor" && state.ownedFurniture.includes(f.id))
        .sort((a, b) => b.tipBonus - a.tipBonus);
      const bestRugs = FURNITURE_CATALOG
        .filter(f => f.category === "rug" && state.ownedFurniture.includes(f.id))
        .sort((a, b) => b.tipBonus - a.tipBonus);

      const tableKeys = ["slotLeft", "slotCenter", "slotRight", "slotFrontLeft", "slotFrontCenter", "slotFrontRight"];
      tableKeys.forEach((k, idx) => {
        if (bestTables.length) {
          state.placedFurniture[k] = bestTables[idx % bestTables.length].id;
        }
      });

      const decorKeys = ["decorLeft", "decorRight", "decorFrontLeft", "decorFrontRight"];
      decorKeys.forEach((k, idx) => {
        state.placedFurniture[k] = bestDecors[idx] ? bestDecors[idx].id : (bestDecors[0] ? bestDecors[0].id : null);
      });
      const bestWallDecor = bestDecors.filter(isWallMountedDecor)[0];
      state.placedFurniture.decorWallRight = bestWallDecor ? bestWallDecor.id : null;

      if (bestRugs.length) state.placedFurniture.hallRug = bestRugs[0].id;
      showToast("✨ 보유한 최고급 가구로 홀 전체 배치를 완료했습니다!", "amber");
      updateHUD();
      renderPosModal();
      saveCloudProgress(false);
    };

    window.addIngredientWithFly = (id, delta, evt) => {
      const info = typeof getIngredientById === "function" ? getIngredientById(id) : null;
      economy.addToIngredientCart(id, delta);
      if (typeof window.renderHandsOnTutorial === "function") window.renderHandsOnTutorial();
      if (delta > 0 && typeof window.flyToCartMotion === "function") {
        window.flyToCartMotion(evt, "#tabletMarketCartBox", info ? info.icon : "🛒", "+1팩");
      }
    };

    window.unlockMenu = (idx) => {
      const m = state.menus[idx];
      const wasUnlocked = Boolean(m && m.unlocked);
      economy.unlockMenu(idx);
      if (m && !wasUnlocked && m.unlocked && typeof window.showPurchaseConfirmModal === "function") {
        window.showPurchaseConfirmModal({
          icon: m.icon || "☕",
          title: `'${m.name}' 신메뉴 개발 완료!`,
          summary: `개발 비용: <b>-${m.unlockCost.toLocaleString()}원</b> · 판매가 <b>${m.price.toLocaleString()}원</b><br/>지금부터 손님들이 해당 메뉴를 주문합니다.`,
          promptText: "다른 신메뉴나 식자재도 계속 추가 구매·개발하시겠습니까?",
          stayLabel: "☕ 계속 추가 개발",
          doneLabel: "매장 보기",
          onDone: () => closeModal("posModal")
        });
      }
    };
    window.buyUpgrade = (idx) => {
      const u = state.upgrades[idx];
      const prevLv = u ? (u.level || 0) : 0;
      economy.buyUpgrade(idx);
      if (u && (u.level || 0) > prevLv && typeof window.showPurchaseConfirmModal === "function") {
        window.showPurchaseConfirmModal({
          icon: "⚙️",
          title: `'${u.name}' Lv.${u.level} 업그레이드 완료!`,
          summary: `${u.desc}<br/>설비 성능이 매장 운영에 즉시 반영되었습니다.`,
          promptText: "다른 설비나 가구도 계속 추가 구매하시겠습니까?",
          stayLabel: "🛒 계속 추가 구매",
          doneLabel: "매장 보기",
          onDone: () => closeModal("posModal")
        });
      }
    };

    window.respondRegularOffer = (accept) => {
      if (accept && pendingRegularOffer && state.regulars.length < 8) {
        state.regulars.push(pendingRegularOffer.id);
        showToast(`💖 '${pendingRegularOffer.name}'님이 우리 카페 찐단골이 되었습니다!`, "amber");
        saveCloudProgress(false);
      }
      pendingRegularOffer = null;
      document.getElementById("regularOfferModal").classList.add("hidden");
      updateHUD();
    };

    window.switchPhoneApp = (app) => {
      if (activeDevice === "phone" && app !== "sns" && app !== "msg" && app !== "delivery" && app !== "bank") {
        return window.openTabletApp(app === "market" ? "market" : app);
      }
      activePhoneApp = app;
      if (typeof clearPhoneAppAlert === "function") clearPhoneAppAlert(app);
      const body = document.getElementById(activeDevice === "tablet" ? "tabletBody" : "phoneBody");
      if (body) body.scrollTop = 0;
      const map = { market: "Market", sns: "Sns", msg: "Msg", stock: "Stock", coin: "Coin", delivery: "Delivery", bank: "Bank" };
      Object.entries(map).forEach(([k, suffix]) => {
        const el = document.getElementById(`${activeDevice === "tablet" ? "tApp" : "appBtn"}${suffix}`);
        if (el) el.className = k === app
          ? "py-1.5 rounded-xl flex flex-col items-center gap-0.5 bg-violet-600 text-white"
          : "py-1.5 rounded-xl flex flex-col items-center gap-0.5 text-stone-400";
      });
      renderPhoneApp();
    };

    function renderPhoneApp() {
      const titleEl = document.getElementById(activeDevice === "tablet" ? "tabletAppTitle" : "phoneAppTitle");
      const bodyEl = document.getElementById(activeDevice === "tablet" ? "tabletBody" : "phoneBody");
      if (!titleEl || !bodyEl) return;

      if (activePhoneApp === "bank") {
        if (typeof window.ensureV1071State === "function") window.ensureV1071State();
        const balance = Number(state.emergencyLoanBalance) || 0;
        const installments = Math.max(0, Number(state.emergencyLoanInstallmentsRemaining) || 0);
        const eligible = (Number(state.cash) || 0) < 100000;
        titleEl.textContent = "🏦 긴급 경영안정 금융";
        bodyEl.innerHTML = `<section class="rounded-2xl border border-emerald-700/50 bg-emerald-950/25 p-4"><h3 class="font-black text-emerald-200">소상공인 긴급 운영 자금</h3><p class="mt-2 text-xs text-stone-300">보유 현금이 100,000원 미만일 때 500,000원을 대출받아 식자재 발주와 영업 재개에 사용할 수 있습니다.</p><div class="mt-3 rounded-xl bg-stone-950 p-3 text-xs">현재 잔고 <b class="float-right text-white">${Math.round(Number(state.cash) || 0).toLocaleString()}원</b></div>${balance > 0 ? `<div class="mt-2 rounded-xl bg-stone-950 p-3 text-xs">누적 대출 <b class="float-right text-amber-200">${Math.round(balance).toLocaleString()}원</b><div class="mt-1 text-[10px] text-stone-400">16일 정산 때 최대 4회 분할 상환 · ${installments}회 남음</div></div>` : `<div class="mt-2 rounded-xl bg-stone-950 p-3 text-xs text-stone-400">상환 방식: 16일 정산 때 4회 분할 상환 (이자 없음)</div>`}<button type="button" onclick="requestEmergencyLoan()" ${eligible ? "" : "disabled"} class="mt-3 w-full rounded-xl ${eligible ? "bg-emerald-500 text-stone-950" : "bg-stone-800 text-stone-500"} py-3 text-xs font-black">${eligible ? `🏦 ${balance > 0 ? "추가 " : ""}긴급 경영안정 대출 (+500,000원)` : "현금 100,000원 미만일 때 신청 가능"}</button></section>`;
        return;
      } else if (activePhoneApp === "delivery") {
        if (typeof window.ensureV107State === "function") window.ensureV107State();
        const orders = typeof currentDeliveryOrders === "function" ? currentDeliveryOrders() : [];
        const stats = state.deliveryStats || {};
        titleEl.textContent = "🛵 배팡이츠 · 배달 주문";
        bodyEl.innerHTML = `<section class="rounded-2xl border border-sky-700/50 bg-sky-950/30 p-3"><h3 class="font-black text-sky-200">배달 운영 현황</h3><div class="mt-2 grid grid-cols-2 gap-2 text-[10px]"><div class="rounded-lg bg-stone-900 p-2">대기 주문 <b class="float-right text-white">${orders.length}건</b></div><div class="rounded-lg bg-stone-900 p-2">누적 주문 <b class="float-right text-white">${Number(stats.orders) || 0}건</b></div><div class="rounded-lg bg-stone-900 p-2">배달 매출 <b class="float-right text-emerald-200">${Math.round(Number(stats.grossSales) || 0).toLocaleString()}원</b></div><div class="rounded-lg bg-stone-900 p-2">플랫폼 수수료 <b class="float-right text-rose-200">${Math.round(Number(stats.platformFees) || 0).toLocaleString()}원</b></div></div><button type="button" onclick="openDeliveryPanel()" class="mt-3 w-full rounded-xl bg-sky-600 py-3 text-xs font-black text-white">주문 확인 · 수동 조리·포장</button></section><p class="text-[10px] text-stone-500">자동 호출은 약 36~45초 간격, 최대 대기 2건이며 주문은 1~2잔 위주입니다. 재고가 부족하면 신규 호출을 멈춥니다.</p>`;
        return;
      } else if (activePhoneApp === "staff") {
        titleEl.textContent = "👥 직원 고용 · 급여 관리";
        bodyEl.innerHTML = renderStaffApp();
        return;
      } else if (activePhoneApp === "branch") {
        titleEl.textContent = "🏪 지점별 운영 컨셉 특화";
        bodyEl.innerHTML = typeof renderBranchConceptApp === "function" ? renderBranchConceptApp() : "";
        return;
      } else if (activePhoneApp === "report") {
        titleEl.textContent = "🧾 계절·월간 경영 정산";
        bodyEl.innerHTML = renderSeasonReports();
        return;
      }

      if (activePhoneApp === "market") {
        economy.ensureIngredientState();
        titleEl.textContent = "🛒 카페 식자재 마켓 · 배송";

        const cart = state.ingredientCart || [];
        const deliveries = state.pendingDeliveries || [];
        const cartCount = cart.reduce((s, c) => s + c.qty, 0);
        const orderQuote = economy.getIngredientOrderQuote();
        const cartSubtotal = orderQuote.subtotal;
        const deliveryFee = orderQuote.deliveryFee;
        const cartTotal = orderQuote.totalCost;

        // 배송 진행중 배너
        const deliveryBannerHtml = deliveries.length > 0 ? `
          <div class="bg-sky-950/80 border border-sky-500/60 rounded-2xl p-2.5 space-y-1.5">
            <div class="flex items-center justify-between text-[11px] font-extrabold text-sky-200">
              <span>🚚 식자재 냉장탑차 배송중 (${deliveries.length}건)</span>
              <span class="text-[10px] text-sky-400">도착 시 자동 입고</span>
            </div>
            ${deliveries.map(d => {
              const pct = Math.min(100, Math.max(8, Math.round(((d.totalSec - d.remainingSec) / d.totalSec) * 100)));
              const itemText = d.items.map(it => `${it.icon}${it.name}×${it.qty}`).join(", ");
              return `
                <div class="bg-stone-950/90 rounded-xl p-2 space-y-1">
                  <div class="flex justify-between text-[10px]">
                    <span class="text-stone-200 font-bold truncate max-w-[195px]">${itemText}</span>
                    <span class="text-amber-300 font-black shrink-0">약 ${d.remainingSec}초 후 도착</span>
                  </div>
                  <div class="w-full h-1.5 bg-stone-800 rounded-full overflow-hidden">
                    <div class="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all" style="width:${pct}%"></div>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        ` : "";

        economy.ensureStorageUpgradeEntry();
        const usedUnits = Number(economy.getTotalIngredientUnits().toFixed(1));
        const pendingUnits = economy.getPendingDeliveryUnits();
        const cartUnits = economy.getCartUnits();
        const maxCap = economy.getMaxIngredientCapacity();
        const committedUnits = usedUnits + pendingUnits + cartUnits;
        const fillPct = Math.min(100, Math.round((usedUnits / maxCap) * 100));
        const storageGaugeHtml = `
          <div class="bg-stone-900 border border-stone-800 rounded-2xl p-2.5 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <div>
                <div class="text-[11px] font-extrabold text-sky-300">🧊 재료별 개별 보관 상한</div>
                <div class="text-[10px] text-stone-400">전체 용량 제한 없음 · 재료당 개별 상한 80 · 보유 <b class="text-white">${usedUnits}</b>단위${pendingUnits > 0 ? ` + 배송중 <b class="text-sky-300">${pendingUnits}</b>단위` : ""}${cartUnits > 0 ? ` + 장바구니 <b class="text-amber-300">${cartUnits}</b>단위` : ""}</div>
              </div>
              <span class="px-2 py-1 rounded-lg bg-stone-800 text-stone-300 text-[10px] font-bold shrink-0">상한 없음(전체)</span>
            </div>
            <div class="w-full h-2 bg-stone-950 rounded-full overflow-hidden border border-stone-800">
              <div class="h-full ${fillPct >= 90 ? "bg-rose-500" : fillPct >= 70 ? "bg-amber-400" : "bg-emerald-500"} transition-all" style="width:${fillPct}%"></div>
            </div>
            <div class="flex items-center justify-between text-[10px] text-stone-400">
              <span>☕ 원두는 본사 상시 공급</span>
              <span>☕ 본점 원두는 상시 공급</span>
            </div>
          </div>
        `;

        // 상단 안내 & 서브탭 (재료쇼핑 / 창고재고)
        const topNavHtml = storageGaugeHtml + renderIngredientSubscriptions() + `
          <div class="bg-stone-900 border border-stone-800 rounded-2xl p-2 space-y-1.5">
            <div class="grid grid-cols-2 gap-1 bg-stone-950 p-1 rounded-xl text-[11px] font-extrabold">
              <button onclick="setMarketSubTab('shop')" class="py-1.5 rounded-lg transition ${marketUiState.subTab === "shop" ? "bg-emerald-600 text-white" : "text-stone-400"}">
                🛍️ 재료 장보기 (${INGREDIENT_CATALOG.length}종)
              </button>
              <button onclick="setMarketSubTab('stock')" class="py-1.5 rounded-lg transition ${marketUiState.subTab === "stock" ? "bg-amber-600 text-white" : "text-stone-400"}">
                🧊 창고 재고 (${usedUnits}/${maxCap}단위)
              </button>
            </div>
          </div>
        `;

        if (marketUiState.subTab === "stock") {
          bodyEl.innerHTML = deliveryBannerHtml + topNavHtml + `
            <div class="space-y-1.5">
              ${INGREDIENT_CATALOG.map(ing => {
                const qty = Number((Number(state.ingredientStock[ing.id]) || 0).toFixed(1));
                return `
                  <div class="bg-stone-900 border ${qty > 0 ? "border-stone-800" : "border-rose-900/50"} rounded-xl px-3 py-2 flex items-center justify-between">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="text-lg">${ing.icon}</span>
                      <div class="truncate">
                        <div class="text-xs font-bold text-white truncate">${ing.name}</div>
                        <div class="text-[10px] text-stone-400">1팩 ${ing.packUnits}${ing.unitLabel || "잔"}분 · ${economy.getIngredientPrice(ing.id).toLocaleString()}원 · 상한 80${ing.unitLabel || "잔"}</div>
                      </div>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                      <span class="text-xs font-black ${qty > 5 ? "text-emerald-400" : qty > 0 ? "text-amber-300" : "text-stone-500"}">${qty}${ing.unitLabel || "잔"}</span>
                      <button onclick="addIngredientWithFly('${ing.id}', 1, event)" class="px-2 py-1 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[10px] font-extrabold active:scale-95 transition">+담기</button>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          `;
          return;
        }

        // 카테고리 탭 + 검색
        const filteredIngs = INGREDIENT_CATALOG.filter(ing => {
          if (marketUiState.category !== "all" && ing.category !== marketUiState.category) return false;
          if (marketUiState.search.trim()) {
            const q = marketUiState.search.trim().toLowerCase();
            if (!`${ing.name} ${ing.desc}`.toLowerCase().includes(q)) return false;
          }
          return true;
        });

        const filterHtml = `
          <div class="space-y-1.5">
            <input id="marketSearchInput" type="text" value="${marketUiState.search.replace(/"/g, "&quot;")}"
              oninput="setMarketSearch(this.value)"
              placeholder="재료 검색 (우유, 말차, 딸기, 크림, 시럽...)"
              class="w-full bg-stone-900 border border-stone-700 focus:border-emerald-500 rounded-xl px-3 py-1.5 text-xs text-white outline-none" />
            <div class="flex gap-1 overflow-x-auto pb-0.5">
              ${INGREDIENT_CATEGORIES.map(c => `
                <button onclick="setMarketCategory('${c.id}')"
                  class="px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 transition ${marketUiState.category === c.id ? "bg-emerald-600 text-white" : "bg-stone-900 text-stone-400 border border-stone-800"}">
                  ${c.label}
                </button>
              `).join("")}
            </div>
          </div>
        `;

        // 재료 상품 리스트 (장바구니 수량 조절 버튼 포함)
        const catalogHtml = `
          <div class="space-y-1.5">
            ${filteredIngs.map(ing => {
              const inCart = cart.find(c => c.id === ing.id);
              const cartQty = inCart ? inCart.qty : 0;
              const stockQty = Number((Number(state.ingredientStock[ing.id]) || 0).toFixed(1));
              return `
                <div class="bg-stone-900 border ${cartQty > 0 ? "border-emerald-500/70" : "border-stone-800"} rounded-2xl p-2.5 flex items-center justify-between gap-2">
                  <div class="flex items-start gap-2 min-w-0">
                    <div class="w-9 h-9 rounded-xl bg-stone-950 border border-stone-800 flex items-center justify-center text-lg shrink-0">${ing.icon}</div>
                    <div class="min-w-0">
                      <div class="text-xs font-extrabold text-white truncate">${ing.name}</div>
                      <div class="text-[10px] text-stone-400 line-clamp-1">${ing.desc}</div>
                      <div class="flex items-center gap-2 mt-0.5 text-[10px]">
                        <span class="font-black text-emerald-300">${economy.getIngredientPrice(ing.id).toLocaleString()}원</span>
                        <span class="text-stone-500">(${ing.packUnits}${ing.unitLabel || "잔"}분)</span>
                        <span class="text-sky-300 font-bold">보유 ${stockQty}${ing.unitLabel || "잔"}</span>
                      </div>
                    </div>
                  </div>

                  <div class="shrink-0">
                    ${cartQty > 0 ? `
                      <div class="flex items-center gap-1 bg-stone-950 border border-emerald-500/50 rounded-xl px-1.5 py-1">
                        <button onclick="addToIngredientCart('${ing.id}', -1)" class="w-5 h-5 rounded-lg bg-stone-800 text-white font-black text-xs">−</button>
                        <span class="text-xs font-black text-emerald-300 w-4 text-center">${cartQty}</span>
                        <button onclick="addIngredientWithFly('${ing.id}', 1, event)" class="w-5 h-5 rounded-lg bg-emerald-600 text-white font-black text-xs active:scale-95 transition">+</button>
                      </div>
                    ` : `
                      <button onclick="addIngredientWithFly('${ing.id}', 1, event)"
                        class="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold shadow active:scale-95 transition">
                        + 담기
                      </button>
                    `}
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        `;

        // 하단 장바구니 일괄 결제 카드
        const cartBoxHtml = `
          <div id="tabletMarketCartBox" class="sticky bottom-0 bg-stone-900/95 backdrop-blur-md border-2 ${cartCount > 0 ? "border-emerald-500" : "border-stone-800"} rounded-2xl p-3 space-y-2 shadow-2xl">
            <div class="flex items-center justify-between">
              <span class="text-xs font-black text-white">🛒 발주 장바구니 (${cartCount}팩)</span>
              ${cartCount > 0 ? `<button onclick="clearIngredientCart()" class="text-[10px] text-rose-400 font-bold hover:underline">전체 비우기</button>` : ""}
            </div>

            ${cartCount > 0 ? `
              <div class="max-h-20 overflow-y-auto space-y-1 text-[11px] bg-stone-950/90 rounded-xl p-2 border border-stone-800">
                ${cart.map(c => {
                  const info = getIngredientById(c.id);
                  if (!info) return "";
                  return `
                    <div class="flex items-center justify-between">
                      <span class="text-stone-200 truncate">${info.icon} ${info.name} × ${c.qty}팩 (+${info.packUnits * c.qty}${info.unitLabel || "잔"})</span>
                      <span class="font-bold text-emerald-300 shrink-0">${(economy.getIngredientPrice(info.id) * c.qty).toLocaleString()}원</span>
                    </div>
                  `;
                }).join("")}
              </div>
              ${orderQuote.supportDiscount ? `<div class="flex justify-between text-[10px] text-emerald-300"><span>🌱 새싹 사장님 발주 30% 할인</span><span>-${orderQuote.supportDiscount.toLocaleString()}원</span></div>` : ""}
              <div class="flex items-center justify-between text-[11px] text-stone-400">
                <span>배송비 (${orderQuote.supportActive ? "새싹 지원 무료" : deliveryFee === 0 ? "3만원 이상 무료" : "3만원 미만"})</span>
                <span>${deliveryFee === 0 ? "0원" : `+${deliveryFee.toLocaleString()}원`}</span>
              </div>
              <button id="checkoutIngredientCartBtn" onclick="checkoutIngredientCart()"
                class="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-stone-950 font-black text-xs shadow-lg">
                🚚 총 ${cartTotal.toLocaleString()}원 일괄 결제 및 배달 주문
              </button>
            ` : `
              <div class="text-[11px] text-stone-400 text-center py-1">
                필요한 재료를 여러 개 장바구니에 담아 한꺼번에 배달 주문하세요!
              </div>
            `}
          </div>
        `;

        bodyEl.innerHTML = deliveryBannerHtml + topNavHtml + filterHtml + catalogHtml + cartBoxHtml;
      } else if (activePhoneApp === "sns") {
        titleEl.textContent = "📸 카페그램 (CafeGram)";
        const followers = state.snsFollowers || 128;
        const viralSec = state.snsViralBoostTicks || 0;
        const loc = getCurrentLocation();
        const themeCards = {
          sunset: "from-amber-900/80 via-rose-900/70 to-purple-950",
          coffee: "from-stone-800 via-amber-950 to-stone-900",
          interior: "from-emerald-950 via-stone-900 to-amber-950",
          viral: "from-pink-900/80 via-purple-900/80 to-indigo-950"
        };
        bodyEl.innerHTML = `
          <!-- 카페 공식 계정 프로필 & 바이럴 현황 -->
          <div class="bg-stone-900 border border-pink-500/30 rounded-2xl p-3 space-y-2">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <div class="w-9 h-9 rounded-full bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600 p-0.5">
                  <div class="w-full h-full rounded-full bg-stone-950 flex items-center justify-center text-sm">☕</div>
                </div>
                <div>
                  <div class="text-xs font-black text-white flex items-center gap-1">
                    <span>@${escapeHtml(state.playerId || "cafe_owner")}</span>
                    <span class="text-[9px] bg-sky-500/20 text-sky-300 px-1.5 py-0.5 rounded-full">공식</span>
                  </div>
                  <div class="text-[10px] text-stone-400">${loc.region} ${loc.name} · ${escapeHtml(state.cafeName)}</div>
                </div>
              </div>
              <div class="text-right">
                <div class="text-xs font-black text-pink-300">${followers.toLocaleString()}명</div>
                <div class="text-[10px] text-stone-400">팔로워</div>
              </div>
            </div>

            ${viralSec > 0 ? `
              <div class="bg-gradient-to-r from-pink-500/20 to-amber-500/20 border border-pink-400/40 rounded-xl px-2.5 py-1.5 flex items-center justify-between text-[11px]">
                <span class="font-extrabold text-pink-200">🔥 실시간 알고리즘 떡상중!</span>
                <span class="font-black text-amber-300">전 메뉴 단가 +15% (${viralSec}초)</span>
              </div>
            ` : `
              <div class="text-[10px] text-stone-400 bg-stone-950/80 rounded-xl px-2.5 py-1.5">
                💡 캠페인을 집행하면 팔로워가 늘고 <b>45초간 전 메뉴 판매 단가 +15%</b> 떡상 효과가 발동됩니다!
              </div>
            `}

            <div class="grid grid-cols-2 gap-1.5 pt-0.5">
              <button onclick="postPromoSns('mood')" class="py-2 px-2 rounded-xl bg-gradient-to-r from-amber-600 to-pink-600 hover:brightness-110 text-white text-[11px] font-extrabold shadow">
                🌅 창밖 감성샷 피드<br><span class="text-[9px] font-normal opacity-90">-30,000원 · 팔로워↑ · 평판 소폭↑</span>
              </button>
              <button onclick="postPromoSns('reels')" class="py-2 px-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:brightness-110 text-white text-[11px] font-extrabold shadow">
                🎬 숏폼 릴스 바이럴<br><span class="text-[9px] font-normal opacity-90">-80,000원 · 팔로워↑↑ · 평판↑</span>
              </button>
            </div>
            <div class="text-[10px] text-stone-400 text-right">오늘 홍보 집행: ${state.snsPromoDay === state.day ? (state.snsPromoCountToday || 0) : 0}/2회</div>
          </div>

          <!-- 피드 타임라인 -->
          <div class="space-y-2.5">
            ${state.snsPosts.map((p, i) => `
              <div class="bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden">
                <div class="px-3 py-2 flex items-center justify-between border-b border-stone-800/70">
                  <div class="flex items-center gap-1.5">
                    <span class="text-xs font-extrabold text-pink-300">${escapeHtml(p.user)}</span>
                    ${p.badge ? `<span class="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">${escapeHtml(p.badge)}</span>` : ""}
                  </div>
                  <span class="text-[10px] text-stone-500">${escapeHtml(p.timeLabel || "방금 전")}</span>
                </div>

                <!-- 감성 스냅 배너 -->
                <div class="bg-gradient-to-r ${themeCards[p.photoTheme] || themeCards.coffee} px-3 py-2.5 flex items-center justify-between border-b border-stone-800/60">
                  <span class="text-xs font-bold text-amber-100">${escapeHtml(p.mood || "☕ 오늘의 한 잔")}</span>
                  <span class="text-[10px] text-white/80 font-semibold">📍 ${loc.name}</span>
                </div>

                <div class="p-3 space-y-1.5">
                  <p class="text-xs text-stone-200 leading-relaxed">${escapeHtml(p.text)}</p>
                  <div class="text-[11px] text-sky-400 font-medium">${escapeHtml(p.tag)}</div>

                  ${p.comments && p.comments.length ? `
                    <div class="bg-stone-950/80 rounded-xl p-2 space-y-1 text-[10px] text-stone-300 border border-stone-800/80">
                      ${p.comments.slice(0, 2).map(cm => `<div>💬 ${escapeHtml(cm)}</div>`).join("")}
                    </div>
                  ` : ""}

                  ${p.priceComplaint && p.menuId ? `
                    <button onclick="openSnsPriceAdjustModal('${String(p.menuId).replace(/[^a-zA-Z0-9_-]/g, "")}')"
                      class="w-full rounded-xl border border-rose-500/40 bg-rose-950/40 px-2 py-2 text-[10px] font-black text-rose-200 hover:bg-rose-900/50">
                      🏷️ 메뉴 가격 조정하러 가기
                    </button>
                  ` : ""}

                  ${p.priceComplaint ? "" : `
                    <div class="flex items-center justify-between pt-1">
                      <button onclick="toggleLikeSns(${i})" class="text-xs font-bold ${p.liked ? "text-rose-400" : "text-stone-400"}">
                        ${p.liked ? "❤️" : "🤍"} 좋아요 ${escapeHtml(p.likes)}개
                      </button>
                      <button onclick="replySnsPost(${i})" class="text-[10px] font-bold text-amber-300 hover:underline">
                        ✍️ 사장님 답글 (호감도↑)
                      </button>
                    </div>
                  `}
                </div>
              </div>
            `).join("")}
          </div>
        `;
      } else if (activePhoneApp === "msg") {
        titleEl.textContent = "💬 사장님 문자 메시지함";
        if (typeof clearPhoneAppAlert === "function") clearPhoneAppAlert("msg");

        const catBanner = state.activeCateringOrder && state.activeCateringOrder.status === "accepted" ? (() => {
          const c = state.activeCateringOrder;
          const pct = Math.min(100, Math.round(((c.delivered || 0) / c.targetQty) * 100));
          return `
            <div class="bg-amber-950/80 border border-amber-500/60 rounded-2xl p-2.5 space-y-1.5">
              <div class="flex justify-between items-center text-[11px]">
                <span class="font-extrabold text-amber-200">📦 진행중 납품: ${c.menuName}</span>
                <span class="font-black text-emerald-300">${c.delivered || 0}/${c.targetQty}잔</span>
              </div>
              <div class="w-full h-1.5 bg-stone-900 rounded-full overflow-hidden">
                <div class="h-full bg-amber-400 transition-all" style="width:${pct}%"></div>
              </div>
              <div class="text-[10px] text-stone-300 flex justify-between">
                <span>완료 보수: +${c.rewardCash.toLocaleString()}원</span>
                <span>마감: ${c.dueDay}일차까지</span>
              </div>
            </div>
          `;
        })() : "";

        const msgsHtml = (state.messages || []).map((m) => {
          let actionsHtml = "";
          if (m.resolved) {
            actionsHtml = `<div class="mt-2 pt-1.5 border-t border-stone-800 text-[11px] font-bold text-stone-400">${m.resultText || "처리 완료"}</div>`;
          } else if (m.category === "scam" || m.category === "legit_promo") {
            // 스미싱/사칭 문자와 실제 정부·거래처 혜택 문자가 완전히 동일한 버튼 UI를 가짐 (눈치게임!)
            actionsHtml = `
              <div class="grid grid-cols-2 gap-1.5 mt-2 pt-2 border-t border-stone-800">
                <button onclick="resolveSmsAction('${m.id}', 'verify_open')" class="py-1.5 px-2 rounded-xl bg-sky-900/70 hover:bg-sky-800 text-sky-100 text-[11px] font-extrabold">🔗 안내 확인 / 수령</button>
                <button onclick="resolveSmsAction('${m.id}', 'verify_block')" class="py-1.5 px-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-[11px] font-extrabold">🛡️ 차단 / 신고</button>
              </div>`;
          } else if (m.category === "spam") {
            actionsHtml = `
              <div class="flex justify-end mt-2 pt-1.5 border-t border-stone-800">
                <button onclick="resolveSmsAction('${m.id}', 'spam_delete')" class="py-1 px-2.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-400 text-[10px] font-bold">🗑️ 지우기</button>
              </div>`;
          } else if (m.category === "order") {
            actionsHtml = `
              <div class="grid grid-cols-2 gap-1.5 mt-2 pt-2 border-t border-stone-800">
                <button onclick="resolveSmsAction('${m.id}', 'order_accept')" class="py-1.5 px-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-[11px] font-black">✅ 의뢰 수락</button>
                <button onclick="resolveSmsAction('${m.id}', 'order_decline')" class="py-1.5 px-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-[11px] font-bold">패스하기</button>
              </div>`;
          } else if (m.category === "claim") {
            actionsHtml = `
              <div class="grid grid-cols-2 gap-1.5 mt-2 pt-2 border-t border-stone-800">
                <button onclick="resolveSmsAction('${m.id}', 'claim_coupon')" class="py-1.5 px-2 rounded-xl bg-sky-700 hover:bg-sky-600 text-white text-[11px] font-extrabold">🎟️ 쿠폰 보내기 (-1만)</button>
                <button onclick="resolveSmsAction('${m.id}', 'claim_ignore')" class="py-1.5 px-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-[11px] font-bold">넘기기</button>
              </div>`;
          }

          return `
            <div class="bg-stone-900 border ${m.resolved ? "border-stone-800/80 opacity-80" : "border-stone-700"} rounded-2xl p-3 space-y-1">
              <div class="flex items-center justify-between gap-1 text-[11px]">
                <span class="font-extrabold text-amber-200 truncate">📩 ${m.sender}</span>
                <span class="text-stone-500 shrink-0">${m.time}</span>
              </div>
              <p class="text-xs text-stone-200 leading-relaxed whitespace-pre-line">${m.text}</p>
              ${actionsHtml}
            </div>
          `;
        }).join("");

        bodyEl.innerHTML = catBanner + (msgsHtml || `<div class="text-center text-xs text-stone-500 py-8">수신된 문자가 없습니다.</div>`);
      } else if (activePhoneApp === "stock") {
        titleEl.textContent = "📈 한국증권 (배당주 거래)";
        renderMarketApp("stock", bodyEl);
      } else if (activePhoneApp === "coin") {
        titleEl.textContent = "🪙 업비트코인 (초고변동)";
        renderMarketApp("coin", bodyEl);
      }
    }

    
    window.toggleCustomMenuBuilder = () => {
      customMenuDraft.open = !customMenuDraft.open;
      renderPosModal();
    };
    window.setCustomMenuName = (val) => {
      customMenuDraft.name = val;
    };
    window.toggleCustomMenuMode = (mode) => {
      if (mode !== "drink" && mode !== "dessert") return;
      if (customMenuDraft.mode === mode) return;
      customMenuDraft.mode = mode;
      customMenuDraft.selectedIngredients = [];
      customMenuDraft.customPrice = "";
      renderPosModal();
    };
    window.toggleCustomMenuCoffee = () => {
      if (customMenuDraft.mode === "dessert") return;
      customMenuDraft.useCoffee = !customMenuDraft.useCoffee;
      renderPosModal();
    };
    window.toggleCustomIngredient = (ingId) => {
      const ingredient = getIngredientById(ingId);
      if (!ingredient || (ingredient.category === "dessert") !== (customMenuDraft.mode === "dessert")) {
        return showToast("현재 레시피 모드에 맞는 재료를 선택해 주세요.", "amber");
      }
      const idx = customMenuDraft.selectedIngredients.indexOf(ingId);
      if (idx >= 0) {
        customMenuDraft.selectedIngredients.splice(idx, 1);
      } else {
        if (customMenuDraft.selectedIngredients.length >= 4) {
          return showToast("재료는 최대 4가지까지 조합할 수 있습니다!", "amber");
        }
        customMenuDraft.selectedIngredients.push(ingId);
      }
      customMenuDraft.customPrice = "";
      renderPosModal();
    };
    window.setCustomMenuPrice = (val) => {
      customMenuDraft.customPrice = val;
    };
    window.submitCustomMenu = () => {
      const nameEl = document.getElementById("customMenuNameInput");
      const priceEl = document.getElementById("customMenuPriceInput");
      const fbEl = document.getElementById("customMenuFeedback");
      const liveName = (nameEl ? nameEl.value : customMenuDraft.name) || "";
      const livePrice = priceEl ? priceEl.value : customMenuDraft.customPrice;
      customMenuDraft.name = liveName;
      customMenuDraft.customPrice = livePrice;

      const showInlineError = (msg, focusName = false) => {
        if (fbEl) {
          fbEl.textContent = "⚠️ " + msg;
          fbEl.classList.remove("hidden");
        }
        if (focusName && nameEl) {
          nameEl.focus();
          nameEl.classList.add("border-rose-500");
        }
      };

      const cleanName = liveName.trim();
      if (cleanName.length < 2) {
        showToast("신메뉴 이름을 2글자 이상 입력해 주세요!", "rose");
        return showInlineError("1번 항목에 신메뉴 이름을 2글자 이상 입력해 주세요!", true);
      }
      if (!customMenuDraft.selectedIngredients || customMenuDraft.selectedIngredients.length === 0) {
        showToast("최소 1가지 이상의 재료를 선택해 주세요!", "rose");
        return showInlineError("3번 항목에서 들어갈 재료를 1~4가지 선택해 주세요!");
      }
      if (state.menus.some(m => String(m.name || "").trim().toLocaleLowerCase() === cleanName.toLocaleLowerCase())) {
        showToast("이미 같은 이름의 메뉴가 존재합니다!", "rose");
        return showInlineError("이미 같은 이름의 메뉴가 있습니다. 다른 이름을 입력해 주세요!", true);
      }
      if ((state.cash || 0) < 150000) {
        showToast("신메뉴 레시피 개발비(150,000원)가 부족합니다!", "rose");
        return showInlineError("보유 자금이 부족합니다. (개발비 150,000원 필요)");
      }

      const ok = economy.createCustomMenu({
        name: cleanName,
        ingredientIds: customMenuDraft.selectedIngredients,
        useCoffee: customMenuDraft.mode === "drink" && customMenuDraft.useCoffee,
        category: customMenuDraft.mode === "dessert" ? "dessert" : "drink",
        customPrice: livePrice
      });
      if (ok) {
        const created = state.menus[0];
        const mode = customMenuDraft.mode;
        customMenuDraft = { open: false, name: "", mode, useCoffee: true, selectedIngredients: [], customPrice: "" };
        renderPosModal(true);
        saveCloudProgress(false);

        if (typeof window.showPurchaseConfirmModal === "function" && created) {
          window.showPurchaseConfirmModal({
            icon: created.icon || "🧪",
            title: `'${created.name}' ${created.category === "dessert" ? "디저트" : "시그니처"} 출시 완료!`,
            summary: `등급: <b>${created.tierBadge}</b> · 판매가 <b>${created.price.toLocaleString()}원</b> (개발비 -150,000원)<br/>메뉴판에 즉시 등록되어 손님 주문을 받기 시작합니다!`,
            promptText: "다른 시그니처 메뉴도 계속 추가로 만드시겠습니까?",
            stayLabel: "🧪 하나 더 만들기",
            doneLabel: "메뉴판 확인하기",
            onStay: () => {
              customMenuDraft.open = true;
              renderPosModal();
            }
          });
        }
      }
    };
    window.deleteCustomMenu = (menuId) => {
      economy.deleteCustomMenu(menuId);
      saveCloudProgress(false);
    };
    window.renameCustomMenu = (menuId) => {
      const current = state.menus.find(menu => menu.id === menuId && menu.isCustom);
      if (!current) return;
      const newName = window.prompt("새 메뉴 이름을 입력하세요 (2~18자).", current.name);
      if (newName === null) return;
      if (economy.renameCustomMenu(menuId, newName)) saveCloudProgress(false);
    };

    window.setMarketSubTab = (tab) => {
      marketUiState.subTab = tab;
      renderPhoneApp();
    };
    window.setMarketCategory = (cat) => {
      marketUiState.category = cat;
      renderPhoneApp();
    };
    window.setMarketSearch = (val) => {
      marketUiState.search = val;
      renderPhoneApp();
      const inp = document.getElementById("marketSearchInput");
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    };
    window.setSignatureMenu = (menuId) => {
      const menu = state.menus.find(item => item.id === menuId && item.isCustom && item.unlocked);
      if (!menu) return showToast("대표 메뉴는 출시한 커스텀 메뉴 중에서 선택해 주세요.", "rose");
      state.signatureMenuId = state.signatureMenuId === menuId ? null : menuId;
      state.menus.forEach(item => {
        item.isSignature = item.isCustom === true && item.id === state.signatureMenuId;
      });
      updateHUD();
      renderPosModal();
      saveCloudProgress(false);
    };
    window.addToIngredientCart = (ingId, delta) => economy.addToIngredientCart(ingId, delta);
    window.clearIngredientCart = () => economy.clearIngredientCart();
    window.checkoutIngredientCart = () => economy.checkoutIngredientCart();
    window.upgradeWarehouse = () => economy.upgradeWarehouseFromPhone();


    window.postPromoSns = (mode = "mood") => {
      if (state.snsPromoDay !== state.day) {
        state.snsPromoDay = state.day;
        state.snsPromoCountToday = 0;
      }
      if ((state.snsPromoCountToday || 0) >= 2) {
        return showToast("📢 하루 최대 2회까지만 SNS 홍보 캠페인을 집행할 수 있습니다!", "rose");
      }

      const isReels = mode === "reels";
      const cost = isReels ? 80000 : 30000;
      const rawRepGain = isReels ? 4 : 1.5;
      const followerGain = isReels ? Math.floor(Math.random() * 90) + 75 : Math.floor(Math.random() * 35) + 20;

      if (state.cash < cost) {
        if (typeof window.showFundsWarning === "function") window.showFundsWarning(`카페그램 홍보비 ${cost.toLocaleString()}원이 부족합니다.`);
        return showToast("홍보비가 부족합니다!", "rose");
      }
      state.cash -= cost;
      state.snsPromoCountToday = (state.snsPromoCountToday || 0) + 1;
      const repGain = addReputation(rawRepGain);
      state.snsFollowers = (state.snsFollowers || 128) + followerGain;
      state.snsViralBoostTicks = Math.min(90, (state.snsViralBoostTicks || 0) + (isReels ? 45 : 25));

      const loc = getCurrentLocation();
      const season = SEASONS[state.seasonIdx];
      const unlocked = state.menus.filter(m => m.unlocked);
      const pickMenu = unlocked[Math.floor(Math.random() * unlocked.length)] || state.menus[0];
      const signaturePriceChange = isReels ? economy.increaseSignatureMenuPrice() : null;
      const signaturePriceNote = signaturePriceChange
        ? ` 🔥 대표 시그니처 '${signaturePriceChange.name}' 판매가 +${signaturePriceChange.increase.toLocaleString()}원, 현재 ${signaturePriceChange.newPrice.toLocaleString()}원!`
        : "";

      state.snsPosts.unshift({
        user: `@${state.playerId || "cafe_owner"}`,
        badge: isReels ? "🔥 릴스 추천" : "사장님 피드",
        mood: isReels ? `🎬 ${pickMenu.name} 추출 ASMR` : `${season.icon} ${season.name} 통유리 채광맛집`,
        photoTheme: isReels ? "viral" : "sunset",
        timeLabel: "방금 전",
        tag: `#${loc.name.replace(/\s/g, "")} #${season.name}카페 #${state.cafeName.replace(/\s/g, "")} #카공추천`,
        text: (isReels
          ? `크레마 쫀쫀하게 올라오는 '${pickMenu.name}' 한 잔! ${loc.name} 오시면 꼭 들러주세요 🔥`
          : `${season.icon} ${season.name} 하늘이 예쁜 오늘, ${state.cafeName} 창가 자리 비어있어요!`) + signaturePriceNote,
        likes: isReels ? Math.floor(Math.random() * 140) + 65 : Math.floor(Math.random() * 45) + 18,
        comments: isReels
          ? ["@coffee_holic: 와 크레마 미쳤다 당장 갈게요!", "@incheon_date: 여기 분위기 진짜 좋아요 강추!"]
          : ["@daily_latte: 창밖 풍경 보면서 힐링하기 딱이네요 ☕"],
        liked: true,
        replied: false
      });
      if (state.snsPosts.length > 15) state.snsPosts.pop();
      showToast(signaturePriceChange
        ? `🔥 대표 시그니처 '${signaturePriceChange.name}' SNS 입소문! 판매가 +${signaturePriceChange.increase.toLocaleString()}원 · 현재 ${signaturePriceChange.newPrice.toLocaleString()}원`
        : `📸 카페그램 게시 완료! 팔로워 +${followerGain}명${repGain > 0 ? ` · 평판 +${repGain}` : ""} · 손님 유입 증가!`, "amber");
      updateHUD();
      renderPhoneApp();
    };

    window.replySnsPost = (i) => {
      const post = state.snsPosts[i];
      if (!post) return;
      if (post.replied) return showToast("이미 정성스러운 사장님 답글을 남겼습니다!", "sky");
      post.replied = true;
      post.comments = post.comments || [];
      post.comments.push(`👑 ${state.cafeName}: 소중한 방문과 후기 진심으로 감사드립니다! ☕`);
      const gainedRep = addReputation(0.6);
      state.snsFollowers = (state.snsFollowers || 128) + 6;
      showToast(gainedRep > 0 ? `💬 진심 어린 답글로 단골 호감도와 평판(+${gainedRep})이 올랐습니다!` : "💬 진심 어린 답글로 단골 호감도와 팔로워가 올랐습니다!", "emerald");
      updateHUD();
      renderPhoneApp();
    };

    window.toggleLikeSns = (i) => {
      state.snsPosts[i].liked = !state.snsPosts[i].liked;
      state.snsPosts[i].likes += state.snsPosts[i].liked ? 1 : -1;
      renderPhoneApp();
    };

    window.tradeAsset = (type, idx, dir, amt) => economy.tradeAsset(type, idx, dir, amt);

    function renderWithModalScroll(render, context, args) {
      const positions = Array.from(document.querySelectorAll(".overflow-y-auto, .overflow-auto"))
        .map(element => element.scrollTop);
      const result = render.apply(context, args);
      Array.from(document.querySelectorAll(".overflow-y-auto, .overflow-auto"))
        .forEach((element, index) => {
          if (positions[index] !== undefined) element.scrollTop = positions[index];
        });
      return result;
    }

    const renderPosModalContent = renderPosModal;
    renderPosModal = function (...args) {
      return renderWithModalScroll(renderPosModalContent, this, args);
    };
    const renderPhoneAppContent = renderPhoneApp;
    renderPhoneApp = function (...args) {
      return renderWithModalScroll(renderPhoneAppContent, this, args);
    };


// 시장 엔진: 전 플레이어 실시간 동기화 시세 · 차트 · 뉴스 이벤트 · 손익 색상 표시 (주식/코인 공용)
    // 한국 시장 색상 규칙: 상승/이익 = 빨강, 하락/손실 = 파랑

    const MARKET_TICK_SECONDS = 3;    // 전 세계 공통 3초 단위 틱
    const MARKET_HIST_LEN = 60;       // 차트에 남기는 가격 기록 개수 (60개 × 3초 = 최근 3분)
    const MARKET_BASE_PRICES = {
      stock: { STAR: 42000, BEAN: 18500, HAN: 65000, ROAS: 128000, SEOL: 245000, MEGA: 380000, NOVA: 520000 },
      coin:  { BTC: 85000000, CAFE: 18000, DOGE: 12000, ETH: 5200000, SOL: 280000, BEANX: 48000, ROAST: 125000 }
    };
    const MARKET_CFG = {
      stock: { noise: 0.052, floor: 5000, floorBounce: 0.018, revert: 0.022, rumorRate: 0.20, pct: [0.05, 0.12], macroPct: [0.015, 0.03] },
      coin:  { noise: 0.075, floor: 50, floorRatio: 0.10, floorBounce: 0.025, revert: 0.018, rumorRate: 0.30, pct: [0.08, 0.18], macroPct: [0.04, 0.09] }
    };
    const MARKET_UNIT_SPLITS = { CAFE: 15, DOGE: 50 };
    const MARKET_RUMOR_TRUE_RATE = 0.55;
    const MARKET_RUMOR_FAIL_BACKLASH = 0.4;
    const MARKET_BETA = { BTC: 0.7, CAFE: 1.0, DOGE: 1.4, ETH: 1.05, SOL: 1.3, BEANX: 1.15, ROAST: 0.95 };

    const MARKET_NEWS = {
      stock: {
        STAR: {
          up: [
            { h: "별다방홀딩스, 겨울 신메뉴 출시 첫 주 매출 역대 최고", b: "신메뉴 효과로 전 지점 방문객이 늘었다는 분석입니다." },
            { h: "별다방홀딩스 3분기 영업이익, 시장 예상치 상회", b: "어닝 서프라이즈에 기관 매수세가 몰릴 수 있습니다." },
            { h: "별다방, 해외 100호점 계약 체결", b: "해외 확장 모멘텀이 부각되고 있습니다." }
          ],
          down: [
            { h: "별다방 매장 위생 논란 확산… SNS 불매 움직임", b: "단기 매출 감소 우려가 커지고 있습니다." },
            { h: "별다방홀딩스, 원가 상승에 4분기 실적 하향 전망", b: "증권사들이 목표주가를 잇따라 낮추고 있습니다." }
          ]
        },
        BEAN: {
          up: [
            { h: "브라질 원두 대풍작… 대한원두유통 매입 단가 급락", b: "원가 절감으로 마진 개선이 기대됩니다." },
            { h: "대한원두유통, 대형 프랜차이즈와 독점 납품 계약", b: "안정적인 매출처를 확보했습니다." }
          ],
          down: [
            { h: "에티오피아 가뭄으로 원두 수급 비상", b: "조달 비용이 급등해 수익성이 악화될 수 있습니다." },
            { h: "대한원두유통 평택 물류창고 화재", b: "출하 차질과 보상 비용이 우려됩니다." }
          ]
        },
        HAN: {
          up: [
            { h: "한강변 재개발 확정… 한강리츠 보유 자산 가치 재평가", b: "자산가치 상승으로 배당 여력이 커질 전망입니다." },
            { h: "한강리츠부동산, 오피스 공실률 역대 최저", b: "임대 수익이 안정적으로 늘고 있습니다." }
          ],
          down: [
            { h: "정부, 부동산 대출 규제 강화 발표", b: "리츠 투자심리가 위축될 수 있습니다." },
            { h: "한강리츠, 핵심 임차인 계약 해지 통보", b: "공실 확대 가능성이 제기됩니다." }
          ]
        },
        ROAS: {
          up: [
            { h: "로스트테크, AI 로스팅 제어 솔루션 대형 프랜차이즈 공급", b: "스마트 로스터 수요 확대가 성장 기대를 높이고 있습니다." },
            { h: "로스트테크, 특허 출원한 저전력 로스터 상용화 임박", b: "원가 절감형 신제품 출시를 앞두고 매수세가 유입됐습니다." }
          ],
          down: [
            { h: "로스트테크, 핵심 부품 공급 지연으로 신제품 출시 연기", b: "납기 차질이 단기 실적에 부담이 될 수 있습니다." },
            { h: "로스트테크 연구개발비 증가… 수익성 우려 확대", b: "신사업 투자 회수가 예상보다 늦어질 수 있습니다." }
          ]
        },
        SEOL: {
          up: [
            { h: "서울프라임리테일, 핵심 상권 임대율 98% 기록", b: "견조한 임대 수익으로 배당 기대가 커지고 있습니다." },
            { h: "서울프라임리테일, 수도권 복합몰 운영사와 합작 투자", b: "신규 상권 진출이 중장기 성장 재료로 꼽힙니다." }
          ],
          down: [
            { h: "서울프라임리테일, 도심 상가 공실률 상승", b: "임대 수익 둔화 우려가 투자심리를 압박하고 있습니다." },
            { h: "서울프라임리테일, 대규모 리모델링 비용 반영", b: "단기 비용 증가로 배당 여력이 줄 수 있습니다." }
          ]
        },
        MEGA: {
          up: [
            { h: "메가푸드그룹, 프리미엄 디저트 사업 역대 최대 매출", b: "카페·베이커리 계열사의 실적 호조가 이어지고 있습니다." },
            { h: "메가푸드그룹, 친환경 포장 전환으로 대형 납품 계약", b: "ESG 수요와 비용 효율 개선이 동시에 기대됩니다." }
          ],
          down: [
            { h: "메가푸드그룹, 원재료 가격 급등에 마진 압박", b: "원가 상승분을 판매가에 반영할 수 있을지가 관건입니다." },
            { h: "메가푸드그룹 계열 공장 정기 점검 장기화", b: "일부 제품 공급이 늦어질 수 있다는 우려가 나옵니다." }
          ]
        },
        NOVA: {
          up: [
            { h: "노바에스프레소, 차세대 추출 기술 유럽 인증 획득", b: "해외 장비 시장 진출 가능성에 기대감이 커지고 있습니다." },
            { h: "노바에스프레소, 글로벌 호텔 체인과 장비 공급 계약", b: "고가 장비의 안정적인 수주가 실적 성장을 뒷받침합니다." }
          ],
          down: [
            { h: "노바에스프레소, 해외 인증 비용 증가로 영업이익 감소", b: "글로벌 진출 비용이 단기 수익성에 부담을 주고 있습니다." },
            { h: "노바에스프레소, 주력 머신 리콜 가능성 조사", b: "품질 이슈가 확인되면 보상 비용이 확대될 수 있습니다." }
          ]
        },
        ALL: {
          up: [
            { h: "한국은행 기준금리 인하… 증시 전반 훈풍 기대", b: "유동성 확대 기대로 주식 전반이 강세를 보일 수 있습니다." },
            { h: "외국인 3일 연속 순매수… 코스피 강세", b: "수급 개선이 전 종목에 우호적입니다." }
          ],
          down: [
            { h: "미국 증시 급락 여파… 국내 증시 하락 출발 전망", b: "위험 회피 심리가 확산되고 있습니다." },
            { h: "원/달러 환율 급등, 외국인 매도세 우려", b: "증시 전반의 변동성이 커질 수 있습니다." }
          ]
        }
      },
      coin: {
        BTC: {
          up: [
            { h: "미국 현물 ETF에 대규모 자금 유입… 비트코인 신고가 도전", b: "기관 자금이 들어오며 매수 심리가 살아났습니다." },
            { h: "글로벌 기관, 비트코인 추가 매수 공시", b: "대형 투자자의 매수는 가격 지지선이 되곤 합니다." }
          ],
          down: [
            { h: "대형 거래소 해킹 의혹… 비트코인 투매 우려", b: "보안 불안이 커지며 매도 물량이 쏟아질 수 있습니다." },
            { h: "채굴업체 보유 물량 대량 이체 포착… 매도 압박 우려", b: "거래소 입금은 매도 신호로 해석됩니다." }
          ]
        },
        CAFE: {
          up: [
            { h: "카페토큰, 전국 프랜차이즈 결제 도입 발표", b: "실사용처가 늘어 수요 증가가 기대됩니다." },
            { h: "카페토큰, 대형 거래소 신규 상장 임박", b: "상장 직전에는 기대감에 가격이 오르는 경우가 많습니다." }
          ],
          down: [
            { h: "카페토큰 개발팀 지갑서 대량 이동 포착… 먹튀 의혹", b: "팀 물량 매도 가능성에 투자자들이 동요하고 있습니다." },
            { h: "카페토큰 스테이킹 보상 대폭 축소 공지", b: "보유 매력이 떨어져 이탈이 늘 수 있습니다." }
          ]
        },
        DOGE: {
          up: [
            { h: "유명 인플루언서, 시바라떼코인 언급… 거래량 폭증", b: "밈코인은 화제성에 따라 급등락이 큽니다." },
            { h: "시바라떼코인 '라떼아트 밈', SNS에서 대유행", b: "개인 투자자의 관심이 급격히 몰리고 있습니다." }
          ],
          down: [
            { h: "시바라떼코인 고래 지갑에서 대규모 매도 물량 출회", b: "큰손의 매도는 단기 급락으로 이어지기 쉽습니다." },
            { h: "밈코인 열풍 식는다… 시바라떼코인 거래량 급감", b: "관심이 빠지면 가격도 빠르게 식습니다." }
          ]
        },
        ETH: {
          up: [
            { h: "이더리움 네트워크 수수료 개선안 통과… 이용 증가 기대", b: "거래 비용 하락으로 앱과 결제 서비스 유입이 늘 전망입니다." },
            { h: "대형 기관, 이더리움 스테이킹 상품 출시", b: "기관 접근성이 높아지며 장기 수요가 기대됩니다." }
          ],
          down: [
            { h: "이더리움 레이어2 경쟁 심화… 수익성 우려", b: "네트워크 수수료 감소가 검증자 수익에 부담이 될 수 있습니다." },
            { h: "이더리움 업그레이드 일정 지연 가능성", b: "개발 일정 불확실성에 단기 매도세가 나타났습니다." }
          ]
        },
        SOL: {
          up: [
            { h: "솔라나 결제 앱 월간 이용자 최고치 경신", b: "실사용 지표 개선에 생태계 성장 기대가 커지고 있습니다." },
            { h: "솔라나 기반 게임·디지털 수집품 거래 급증", b: "활성 주소 증가가 네트워크 수요를 뒷받침하고 있습니다." }
          ],
          down: [
            { h: "솔라나 네트워크 혼잡 재발… 거래 지연 보고", b: "안정성 우려가 커지며 투자심리가 위축됐습니다." },
            { h: "솔라나 생태계 주요 프로젝트 토큰 매도", b: "대규모 물량 출회 가능성에 변동성이 커졌습니다." }
          ]
        },
        BEANX: {
          up: [
            { h: "원두체인, 산지 이력 추적 서비스 대형 카페에 공급", b: "원두 유통 투명성 수요가 신규 사용처를 만들고 있습니다." },
            { h: "원두체인, 브라질·에티오피아 협동조합과 제휴", b: "실물 원두 정산에 토큰을 쓰는 시범 사업이 확대됩니다." }
          ],
          down: [
            { h: "원두체인 물류 데이터 연동 오류… 정산 지연", b: "서비스 신뢰에 대한 우려가 커지고 있습니다." },
            { h: "원두체인 제휴 카페 일부 계약 보류", b: "초기 도입 속도가 기대에 미치지 못한다는 평가입니다." }
          ]
        },
        ROAST: {
          up: [
            { h: "로스터코인, 로스팅 장비 구독 결제에 적용", b: "실제 카페 운영 결제처가 늘며 수요가 유입됐습니다." },
            { h: "로스터코인 소각·보상 개편안 공개", b: "유통량 관리 기대에 투자자 관심이 높아졌습니다." }
          ],
          down: [
            { h: "로스터코인 보상 정책 변경 연기", b: "토큰 공급 조정 불확실성이 매도 압력으로 이어졌습니다." },
            { h: "로스터코인 거래량 감소… 유동성 우려", b: "거래가 줄며 급격한 가격 변동 가능성이 커졌습니다." }
          ]
        },
        ALL: {
          up: [
            { h: "글로벌 가상자산 규제 완화 기대감 확산", b: "코인 시장 전반에 훈풍이 불 수 있습니다." },
            { h: "미 연준 금리 인하 시사… 위험자산 선호 회복", b: "위험자산인 코인에 자금이 유입될 수 있습니다." }
          ],
          down: [
            { h: "정부, 가상자산 과세 강화 검토 소식", b: "세금 부담 우려로 매도세가 나올 수 있습니다." },
            { h: "글로벌 거래소 출금 지연 사태… 투자심리 급랭", b: "코인 시장 전반이 흔들릴 수 있습니다." }
          ]
        }
      }
    };

    function validateMarketCatalog() {
      const missing = [];
      ["stock", "coin"].forEach(kind => {
        Object.keys(MARKET_BASE_PRICES[kind]).forEach(code => {
          const news = MARKET_NEWS[kind][code];
          if (!news || !Array.isArray(news.up) || !news.up.length || !Array.isArray(news.down) || !news.down.length) {
            missing.push(`${kind}.${code} news`);
          }
          if (kind === "coin" && !Number.isFinite(MARKET_BETA[code])) missing.push(`${kind}.${code} beta`);
        });
      });
      if (missing.length) throw new Error(`Market catalog is incomplete: ${missing.join(", ")}`);
    }

    validateMarketCatalog();

    function marketList(kind) { return kind === "stock" ? state.stocks : state.coins; }

    function migrateMarketPriceUnits() {
      const version = Number(state.marketPriceVersion) || 0;
      if (version < 2) {
        (Array.isArray(state.coins) ? state.coins : []).forEach(asset => {
          const split = MARKET_UNIT_SPLITS[asset.code];
          if (!split) return;

          // Reverse-split old low-priced coin units without changing their invested cost.
          const oldPrice = Number(asset.price) || MARKET_BASE_PRICES.coin[asset.code] / split;
          const oldOwned = Number(asset.owned) || 0;
          const oldCost = Number.isFinite(asset.cost) ? asset.cost : oldPrice * oldOwned;
          asset.owned = oldOwned / split;
          asset.cost = oldCost;
          asset.price = oldPrice * split;
          asset.base = MARKET_BASE_PRICES.coin[asset.code];
          if (Array.isArray(asset.hist)) asset.hist = asset.hist.map(price => price * split);
        });
      }
      state.marketPriceVersion = 3;
    }

    // 전 플레이어 동일 난수 생성기 (Mulberry32)
    function createSeededRng(seed) {
      let a = (seed >>> 0) || 1;
      return function () {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    function getGlobalMarketTick() {
      return Math.floor(Date.now() / (MARKET_TICK_SECONDS * 1000));
    }

    function createInitialMarketHistory(kind, code, basePrice, floor, epochStart) {
      let codeHash = 2166136261;
      for (let i = 0; i < code.length; i++) codeHash = Math.imul(codeHash ^ code.charCodeAt(i), 16777619);
      const typeSeed = kind === "stock" ? 0x51f15e : 0x71c0de;
      const rng = createSeededRng(epochStart ^ codeHash ^ typeSeed);
      const history = [];
      const cfg = MARKET_CFG[kind];
      let price = basePrice;

      for (let i = 0; i < MARKET_HIST_LEN - 1; i++) {
        const impulse = (rng() - 0.5) * basePrice * cfg.noise * 0.22;
        price = Math.max(floor, Math.round(price + (basePrice - price) * 0.14 + impulse));
        if (history.length && price === history[history.length - 1]) {
          const previous = history[history.length - 1];
          price = Math.max(floor, previous + (previous <= floor ? 1 : (rng() < 0.5 ? -1 : 1)));
        }
        history.push(price);
      }
      history.push(basePrice);
      return history;
    }

    // 모든 플레이어에게 공통으로 적용되는 글로벌 시뮬레이션 엔진
    // 1시간 단위로 기준가에서 출발해 현재 글로벌 틱까지 동일 시드로 계산하므로
    // 어떤 기기/계정에서 접속해도 100% 똑같은 시세, 차트, 속보, 루머 결과를 보게 됩니다.
    let sharedMarketCache = {
      computedTick: -1,
      announcedNewsIds: new Set(),
      announcedRumorResultIds: new Set(),
      snapshot: null
    };

    function computeSharedMarketSnapshot(targetTick) {
      if (sharedMarketCache.computedTick === targetTick && sharedMarketCache.snapshot) {
        return sharedMarketCache.snapshot;
      }

      const epochLen = Math.floor(3600 / MARKET_TICK_SECONDS); // 1시간 주기 시드 리셋
      const startTick = Math.max(1, targetTick - (targetTick % epochLen));
      const prices = {
        stock: { ...MARKET_BASE_PRICES.stock },
        coin: { ...MARKET_BASE_PRICES.coin }
      };
      const hist = { stock: {}, coin: {} };
      ["stock", "coin"].forEach(kind => {
        Object.keys(prices[kind]).forEach(code => {
          const basePrice = prices[kind][code];
          const cfg = MARKET_CFG[kind];
          const floor = cfg.floorRatio
            ? Math.max(cfg.floor, Math.round(basePrice * cfg.floorRatio))
            : cfg.floor;
          hist[kind][code] = createInitialMarketHistory(kind, code, basePrice, floor, startTick);
        });
      });

      const news = [];
      let nid = 1;
      let lastNewsTick = startTick - 5;

      function spawnDeterministicEvent(t, rng, forceKind = null) {
        const kind = forceKind || (rng() < 0.5 ? "stock" : "coin");
        const cfg = MARKET_CFG[kind];
        const busy = new Set(news.filter(n => n.status !== "done" && n.kind === kind).map(n => n.code));
        const baseCodes = Object.keys(MARKET_BASE_PRICES[kind]).filter(c => !busy.has(c));
        if (!busy.has("ALL") && rng() < 0.2) baseCodes.push("ALL", "ALL", "ALL");
        if (!baseCodes.length) return;

        const code = baseCodes[Math.floor(rng() * baseCodes.length)];
        const dir = rng() < 0.5 ? 1 : -1;
        const pool = MARKET_NEWS[kind][code][dir > 0 ? "up" : "down"];
        const tpl = pool[Math.floor(rng() * pool.length)];
        const rumor = forceKind ? false : rng() < cfg.rumorRate;
        const real = rumor ? rng() < MARKET_RUMOR_TRUE_RATE : true;
        const range = code === "ALL" ? cfg.macroPct : cfg.pct;
        let pct = range[0] + rng() * (range[1] - range[0]);
        if (kind === "coin" && code === "BTC") pct *= 0.5;

        const delay = 1 + Math.floor(rng() * 2);
        const dur = 4 + Math.floor(rng() * 3);
        const nameMap = {
          STAR: "별다방홀딩스", BEAN: "대한원두유통", HAN: "한강리츠부동산",
          ROAS: "로스트테크", SEOL: "서울프라임리테일", MEGA: "메가푸드그룹", NOVA: "노바에스프레소",
          BTC: "비트코인", CAFE: "카페토큰", DOGE: "시바라떼코인",
          ETH: "이더리움", SOL: "솔라나", BEANX: "원두체인", ROAST: "로스터코인",
          ALL: kind === "stock" ? "주식 시장 전체" : "코인 시장 전체"
        };

        news.unshift({
          id: `${startTick}_${nid++}`,
          kind,
          code,
          name: nameMap[code] || code,
          dir,
          rumor,
          real,
          pct,
          headline: tpl.h,
          body: rumor ? "출처가 불분명한 소문입니다. 사실이 아니면 오히려 반대로 움직일 수 있어요." : tpl.b,
          tick: t,
          delay,
          dur,
          left: dur,
          status: "pending",
          resolvedTick: null
        });
        if (news.length > 24) news.length = 24;
        lastNewsTick = t;
      }

      for (let t = startTick; t <= targetTick; t++) {
        const rng = createSeededRng((t * 2654435761) ^ 0x9e3779b9);

        // 1) 진행 중인 뉴스 영향
        const drift = {};
        news.forEach(ev => {
          if (ev.status === "done") return;
          if (ev.delay > 0) { ev.delay--; return; }
          ev.status = "active";
          const eff = ev.real ? ev.dir * ev.pct : -ev.dir * ev.pct * MARKET_RUMOR_FAIL_BACKLASH;
          const per = eff / ev.dur;
          Object.keys(prices[ev.kind]).forEach(c => {
            if (ev.code !== "ALL" && ev.code !== c) return;
            const beta = ev.kind === "coin" ? (MARKET_BETA[c] || 1) : 1;
            const k = ev.kind + c;
            drift[k] = (drift[k] || 0) + per * beta;
          });
          ev.left--;
          if (ev.left <= 0) {
            ev.status = "done";
            ev.resolvedTick = t;
          }
        });

        // 2) 전 종목 가격 갱신
        ["stock", "coin"].forEach(kind => {
          const cfg = MARKET_CFG[kind];
          Object.keys(prices[kind]).forEach(code => {
            const baseP = MARKET_BASE_PRICES[kind][code];
            const curP = prices[kind][code];
            const floor = cfg.floorRatio
              ? Math.max(cfg.floor, Math.round(baseP * cfg.floorRatio))
              : cfg.floor;
            let chg = 1 + (rng() - 0.5) * cfg.noise + cfg.revert * (baseP / curP - 1) + (drift[kind + code] || 0);
            const floorProximity = Math.max(0, Math.min(1, (floor * 1.05 - curP) / (floor * 0.05)));
            if (floorProximity > 0) chg += cfg.floorBounce * floorProximity;
            chg = Math.max(0.5, chg);
            let nextP = Math.max(floor, Math.round(curP * chg));
            if (nextP === curP) {
              const direction = curP <= floor * 1.05 || chg >= 1 ? 1 : -1;
              nextP = Math.max(floor, curP + direction);
            }
            prices[kind][code] = nextP;
            hist[kind][code].push(nextP);
            if (hist[kind][code].length > MARKET_HIST_LEN) hist[kind][code].shift();
          });
        });

        // 3) 글로벌 뉴스 생성
        const activeCount = news.filter(n => n.status !== "done").length;
        if (t === startTick + 1 && news.length === 0) {
          spawnDeterministicEvent(t, rng, "stock");
        } else if (activeCount < 3 && t - lastNewsTick >= 3 && (rng() < 0.16 || t - lastNewsTick >= 10)) {
          spawnDeterministicEvent(t, rng, null);
        }
      }

      const snap = { tick: targetTick, prices, hist, news };
      sharedMarketCache.computedTick = targetTick;
      sharedMarketCache.snapshot = snap;
      return snap;
    }

    function ensureMarket(notifyNewEvents = false) {
      migrateMarketPriceUnits();
      const stockDefaults = [
        { code: "STAR", name: "별다방홀딩스", price: 42000, owned: 0, div: 0.008 },
        { code: "BEAN", name: "대한원두유통", price: 18500, owned: 0, div: 0.022 },
        { code: "HAN", name: "한강리츠부동산", price: 65000, owned: 0, div: 0.035 },
        { code: "ROAS", name: "로스트테크", price: 128000, owned: 0, div: 0.012 },
        { code: "SEOL", name: "서울프라임리테일", price: 245000, owned: 0, div: 0.018 },
        { code: "MEGA", name: "메가푸드그룹", price: 380000, owned: 0, div: 0.015 },
        { code: "NOVA", name: "노바에스프레소", price: 520000, owned: 0, div: 0.010 }
      ];
      const coinDefaults = [
        { code: "BTC", name: "비트코인", price: 85000000, owned: 0 },
        { code: "CAFE", name: "카페토큰", price: 18000, owned: 0 },
        { code: "DOGE", name: "시바라떼코인", price: 12000, owned: 0 },
        { code: "ETH", name: "이더리움", price: 5200000, owned: 0 },
        { code: "SOL", name: "솔라나", price: 280000, owned: 0 },
        { code: "BEANX", name: "원두체인", price: 48000, owned: 0 },
        { code: "ROAST", name: "로스터코인", price: 125000, owned: 0 }
      ];
      if (!Array.isArray(state.stocks)) state.stocks = [];
      if (!Array.isArray(state.coins)) state.coins = [];
      const reconcileAssets = (kind, defaults) => {
        const existingByCode = new Map();
        state[kind === "stock" ? "stocks" : "coins"].forEach(asset => {
          if (asset && typeof asset.code === "string" && !existingByCode.has(asset.code)) {
            existingByCode.set(asset.code, asset);
          }
        });
        const normalized = defaults.map(defaultAsset => {
          const existing = existingByCode.get(defaultAsset.code);
          const asset = { ...defaultAsset, ...(existing || {}) };
          asset.code = defaultAsset.code;
          asset.name = defaultAsset.name;
          asset.base = MARKET_BASE_PRICES[kind][defaultAsset.code];
          const owned = Number(asset.owned);
          const price = Number(asset.price);
          const cost = Number(asset.cost);
          const realized = Number(asset.realized);
          asset.owned = Number.isFinite(owned) && owned >= 0 ? owned : 0;
          asset.price = Number.isFinite(price) && price > 0 ? price : defaultAsset.price;
          asset.cost = Number.isFinite(cost) ? cost : asset.price * asset.owned;
          asset.realized = Number.isFinite(realized) ? realized : 0;
          return asset;
        });
        state[kind === "stock" ? "stocks" : "coins"] = normalized;
      };
      reconcileAssets("stock", stockDefaults);
      reconcileAssets("coin", coinDefaults);
      if (!state.market || typeof state.market !== "object") state.market = {};
      const globalTick = getGlobalMarketTick();
      const snap = computeSharedMarketSnapshot(globalTick);

      state.market.tick = snap.tick;
      state.market.news = snap.news;

      ["stock", "coin"].forEach(kind => {
        marketList(kind).forEach(a => {
          const sharedPrice = snap.prices[kind][a.code];
          const sharedHist = snap.hist[kind][a.code];
          if (typeof a.base !== "number") a.base = MARKET_BASE_PRICES[kind][a.code] || a.price;
          if (typeof a.cost !== "number") a.cost = a.price * a.owned;
          if (typeof a.realized !== "number") a.realized = 0;
          if (typeof sharedPrice === "number") a.price = sharedPrice;
          if (Array.isArray(sharedHist) && sharedHist.length === MARKET_HIST_LEN) {
            a.hist = [...sharedHist];
          }
        });
      });

      // 최초 로드 시 이미 지나간 뉴스는 토스트 폭탄이 터지지 않도록 조용히 등록
      if (!notifyNewEvents) {
        snap.news.forEach(ev => {
          sharedMarketCache.announcedNewsIds.add(ev.id);
          if (ev.status === "done" && ev.rumor) {
            sharedMarketCache.announcedRumorResultIds.add(ev.id);
          }
        });
      } else {
        snap.news.forEach(ev => {
          if (ev.tick === globalTick && !sharedMarketCache.announcedNewsIds.has(ev.id)) {
            sharedMarketCache.announcedNewsIds.add(ev.id);
            const tag = ev.rumor ? "📣 공통 루머" : "📰 실시간 속보";
            if (typeof showToast === "function") {
              showToast(`${tag} ${ev.headline}`, ev.dir > 0 ? "rose" : "sky");
            }
            if (typeof pushPhoneNotification === "function") {
              const appTarget = ev.kind === "coin" ? "coin" : "stock";
              const shortLbl = ev.kind === "coin"
                ? (ev.rumor ? "🪙 코인 루머" : "🪙 코인 속보")
                : (ev.rumor ? "📈 증시 루머" : "📈 증시 속보");
              pushPhoneNotification(appTarget, shortLbl);
            }
          }
          if (ev.status === "done" && ev.rumor && ev.resolvedTick === globalTick && !sharedMarketCache.announcedRumorResultIds.has(ev.id)) {
            sharedMarketCache.announcedRumorResultIds.add(ev.id);
            if (typeof showToast === "function") {
              showToast(ev.real ? `✅ 루머 사실로 확인 · ${ev.name}` : `❌ 헛소문이었어요 · ${ev.name}`, ev.real ? "emerald" : "purple");
            }
          }
        });
      }

      return state.market;
    }

    let lastObservedGlobalTick = -1;
    function marketTick() {
      const gTick = getGlobalMarketTick();
      if (gTick === lastObservedGlobalTick) return;
      lastObservedGlobalTick = gTick;
      ensureMarket(true);

      const phone = document.getElementById("phoneModal");
      const tablet = document.getElementById("tabletModal");
      if ((phone && !phone.classList.contains("hidden") || tablet && !tablet.classList.contains("hidden")) && (activePhoneApp === "stock" || activePhoneApp === "coin")) {
        renderPhoneApp();
      }
    }

    // ---------- 표시용 도우미 ----------
    function mkTone(v) { return v > 0 ? "mk-up" : v < 0 ? "mk-down" : "mk-flat"; }
    function mkArrow(v) { return v > 0 ? "▲" : v < 0 ? "▼" : "–"; }
    function mkWon(n) { return Math.round(n).toLocaleString() + "원"; }
    function mkSigned(n) { const r = Math.round(n); return (r > 0 ? "+" : "") + r.toLocaleString() + "원"; }
    function mkPct(p) { return (p > 0 ? "+" : "") + p.toFixed(2) + "%"; }
    function mkAgo(tick) {
      const s = Math.max(0, (getGlobalMarketTick() - tick) * MARKET_TICK_SECONDS);
      return s < 15 ? "방금" : s < 60 ? `${s}초 전` : `${Math.floor(s / 60)}분 전`;
    }
    function mkQty(kind, a) { return kind === "stock" ? `${a.owned}주` : `${a.owned < 1 ? a.owned.toFixed(6) : a.owned.toFixed(3)} ${a.code}`; }

    function marketChartSVG(kind, a, m) {
      const W = 300, H = 88, padT = 9, padB = 7;
      const h = a.hist, n = h.length;
      let lo = Math.min(...h), hi = Math.max(...h);
      const avg = a.owned > 0 ? a.cost / a.owned : null;
      let span = hi - lo || a.price * 0.01;
      let showAvg = false;
      if (avg !== null && avg >= lo - span && avg <= hi + span) { showAvg = true; lo = Math.min(lo, avg); hi = Math.max(hi, avg); }
      span = hi - lo || 1;
      const X = i => 4 + (n > 1 ? (i * (W - 12)) / (n - 1) : W - 12);
      const Y = v => padT + (1 - (v - lo) / span) * (H - padT - padB);
      const line = h.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(" ");
      const col = h[n - 1] > h[0] ? "#f87171" : h[n - 1] < h[0] ? "#60a5fa" : "#a8a29e";
      const gid = `mkg_${kind}_${a.code}`;
      let svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto block" role="img" aria-label="${a.name} 가격 차트">
        <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${col}" stop-opacity="0.32"/><stop offset="100%" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>`;
      [0.25, 0.5, 0.75].forEach(r => {
        const y = padT + r * (H - padT - padB);
        svg += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#44403c" stroke-width="0.6" stroke-dasharray="2 4"/>`;
      });
      svg += `<polygon points="${X(0)},${H} ${line} ${X(n - 1)},${H}" fill="url(#${gid})"/>`;
      svg += `<polyline points="${line}" fill="none" stroke="${col}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>`;
      m.news.filter(nw => nw.kind === kind && (nw.code === a.code || nw.code === "ALL")).forEach(nw => {
        const idx = n - 1 - (m.tick - nw.tick);
        if (idx < 0 || idx >= n) return;
        const x = X(idx), c = nw.dir > 0 ? "#f87171" : "#60a5fa";
        svg += `<line x1="${x}" y1="9" x2="${x}" y2="${H}" stroke="${c}" stroke-width="0.8" stroke-dasharray="2 3" opacity="0.7"/><circle cx="${x}" cy="7" r="3.2" fill="${c}"/>`;
      });
      if (showAvg) {
        const y = Y(avg);
        svg += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#fbbf24" stroke-width="1" stroke-dasharray="5 3"/><text x="${W - 2}" y="${y - 3}" font-size="9" text-anchor="end" fill="#fbbf24">내 평단</text>`;
      }
      svg += `<circle cx="${X(n - 1)}" cy="${Y(h[n - 1])}" r="3.4" fill="${col}"/><circle cx="${X(n - 1)}" cy="${Y(h[n - 1])}" r="6.5" fill="${col}" opacity="0.25"/></svg>`;
      return svg;
    }

    function marketSummaryHTML(kind, list) {
      let value = 0, cost = 0, realized = 0;
      list.forEach(a => { value += a.owned * a.price; cost += a.cost; realized += a.realized; });
      const pl = value - cost;
      const plPct = cost > 0 ? (pl / cost) * 100 : 0;
      const label = kind === "stock" ? "내 주식" : "내 코인";
      return `
        <div class="mk-panel space-y-2">
          <div class="flex justify-between items-center text-[11px]">
            <span class="font-extrabold text-amber-200">💼 ${label} 한눈에 보기</span>
            <span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-700/60 text-emerald-300 font-bold">🌐 전 서버 실시간 시세</span>
          </div>
          <div class="flex items-end justify-between">
            <div>
              <div class="text-[10px] text-stone-400">총 평가금액</div>
              <div class="text-lg font-black text-white leading-tight">${mkWon(value)}</div>
            </div>
            <div class="text-right ${mkTone(pl)}">
              <div class="text-[10px] text-stone-400">평가손익</div>
              <div class="text-sm font-black leading-tight">${mkArrow(pl)} ${mkSigned(pl)}</div>
              <div class="text-[11px] font-bold">${cost > 0 ? mkPct(plPct) : "보유 없음"}</div>
            </div>
          </div>
          <div class="flex justify-between text-[10px] border-t border-stone-800 pt-1.5 text-stone-400">
            <span>보유 현금 ${mkWon(state.cash)}</span>
            <span>투자 원금 ${mkWon(cost)} · 실현 <b class="${mkTone(realized)}">${mkSigned(realized)}</b></span>
          </div>
          <div class="text-[10px] text-stone-500 text-center">🔴 오르면 빨강 · 🔵 내리면 파랑 · 모든 플레이어 동일 차트</div>
        </div>`;
    }

    function marketNewsHTML(kind, m) {
      const items = m.news.filter(n => n.kind === kind).slice(0, 3);
      let html = `<div class="space-y-1.5">
        <div class="flex items-center justify-between px-0.5">
          <span class="text-xs font-extrabold text-amber-200">📰 ${kind === "stock" ? "증시" : "코인"} 실시간 속보</span>
          <span class="text-[10px] text-stone-500">전 플레이어 공통 뉴스</span>
        </div>`;
      if (!items.length) {
        html += `<div class="mk-panel text-[11px] text-stone-400 text-center">아직 들어온 뉴스가 없어요. 속보가 뜨면 알림이 울립니다!</div>`;
      }
      items.forEach(n => {
        const up = n.dir > 0;
        let status;
        if (n.status === "done") status = n.rumor ? (n.real ? "✅ 사실이었음" : "❌ 헛소문") : "✅ 반영 완료";
        else if (n.rumor) status = "🔍 사실 확인 중";
        else status = n.delay > 0 ? "⏳ 곧 반영 예상" : "🔥 반영 중";
        html += `
          <div class="mk-news ${up ? "mk-news-up" : "mk-news-down"}">
            <div class="flex items-center gap-1 flex-wrap text-[10px] font-bold">
              <span class="mk-chip ${up ? "mk-up-bg" : "mk-down-bg"}">${up ? "▲ 호재" : "▼ 악재"}</span>
              <span class="mk-chip ${n.rumor ? "mk-rumor" : "mk-flat-bg"}">${n.rumor ? "📣 루머" : "📰 속보"}</span>
              <span class="text-stone-300">${n.name}</span>
              <span class="ml-auto text-stone-500">${mkAgo(n.tick)}</span>
            </div>
            <div class="text-xs font-extrabold text-white leading-snug mt-1">${n.headline}</div>
            ${n.status === "done" ? "" : `<div class="text-[11px] text-stone-400 leading-snug mt-0.5">${n.body}</div>`}
            <div class="text-[10px] font-bold mt-1 ${n.status === "done" ? "text-stone-500" : "text-amber-300"}">${status}</div>
          </div>`;
      });
      return html + `</div>`;
    }

    function marketCardHTML(kind, a, i, m) {
      const h = a.hist, n = h.length;
      const prev = h[n - 2] !== undefined ? h[n - 2] : a.price;
      const diff = a.price - prev;
      const diffPct = prev ? (diff / prev) * 100 : 0;
      const winPct = h[0] ? ((a.price - h[0]) / h[0]) * 100 : 0;
      const trend = mkTone(a.price - h[0]);
      const hi = Math.max(...h), lo = Math.min(...h);
      const mins = Math.max(1, Math.round((n * MARKET_TICK_SECONDS) / 60));

      const live = m.news.find(nw => nw.kind === kind && nw.status !== "done" && (nw.code === a.code || nw.code === "ALL"));
      let liveChip = "";
      if (live) {
        const up = live.dir > 0;
        const txt = live.rumor ? `📣 루머 ${up ? "▲" : "▼"}?` : `📰 ${up ? "호재" : "악재"} ${live.delay > 0 ? "대기" : "반영 중"} ${up ? "▲" : "▼"}`;
        liveChip = `<span class="mk-chip ${up ? "mk-up-bg" : "mk-down-bg"} mk-pulse">${txt}</span>`;
      }

      let holding;
      if (a.owned > 0) {
        const value = a.owned * a.price;
        const pl = value - a.cost;
        const plPct = a.cost > 0 ? (pl / a.cost) * 100 : 0;
        holding = `
          <div class="mk-hold grid grid-cols-3 gap-1 text-center">
            <div><div class="mk-k">보유</div><div class="mk-v text-white">${mkQty(kind, a)}</div></div>
            <div><div class="mk-k">평균 단가</div><div class="mk-v text-stone-200">${mkWon(a.cost / a.owned)}</div></div>
            <div class="${mkTone(pl)}"><div class="mk-k">평가손익</div><div class="mk-v">${mkSigned(pl)}</div><div class="text-[10px] font-bold">${mkPct(plPct)}</div></div>
          </div>`;
      } else {
        holding = `<div class="mk-hold text-center text-[11px] text-stone-500">보유 수량 없음${a.realized ? ` · 누적 실현손익 <b class="${mkTone(a.realized)}">${mkSigned(a.realized)}</b>` : ""}</div>`;
      }

      const sellDim = a.owned > 0 ? "" : " opacity-40";
      let legacyButtons;
      if (kind === "stock") {
        legacyButtons = `
          <button onclick="tradeAsset('stock', ${i}, 1, 1)" class="mk-btn mk-buy">1주 매수</button>
          <button onclick="tradeAsset('stock', ${i}, 1, 10)" class="mk-btn mk-buy">10주 매수</button>
          <button onclick="tradeAsset('stock', ${i}, -1, 1)" class="mk-btn mk-sell${sellDim}">1주 매도</button>
          <button onclick="tradeAsset('stock', ${i}, -1, 'all')" class="mk-btn mk-sell${sellDim}">전량 매도</button>`;
      } else {
        legacyButtons = `
          <button onclick="tradeAsset('coin', ${i}, 1, 100000)" class="mk-btn mk-buy">10만원 매수</button>
          <button onclick="tradeAsset('coin', ${i}, 1, 500000)" class="mk-btn mk-buy">50만원 매수</button>
          <button onclick="tradeAsset('coin', ${i}, -1, 0.5)" class="mk-btn mk-sell${sellDim}">절반 매도</button>
          <button onclick="tradeAsset('coin', ${i}, -1, 1)" class="mk-btn mk-sell${sellDim}">전량 매도</button>`;
      }
      const ratioSellHalf = kind === "stock" ? `tradeAssetByHoldingRatio('stock', ${i}, 0.5)` : `tradeAssetByHoldingRatio('coin', ${i}, 0.5)`;

      const sub = kind === "stock"
        ? `<span class="text-emerald-400">월 배당 ${(a.div * 100).toFixed(1)}%</span>`
        : `<span class="text-purple-300">${a.code}</span>`;

      return `
        <div class="mk-panel space-y-2">
          <div class="flex justify-between items-start gap-2">
            <div class="min-w-0">
              <div class="text-xs font-extrabold text-white">${a.name} ${kind === "stock" ? `<span class="text-stone-500">${a.code}</span>` : ""}</div>
              <div class="text-[11px] flex items-center gap-1.5 flex-wrap">${sub}${liveChip}</div>
            </div>
            <div class="text-right shrink-0">
              <div class="text-base font-black ${trend} leading-tight">${mkWon(a.price)}</div>
              <div class="text-[11px] font-bold ${mkTone(diff)}">${mkArrow(diff)} ${Math.abs(diff).toLocaleString()} (${mkPct(diffPct)})</div>
            </div>
          </div>
          <div class="mk-chart">${marketChartSVG(kind, a, m)}</div>
          <div class="flex justify-between text-[10px] text-stone-400">
            <span>최근 ${mins}분 <b class="${mkTone(winPct)}">${mkPct(winPct)}</b></span>
            <span><b class="mk-up">고 ${hi.toLocaleString()}</b> · <b class="mk-down">저 ${lo.toLocaleString()}</b></span>
          </div>
          ${holding}
          <div class="mk-trade-group">
            <div class="mk-trade-label">보유 현금 비율로 매수</div>
            <div class="mk-ratio-grid">
              <button onclick="tradeAssetByCashRatio('${kind}', ${i}, 0.1)" class="mk-btn mk-buy">10%</button>
              <button onclick="tradeAssetByCashRatio('${kind}', ${i}, 0.25)" class="mk-btn mk-buy">25%</button>
              <button onclick="tradeAssetByCashRatio('${kind}', ${i}, 0.5)" class="mk-btn mk-buy">50% (1/2)</button>
              <button onclick="tradeAssetByCashRatio('${kind}', ${i}, 1)" class="mk-btn mk-buy">전액 (MAX)</button>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-1.5">${legacyButtons}</div>
          <div class="mk-trade-group">
            <div class="mk-trade-label">보유 자산 비율로 매도</div>
            <div class="grid grid-cols-2 gap-1.5">
              <button onclick="${ratioSellHalf}" class="mk-btn mk-sell${sellDim}">50% (1/2) 매도</button>
              <button onclick="tradeAssetByHoldingRatio('${kind}', ${i}, 1)" class="mk-btn mk-sell${sellDim}">전량 매도</button>
            </div>
          </div>
        </div>`;
    }

    window.tradeAssetByCashRatio = (kind, index, ratio) => {
      if (kind !== "stock" && kind !== "coin") return;
      ensureMarket(false);
      const asset = marketList(kind)[index];
      if (!asset || !Number.isFinite(Number(asset.price)) || Number(asset.price) <= 0) return;
      const cash = Math.max(0, Number(state.cash) || 0);
      const budget = Math.floor(cash * Math.min(1, Math.max(0, Number(ratio) || 0)));
      if (kind === "stock") {
        const shares = Math.floor(budget / asset.price);
        if (shares < 1) return showToast("보유 현금으로 매수 가능한 주식이 없습니다.", "amber");
        window.tradeAsset(kind, index, 1, shares);
        return;
      }
      if (budget < 1000) return showToast("코인 최소 매수 금액은 1,000원입니다.", "amber");
      window.tradeAsset(kind, index, 1, budget);
    };

    window.tradeAssetByHoldingRatio = (kind, index, ratio) => {
      if (kind !== "stock" && kind !== "coin") return;
      ensureMarket(false);
      const asset = marketList(kind)[index];
      if (!asset || Number(asset.owned) <= 0) return showToast("매도할 보유 자산이 없습니다.", "rose");
      const sellRatio = Math.min(1, Math.max(0, Number(ratio) || 0));
      const amount = sellRatio >= 0.999
        ? (kind === "stock" ? "all" : 1)
        : (kind === "stock" ? Math.max(1, Math.floor(Number(asset.owned) * sellRatio)) : sellRatio);
      window.tradeAsset(kind, index, -1, amount);
    };

    function renderMarketApp(kind, bodyEl) {
      const m = ensureMarket(false);
      const list = marketList(kind);
      const scroll = bodyEl.scrollTop;
      bodyEl.innerHTML = `<div class="tablet-market-layout"><section class="tablet-market-assets">${marketSummaryHTML(kind, list)}${list.map((a, i) => marketCardHTML(kind, a, i, m)).join("")}</section><aside class="tablet-market-news"><h3 class="px-1 text-xs font-black text-amber-200">📰 실시간 뉴스 · 루머</h3>${marketNewsHTML(kind, m)}</aside></div>`;
      bodyEl.scrollTop = scroll;
    }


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
          showToast("📢 v10.7.10 안정화 업데이트가 적용됩니다.", "amber");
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

      if (state.playerId && window.isCafeStateReady() && !window.isForcedVersionPause) {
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
      cafeRenderer.draw(now);
      if (typeof window.cleanupSnsComplaints === "function") window.cleanupSnsComplaints();
      requestAnimationFrame(mainLoop);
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


// 매장 경영 태블릿 · 자동 구독 · 직원 · 계절 결산 · 미션
let activeDevice = "phone";
let selectedOrderIngredient = null;
let fundsWarningTimer = null;

const STAFF_CATALOG = [
  { id: "branch_manager", name: "지점·상권 총괄 매니저", role: "직영 지점·상가 건물 16일 정산 수익 +25% · 지점·건물 매입비 -10% · 지점 인건비·물류비 절감 · 본점 청결·평판 하락 자동 방어", salary: 480000, icon: "🏢" },
  { id: "marketing", name: "SNS 마케팅 매니저", role: "유입 +8% · 댓글 대응 · 평판 감점 방어", salary: 220000, icon: "📸" },
  { id: "barista", name: "홀·바리스타 스태프", role: "주문·서빙 회전율 +30% · 홀 청결 관리 · 평판 방어", salary: 260000, icon: "☕" }
];

const GUIDE_QUESTS = [
  { title: "새 메뉴 하나를 해금하세요", ready: () => state.menus.filter(menu => menu.unlocked).length > 1 },
  { title: "POS에서 식자재를 주문하세요", ready: () => (state.ingredientOrdersMade || 0) > 0 },
  { title: "시그니처 레시피를 연구·출시하세요", ready: () => state.menus.some(menu => menu.isCustom) },
  { title: "가구를 추가로 구매해 매장에 배치하세요", ready: () => (state.ownedFurniture || []).some(id => id !== "table_wood_2" && id !== "rug_warm_amber") },
  { title: "직원을 고용하거나 자동 보충 구독을 설정하세요", ready: () => Object.values(state.employees || {}).some(Boolean) || Object.values(state.ingredientSubscriptions || {}).some(item => item && item.enabled) },
  { title: "태블릿에서 주식 또는 코인을 매수하세요", ready: () => [...(state.stocks || []), ...(state.coins || [])].some(asset => asset.owned > 0) }
];

// v10.5 계절 정산 항목 (신규 필드가 없는 구버전 세이브도 0으로 안전하게 채웁니다)
const V105_FINANCE_KEYS = ["sales", "deliverySales", "deliveryFees", "deliveryTips", "supplies", "costOfGoods", "payroll", "subscriptionFees", "rent", "rentalIncome", "dividends", "insurance", "branchRent", "branchLabor", "logistics", "wealthTax", "marketing", "cardFees", "vat", "incomeTax", "spoilage", "stockTaxes", "loanRepayment"];
let v105MigrationNoticePending = false;

function createEmptySeasonFinance() {
  const finance = {};
  V105_FINANCE_KEYS.forEach(key => { finance[key] = 0; });
  return finance;
}

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

// v10.5 신규 필드 기본값 + v10.4 이하 세이브 마이그레이션 (undefined여도 TypeError가 나지 않도록 방어)
function ensureV105State() {
  if (!state || typeof state !== "object") return;
  if (!state.employees || typeof state.employees !== "object") state.employees = {};
  if (!Array.isArray(state.branches)) state.branches = [];
  if (!Array.isArray(state.buildings)) state.buildings = [];
  if (!Array.isArray(state.messages)) state.messages = [];
  state.branchLevels = (state.branchLevels && typeof state.branchLevels === "object" && !Array.isArray(state.branchLevels)) ? state.branchLevels : {};
  state.branches.forEach(id => {
    const level = Number(state.branchLevels[id]);
    state.branchLevels[id] = Number.isInteger(level) && level >= 1 && level <= 3 ? level : 1;
  });
  state.propertyCosts = (state.propertyCosts && typeof state.propertyCosts === "object") ? state.propertyCosts : {};
  state.activeCampaigns = (state.activeCampaigns && typeof state.activeCampaigns === "object") ? state.activeCampaigns : {};
  state.branchConcepts = (state.branchConcepts && typeof state.branchConcepts === "object") ? state.branchConcepts : {};
  state.lastActiveAt = isFiniteNumber(state.lastActiveAt) && state.lastActiveAt > 0 ? state.lastActiveAt : Date.now();
  state.regionAdaptDays = Number.isFinite(Number(state.regionAdaptDays)) ? Math.max(0, Math.floor(Number(state.regionAdaptDays))) : 0;
  state.seenPatchVersion = typeof state.seenPatchVersion === "string" ? state.seenPatchVersion : "";

  // 설비 목록 보강 (하이엔드 주방 설비 등 신규 설비가 없으면 추가)
  if (!Array.isArray(state.upgrades)) state.upgrades = JSON.parse(JSON.stringify(UPGRADE_CATALOG));
  state.upgrades = state.upgrades.filter(upgrade => upgrade && typeof upgrade === "object");
  UPGRADE_CATALOG.forEach(def => {
    if (!state.upgrades.some(upgrade => upgrade.id === def.id)) state.upgrades.push(JSON.parse(JSON.stringify(def)));
  });
  state.upgrades.forEach(upgrade => {
    if (!isFiniteNumber(Number(upgrade.level))) upgrade.level = 0;
  });

  // 본점 보증금 기록: 기존 세이브는 v10.4 당시 보증금(legacyDeposit) 기준
  if (!isFiniteNumber(state.hqDepositPaid) || state.hqDepositPaid < 0) {
    const hq = METRO_LOCATIONS.find(l => l.id === state.hqLocationId);
    const ownsHq = state.buildings.includes(state.hqLocationId);
    state.hqDepositPaid = ownsHq || !hq ? 0 : (isFiniteNumber(hq.legacyDeposit) ? hq.legacyDeposit : hq.deposit);
  }

  // 직원 개편: 창고·발주 매니저(inventory) 삭제 → 지점·상권 총괄 매니저(branch_manager)로 자동 이전
  if (Object.prototype.hasOwnProperty.call(state.employees, "inventory")) {
    if (state.employees.inventory) {
      state.employees.branch_manager = true;
      state.messages.unshift({
        id: `msg_v105_staff_${Date.now()}`,
        category: "notice",
        unread: true,
        sender: "인사 개편 안내",
        time: `${state.day || 1}일차`,
        text: "창고·발주 매니저 직책이 폐지되어 '지점·상권 총괄 매니저'로 자동 전환되었습니다. 월급은 새 직책 기준으로 정산됩니다."
      });
    }
    delete state.employees.inventory;
  }

  if (state.gameVersion !== GAME_VERSION) {
    state.migratedFromVersion = state.gameVersion || "10.4";
    state.gameVersion = GAME_VERSION;
    v105MigrationNoticePending = true;
    state.messages.unshift({
      id: `msg_v105_notice_${Date.now()}`,
      category: "notice",
      unread: true,
      sender: "v10.7.10 안정화 업데이트 안내",
      time: `${state.day || 1}일차`,
      text: "로그인·저장, 식자재 배송·구독, 배달 정산, 건물 관리, 손님 동선 및 창밖 연출 안정화 수정이 적용되었습니다."
    });
  }
}
window.consumeV105MigrationNotice = () => {
  const pending = v105MigrationNoticePending;
  v105MigrationNoticePending = false;
  return pending;
};

function ensureExpansionState() {
  ensureV105State();
  if (!state.employees || typeof state.employees !== "object") state.employees = {};
  if (!Number.isFinite(Number(state.cleanliness))) state.cleanliness = 100;
  if (!state.branchConcepts || typeof state.branchConcepts !== "object") state.branchConcepts = {};
  if (!state.ingredientSubscriptions || typeof state.ingredientSubscriptions !== "object") state.ingredientSubscriptions = {};
  if (!Array.isArray(state.creatorReviewClaims)) state.creatorReviewClaims = [];
  if (!Array.isArray(state.seasonReports)) state.seasonReports = [];
  if (!state.seasonFinance || typeof state.seasonFinance !== "object") state.seasonFinance = createEmptySeasonFinance();
  V105_FINANCE_KEYS.forEach(key => {
    if (!Number.isFinite(Number(state.seasonFinance[key]))) state.seasonFinance[key] = 0;
  });
  if (typeof window.ensureV106State === "function") window.ensureV106State();
  if (typeof window.ensureV107State === "function") window.ensureV107State();
  if (typeof state.guideQuestStep !== "number") state.guideQuestStep = 0;
  if (!state.ingredientCaps || typeof state.ingredientCaps !== "object") state.ingredientCaps = {};
  if (Array.isArray(state.upgrades) && state.upgrades.some(upgrade => upgrade.id === "storage")) {
    state.upgrades = state.upgrades.filter(upgrade => upgrade.id !== "storage");
  }
}

function recordSeasonFinance(key, amount) {
  ensureExpansionState();
  if (Object.prototype.hasOwnProperty.call(state.seasonFinance, key)) {
    state.seasonFinance[key] += Number(amount) || 0;
  }
}
window.recordSeasonFinance = recordSeasonFinance;

function showFundsWarning(message) {
  const banner = document.getElementById("fundsWarningBanner");
  const text = document.getElementById("fundsWarningText");
  if (!banner || !text) return;
  text.textContent = `⚠️ ${message || "자금이 부족합니다."}`;
  banner.classList.remove("hidden");
  if (fundsWarningTimer) clearTimeout(fundsWarningTimer);
  fundsWarningTimer = setTimeout(() => banner.classList.add("hidden"), 4500);
}
window.showFundsWarning = showFundsWarning;
window.hideFundsWarning = () => {
  const banner = document.getElementById("fundsWarningBanner");
  if (banner) banner.classList.add("hidden");
  if (fundsWarningTimer) clearTimeout(fundsWarningTimer);
};

function renderPosOrderPanel() {
  economy.ensureIngredientState();
  const suggested = selectedOrderIngredient || (state.menus.find(menu => menu.unlocked && menu.ingredients && menu.ingredients.some(id => (state.ingredientStock[id] || 0) <= 1)) || {}).ingredients?.find(id => (state.ingredientStock[id] || 0) <= 1);
  const selected = suggested || INGREDIENT_CATALOG[0].id;
  const info = getIngredientById(selected);
  const cart = state.ingredientCart || [];
  const totalPacks = cart.reduce((sum, item) => sum + item.qty, 0);
  const totalCost = cart.reduce((sum, item) => sum + economy.getIngredientPrice(item.id) * item.qty, 0);
  return `
    <aside class="pos-order-column">
      <div class="rounded-2xl border border-emerald-500/40 bg-stone-950 p-3">
        <div class="mb-2 flex items-center justify-between">
          <div><div class="text-sm font-black text-emerald-300">📦 식자재 발주</div><div class="text-[10px] text-stone-400">메뉴 재고 부족 배지를 누르면 재료가 선택됩니다.</div></div>
          <span class="rounded-full bg-stone-900 px-2 py-1 text-[10px] text-stone-300">개별 상한 80${info ? info.unitLabel || "잔" : "잔"}</span>
        </div>
        <div class="mb-2 rounded-xl border border-amber-500/30 bg-amber-950/30 p-2 text-xs font-bold text-amber-100">${info ? `${info.icon} ${info.name}` : "재료 선택"} <span class="text-stone-400">보유 <span data-pos-stock="${selected}" data-pos-unit="${info ? info.unitLabel || "잔" : "잔"}">${Number((Number(state.ingredientStock[selected]) || 0).toFixed(1))}${info ? info.unitLabel || "잔" : "잔"}</span></span></div>
        <button onclick="addPosOrderToCart('${selected}', event)" class="mb-3 w-full rounded-xl bg-emerald-600 py-2 text-xs font-black text-white hover:bg-emerald-500 active:scale-95 transition">+ 선택 재료 1팩 담기 (${info ? economy.getIngredientPrice(selected).toLocaleString() : 0}원)</button>
        <div class="max-h-64 space-y-1 overflow-y-auto">
          ${INGREDIENT_CATALOG.map(ingredient => {
            const missing = (state.ingredientStock[ingredient.id] || 0) <= 1;
            return `<button onclick="selectOrderIngredient('${ingredient.id}')" class="flex w-full items-center justify-between rounded-lg border px-2 py-1.5 text-left text-[10px] ${selected === ingredient.id ? "border-emerald-400 bg-emerald-950/50" : missing ? "border-rose-900/70 bg-rose-950/20" : "border-stone-800 bg-stone-900"}"><span>${ingredient.icon} ${ingredient.name}</span><span class="${missing ? "text-rose-300" : "text-stone-400"}" data-pos-stock="${ingredient.id}" data-pos-unit="${ingredient.unitLabel || "잔"}">${Number((Number(state.ingredientStock[ingredient.id]) || 0).toFixed(1))}${ingredient.unitLabel || "잔"}</span></button>`;
          }).join("")}
        </div>
        <div id="posCartTargetBox" class="mt-3 rounded-xl border border-emerald-500/30 bg-stone-900/80 p-2.5 transition">
          <div class="mb-2 flex justify-between text-[11px]"><span class="text-stone-300 font-bold">🛒 장바구니 ${totalPacks}팩</span><b class="text-emerald-300">${totalCost.toLocaleString()}원 + 배송비</b></div>
          <button onclick="checkoutPosOrder()" class="w-full rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 py-2.5 text-xs font-black text-stone-950">🚚 발주 결제하기</button>
        </div>
      </div>
    </aside>`;
}

window.setMobilePosView = (view) => {
  const modal = document.getElementById("posModal");
  const menuBtn = document.getElementById("mobilePosMenuViewBtn");
  const orderBtn = document.getElementById("mobilePosOrderViewBtn");
  const isOrder = view === "order";
  if (modal) modal.classList.toggle("mobile-pos-order", isOrder);
  if (menuBtn) {
    menuBtn.className = !isOrder
      ? "py-2 rounded-xl bg-emerald-600 text-white shadow"
      : "py-2 rounded-xl bg-stone-800 text-stone-300";
  }
  if (orderBtn) {
    orderBtn.className = isOrder
      ? "py-2 rounded-xl bg-emerald-600 text-white shadow"
      : "py-2 rounded-xl bg-stone-800 text-stone-300";
  }
};

window.selectOrderIngredient = (id) => {
  selectedOrderIngredient = id;
  renderPosModal();
  if (window.innerWidth <= 760 && typeof window.setMobilePosView === "function") {
    window.setMobilePosView("order");
  }
};
window.flyToCartMotion = (evt, targetSelector, icon = "🛒", badgeText = "+1") => {
  const sourceEl = evt && (evt.currentTarget || evt.target);
  const targetEl = typeof targetSelector === "string"
    ? document.querySelector(targetSelector)
    : targetSelector;
  if (!targetEl) return;

  const tRect = targetEl.getBoundingClientRect();
  if (tRect.width === 0 && tRect.height === 0) return;

  const sRect = sourceEl && sourceEl.getBoundingClientRect
    ? sourceEl.getBoundingClientRect()
    : { left: window.innerWidth * 0.4, top: window.innerHeight * 0.5, width: 20, height: 20 };

  const startX = sRect.left + sRect.width * 0.5;
  const startY = sRect.top + sRect.height * 0.5;
  const endX = tRect.left + tRect.width * 0.5;
  const endY = tRect.top + tRect.height * 0.5;

  const token = document.createElement("div");
  token.className = "fly-cart-token";
  token.innerHTML = `<span>${icon}</span><span>${badgeText}</span>`;
  token.style.left = `${startX}px`;
  token.style.top = `${startY}px`;
  document.body.appendChild(token);

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      token.style.left = `${endX}px`;
      token.style.top = `${endY}px`;
      token.style.transform = "translate(-50%, -50%) scale(0.55)";
      token.style.opacity = "0.25";
    });
  });

  setTimeout(() => {
    token.remove();
    const freshTarget = typeof targetSelector === "string"
      ? document.querySelector(targetSelector)
      : targetEl;
    if (freshTarget) {
      freshTarget.classList.remove("cart-target-bounce");
      void freshTarget.offsetWidth;
      freshTarget.classList.add("cart-target-bounce");
    }
  }, 560);
};

window.addPosOrderToCart = (id, evt) => {
  selectedOrderIngredient = id;
  const info = typeof getIngredientById === "function" ? getIngredientById(id) : null;
  economy.addToIngredientCart(id, 1);
  renderPosModal();
  const targetSel = window.innerWidth <= 760 ? "#mobilePosOrderViewBtn" : "#posCartTargetBox";
  if (typeof window.flyToCartMotion === "function") {
    window.flyToCartMotion(evt, targetSel, info ? info.icon : "📦", "+1팩");
  }
};
window.checkoutPosOrder = () => {
  economy.checkoutIngredientCart();
  renderPosModal();
};

function renderIngredientSubscriptions() {
  ensureExpansionState();
  const activeCount = Object.values(state.ingredientSubscriptions).filter(sub => sub && sub.enabled).length;
  const feePerItem = economy.getSubscriptionFeePerItem(activeCount);
  const nextTierCount = activeCount < 3 ? 3 : (Math.floor(activeCount / 3) + 1) * 3;
  const nextTierFee = economy.getSubscriptionFeePerItem(nextTierCount);
  const seasonFee = feePerItem * activeCount;
  return `
    <section class="rounded-2xl border border-violet-500/30 bg-violet-950/20 p-2.5">
      <div class="mb-2 rounded-xl border border-violet-400/40 bg-stone-950/80 p-2">
        <div class="flex flex-wrap items-center justify-between gap-1">
          <span class="text-[12px] font-black text-violet-100">📦 현재 활성 구독 <b class="text-amber-300">${activeCount}종</b></span>
          <span class="text-[11px] font-bold text-violet-200">적용 구간 구독료 <b class="text-amber-300">${feePerItem.toLocaleString()}원/종</b> · 이번 정산 예상 <b class="text-amber-300">${seasonFee.toLocaleString()}원</b></span>
        </div>
        <div class="mt-1 text-[10px] text-stone-400">3개 품목 단위로 요금이 2배씩 오릅니다 (1~2종 0원 · 3~5종 2,000원 · 6~8종 4,000원 · 9~11종 8,000원…). 다음 구간(${nextTierCount}종~): ${nextTierFee.toLocaleString()}원/종</div>
      </div>
      <div class="mb-2 flex items-center justify-between">
        <div><div class="text-[11px] font-black text-violet-200">🔁 식자재 자동 보충 구독 (한도 없음)</div><div class="text-[10px] text-stone-400">재고 15단위 이하 선제 주문 · 정기 계약 단가 -10% · 배달비 0원 · 16일 정산 구독료</div></div>
        <button type="button" onclick="toggleAllIngredientSubscriptions()" class="shrink-0 rounded-lg bg-violet-700 px-2 py-1.5 text-[10px] font-black text-white">전체 구독 ON</button>
      </div>
      <div class="grid grid-cols-1 gap-1 sm:grid-cols-2">
        ${INGREDIENT_CATALOG.map(ingredient => {
          const sub = state.ingredientSubscriptions[ingredient.id] || { enabled: false, threshold: 15, target: 32 };
          const unitLabel = ingredient.unitLabel || "잔";
          return `<div class="flex items-center justify-between gap-2 rounded-xl border border-stone-800 bg-stone-950/80 px-2 py-1.5 text-[10px]"><span class="min-w-0 truncate">${ingredient.icon} ${ingredient.name} <b class="text-stone-400">${Number((Number(state.ingredientStock[ingredient.id]) || 0).toFixed(1))}${unitLabel}</b></span><span class="flex shrink-0 items-center gap-1"><button onclick="adjustIngredientSubscription('${ingredient.id}','threshold',-4)" class="rounded bg-stone-800 px-1.5">−</button><span class="text-stone-300">≤${sub.threshold}${unitLabel}</span><button onclick="adjustIngredientSubscription('${ingredient.id}','threshold',4)" class="rounded bg-stone-800 px-1.5">+</button><button onclick="toggleIngredientSubscription('${ingredient.id}')" class="rounded-lg px-2 py-1 font-black ${sub.enabled ? "bg-emerald-600 text-white" : "bg-stone-800 text-stone-400"}">${sub.enabled ? "ON" : "OFF"}</button></span></div>`;
        }).join("")}
      </div>
    </section>`;
}

window.toggleIngredientSubscription = (id) => {
  ensureExpansionState();
  const sub = state.ingredientSubscriptions[id] || { threshold: 15, target: 32, enabled: false };
  const beforeCount = Object.values(state.ingredientSubscriptions).filter(item => item && item.enabled).length;
  sub.enabled = !sub.enabled;
  state.ingredientSubscriptions[id] = sub;
  const afterCount = beforeCount + (sub.enabled ? 1 : -1);
  const beforeFee = economy.getSubscriptionFeePerItem(beforeCount);
  const afterFee = economy.getSubscriptionFeePerItem(afterCount);
  if (afterFee > beforeFee) {
    showToast(`📦 구독 ${afterCount}종: 구간 요금이 품목당 ${afterFee.toLocaleString()}원으로 올랐습니다.`, "amber");
  }
  updateHUD();
  renderPhoneApp();
  saveCloudProgress(false);
};
window.adjustIngredientSubscription = (id, field, delta) => {
  ensureExpansionState();
  const sub = state.ingredientSubscriptions[id] || { threshold: 15, target: 32, enabled: false };
  sub[field] = Math.max(4, Math.min(72, (Number(sub[field]) || 0) + delta));
  if (sub.target <= sub.threshold) sub.target = Math.min(80, sub.threshold + 8);
  state.ingredientSubscriptions[id] = sub;
  renderPhoneApp();
};
window.toggleAllIngredientSubscriptions = () => {
  ensureExpansionState();
  INGREDIENT_CATALOG.forEach(ingredient => {
    const sub = state.ingredientSubscriptions[ingredient.id] || { threshold: 15, target: 32, enabled: false };
    sub.enabled = true;
    state.ingredientSubscriptions[ingredient.id] = sub;
  });
  showToast(`🔁 전체 식자재 ${INGREDIENT_CATALOG.length}종 구독을 활성화했습니다.`, "emerald");
  updateHUD();
  renderPhoneApp();
  saveCloudProgress(false);
};

function tickAutoSubscriptions() {
  ensureExpansionState();
  economy.ensureIngredientState();
  INGREDIENT_CATALOG.forEach(ingredient => {
    const sub = state.ingredientSubscriptions[ingredient.id];
    if (!sub || !sub.enabled) return;
    const stock = Number(state.ingredientStock[ingredient.id]) || 0;
    if (stock > sub.threshold) return;
    const incoming = (state.pendingDeliveries || []).some(delivery =>
      delivery && Array.isArray(delivery.items) && delivery.items.some(item => item && item.id === ingredient.id)
    );
    if (incoming) return;
    const cap = economy.getIngredientCapacity(ingredient.id);
    const current = economy.getCommittedIngredientUnits(ingredient.id);
    const desired = Math.min(cap, Math.max(current, sub.target));
    const packs = Math.ceil((desired - current) / ingredient.packUnits);
    if (packs <= 0) return;
    // v10.5: 정기 계약 단가 -10% + 배달비 0원
    const startupDiscount = typeof window.isStartupSupportActive === "function" && window.isStartupSupportActive() ? 0.70 : 1;
    const subtotal = Math.round(economy.getIngredientPrice(ingredient.id) * packs * 0.9 * startupDiscount);
    const deliveryFee = 0;
    const totalCost = subtotal + deliveryFee;
    if (state.cash < totalCost) {
      showFundsWarning(`자동 구독 발주 실패: ${ingredient.name} 주문에 ${totalCost.toLocaleString()}원이 필요합니다.`);
      return;
    }
    state.cash -= totalCost;
    recordSeasonFinance("supplies", -totalCost);
    state.pendingDeliveries.push({
      orderNo: `SUB-${String(Math.floor(Math.random() * 9000) + 1000)}`,
      items: [{ id: ingredient.id, name: ingredient.name, icon: ingredient.icon, qty: packs, units: ingredient.packUnits * packs }],
      totalCost,
      remainingSec: 8,
      totalSec: 8,
      subscription: true
    });
    showToast(`🔁 자동 구독 주문: ${ingredient.name} ${packs}팩`, "sky");
  });
}
window.tickAutoSubscriptions = tickAutoSubscriptions;

function toggleStaff(id) {
  ensureExpansionState();
  const staff = STAFF_CATALOG.find(item => item.id === id);
  if (!staff) return;
  if (state.employees[id]) {
    state.employees[id] = false;
    showToast(`${staff.name} 계약을 종료했습니다. 다음 영업일부터 일당이 중단됩니다.`, "sky");
  } else {
    if (state.cash < 50000) {
      showFundsWarning(`직원 고용 선급금 50,000원이 부족합니다.`);
      return;
    }
    state.cash -= 50000;
    recordSeasonFinance("supplies", -50000);
    state.employees[id] = true;
    showToast(`${staff.name} 고용 완료 · 월급 ${staff.salary.toLocaleString()}원`, "emerald");
  }
  updateHUD();
  renderPhoneApp();
  saveCloudProgress(false);
}
window.toggleStaff = toggleStaff;

function renderStaffApp() {
  ensureExpansionState();
  const hired = STAFF_CATALOG.filter(staff => state.employees[staff.id]).length;
  const cleanliness = Math.max(0, Math.min(100, Number(state.cleanliness) || 0));
  return `<div class="grid gap-3 md:grid-cols-2">
    <section class="rounded-2xl border border-violet-500/40 bg-stone-900 p-4 md:col-span-2"><div class="flex items-center justify-between"><div><h3 class="font-black text-violet-200">👥 매장 직원 관리</h3><p class="mt-1 text-[11px] text-stone-400">직원 급여는 영업 마감마다 월급의 1/16씩 차감됩니다. 직원이 홀 청결과 평판을 자동 방어합니다.</p></div><b class="text-xs text-violet-300">${hired}/5명 고용</b></div><div class="mt-3"><div class="mb-1 flex justify-between text-[10px]"><span class="text-stone-400">매장 청결도</span><b class="${cleanliness < 25 ? "text-rose-300" : "text-emerald-300"}">${Math.round(cleanliness)}%</b></div><div class="h-2 overflow-hidden rounded-full bg-stone-950"><div class="h-full ${cleanliness < 25 ? "bg-rose-500" : "bg-emerald-500"}" style="width:${cleanliness}%"></div></div></div></section>
    ${STAFF_CATALOG.map(staff => `<article class="rounded-2xl border ${state.employees[staff.id] ? "border-emerald-500/50" : "border-stone-800"} bg-stone-900 p-4"><div class="mb-3 flex items-start justify-between gap-2"><div><div class="font-black text-white">${staff.icon} ${staff.name}</div><div class="mt-1 text-[11px] text-stone-400">${staff.role}</div>${staff.salesGuide ? `<div class="mt-1 text-[10px] font-bold text-amber-200">${staff.salesGuide}</div>` : ""}</div><span class="rounded-full ${state.employees[staff.id] ? "bg-emerald-950 text-emerald-300" : "bg-stone-800 text-stone-400"} px-2 py-1 text-[10px] font-bold">${state.employees[staff.id] ? "근무 중" : "미고용"}</span></div><div class="mb-3 text-xs text-stone-300">월급 ${staff.salary.toLocaleString()}원 · 일당 <b class="text-amber-200">${Math.round(staff.salary / 16).toLocaleString()}원</b></div><button onclick="toggleStaff('${staff.id}')" class="w-full rounded-xl ${state.employees[staff.id] ? "bg-stone-800 text-stone-200" : "bg-violet-600 text-white"} py-2 text-xs font-black">${state.employees[staff.id] ? "계약 종료" : "고용하기 (선급금 50,000원)"}</button></article>`).join("")}
  </div>`;
}

function settleSeasonFinance() {
  ensureExpansionState();
  const employeeCost = STAFF_CATALOG.reduce((sum, staff) => sum + (state.employees[staff.id] ? staff.salary : 0), 0);
  const subscriptionCount = Object.values(state.ingredientSubscriptions).filter(sub => sub && sub.enabled).length;
  const subscriptionFee = subscriptionCount * economy.getSubscriptionFeePerItem(subscriptionCount);
  const insuranceFee = 25000;
  state.cash -= subscriptionFee + insuranceFee;
  recordSeasonFinance("subscriptionFees", -subscriptionFee);
  recordSeasonFinance("insurance", -insuranceFee);
  if (window.isOfflineSettlement && state.cash < 0) {
    state.cash = 0;
    window.offlineCashProtectionTriggered = true;
  }
  const loanBalance = Math.max(0, Number(state.emergencyLoanBalance) || 0);
  const remainingInstallments = Math.max(0, Math.floor(Number(state.emergencyLoanInstallmentsRemaining) || 0));
  if (loanBalance > 0 && remainingInstallments > 0) {
    const installment = Math.min(loanBalance, Math.ceil(loanBalance / remainingInstallments));
    if (state.cash >= installment) {
      state.cash -= installment;
      state.emergencyLoanBalance = loanBalance - installment;
      state.emergencyLoanInstallmentsRemaining = remainingInstallments - 1;
      recordSeasonFinance("loanRepayment", -installment);
    }
  }
  if (!window.offlineCashProtectionTriggered && typeof window.applyRealismSeasonTaxes === "function") window.applyRealismSeasonTaxes();
  const oldSeason = SEASONS[(state.seasonIdx + 3) % 4];
  const report = {
    season: oldSeason.name,
    day: state.day,
    rentSupportDiscount: Math.max(0, Number(state.lastRentSupportDiscount) || 0),
    ...state.seasonFinance,
    net: Object.values(state.seasonFinance).reduce((sum, value) => sum + (Number(value) || 0), 0)
  };
  state.seasonReports.unshift(report);
  state.seasonReports = state.seasonReports.slice(0, 8);
  state.seasonFinance = createEmptySeasonFinance();
  const target = document.getElementById("seasonLedgerContent");
  if (target && !window.isOfflineSettlement) {
    const rows = [
      ["매장 매출", report.sales], ["배달 매출", report.deliverySales], ["배달 플랫폼 수수료", report.deliveryFees], ["번개 포장 팁", report.deliveryTips], ["식자재 원가 (매출 30%)", report.costOfGoods], ["식자재 구입", report.supplies], ["긴급 대출 상환", report.loanRepayment],
      ["직원 월급", report.payroll], ["자동 구독료", report.subscriptionFees],
      ["본점 월세", report.rent], ["부동산 임대수익", report.rentalIncome],
      ["지점 월세", report.branchRent], ["지점 운영 인건비", report.branchLabor], ["본사 물류비", report.logistics],
      ["총자산 누진세", report.wealthTax], ["마케팅 캠페인", report.marketing],
      ["주식 배당금", report.dividends], ["보험료", report.insurance],
      ["카드 수수료", report.cardFees], ["부가세", report.vat], ["누진 소득세", report.incomeTax],
      ["식자재 폐기 손실", report.spoilage], ["주식 매도 수수료·양도세", report.stockTaxes]
    ].map(([label, amount]) => [label, Number(amount) || 0]);
    target.innerHTML = `<div class="mb-2 rounded-xl bg-stone-900 px-3 py-2 text-xs text-stone-300">${report.season} 운영 · ${Math.max(1, report.day - 16)}~${report.day}일차 · 급여 ${employeeCost.toLocaleString()}원 · 구독료 ${subscriptionFee.toLocaleString()}원${report.rentSupportDiscount ? `<div class="mt-1 text-emerald-300">🌱 소상공인 창업 지원: 본점 월세 ${report.rentSupportDiscount.toLocaleString()}원 감면</div>` : ""}</div>${rows.map(([label, amount]) => `<div class="flex justify-between rounded-lg border-b border-stone-800 px-2 py-1.5 text-xs"><span class="text-stone-300">${label}</span><b class="${amount < 0 ? "text-sky-300" : "text-amber-200"}">${Number(amount).toLocaleString()}원</b></div>`).join("")}<div class="mt-2 flex justify-between rounded-xl bg-amber-950/50 px-3 py-2 text-sm"><b>순 정산</b><b class="${report.net < 0 ? "text-rose-300" : "text-emerald-300"}">${report.net.toLocaleString()}원</b></div>`;
    document.getElementById("seasonLedgerModal").classList.remove("hidden");
  }
  state.lastRentSupportDiscount = 0;
  if (state.cash < 0) showFundsWarning("계절 정산으로 자금이 부족해졌습니다. 지출과 자동 구독을 점검하세요.");
  updateHUD();
  if (!window.isOfflineSettlement) saveCloudProgress(false);
}
window.settleSeasonFinance = settleSeasonFinance;

function renderSeasonReports() {
  ensureExpansionState();
  if (!state.seasonReports.length) return `<div class="rounded-2xl border border-stone-800 bg-stone-900 p-5 text-center text-sm text-stone-400">첫 계절 전환(16일차) 후 월간·계절 운영 정산서가 여기에 쌓입니다.</div>`;
  return `<div class="space-y-3">${state.seasonReports.map(report => `  <article class="rounded-2xl border border-stone-800 bg-stone-900 p-4"><div class="mb-2 flex justify-between"><b class="text-amber-200">${report.season} 운영 정산</b><span class="text-[10px] text-stone-500">${report.day}일차</span></div><div class="grid grid-cols-2 gap-2 text-xs">${[["매출", report.sales], ["배달 매출", report.deliverySales], ["배달 플랫폼 수수료", report.deliveryFees], ["번개 포장 팁", report.deliveryTips], ["식자재 원가", report.costOfGoods], ["식자재·기타", report.supplies], ["긴급 대출 상환", report.loanRepayment], ["직원 급여", report.payroll], ["구독료", report.subscriptionFees], ["본점 월세", report.rent], ...(Number(report.rentSupportDiscount) > 0 ? [["월세 감면(참고)", report.rentSupportDiscount]] : []), ["임대수익", report.rentalIncome], ["지점 월세", report.branchRent], ["지점 인건비", report.branchLabor], ["본사 물류비", report.logistics], ["자산세", report.wealthTax], ["마케팅", report.marketing], ["배당", report.dividends], ["보험료", report.insurance], ["카드 수수료", report.cardFees], ["부가세", report.vat], ["누진 소득세", report.incomeTax], ["폐기 손실", report.spoilage], ["주식 매도세", report.stockTaxes]].map(([label, amount]) => `<div class="rounded-lg bg-stone-950 px-2 py-1.5"><span class="text-stone-500">${label}</span><b class="float-right text-stone-200">${(Number(amount) || 0).toLocaleString()}원</b></div>`).join("")}</div><div class="mt-2 flex justify-between border-t border-stone-800 pt-2 text-sm font-black"><span>순 정산</span><span class="${report.net < 0 ? "text-rose-300" : "text-emerald-300"}">${report.net.toLocaleString()}원</span></div></article>`).join("")}</div>`;
}

function renderCreatorReviewPanel() {
  ensureExpansionState();
  const reviews = [
    { id: "local_blogger", icon: "✍️", name: "수도권 카페 크리에이터", minRep: 25, reward: 80000, rep: 2, test: () => state.menus.some(menu => menu.isCustom && menu.unlocked), criterion: "시그니처 메뉴 1종 출시" },
    { id: "season_critic", icon: "🍽️", name: "제철 미식 평가단", minRep: 55, reward: 160000, rep: 4, test: () => state.menus.some(menu => menu.unlocked && getSeasonalReviewBonus(menu)), criterion: `${SEASONS[state.seasonIdx].name} 제철 재료 메뉴 판매` },
    { id: "interior_creator", icon: "🏠", name: "인테리어 전문 리뷰어", minRep: 100, reward: 280000, rep: 6, test: () => Object.values(state.placedFurniture || {}).filter(Boolean).length >= 5, criterion: "가구·인테리어 5곳 이상 배치" }
  ];
  return `<div class="mb-3 rounded-2xl border border-amber-500/30 bg-amber-950/20 p-3 text-xs text-stone-300">단골 수집은 종료되었습니다. 평판 조건을 달성하면 크리에이터·미식 평가단이 방문해 신메뉴와 인테리어를 심사합니다.</div><div class="grid gap-2 md:grid-cols-2">${reviews.map(review => {
    const unlocked = state.reputation >= review.minRep;
    const done = state.creatorReviewClaims.includes(review.id);
    const ready = unlocked && review.test();
    return `<article class="rounded-2xl border ${done ? "border-emerald-500/40" : "border-stone-800"} bg-stone-950 p-3"><div class="flex justify-between gap-2"><b>${review.icon} ${review.name}</b><span class="text-[10px] text-amber-300">평판 ★${review.minRep}</span></div><div class="my-2 text-[11px] text-stone-400">${review.criterion}</div><div class="mb-2 text-[10px] text-stone-500">보상 ${review.reward.toLocaleString()}원 · 평판 +${review.rep}</div><button onclick="claimCreatorReview('${review.id}')" ${!ready || done ? "disabled" : ""} class="w-full rounded-xl py-2 text-xs font-black ${done ? "bg-emerald-950 text-emerald-300" : ready ? "bg-amber-500 text-stone-950" : "bg-stone-800 text-stone-500"}">${done ? "심사 완료" : !unlocked ? "평판 조건 미달" : ready ? "심사 보상 받기" : "평가 조건을 먼저 달성하세요"}</button></article>`;
  }).join("")}</div>`;
}

function getSeasonalReviewBonus(menu) {
  const seasonal = {
    0: ["strawberry_base", "lemon_syrup"], 1: ["mango_puree", "lemon_syrup", "sparkling_water"],
    2: ["cinnamon_powder", "red_bean", "caramel_sauce"], 3: ["choco_sauce", "whipping_cream", "pistachio_paste"]
  };
  return (menu.ingredients || []).some(id => (seasonal[state.seasonIdx] || []).includes(id));
}
window.claimCreatorReview = (id) => {
  const review = {
    local_blogger: { minRep: 25, reward: 80000, rep: 2, test: () => state.menus.some(menu => menu.isCustom && menu.unlocked) },
    season_critic: { minRep: 55, reward: 160000, rep: 4, test: () => state.menus.some(menu => menu.unlocked && getSeasonalReviewBonus(menu)) },
    interior_creator: { minRep: 100, reward: 280000, rep: 6, test: () => Object.values(state.placedFurniture || {}).filter(Boolean).length >= 5 }
  }[id];
  if (!review || state.creatorReviewClaims.includes(id) || state.reputation < review.minRep || !review.test()) return;
  state.creatorReviewClaims.push(id);
  state.cash += review.reward;
  addReputation(review.rep);
  showToast(`⭐ 미식 평가단 심사 완료 · ${review.reward.toLocaleString()}원 보상`, "amber");
  updateHUD();
  renderPosModal();
  saveCloudProgress(false);
};

function renderGuideQuestBanner() {
  ensureExpansionState();
  const banner = document.getElementById("guideQuestBanner");
  const step = Math.min(state.guideQuestStep, GUIDE_QUESTS.length);
  if (!banner) return;
  if (step >= GUIDE_QUESTS.length) {
    banner.textContent = "✅ 핵심 경영 가이드 완료 · 태블릿에서 직원·투자·정산을 관리하세요.";
    banner.classList.remove("hidden");
    banner.disabled = true;
    return;
  }
  const quest = GUIDE_QUESTS[step];
  const ready = quest.ready();
  banner.textContent = `${ready ? "🎁 보상 받기" : `가이드 ${step + 1}/${GUIDE_QUESTS.length}`} · ${quest.title}${ready ? "  (+75,000원)" : ""}`;
  banner.classList.remove("hidden");
  banner.disabled = !ready;
  banner.classList.toggle("opacity-60", !ready);
}
window.renderGuideQuestBanner = renderGuideQuestBanner;
window.claimGuideQuest = () => {
  ensureExpansionState();
  const quest = GUIDE_QUESTS[state.guideQuestStep];
  if (!quest || !quest.ready()) return;
  state.cash += 75000;
  state.guideQuestStep += 1;
  showToast("🎁 가이드 미션 완료 · 정착 지원금 75,000원 지급", "emerald");
  updateHUD();
  saveCloudProgress(false);
};

function runEmployeeAutomation() {
  ensureExpansionState();
  if (state.employees.marketing && secondCounter % 75 === 0) {
    state.snsFollowers = (state.snsFollowers || 128) + 8;
    const recentPost = state.snsPosts && state.snsPosts[0];
    if (recentPost) {
      recentPost.comments = recentPost.comments || [];
      recentPost.comments.push(`👑 ${state.cafeName}: 방문해 주셔서 감사합니다! 다음엔 제철 시그니처도 꼭 맛보세요 ☕`);
      recentPost.comments = recentPost.comments.slice(-4);
    }
    addReputation(0.12);
    showToast("📸 마케팅 매니저가 카페그램 댓글에 답하고 팔로워를 모았습니다.", "sky");
  }
}


const BRANCH_CONCEPTS = [
  {
    id: "standard",
    icon: "☕",
    name: "기본 밸런스형",
    desc: "상권 특성에 무난하게 대응하는 표준 직영점 운영",
    matchRegions: [],
    matchKeywords: []
  },
  {
    id: "takeout",
    icon: "🥤",
    name: "테이크아웃 회전형",
    desc: "역세권·오피스·대학가 상권에서 회전율을 극대화 (적합 시 수익 +25%)",
    matchKeywords: ["강남", "여의도", "을지로", "신촌", "건대", "부평", "구월", "수원", "분당", "판교", "안양", "부천"]
  },
  {
    id: "premium_study",
    icon: "🛋️",
    name: "카공·프리미엄 라운지형",
    desc: "신도시·한강뷰·감성 상권에서 높은 객단가와 체류 만족 확보 (적합 시 수익 +28%)",
    matchKeywords: ["송도", "청라", "영종", "홍대", "성수", "압구정", "잠실", "이태원", "삼청", "마곡", "목동", "일산", "광교", "동탄", "하남", "김포"]
  },
  {
    id: "dessert_specialty",
    icon: "🍰",
    name: "디저트·시그니처 특화형",
    desc: "관광·전통·나들이 핫플레이스에서 시그니처 디저트 세트 매출 극대화 (적합 시 수익 +30%)",
    matchKeywords: ["익선", "강화", "헤이리", "파주", "양평", "가평", "남양주", "의정부", "용인", "화성", "시흥", "오이도"]
  }
];

function getBranchConceptMultiplier(locId) {
  ensureExpansionState();
  const conceptId = state.branchConcepts[locId] || "standard";
  if (conceptId === "standard") return 1.0;
  const concept = BRANCH_CONCEPTS.find(c => c.id === conceptId);
  const loc = METRO_LOCATIONS.find(l => l.id === locId);
  if (!concept || !loc) return 1.0;
  const label = `${loc.region} ${loc.name}`;
  const isMatched = (concept.matchKeywords || []).some(kw => label.includes(kw));
  if (isMatched) {
    return conceptId === "dessert_specialty" ? 1.30 : conceptId === "premium_study" ? 1.28 : 1.25;
  }
  return 0.95;
}
window.getBranchConceptMultiplier = getBranchConceptMultiplier;

window.setBranchConcept = (locId, conceptId) => {
  ensureExpansionState();
  if (!state.branches.includes(locId)) return;
  state.branchConcepts[locId] = conceptId;
  const loc = METRO_LOCATIONS.find(l => l.id === locId);
  const concept = BRANCH_CONCEPTS.find(c => c.id === conceptId);
  const mult = getBranchConceptMultiplier(locId);
  if (loc && concept) {
    const bonusPct = Math.round((mult - 1) * 100);
    showToast(
      `🏪 ${loc.name} 지점 컨셉을 '${concept.name}'(으)로 설정했습니다. (수익 보정 ${bonusPct >= 0 ? "+" : ""}${bonusPct}%)`,
      bonusPct > 0 ? "emerald" : "sky"
    );
  }
  renderPhoneApp();
  saveCloudProgress(false);
};

function renderBranchConceptApp() {
  ensureExpansionState();
  if (!state.branches || state.branches.length === 0) {
    return `
      <div class="rounded-2xl border border-stone-800 bg-stone-900 p-6 text-center space-y-2">
        <div class="text-3xl">🏪</div>
        <div class="text-sm font-black text-amber-200">아직 오픈한 직영 지점이 없습니다</div>
        <p class="text-xs text-stone-400">하단 <b>[전국 상권 지도]</b>에서 다른 상권의 지점을 인수하면, 이곳에서 지점별 운영 컨셉을 설정해 정산 수익을 극대화할 수 있습니다.</p>
      </div>
    `;
  }
  return `
    <div class="space-y-3">
      <section class="rounded-2xl border border-emerald-500/40 bg-stone-900 p-4">
        <h3 class="font-black text-emerald-300 text-sm">🏪 직영 지점별 운영 컨셉 특화</h3>
        <p class="mt-1 text-[11px] text-stone-400">각 지점 상권 성격에 맞는 운영 컨셉을 배정하면 16일 정산 시 지점 수익 배율이 최대 +30%까지 상승합니다.</p>
      </section>
      <div class="grid gap-3 md:grid-cols-2">
        ${state.branches.map(bid => {
          const loc = METRO_LOCATIONS.find(l => l.id === bid);
          if (!loc) return "";
          const curConcept = state.branchConcepts[bid] || "standard";
          const mult = getBranchConceptMultiplier(bid);
          const expectedIncome = getBranchSeasonIncome(bid);
          const bonusPct = Math.round((mult - 1) * 100);
          return `
            <article class="rounded-2xl border border-stone-800 bg-stone-900 p-4 space-y-3">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <div class="text-xs text-emerald-400 font-bold">${loc.region}</div>
                  <div class="text-sm font-black text-white">🏪 ${loc.name} 지점</div>
                </div>
                <div class="text-right">
                  <div class="text-[10px] text-stone-400">16일 정산 예상 수익</div>
                  <div class="text-xs font-black text-amber-300">+${expectedIncome.toLocaleString()}원 <span class="${bonusPct > 0 ? "text-emerald-400" : bonusPct < 0 ? "text-rose-400" : "text-stone-400"}">(${bonusPct >= 0 ? "+" : ""}${bonusPct}%)</span></div>
                </div>
              </div>
              <div class="space-y-1.5">
                ${BRANCH_CONCEPTS.map(c => {
                  const selected = curConcept === c.id;
                  const label = `${loc.region} ${loc.name}`;
                  const fit = c.id !== "standard" && (c.matchKeywords || []).some(kw => label.includes(kw));
                  return `
                    <button onclick="setBranchConcept('${bid}', '${c.id}')"
                      class="w-full text-left rounded-xl border px-3 py-2 transition ${selected ? "border-emerald-400 bg-emerald-950/50 text-white" : "border-stone-800 bg-stone-950 text-stone-300 hover:border-stone-700"}">
                      <div class="flex items-center justify-between text-xs font-extrabold">
                        <span>${c.icon} ${c.name}</span>
                        ${fit ? '<span class="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] text-amber-300">✨ 상권 추천</span>' : ""}
                      </div>
                      <div class="mt-0.5 text-[10px] text-stone-400">${c.desc}</div>
                    </button>
                  `;
                }).join("")}
              </div>
            </article>
          `;
        }).join("")}
      </div>
    </div>
  `;
}
window.renderBranchConceptApp = renderBranchConceptApp;

const previousOpenModalForTablet = window.openModal;
window.openModal = (id) => {
  if (id === "phoneModal") {
    activeDevice = "phone";
    if (!["msg", "sns", "delivery", "bank"].includes(activePhoneApp)) activePhoneApp = "msg";
    const tablet = document.getElementById("tabletModal");
    if (tablet) tablet.classList.add("hidden");
  }
  if (id === "tabletModal") {
    activeDevice = "tablet";
    if (!["stock", "coin", "market", "staff", "branch", "report"].includes(activePhoneApp)) activePhoneApp = "stock";
    const phone = document.getElementById("phoneModal");
    if (phone) phone.classList.add("hidden");
  }
  previousOpenModalForTablet(id);
  if (id === "tabletModal") renderPhoneApp();
};

window.openTabletApp = (tab = "stock") => {
  activeDevice = "tablet";
  activePhoneApp = ["stock", "coin", "market", "staff", "branch", "report"].includes(tab) ? tab : "stock";
  const phone = document.getElementById("phoneModal");
  if (phone) phone.classList.add("hidden");
  if (typeof clearPhoneAppAlert === "function") clearPhoneAppAlert(activePhoneApp);
  const badge = document.getElementById("tabletBadge");
  if (badge) badge.classList.add("hidden");
  const modal = document.getElementById("tabletModal");
  if (modal) modal.classList.remove("hidden");
  ["stock", "coin", "market", "staff", "branch", "report"].forEach(name => {
    const button = document.getElementById(`tApp${name.charAt(0).toUpperCase()}${name.slice(1)}`);
    if (button) button.className = name === activePhoneApp ? "rounded-xl bg-violet-600 py-2 text-white" : "rounded-xl py-2 text-stone-400";
  });
  renderPhoneApp();
  if (typeof window.onHandsOnTutorialMarketOpen === "function") window.onHandsOnTutorialMarketOpen(activePhoneApp);
};

window.switchPhoneApp = (app) => {
  if (activeDevice === "phone" && !["sns", "msg", "delivery", "bank"].includes(app)) {
    return window.openTabletApp(app === "market" ? "market" : app);
  }
  activePhoneApp = app;
  if (typeof clearPhoneAppAlert === "function") clearPhoneAppAlert(app);
  const suffix = { sns: "Sns", msg: "Msg", delivery: "Delivery", bank: "Bank" }[app] || "Msg";
  ["Sns", "Msg", "Delivery", "Bank"].forEach(key => {
    const button = document.getElementById(`appBtn${key}`);
    if (button) button.className = key === suffix
      ? "relative py-1.5 rounded-xl flex flex-col items-center gap-0.5 bg-amber-500/20 text-amber-300"
      : "relative py-1.5 rounded-xl flex flex-col items-center gap-0.5 text-stone-400";
  });
  renderPhoneApp();
  if (app === "sns" && typeof window.recordHandsOnTutorialAction === "function") {
    window.recordHandsOnTutorialAction("sns");
  }
};

window.openPhoneFromAlert = () => {
  const pa = ensurePhoneAlerts();
  const target = pa.unreadMsg > 0
    ? "msg"
    : pa.unreadSns
      ? "sns"
      : (activeDevice === "phone" && ["msg", "sns"].includes(activePhoneApp) ? activePhoneApp : "msg");
  activeDevice = "phone";
  activePhoneApp = target === "sns" ? "sns" : "msg";
  window.openModal("phoneModal");
  window.switchPhoneApp(activePhoneApp);
  if (typeof window.onHandsOnTutorialPhoneOpen === "function") window.onHandsOnTutorialPhoneOpen();
};

window.openTabletFromAlert = () => {
  const pa = ensurePhoneAlerts();
  const tabletTarget = pa.unreadMarket
    ? "market"
    : pa.unreadStock
      ? "stock"
      : pa.unreadCoin
        ? "coin"
        : (activeDevice === "tablet" && ["stock", "coin", "market", "staff", "branch", "report"].includes(activePhoneApp) ? activePhoneApp : "stock");
  window.openTabletApp(tabletTarget);
};

window.addEventListener("DOMContentLoaded", () => {
  ensureExpansionState();
  renderGuideQuestBanner();
});

// ==================== v10.5 마케팅 캠페인 (예산별 중후반 재투자처) ====================
const MARKETING_CAMPAIGNS = [
  { id: "flyer", icon: "📄", name: "동네 전단지 배포", baseCost: 400000, days: 3, traffic: 0.12, rep: 1, followers: 30, desc: "반경 상권 집중 배포 · 3일간 손님 유입 +12%" },
  { id: "influencer", icon: "🤳", name: "인플루언서 협찬 캠페인", baseCost: 3000000, days: 5, traffic: 0.25, rep: 3, followers: 400, desc: "구독자 수십만 인플루언서 방문 후기 · 5일간 유입 +25% · 팔로워 +400" },
  { id: "billboard", icon: "🏙️", name: "대형 옥외광고 (랜드마크 빌보드)", baseCost: 15000000, days: 10, traffic: 0.45, rep: 8, followers: 1500, desc: "핵심 상권 빌보드 · 10일간 유입 +45% · 평판 +8 · 팔로워 +1,500" }
];

function getCampaignCost(campaign) {
  const extraLocations = Array.isArray(state.branches) ? state.branches.length : 0;
  return Math.round(campaign.baseCost * (1 + 0.1 * extraLocations) / 10000) * 10000; // 운영 지점이 많을수록 광고 범위 확대(+10%/지점)
}

function isCampaignActive(id) {
  const entry = state.activeCampaigns && state.activeCampaigns[id];
  return !!(entry && Number.isFinite(Number(entry.endDay)) && Number(entry.endDay) >= state.day);
}

function getActiveCampaignTrafficBoost() {
  if (!state.activeCampaigns || typeof state.activeCampaigns !== "object") return 0;
  return MARKETING_CAMPAIGNS.reduce((sum, campaign) => sum + (isCampaignActive(campaign.id) ? campaign.traffic : 0), 0);
}
window.getActiveCampaignTrafficBoost = getActiveCampaignTrafficBoost;

function renderMarketingCampaignPanel() {
  ensureExpansionState();
  const boost = Math.round(getActiveCampaignTrafficBoost() * 100);
  return `
    <div class="bg-stone-950 border border-stone-800 rounded-2xl p-3 mt-3 space-y-2">
      <div class="flex items-center justify-between"><div class="font-extrabold text-xs text-pink-300">📣 마케팅 캠페인 (예산별)</div><span class="text-[10px] ${boost > 0 ? "text-emerald-300" : "text-stone-500"}">${boost > 0 ? `진행 중 유입 +${boost}%` : "진행 중인 캠페인 없음"}</span></div>
      ${MARKETING_CAMPAIGNS.map(campaign => {
        const active = isCampaignActive(campaign.id);
        const remain = active ? Math.max(0, Number(state.activeCampaigns[campaign.id].endDay) - state.day + 1) : 0;
        const cost = getCampaignCost(campaign);
        return `<div class="bg-stone-900 border border-stone-800 rounded-xl p-2.5 flex items-center justify-between gap-2">
          <div><div class="font-extrabold text-white text-xs">${campaign.icon} ${campaign.name}</div><div class="text-[11px] text-stone-400 mt-0.5">${campaign.desc}</div></div>
          ${active
            ? `<span class="px-2.5 py-1 rounded-lg bg-emerald-950 text-emerald-300 text-[11px] font-bold shrink-0">진행 중 · ${remain}일</span>`
            : `<button onclick="buyMarketingCampaign('${campaign.id}')" class="px-2.5 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-[11px] font-extrabold shrink-0">${cost.toLocaleString()}원</button>`}
        </div>`;
      }).join("")}
    </div>`;
}
window.renderMarketingCampaignPanel = renderMarketingCampaignPanel;

window.buyMarketingCampaign = (id) => {
  ensureExpansionState();
  const campaign = MARKETING_CAMPAIGNS.find(item => item.id === id);
  if (!campaign) return;
  if (isCampaignActive(id)) return showToast("이미 진행 중인 캠페인입니다.", "sky");
  const cost = getCampaignCost(campaign);
  if (state.cash < cost) {
    showFundsWarning(`${campaign.name} 비용 ${cost.toLocaleString()}원이 부족합니다.`);
    return showToast("마케팅 예산이 부족합니다!", "rose");
  }
  state.cash -= cost;
  recordSeasonFinance("marketing", -cost);
  state.activeCampaigns[id] = { startDay: state.day, endDay: state.day + campaign.days - 1 };
  state.snsFollowers = (state.snsFollowers || 128) + campaign.followers;
  addReputation(campaign.rep);
  showToast(`${campaign.icon} '${campaign.name}' 시작! ${campaign.days}일간 손님 유입 +${Math.round(campaign.traffic * 100)}%`, "emerald");
  updateHUD();
  renderPosModal();
  saveCloudProgress(false);
};

// ==================== v10.7.10 안정화 패치노트 ====================
const PATCH_NOTES_VERSION = "10.7.10";
let patchNotesAutoShown = false;

function readSeenPatchVersion() {
  try { return localStorage.getItem("seenPatchVersion") || ""; } catch (e) { return ""; }
}

function markPatchNotesSeen() {
  try { localStorage.setItem("seenPatchVersion", PATCH_NOTES_VERSION); } catch (e) { /* 저장소 차단 환경 무시 */ }
  if (state && typeof state === "object") state.seenPatchVersion = PATCH_NOTES_VERSION;
}

window.openPatchNotes = () => {
  const modal = document.getElementById("patchNotesModal");
  if (modal) modal.classList.remove("hidden");
};

window.closePatchNotes = () => {
  const modal = document.getElementById("patchNotesModal");
  if (modal) modal.classList.add("hidden");
};

window.confirmPatchNotes = () => {
  markPatchNotesSeen();
  window.closePatchNotes();
  window.syncPatchNotesBadge();
  if (state && state.playerId) saveCloudProgress(false);
};

window.syncPatchNotesBadge = () => {
  const badge = document.getElementById("patchNotesBadgeBtn");
  const unseen = readSeenPatchVersion() !== PATCH_NOTES_VERSION;
  if (badge) {
    badge.classList.toggle("patch-badge-new", unseen);
    const dot = document.getElementById("patchNotesNewDot");
    if (dot) dot.classList.toggle("hidden", !unseen);
  }
  // 로그인/개업 화면이 닫힌 뒤 첫 접속 시 1회 자동 표시
  if (unseen && !patchNotesAutoShown && state && state.playerId) {
    const onboarding = document.getElementById("onboardingModal");
    const map = document.getElementById("mapModal");
    const blocked = (onboarding && !onboarding.classList.contains("hidden")) || (map && !map.classList.contains("hidden"));
    if (!blocked) {
      patchNotesAutoShown = true;
      window.openPatchNotes();
    }
  }
};



// v10.6 part 1: operating costs, stock holding, offline settlement and ingredient freshness.
const CLIENT_VERSION = "10.7.10";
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


// v10.7 delivery orders, staff automation, and event-room state.
const V107_STAFF = [
  { id: "delivery", name: "배달·포장 전담 직원", role: "배달 주문 자동 조리·포장 · 번개 팁 제외", salary: 195000, icon: "🛵", salesGuide: "권장 일 매출 80,000원 이상" },
  { id: "warehouse", name: "창고 재고 관리 직원", role: "재료 10단위 미만 자동 발주 · 일반가 +12% · 배송비와 입고 대기", salary: 195000, icon: "📦", salesGuide: "권장 일 매출 60,000원 이상" }
];
const DELIVERY_PLATFORM_FEE = 0.15;
const DELIVERY_AUTO_ORDER_INTERVAL_MIN = 36;
const DELIVERY_AUTO_ORDER_INTERVAL_MAX = 45;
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
  if (typeof state.deliveryServiceEnabled !== "boolean") state.deliveryServiceEnabled = true;
  state.deliveryOrders = state.deliveryOrders.filter(order => order && typeof order === "object" && Array.isArray(order.items))
    .map(order => ({
      ...order,
      status: order.status === "waiting" ? "waiting" : "expired",
      remaining: Math.max(0, Number(order.remaining) || 0),
      deadline: Math.max(1, Number(order.deadline) || DELIVERY_ORDER_DEADLINE),
      items: order.items.filter(item => item && typeof item === "object" && item.menuId).map(item => ({
        menuId: String(item.menuId), name: String(item.name || "메뉴"), qty: Math.max(1, Math.floor(Number(item.qty) || 1))
      }))
    })).filter(order => order.status === "waiting" && order.items.length).slice(0, 2);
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
  return state.deliveryOrders.filter(order => order.status === "waiting");
}

function selectDeliveryMenuSet(allowRestock = false) {
  const available = (state.menus || []).filter(menu => menu && menu.unlocked && (allowRestock || economy.canMakeMenu(menu)));
  if (!available.length) return [];
  const menu = available[Math.floor(Math.random() * available.length)];
  const maxQty = allowRestock ? 1 : Math.min(2, ...(menu.ingredients || []).map(id => Math.floor(Number(state.ingredientStock[id]) || 0)));
  return maxQty >= 1 ? [{ menu, qty: Math.random() < 0.35 && maxQty >= 2 ? 2 : 1 }] : [];
}

function createDeliveryOrder() {
  ensureV107State();
  const menuSet = selectDeliveryMenuSet();
  if (!menuSet.length) return null;
  const order = {
    id: `DLV-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    items: menuSet.map(({ menu, qty }) => ({ menuId: String(menu.id), name: menu.name, qty })),
    remaining: DELIVERY_ORDER_DEADLINE,
    deadline: DELIVERY_ORDER_DEADLINE,
    status: "waiting",
    createdAt: Date.now()
  };
  state.deliveryOrders.unshift(order);
  state.deliveryOrders = state.deliveryOrders.slice(0, 2);
  state.deliveryStats.orders += 1;
  state.deliveryNextOrderIn = DELIVERY_AUTO_ORDER_INTERVAL_MIN
    + Math.floor(Math.random() * (DELIVERY_AUTO_ORDER_INTERVAL_MAX - DELIVERY_AUTO_ORDER_INTERVAL_MIN + 1));
  if (!window.isOfflineSettlement) showToast(`🛵 배팡이츠 신규 주문 ${order.items.length}종 도착!`, "amber");
  updateDeliveryBadge();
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

function settleDeliveryOrder(order, { manual = false, alreadyPacked = false } = {}) {
  ensureV107State();
  if (!order || order.status !== (alreadyPacked ? "packed" : "waiting") || !hasDeliveryIngredients(order)) return false;
  const requirements = getDeliveryRequirements(order);
  Object.entries(requirements).forEach(([id, units]) => {
    state.ingredientStock[id] = Math.max(0, Math.round(((Number(state.ingredientStock[id]) || 0) - units) * 10) / 10);
  });
  if (typeof window.consumeFreshnessIngredients === "function") {
    Object.entries(requirements).forEach(([id, units]) => {
      for (let i = 0; i < units; i++) window.consumeFreshnessIngredients([id]);
    });
  }
  const saleTotal = order.items.reduce((sum, line) => {
    const menu = state.menus.find(item => String(item.id) === String(line.menuId));
    return sum + (menu ? economy.calculateMenuSalePrice(menu) * (Number(line.qty) || 1) : 0);
  }, 0);
  const gross = Math.round(saleTotal * 1.15);
  const fee = Math.round(gross * DELIVERY_PLATFORM_FEE);
  const tip = 0;
  const net = gross - fee;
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
  state.deliveryOrders = state.deliveryOrders.filter(item => item.status === "waiting");
  if (manual) {
    deliveryCompletionBanner = `✅ 라이더 배차 및 포장 완료! (+순수익 ${net.toLocaleString()}원 정산)`;
    playDeliveryConfirmationChime();
    showToast(`✅ 라이더 배차 및 포장 완료 · 순수익 ${net.toLocaleString()}원 정산`, "emerald");
  } else if (!window.isOfflineSettlement) {
    showToast(`🛵 배달 완료 · 판매가 115% 정산 후 수수료 15% 차감 ${net.toLocaleString()}원 입금`, "sky");
  }
  if (typeof window.notifyDeliveryPickup === "function") window.notifyDeliveryPickup({ packageCount: 1 });
  if (typeof updateHUD === "function") updateHUD();
  updateDeliveryBadge();
  if (!window.isOfflineSettlement && state.playerId && typeof saveCloudProgress === "function") saveCloudProgress(false);
  return true;
}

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

const renderDeliveryOrdersContent = renderDeliveryOrders;
renderDeliveryOrders = function (...args) {
  return renderWithModalScroll(renderDeliveryOrdersContent, this, args);
};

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
    showToast("대기 주문은 최대 2건까지 받을 수 있습니다.", "amber");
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
    status: "waiting",
    createdAt: Date.now(),
    testOrder: true
  };
  state.deliveryOrders.unshift(order);
  state.deliveryOrders = state.deliveryOrders.slice(0, 2);
  state.deliveryStats.orders += 1;
  selectedDeliveryOrderId = order.id;
  deliveryTray = {};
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
  order.status = "packed";
  state.deliveryOrders = state.deliveryOrders.filter(item => item.status === "waiting");
  if (settleDeliveryOrder(order, { manual: true, alreadyPacked: true })) {
    deliveryTray = {};
    renderDeliveryOrders();
  } else {
    order.status = "waiting";
    state.deliveryOrders.unshift(order);
    renderDeliveryOrders();
  }
};
window.openDeliveryApp = () => window.openDeliveryPanel();

function updateDeliveryBadge() {
  const count = currentDeliveryOrders().length;
  const label = document.getElementById("deliveryOrderCount");
  if (label) label.textContent = `🛵 배달주문 (${count}건)`;
  const phoneCount = document.getElementById("phoneDeliveryCount");
  if (phoneCount) phoneCount.textContent = String(count);
  const toggle = document.getElementById("deliveryServiceToggle");
  if (toggle) {
    const stockAvailable = (state.menus || []).some(menu => menu && menu.unlocked && economy.canMakeMenu(menu));
    toggle.textContent = state.deliveryServiceEnabled === false
      ? "🛵 배달 영업 OFF"
      : stockAvailable ? "🛵 배달 영업 ON" : "🛵 재고 부족 · 자동 중지";
    toggle.className = `rounded-full border px-2 py-1 text-[9px] font-black whitespace-nowrap ${state.deliveryServiceEnabled === false || !stockAvailable ? "border-stone-600 bg-stone-900 text-stone-400" : "border-emerald-500/60 bg-emerald-950/80 text-emerald-100"}`;
  }
}
window.updateDeliveryBadge = updateDeliveryBadge;
window.toggleDeliveryService = () => {
  ensureV107State();
  state.deliveryServiceEnabled = state.deliveryServiceEnabled === false;
  updateDeliveryBadge();
  showToast(state.deliveryServiceEnabled ? "🛵 배달 영업을 시작했습니다." : "🛵 배달 영업을 중지했습니다.", "sky");
  if (state.playerId && typeof saveCloudProgress === "function") saveCloudProgress(false);
};

function getAutoOrderCost(ingredient, units) {
  const amount = Math.max(1, Math.round((Number(units) || 0) * 10) / 10);
  const packPrice = typeof economy.getIngredientPrice === "function" ? economy.getIngredientPrice(ingredient.id) : ingredient.price;
  const unitPrice = packPrice / Math.max(1, Number(ingredient.packUnits) || 1);
  const surcharge = state.roomDecor && (state.roomDecor.left || []).includes("room_left_cold_shelf") ? 1.06 : 1.12;
  return { units: amount, cost: Math.round(unitPrice * amount * surcharge) + 800 };
}

function tickWarehouseAutomation() {
  ensureV107State();
  if (!state.employees.warehouse || deliveryTickCounter % 8 !== 0) return;
  const salesIngredients = new Set((state.menus || []).filter(menu => menu && menu.unlocked).flatMap(menu => menu.ingredients || []));
  salesIngredients.forEach(id => {
    if ((Number(state.ingredientStock[id]) || 0) >= 10 || state.deliveryAutoOrderPending[id]) return;
    if ((state.pendingDeliveries || []).some(delivery => delivery && delivery.items && delivery.items.some(item => item.id === id))) return;
    const ingredient = getIngredientById(id);
    if (!ingredient) return;
    const order = getAutoOrderCost(ingredient, 15 + Math.floor(Math.random() * 6));
    if ((Number(state.cash) || 0) - order.cost < -1000000) return;
    state.cash -= order.cost;
    state.deliveryAutoOrderPending[id] = true;
    if (typeof window.recordSeasonFinance === "function") {
      window.recordSeasonFinance("supplies", -order.cost + 800);
      window.recordSeasonFinance("logistics", -800);
    }
    state.pendingDeliveries = Array.isArray(state.pendingDeliveries) ? state.pendingDeliveries : [];
    state.pendingDeliveries.push({
      orderNo: `WH-${String(Math.floor(Math.random() * 9000) + 1000)}`,
      items: [{ id, name: ingredient.name, icon: ingredient.icon, qty: order.units, units: order.units }],
      totalCost: order.cost,
      remainingSec: 14,
      totalSec: 14,
      warehouseAutoOrder: true
    });
    showToast(`📦 창고 직원 자동 발주: ${ingredient.name} ${order.units}단위 · +12% 할증`, "sky");
  });
}

function tickDeliverySystem() {
  ensureV107State();
  deliveryTickCounter++;
  const minute = Number(state.minuteOfDay) || 0;
  const open = minute >= 480 && minute < 1440;
  if (open) {
    if (state.deliveryNextOrderIn === 0) {
      state.deliveryNextOrderIn = DELIVERY_AUTO_ORDER_INTERVAL_MIN
        + Math.floor(Math.random() * (DELIVERY_AUTO_ORDER_INTERVAL_MAX - DELIVERY_AUTO_ORDER_INTERVAL_MIN + 1));
    } else {
      state.deliveryNextOrderIn = Math.max(0, state.deliveryNextOrderIn - 1);
      if (state.deliveryNextOrderIn === 0) {
        if (state.deliveryServiceEnabled !== false && currentDeliveryOrders().length < 2 && Math.random() < 0.6) {
          createDeliveryOrder();
        } else {
          state.deliveryNextOrderIn = DELIVERY_AUTO_ORDER_INTERVAL_MIN
            + Math.floor(Math.random() * (DELIVERY_AUTO_ORDER_INTERVAL_MAX - DELIVERY_AUTO_ORDER_INTERVAL_MIN + 1));
        }
      }
    }
  }
  state.deliveryOrders.forEach(order => {
    if (order.status !== "waiting") return;
    order.remaining = Math.max(0, Number(order.remaining) - 1);
    if (order.remaining <= 0) order.status = "expired";
    if (state.employees.delivery && hasDeliveryIngredients(order)) {
      order.staffProcess = (Number(order.staffProcess) || 0) + 1;
      const packSpeed = state.roomDecor && (state.roomDecor.left || []).includes("room_left_packing_table") ? 2 : 4;
      if (order.staffProcess >= packSpeed) settleDeliveryOrder(order, { manual: false });
    }
  });
  state.deliveryOrders = state.deliveryOrders.filter(order => order.status === "waiting").slice(0, 2);
  if (state.activeRoomEvent) {
    state.activeRoomEvent.remaining = Math.max(0, Number(state.activeRoomEvent.remaining) - 1);
    if (state.activeRoomEvent.remaining <= 0) completeCafeRoomEvent();
  }
  tickWarehouseAutomation();
  if (deliveryTickCounter % 8 === 0) updateDeliveryBadge();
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
    const gross = menuSet.reduce((sum, menu) => sum + economy.calculateMenuSalePrice(menu), 0);
    const fee = Math.round(gross * DELIVERY_PLATFORM_FEE);
    const net = gross - fee;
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
  target.innerHTML = `<p class="mb-2 text-[10px] text-stone-400">창고 직원 자동 발주는 재고 10단위 미만에서 작동합니다. 일반가 +12%, 건당 800원, 약간의 입고 대기가 적용됩니다.</p>${items}`;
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
let roomPickupBags = 0;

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
    window.drawCafeRoomPixelScene(ctx, state, width, height, sec, ROOM_DECOR_CATALOG);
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

window.queueCafeRoomPickupBags = (count = 1) => {
  const capacity = (state.roomDecor?.left || []).includes("room_left_packing_table") ? 4 : 3;
  roomPickupBags = Math.min(capacity, roomPickupBags + Math.max(0, Math.floor(Number(count) || 0)));
};
window.getCafeRoomPickupBagCount = () => roomPickupBags;
window.takeCafeRoomPickupBag = () => {
  if (roomPickupBags <= 0) return false;
  roomPickupBags--;
  return true;
};
window.spawnCafeRoomRider = () => {
  const queuedRiders = roomTravelers.filter(traveler => performance.now() / 1000 - traveler.startedAt < 7.2).length;
  roomTravelers.push({
    kind: "rider",
    startedAt: performance.now() / 1000 + queuedRiders * 7.2,
    pickupDone: false,
    hasPickupBag: false
  });
};
window.getCafeRoomRiders = () => roomTravelers;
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


// Shared, time-based street actors used by every cafe window.
const CAFE_STREET_PEDESTRIAN_PALETTE = [
  { coat: "#c96345", hair: "#33251f", skin: "#e9b995", hairStyle: "short" },
  { coat: "#3d806d", hair: "#241d1c", skin: "#d9a681", hairStyle: "long" },
  { coat: "#6579a6", hair: "#493126", skin: "#f0c5a0", hairStyle: "short" },
  { coat: "#c18a48", hair: "#302522", skin: "#dfad87", hairStyle: "long" }
];

window.getCafeStreetTrafficActors = seconds => {
  const sec = Number.isFinite(Number(seconds)) ? Number(seconds) : 0;
  const pedestrians = CAFE_STREET_PEDESTRIAN_PALETTE.slice(0, 3).map((appearance, index) => {
    const direction = index % 2 === 0 ? 1 : -1;
    const progress = ((sec * (0.055 + index * 0.009) + index * 0.39) % 1.3 + 1.3) % 1.3;
    return {
      ...appearance,
      appearanceIndex: index,
      direction,
      x: direction > 0 ? progress - 0.15 : 1.15 - progress,
      scale: 0.92 + index * 0.08
    };
  });
  const motorcycles = [];
  for (let index = 0; index < 2; index++) {
    const direction = index === 0 ? 1 : -1;
    const cycle = ((sec + index * 5.4) % 12 + 12) % 12;
    if (cycle >= 4.4) continue;
    const progress = cycle / 4.4;
    motorcycles.push({
      direction,
      x: direction > 0 ? -0.18 + progress * 1.36 : 1.18 - progress * 1.36,
      phase: progress * 4.4
    });
  }
  return { pedestrians, motorcycles };
};


// Visual feature tour layered over the existing hands-on onboarding flow.
const ROOM_TUTORIAL_STEPS = [
  {
    title: "세 구역을 오가는 카페",
    summary: "상단 알약 스위처에서 🚪 현관, ☕ 메인 홀, 🎉 이벤트룸을 오갑니다. 키보드 ← / →도 사용할 수 있어요.",
    target: "#cafeRoomChips",
    label: "3구역 이동"
  },
  {
    title: "창문 가까이 흐르는 거리",
    summary: "메인 홀과 이벤트룸 창밖에는 인도 행인과 배달 오토바이가 가까운 원근감으로 지나갑니다.",
    target: "#cafeSceneCanvas",
    sceneRect: "window",
    label: "창밖 거리 연출",
    room: "center"
  },
  {
    title: "현관 ㄴ자 픽업 카운터",
    summary: "현관 카운터 위에 포장 바구니가 최대 4개까지 놓입니다. 라이더는 창밖에 정차한 뒤 문으로 들어와 바구니를 가져갑니다.",
    target: "#cafeSceneCanvas",
    sceneRect: "counter",
    label: "현관 픽업",
    room: "left"
  },
  {
    title: "현관 작업 패널",
    summary: "현관 우측 상단의 세로 패널에서 배달 포장대, 창고 선반, 꾸미기 관리를 엽니다.",
    target: "#cafeRoomAction",
    label: "현관 관리",
    room: "left"
  },
  {
    title: "배팡 가구와 방 테마",
    summary: "배팡의 방 꾸미기에서 현관·이벤트룸 가구를 배치하고, 벽지 8종과 바닥 7종을 방별로 바꿉니다.",
    target: "#cafeRoomAction button:last-child",
    label: "가구 · 벽지 · 바닥",
    room: "right"
  }
];

let roomTutorialStep = 0;
const legacyTutorialOpen = window.openTutorialModal;

function getRoomTutorialElements() {
  let spotlight = document.getElementById("roomTutorialSpotlight");
  let arrow = document.getElementById("roomTutorialArrow");
  if (!spotlight) {
    spotlight = document.createElement("div");
    spotlight.id = "roomTutorialSpotlight";
    spotlight.className = "room-tour-spotlight";
    spotlight.setAttribute("aria-hidden", "true");
    document.body.appendChild(spotlight);
  }
  if (!arrow) {
    arrow = document.createElement("div");
    arrow.id = "roomTutorialArrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "⬇";
    document.body.appendChild(arrow);
  }
  return { spotlight, arrow };
}

function renderRoomTutorialStep() {
  const step = ROOM_TUTORIAL_STEPS[roomTutorialStep];
  if (!step) return;
  if (step.room && typeof window.changeCafeRoomTo === "function" && (typeof state === "undefined" || state.activeRoom !== step.room)) {
    window.changeCafeRoomTo(step.room);
  }
  const title = document.getElementById("roomTutorialTitle");
  const summary = document.getElementById("roomTutorialSummary");
  const progressText = document.getElementById("roomTutorialProgressText");
  const progress = document.getElementById("roomTutorialProgress");
  const targetLabel = document.getElementById("roomTutorialTargetLabel");
  const modal = document.getElementById("roomTutorialModal");
  if (title) title.textContent = step.title;
  if (summary) summary.textContent = step.summary;
  if (progressText) progressText.textContent = `${roomTutorialStep + 1} / ${ROOM_TUTORIAL_STEPS.length} 단계`;
  if (progress) progress.style.width = `${((roomTutorialStep + 1) / ROOM_TUTORIAL_STEPS.length) * 100}%`;
  if (targetLabel) targetLabel.textContent = step.label;
  const { spotlight, arrow } = getRoomTutorialElements();
  const target = document.querySelector(step.target);
  if (target) {
      let rect = target.getBoundingClientRect();
      if (step.sceneRect === "window") {
        rect = {
          left: rect.left + rect.width * 0.13,
          top: rect.top + rect.height * 0.13,
          width: rect.width * 0.74,
          height: rect.height * 0.40
        };
      } else if (step.sceneRect === "counter") {
        rect = {
          left: rect.left + rect.width * 0.17,
          top: rect.top + rect.height * 0.61,
          width: rect.width * 0.34,
          height: rect.height * 0.24
        };
      }
    const pad = 5;
    spotlight.style.display = "block";
    spotlight.style.left = `${Math.max(0, rect.left - pad)}px`;
    spotlight.style.top = `${Math.max(0, rect.top - pad)}px`;
    spotlight.style.width = `${Math.max(0, rect.width + pad * 2)}px`;
    spotlight.style.height = `${Math.max(0, rect.height + pad * 2)}px`;
    arrow.style.display = "block";
    arrow.style.left = `${Math.max(4, Math.min(window.innerWidth - 44, rect.left + rect.width / 2 - 16))}px`;
    arrow.style.top = `${Math.max(4, rect.top - 42)}px`;
  } else {
    spotlight.style.display = "none";
    arrow.style.display = "none";
  }
  if (modal) modal.classList.remove("hidden");
}

window.openTutorialModal = (voluntary = true) => {
  const helpMenu = document.getElementById("tutorialHelpMenu");
  if (helpMenu) helpMenu.classList.add("hidden");
  if (!voluntary && typeof legacyTutorialOpen === "function") {
    legacyTutorialOpen(false);
    return;
  }
  roomTutorialStep = 0;
  renderRoomTutorialStep();
};

window.toggleTutorialHelpMenu = () => {
  const menu = document.getElementById("tutorialHelpMenu");
  if (menu) menu.classList.toggle("hidden");
};

window.closeRoomTutorial = () => {
  const modal = document.getElementById("roomTutorialModal");
  if (modal) modal.classList.add("hidden");
  const { spotlight, arrow } = getRoomTutorialElements();
  spotlight.style.display = "none";
  arrow.style.display = "none";
};

window.moveRoomTutorial = direction => {
  const next = roomTutorialStep + Math.sign(Number(direction) || 0);
  if (next < 0) return;
  if (next >= ROOM_TUTORIAL_STEPS.length) {
    window.closeRoomTutorial();
    return;
  }
  roomTutorialStep = next;
  renderRoomTutorialStep();
};

window.addEventListener("resize", () => {
  const modal = document.getElementById("roomTutorialModal");
  if (modal && !modal.classList.contains("hidden")) renderRoomTutorialStep();
});

document.addEventListener("keydown", event => {
  const modal = document.getElementById("roomTutorialModal");
  if (event.key === "Escape" && modal && !modal.classList.contains("hidden")) {
    event.preventDefault();
    window.closeRoomTutorial();
  }
});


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
