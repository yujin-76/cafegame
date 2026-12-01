// Shared, time-based street actors for the main-hall window.

window.getCafeStreetTrafficActors = seconds => {
  const sec = Number.isFinite(Number(seconds)) ? Number(seconds) : 0;
  const pedestrians = [0, 1, 2, 3].map(index => {
    const direction = index % 2 === 0 ? 1 : -1;
    const speed = 0.055 + index * 0.009;
    const progress = ((sec * speed + index * 0.39) % 1.3 + 1.3) % 1.3;
    return {
      spriteKey: `cust_${index}`,
      direction,
      x: direction > 0 ? progress - 0.15 : 1.15 - progress,
      scale: 0.92 + index * 0.08,
      walkPhase: progress * Math.PI * 2 * 20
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
