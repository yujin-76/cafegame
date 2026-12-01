// 손님 생성 · 이동 · 주문 · 퇴장 (6개 홀 테이블 동선)
    const HALL_SEAT_SLOTS = [
      { id: "slotLeft", x: 0.23, yRatio: 0.615, label: "창가 왼쪽 자리" },
      { id: "slotCenter", x: 0.50, yRatio: 0.615, label: "창가 중앙 자리" },
      { id: "slotRight", x: 0.77, yRatio: 0.615, label: "창가 오른쪽 자리" },
      { id: "slotFrontLeft", x: 0.25, yRatio: 0.785, label: "홀 앞쪽 왼쪽 자리" },
      { id: "slotFrontCenter", x: 0.50, yRatio: 0.785, label: "홀 앞쪽 중앙 자리" },
      { id: "slotFrontRight", x: 0.75, yRatio: 0.785, label: "홀 앞쪽 오른쪽 자리" }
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
      const aisleY = 0.70;
      const side = customer.x < 0.5 ? 1 : -1;
      const sideX = Math.max(0.06, Math.min(0.94, customer.x + side * 0.105));
      const doorExitX = getMainHallWorldXAtScreenX(25 / Math.max(1, window.innerWidth), aisleY);
      customer.routeWaypoints = [
        { x: sideX, y: customer.yRatio },
        { x: sideX, y: aisleY },
        { x: 0.50, y: aisleY },
        { x: doorExitX, y: 0.74 }
      ];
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
          if (!c.orderOrdered && !c.warehouseRestockRequested && typeof window.requestWarehouseRestock === "function") {
            c.warehouseRestockRequested = window.requestWarehouseRestock(c.menu);
          }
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
