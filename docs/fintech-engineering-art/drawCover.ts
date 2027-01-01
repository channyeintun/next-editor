import type { Cover } from "../illustrated-thumbnails/placeArtwork";

export function drawCover({ index, folio, lines }: Cover) {
  const ctx = document.querySelector("canvas")!.getContext("2d")!;
  const ink = "#111429",
    paper = "#fff8dc",
    mint = "#70f0bf",
    emerald = "#005044",
    gold = "#ffcf38",
    lilac = "#c6aeff",
    grape = "#481c87",
    pink = "#ff4991",
    rose = "#ab0043";

  // Banknote stock, primary and secondary type, medallion, engraved lines.
  const palettes = [
    [emerald, paper, gold, pink, paper],
    [mint, ink, grape, grape, paper],
    [grape, paper, gold, pink, ink],
    [gold, ink, rose, emerald, mint],
    [ink, mint, paper, lilac, grape],
    [lilac, ink, grape, rose, paper],
    [rose, paper, gold, mint, emerald],
    [paper, emerald, ink, pink, rose],
    [emerald, mint, paper, gold, ink],
    [pink, ink, ink, grape, lilac],
    [ink, gold, lilac, emerald, mint],
    [paper, ink, rose, lilac, grape],
    [mint, emerald, ink, gold, rose],
  ];
  const [stock, primary, accent, field, etching] = palettes[index % palettes.length];
  const artLeft = index % 5 === 2 || index % 5 === 4;
  const cx = artLeft ? 302 : 978;
  const tx = artLeft ? 921 : 359;
  const full = Math.PI * 2;
  ctx.fillStyle = stock;
  ctx.fillRect(0, 0, 1280, 720);

  // Interlocking waves form the engraved rosette around the illustration.
  function rosette(radius: number, amplitude: number, count: number, petals: number) {
    for (let i = 0; i < count; i++) {
      ctx.beginPath();
      for (let j = 0; j <= 720; j++) {
        const a = (j * full) / 720;
        const r = radius + amplitude * Math.sin(a * petals + (i * full) / count);
        ctx.lineTo(r * Math.cos(a), r * Math.sin(a));
      }
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.save();
  ctx.translate(cx, 360);
  ctx.scale(0.82, 1.11);
  ctx.beginPath();
  ctx.arc(0, 0, 352, 0, full);
  ctx.fillStyle = field;
  ctx.fill();
  ctx.strokeStyle = etching;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.78;
  rosette(283, 63, 17, 10 + (index % 6));
  ctx.globalAlpha = 1;
  ctx.strokeStyle = primary;
  ctx.lineWidth = 3;
  rosette(357, 6, 2, 32);
  ctx.restore();

  // The engraved rules stop short of the artwork. Stars divide the lower rule.
  ctx.save();
  ctx.translate(tx, 0);
  ctx.strokeStyle = primary;
  ctx.fillStyle = primary;
  for (const y of [68, 75, 610, 617]) {
    ctx.lineWidth = y === 68 || y === 617 ? 4 : 1.8;
    const gap = y < 100 ? 0 : 65;
    ctx.beginPath();
    ctx.moveTo(-292, y);
    ctx.lineTo(-gap, y);
    ctx.moveTo(gap, y);
    ctx.lineTo(292, y);
    ctx.stroke();
  }
  for (let n = -1; n <= 1; n++) {
    ctx.save();
    ctx.translate(n * 40, 614);
    if (n !== 0) ctx.scale(0.68, 0.68);
    ctx.fill(new Path2D("M0 -25 Q3 -4 21 0 Q3 4 0 25 Q-3 4 -21 0 Q-3 -4 0 -25Z"));
    ctx.restore();
  }
  if (index) {
    ctx.font = "900 38px 'Avenir Next', sans-serif";
    ctx.letterSpacing = "-0.9px";
    ctx.fillText("FINTECH ENGINEERING", -292, 149, 468);
    ctx.fillRect(197, 101, 95, 62);
    ctx.fillStyle = stock;
    ctx.textAlign = "center";
    ctx.font = "900 46px 'Avenir Next', sans-serif";
    ctx.fillText(folio, 244, 149);
  }
  ctx.restore();

  // Fit the two display lines by their actual ink widths, preserving the serifs.
  ctx.save();
  ctx.font = "900 160px Superclarendon, Georgia, serif";
  ctx.letterSpacing = "-4px";
  const rows = lines.map((line) => {
    const m = ctx.measureText(line);
    const sx = Math.min(1.34, 578 / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight));
    const sy = Math.min(1.36, Math.max(0.79, Math.sqrt(sx) * 1.45));
    return {
      line,
      sx,
      sy,
      left: m.actualBoundingBoxLeft,
      ascent: m.actualBoundingBoxAscent * sy,
      descent: Math.max(0, m.actualBoundingBoxDescent * sy),
    };
  });
  const gap = 25;
  let y = (index ? 380 : 345) - (rows.reduce((sum, r) => sum + r.ascent + r.descent, 0) + gap) / 2;
  for (const [i, row] of rows.entries()) {
    y += row.ascent;
    ctx.save();
    ctx.translate(tx - 292, y);
    ctx.scale(row.sx, row.sy);
    ctx.fillStyle = i === 0 ? primary : accent;
    ctx.fillText(row.line, row.left, 0);
    ctx.restore();
    y += row.descent + gap;
  }
  ctx.restore();
  return { ink, paper, x: cx - 264, size: 528 };
}
