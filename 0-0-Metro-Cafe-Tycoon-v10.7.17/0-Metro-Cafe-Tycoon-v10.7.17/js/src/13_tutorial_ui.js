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
