import type { Cover } from "../illustrated-thumbnails/placeArtwork";

export function drawCover({ index, folio, lines }: Cover) {
  const ctx = document.querySelector("canvas")!.getContext("2d")!;
  const ink = "#141236";
  const paper = "#fffbea";
  const gold = "#ffd139";
  const coral = "#ff6749";
  const mint = "#8bf1cf";
  const blue = "#2247d1";
  const lilac = "#c5b5ff";
  // Dark lettering stays on pale stock and light lettering on dark stock.
  const stocks = [
    ["#1e2882", paper, gold, coral, gold],
    [gold, ink, "#691337", blue, mint],
    ["#004d42", paper, "#ffdd61", gold, coral],
    ["#ffc3ce", ink, "#362186", coral, blue],
    ["#37124c", paper, mint, lilac, coral],
    [mint, ink, "#492086", blue, gold],
    ["#761339", paper, gold, coral, lilac],
    ["#ffc294", ink, "#043f47", blue, mint],
  ];
  const [stock, type, emphasis, outer, inner] = stocks[index % stocks.length];
  ctx.fillStyle = stock;
  ctx.fillRect(0, 0, 1280, 720);

  // Three offset layers of scalloped paper frame each cutout.
  const petals = 7 + (index % 5);
  ctx.save();
  ctx.translate(1040, 360);
  ctx.shadowColor = "#12083242";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetX = -5;
  ctx.shadowOffsetY = 8;
  for (const [i, color] of [type, outer, inner].entries()) {
    ctx.beginPath();
    for (let j = 0; j < 320; j++) {
      const angle = (j * Math.PI) / 160;
      const wave = Math.cos(angle * petals + i * 0.4 + index);
      const r = 328 - i * 36 + 22 * wave;
      ctx.lineTo(r * Math.cos(angle), r * Math.sin(angle) * 1.35);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();

  const face = '"SF Pro Rounded", "Avenir Next", sans-serif';
  if (index) {
    ctx.save();
    ctx.translate(0, 116);
    ctx.fillStyle = type;
    ctx.beginPath();
    ctx.moveTo(0, -45);
    ctx.lineTo(158, -45);
    ctx.lineTo(135, 45);
    ctx.lineTo(0, 45);
    ctx.fill();
    ctx.font = "900 60px " + face;
    ctx.fillStyle = stock;
    ctx.fillText(folio, 46, 21);
    ctx.fillStyle = type;
    ctx.font = "800 45px " + face;
    ctx.letterSpacing = "1px";
    ctx.fillText("ACCESSIBILITY", 185, 16);
    ctx.restore();
  }

  // Fit the actual letter shapes, including descenders and punctuation.
  ctx.font = "800 150px " + face;
  ctx.letterSpacing = "-4px";
  const rows = lines.map((line) => {
    const m = ctx.measureText(line);
    const sx = Math.min(1.28, 588 / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight));
    const sy = Math.min(1.23, 0.4 + sx * 0.7);
    return {
      line,
      sx,
      sy,
      left: m.actualBoundingBoxLeft,
      above: m.actualBoundingBoxAscent * sy,
      below: m.actualBoundingBoxDescent * sy,
    };
  });
  const gap = 26;
  const height = rows.reduce((sum, row) => sum + row.above + row.below, 0) + gap;
  let y = (index ? 409 : 359) - height / 2;
  for (const [i, row] of rows.entries()) {
    y += row.above;
    ctx.save();
    ctx.translate(52, y);
    ctx.scale(row.sx, row.sy);
    ctx.fillStyle = i ? emphasis : type;
    ctx.fillText(row.line, row.left, 0);
    ctx.restore();
    y += row.below + gap;
  }
  return { ink, paper, x: 692, size: 542 };
}
