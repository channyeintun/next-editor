import type { Cover } from "../illustrated-thumbnails/placeArtwork";

export function drawCover({ index, folio, lines }: Cover) {
  const canvas = document.querySelector("canvas")!;
  const ctx = canvas.getContext("2d")!;
  const ink = "#111538",
    paper = "#fff7e4",
    mint = "#50f3c3",
    blue = "#3349da",
    gold = "#ffca2a",
    pink = "#ff80b0",
    orange = "#ff7434";
  // Ground, headline, emphasis, planet, satellites.
  const palettes = [
    [ink, paper, mint, blue, gold],
    [ink, paper, gold, blue, mint],
    ["#a1f3db", ink, blue, orange, ink],
    [blue, paper, mint, ink, gold],
    [gold, ink, ink, blue, paper],
    ["#312063", paper, pink, "#5f48dd", mint],
    [paper, ink, blue, mint, orange],
    ["#00505c", paper, gold, "#168482", pink],
    ["#bdb9ff", ink, ink, pink, blue],
    [ink, paper, mint, "#8a3b89", gold],
    ["#ff9a64", ink, ink, gold, blue],
    [blue, paper, gold, "#161950", pink],
    [paper, ink, "#b21652", blue, orange],
  ];
  const [field, primary, accent, planet, spark] =
    palettes[index ? 1 + ((index - 1) % (palettes.length - 1)) : 0];
  ctx.fillStyle = field;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const dot = (x: number, y: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  // A halftone planet with an elliptical orbit behind the illustration.
  ctx.save();
  ctx.translate(966, 360);
  dot(0, 0, 298, planet);
  ctx.save();
  ctx.clip();
  for (let y = -300; y < 310; y += 13) {
    for (let x = -302 + (y % 2) * 6; x < 310; x += 13) {
      const r = 2 + (y - x) / 131;
      if (r > 0.6) dot(x, y, r, field);
    }
  }
  ctx.restore();
  ctx.strokeStyle = primary;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 386, 212, -0.83, 0, 2 * Math.PI);
  ctx.stroke();
  dot(-65, -232, 8, primary);
  dot(-261, 285, 16, spark);
  for (const [x, y, r] of [
    [-315, -261, 38],
    [-259, -295, 17],
    [237, 273, 29],
    [-340, 255, 17],
  ]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r);
    ctx.fillStyle = spark;
    ctx.fill(new Path2D("M0 -1 Q.11 -.1 1 0 Q.11 .1 0 1 Q-.11 .1 -1 0 Q-.11 -.1 0 -1Z"));
    ctx.restore();
  }
  ctx.restore();

  // A database stack and issue number.
  ctx.save();
  ctx.translate(66, index ? 93 : 69);
  for (let i = 2; i >= 0; i--) {
    ctx.save();
    ctx.translate(0, i * 16);
    ctx.fillStyle = i === 1 ? planet : primary;
    ctx.fill(new Path2D("M0 0 Q28 -17 56 0 L56 11 Q28 27 0 11Z"));
    ctx.restore();
  }
  ctx.font = "900 54px 'Avenir Next',Arial,sans-serif";
  ctx.letterSpacing = "-1px";
  ctx.fillStyle = primary;
  ctx.fillText("DDIA", 75, 42);
  if (index) {
    const start = 75 + ctx.measureText("DDIA").width + 24;
    ctx.beginPath();
    ctx.roundRect(start, -6, 112, 57, 8);
    ctx.fill();
    ctx.fillStyle = field;
    ctx.textAlign = "center";
    ctx.font = "900 41px 'Avenir Next',Arial,sans-serif";
    ctx.fillText(folio, start + 56, 38);
  }
  ctx.restore();

  ctx.font = '160px Impact, "Avenir Next Condensed", sans-serif';
  const label = lines.map((line) => {
    const m = ctx.measureText(line);
    const sx = Math.min(1.52, 558 / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft));
    const sy = index ? Math.max(0.86, Math.min(1.35, 1.13 * Math.sqrt(sx))) : 0.94;
    return { line, left: m.actualBoundingBoxLeft, sx, sy, h: m.actualBoundingBoxAscent * sy };
  });
  const gap = 20;
  let y =
    (index ? 400 : 393) -
    (label.reduce((sum, row) => sum + row.h, 0) + gap * (lines.length - 1)) / 2;
  for (const [i, row] of label.entries()) {
    y += row.h;
    ctx.save();
    ctx.translate(65, y);
    ctx.scale(row.sx, row.sy);
    ctx.fillStyle = i === 1 ? accent : primary;
    ctx.fillText(row.line, row.left, 0);
    ctx.restore();
    y += gap;
  }
  return { ink, paper, x: 686, size: 554 };
}
