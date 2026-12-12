// Two banks of dots follow a sine surface around the upload panel.
export function ribbon() {
  const canvas = document.querySelector("#ribbon");
  const w = innerWidth,
    h = canvas.clientHeight,
    scale = Math.min(devicePixelRatio, 2);
  canvas.width = w * scale;
  canvas.height = h * scale;
  const g = canvas.getContext("2d");
  g.scale(scale, scale);
  for (let side of [-1, 1]) {
    const length = w * 0.49;
    for (let j = 0; j < 68; j++) {
      const t = j / 67;
      for (let x = 0; x < length; x += 5) {
        const u = x / length;
        const y =
          h *
          (0.55 +
            side * 0.055 +
            0.147 * Math.sin(6 * u + side * 1.6 + t * 2.7) +
            0.095 * Math.cos(8 * u + t * 4) +
            0.27 * (t - 0.5));
        g.fillStyle =
          "rgba(" +
          (side === 1 ? "86,59,245," : "37,85,255,") +
          0.84 * (1 - u) ** 1.25 * (0.4 + 0.6 * t) +
          ")";
        g.beginPath();
        g.arc(side === 1 ? w - x : x, y, 1.05 + t * 0.75, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
}
