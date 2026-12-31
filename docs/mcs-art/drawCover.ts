import type { Cover } from "../illustrated-thumbnails/placeArtwork";

export function drawCover({ index, folio, lines }: Cover) {
  const canvas = document.querySelector("canvas")!;
  const ctx = canvas.getContext("2d")!;
  const ink = "#102443",
    paper = "#fff6dd",
    red = "#db3a1a",
    gold = "#ffc424",
    blue = "#164ac3",
    mint = "#84e3c9",
    spruce = "#006755";
  // Paper, title, emphasis, graph paper and compass stroke.
  const palettes = [
    [blue, paper, gold, "#009b92", red],
    [gold, ink, ink, blue, red],
    [paper, ink, red, blue, gold],
    [ink, paper, gold, "#017e77", mint],
    [mint, ink, blue, gold, red],
    [blue, paper, gold, red, paper],
    ["#ffab82", ink, ink, spruce, gold],
    [paper, ink, spruce, red, ink],
    [spruce, paper, gold, "#118d96", red],
    [gold, ink, ink, "#d94022", blue],
    ["#c6dafa", ink, blue, spruce, gold],
    [ink, paper, mint, blue, gold],
    [paper, ink, blue, "#ffae20", red],
  ];
  const [field, primary, accent, grid, curve] =
    palettes[index ? 1 + ((index - 1) % (palettes.length - 1)) : 0];
  ctx.fillStyle = field;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // An angled sheet of graph paper and a circular arc, like a compass construction.
  ctx.save();
  ctx.translate(964, 360);
  ctx.rotate(-0.125);
  ctx.fillStyle = grid;
  ctx.fillRect(-292, -440, 760, 880);
  ctx.strokeStyle = paper;
  ctx.globalAlpha = 0.26;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let n = -400; n <= 400; n += 40) {
    if (n > -292) {
      ctx.moveTo(n, -420);
      ctx.lineTo(n, 420);
    }
    ctx.moveTo(-292, n);
    ctx.lineTo(450, n);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = curve;
  ctx.lineWidth = 36;
  ctx.beginPath();
  ctx.arc(15, 0, 306, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.strokeStyle = paper;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(15, 0, 338, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.restore();

  // Three geometric shapes make up the series mark.
  ctx.save();
  ctx.translate(63, index ? 84 : 66);
  ctx.fillStyle = field === gold ? red : gold;
  ctx.fillRect(0, 1, 53, 53);
  ctx.fillStyle = field === blue ? paper : blue;
  ctx.beginPath();
  ctx.arc(60, 28, 28, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = red;
  ctx.fill(new Path2D("M66 54 L98 -2 L130 54Z"));
  ctx.font = "900 53px 'Avenir Next', Arial, sans-serif";
  ctx.letterSpacing = "-1.4px";
  ctx.fillStyle = primary;
  ctx.fillText("MCS", 146, 47);
  if (index) {
    const x = 146 + ctx.measureText("MCS").width + 22;
    ctx.fillRect(x, -1, 114, 57);
    ctx.fillStyle = field;
    ctx.font = "900 40px 'Avenir Next',Arial,sans-serif";
    ctx.letterSpacing = "0px";
    ctx.textAlign = "center";
    ctx.fillText(folio, x + 57, 43);
  }
  ctx.restore();

  ctx.font = '160px Impact, "Avenir Next Condensed", sans-serif';
  const rows = lines.map((title) => {
    // The small o and capital O are different mathematical symbols.
    const line = title === "LITTLE O" ? "LITTLE o" : title;
    const m = ctx.measureText(line);
    const sx = Math.min(1.48, 546 / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight));
    const sy = index ? Math.max(0.81, Math.min(1.33, 1.13 * Math.sqrt(sx))) : 0.95;
    return {
      text: line,
      sx,
      sy,
      left: m.actualBoundingBoxLeft,
      ascent: m.actualBoundingBoxAscent * sy,
      descent: Math.max(0, m.actualBoundingBoxDescent * sy),
    };
  });
  const gap = 22;
  const total =
    rows.reduce((sum, row) => sum + row.ascent + row.descent, 0) + gap * (rows.length - 1);
  let y = (index ? 398 : 392) - total / 2;
  for (const [j, row] of rows.entries()) {
    y += row.ascent;
    ctx.save();
    ctx.translate(63, y);
    ctx.scale(row.sx, row.sy);
    ctx.fillStyle = j === 1 ? accent : primary;
    ctx.fillText(row.text, row.left, 0);
    ctx.restore();
    y += row.descent + gap;
  }
  return { ink, paper, x: 683, size: 550 };
}
