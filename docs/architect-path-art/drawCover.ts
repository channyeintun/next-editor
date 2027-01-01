import type { Cover } from "../illustrated-thumbnails/placeArtwork";

// A model on an architect's drafting sheet. Executed inside the renderer's Chrome page.
export function drawCover({ index, folio, lines }: Cover) {
  const ctx = document.querySelector("canvas")!.getContext("2d")!;
  // Blueprint, display ink, accent ink, and the sun behind the model.
  const colors = [
    ["#12233d", "#f4fcff", "#63f5fa", "#ff673e"],
    ["#113ac2", "#ffffff", "#ffe35e", "#ff883e"],
    ["#ffe4a3", "#171f3b", "#b52e1b", "#ff6247"],
    ["#132442", "#ffffff", "#61f1de", "#00bdcc"],
    ["#aa1838", "#ffffff", "#ffdf66", "#ff9240"],
    ["#acffec", "#072f49", "#113dc4", "#1ac7d6"],
    ["#3b199d", "#ffffff", "#c8ff75", "#ff7896"],
    ["#034740", "#ffffff", "#fbea53", "#24bd8b"],
    ["#ffd345", "#1c1942", "#3031b4", "#ff7651"],
    ["#211c38", "#fff6e4", "#ff9960", "#ff6544"],
    ["#007287", "#ffffff", "#fff176", "#fbd05e"],
    ["#ffbaa4", "#211c3e", "#932541", "#ff6961"],
  ];
  const [sheet, ink, accent, sun] = colors[index % colors.length];
  const flip = index % 3 === 2;
  const cx = flip ? 329 : 951;
  const tx = flip ? 653 : 56;
  const width = 570;
  ctx.fillStyle = sheet;
  ctx.fillRect(0, 0, 1280, 720);

  // A ruled grid and construction marks on the sheet.
  ctx.save();
  ctx.translate(cx, 360);
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.13;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  for (let i = -18; i <= 18; i++) {
    ctx.moveTo(i * 60, -370);
    ctx.lineTo(i * 60, 370);
    ctx.moveTo(-1000, i * 60);
    ctx.lineTo(1000, i * 60);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(0, -23, 269, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = 0.52;
  ctx.beginPath();
  ctx.arc(0, -23, 290, 0, Math.PI * 2);
  for (const side of [-1, 1]) {
    ctx.moveTo(-330, side * 266 - 23);
    ctx.lineTo(330, side * 266 - 23);
    ctx.moveTo(side * 269, -360);
    ctx.lineTo(side * 269, 360);
  }
  ctx.stroke();
  // The outline of a plinth, in isometric projection.
  ctx.fillStyle = sheet;
  ctx.globalAlpha = 0.8;
  const base = new Path2D("M0 44 L357 212 L0 380 L-357 212Z");
  ctx.fill(base);
  ctx.globalAlpha = 0.56;
  ctx.stroke(base);
  ctx.translate(0, 19);
  ctx.stroke(base);
  ctx.restore();

  ctx.save();
  ctx.translate(tx, 0);
  if (index) {
    ctx.fillStyle = accent;
    ctx.fillRect(0, 68, 115, 79);
    ctx.font = '900 61px "Avenir Next",sans-serif';
    ctx.textAlign = "center";
    ctx.fillStyle = sheet;
    ctx.fillText(folio, 57, 129);
    ctx.textAlign = "left";
    ctx.fillStyle = ink;
    ctx.font = '900 45px "Avenir Next",sans-serif';
    ctx.fillText("ARCHITECT PATH", 139, 124, 431);
  }
  // Fit the words to a consistent left margin, including overshooting curved letters.
  ctx.font = '700 186px "DIN Condensed",Impact,sans-serif';
  ctx.letterSpacing = "1px";
  const rows = lines.map((line) => {
    const m = ctx.measureText(line);
    const sx = Math.min(1.72, width / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight));
    const sy = Math.min(index ? 1.27 : 1.48, Math.max(0.88, 0.54 + sx * 0.72));
    const h = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) * sy;
    return { line, m, sx, sy, h };
  });
  let y = (index ? 379 : 329) - (rows[0].h + rows[1].h + 24) / 2;
  for (const [i, { line, m, sx, sy, h }] of rows.entries()) {
    ctx.save();
    ctx.translate(0, y + m.actualBoundingBoxAscent * sy);
    ctx.scale(sx, sy);
    ctx.fillStyle = ctx.strokeStyle = i ? accent : ink;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = "round";
    ctx.strokeText(line, m.actualBoundingBoxLeft, 0);
    ctx.fillText(line, m.actualBoundingBoxLeft, 0);
    ctx.restore();
    y += h + 24;
  }
  // A scale rule with dimension ticks.
  ctx.translate(0, 627);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(width, 0);
  for (let j = 0; j <= 50; j++) {
    const x = (j * width) / 50;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, j % 10 === 0 ? 29 : j % 5 === 0 ? 20 : 10);
  }
  ctx.stroke();
  ctx.restore();

  const size = 570;
  return { ink: "#08163290", paper: "#fffdf1", x: cx - size / 2, size };
}
