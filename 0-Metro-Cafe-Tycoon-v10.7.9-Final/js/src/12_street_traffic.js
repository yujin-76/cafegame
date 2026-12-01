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
