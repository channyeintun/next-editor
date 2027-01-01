import type { Cover } from "../illustrated-thumbnails/placeArtwork";

export function drawCover({ index, folio, lines }: Cover) {
  const canvas = document.querySelector("canvas")!;
  const ctx = canvas.getContext("2d")!;
  const ink = "#132339";
  const paper = "#fff1cf";
  const yellow = "#ffbf29";
  const marine = "#006158";
  const red = "#be3018";
  const mint = "#9fe6c3";
  // Paper, headline, italic emphasis, hillside and sun.
  const colors = [
    [ink, paper, yellow, "#ee5729", "#137b74"],
    [paper, ink, red, "#ec5732", yellow],
    [marine, paper, yellow, "#dc4221", "#169583"],
    [yellow, ink, "#872617", "#ec5328", paper],
    [red, paper, "#ffdb6d", yellow, "#ee623c"],
    [mint, ink, "#922619", marine, paper],
    ["#2b427a", paper, "#ffc33e", "#f26c43", "#478996"],
  ];
  const [ground, type, accent, hills, sun] = colors[index % colors.length];
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, 1280, 720);
  // Alternating sun and hill silhouettes carry the print across the spread.
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(index % 2 ? 1110 : 1080, index % 2 ? 225 : 415, 415, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = [hills, accent, ink][i];
    ctx.beginPath();
    ctx.moveTo(0, 673 + i * 18);
    ctx.bezierCurveTo(315, 610 + i * 32, 588, 737 + i * 11, 818, 566 + i * 40);
    ctx.quadraticCurveTo(1120, 452 + i * 50, 1280, 485 + i * 56);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.fill();
  }
  ctx.fillStyle = type;
  if (index) {
    ctx.save();
    ctx.translate(97, 115);
    ctx.beginPath();
    ctx.arc(0, 0, 51, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ground;
    ctx.font = '900 54px "Avenir Next Condensed", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(folio, 0, 20);
    ctx.restore();
    ctx.letterSpacing = "1px";
    ctx.font = '900 38px "Avenir Next Condensed", sans-serif';
    ctx.fillText("LIFE & CAREER MASTERY", 169, 129, 448);
    ctx.letterSpacing = "0px";
  }
  ctx.save();
  ctx.translate(50, index ? 397 : 355);
  ctx.rotate(-0.03);
  const rows = lines.map((text, i) => {
    const font =
      i === 1
        ? "italic bold 154px Georgia, serif"
        : '900 154px "Avenir Next Condensed", sans-serif';
    ctx.font = font;
    ctx.letterSpacing = "-4px";
    const m = ctx.measureText(text);
    const sx = Math.min(1.38, 605 / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight));
    const sy = Math.min(1.38, 0.51 + 0.82 * sx);
    return {
      text,
      font,
      sx,
      sy,
      left: m.actualBoundingBoxLeft,
      ascent: m.actualBoundingBoxAscent * sy,
      descent: m.actualBoundingBoxDescent * sy,
    };
  });
  const gap = 18;
  const total = rows.reduce((n, r) => n + r.ascent + r.descent, 0) + gap * (rows.length - 1);
  let y = -total / 2;
  for (const [i, row] of rows.entries()) {
    y += row.ascent;
    ctx.save();
    ctx.font = row.font;
    ctx.fillStyle = i === 1 ? accent : type;
    ctx.translate(0, y);
    ctx.scale(row.sx, row.sy);
    ctx.fillText(row.text, row.left, 0);
    ctx.restore();
    y += row.descent + gap;
  }
  ctx.restore();
  return { ink, paper, x: 677, size: 565 };
}
