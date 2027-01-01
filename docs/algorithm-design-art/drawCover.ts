import type { Cover } from "../illustrated-thumbnails/placeArtwork";

// A puzzle on an arcade cabinet. This function runs in the renderer's Chrome page.
export function drawCover({ index, folio, lines }: Cover) {
  const ctx = document.querySelector("canvas")!.getContext("2d")!;
  const ink = "#101034",
    paper = "#fffbe5",
    lime = "#d6fc35",
    sun = "#ffdc31",
    ice = "#43f9ff",
    blue = "#204aff",
    plum = "#4416a7",
    scarlet = "#d31b4a",
    mint = "#2bf6bf",
    orange = "#ff6a19",
    pink = "#ff51ad";
  // Cabinet, lettering, second line, playfield, and burst.
  const colors = [
    [ink, paper, lime, blue, ice],
    [plum, paper, sun, mint, blue],
    [lime, ink, plum, blue, pink],
    [blue, paper, lime, scarlet, orange],
    [ink, ice, paper, pink, scarlet],
    [sun, ink, scarlet, plum, pink],
    [scarlet, paper, sun, ice, blue],
    [ink, mint, paper, plum, blue],
    [blue, sun, paper, orange, scarlet],
    [mint, ink, plum, scarlet, pink],
    [plum, ice, paper, lime, mint],
    [ink, paper, sun, blue, mint],
  ];
  const [body, title, accent, field, flash] = colors[index % colors.length];
  const flipped = [2, 5, 7, 10].includes(index % 12);
  const cx = flipped ? 309 : 971;
  const tx = flipped ? 966 : 361;
  const dark = ![mint, lime, sun].includes(body);
  const turn = Math.PI * 2;
  ctx.fillStyle = body;
  ctx.fillRect(0, 0, 1280, 720);
  // Diagonal speed lines and an oversize inset playfield.
  ctx.save();
  if (flipped) {
    ctx.translate(1280, 0);
    ctx.scale(-1, 1);
  }
  const fieldShape = new Path2D("M803 -10H1290V730H745L656 598L723 433L655 383Z");
  ctx.lineJoin = "round";
  ctx.lineWidth = 44;
  ctx.strokeStyle = accent;
  ctx.stroke(fieldShape);
  ctx.lineWidth = 16;
  ctx.strokeStyle = ink;
  ctx.stroke(fieldShape);
  ctx.fillStyle = field;
  ctx.fill(fieldShape);
  ctx.clip(fieldShape);
  ctx.translate(971, 360);
  ctx.fillStyle = flash;
  if (index % 3 === 0) {
    for (let i = 0; i < 21; i++) {
      ctx.rotate(turn / 21);
      ctx.fill(new Path2D("M0 0L-55 -580L35 -580Z"));
    }
  } else if (index % 3 === 1) {
    ctx.lineWidth = 24;
    ctx.strokeStyle = flash;
    for (let i = 0; i < 8; i++) {
      ctx.rotate(0.06);
      const r = 105 + i * 54;
      ctx.beginPath();
      ctx.roundRect(-r, -r, r * 2, r * 2, r * 0.27);
      ctx.stroke();
    }
  } else {
    ctx.transform(1, -0.23, 0.25, 1, 0, 0);
    for (let j = -7; j < 7; j++)
      for (let i = -7; i < 7; i++) if ((i + j) % 2 === 0) ctx.fillRect(i * 82, j * 82, 82, 82);
  }
  ctx.restore();

  // A foreshortened grid recedes under the title.
  ctx.save();
  ctx.translate(tx, 725);
  ctx.strokeStyle = dark ? "#ffffff35" : "#15164442";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = -12; i <= 12; i++) {
    ctx.moveTo(i * 66, 0);
    ctx.lineTo(i * 27, -121);
  }
  for (const y of [0, 47, 80, 104, 121]) {
    ctx.moveTo(-800, -y);
    ctx.lineTo(800, -y);
  }
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(tx, 0);
  ctx.transform(1, -0.048, -0.055, 1, 0, 0);
  if (index) {
    ctx.fillStyle = accent;
    ctx.fill(new Path2D("M-275 70H-104L-120 148H-291Z"));
    ctx.font = '900 italic 55px "Avenir Next", sans-serif';
    ctx.fillStyle = body;
    ctx.textAlign = "center";
    ctx.fillText(folio.toUpperCase(), -196, 130);
    ctx.textAlign = "left";
    ctx.fillStyle = title;
    ctx.font = '900 39px "Avenir Next Condensed",sans-serif';
    ctx.fillText("ALGORITHM DESIGN", -84, 124, 385);
  }
  // Measure the ink bounds so descenders and short second lines stay aligned.
  ctx.font = '165px Impact,"Avenir Next Condensed",sans-serif';
  const rows = lines.map((line) => {
    const m = ctx.measureText(line);
    const sx = Math.min(1.52, 529 / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight));
    const sy = Math.min(index ? 1.38 : 1.22, 0.8 + sx * 0.44);
    return { line, sx, sy, m, h: sy * (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) };
  });
  const gap = index ? 25 : 21;
  const total = rows.reduce((n, row) => n + row.h, 0) + gap * (rows.length - 1);
  let top = (index ? 382 : 330) - total / 2;
  for (const [i, { line, sx, sy, m, h }] of rows.entries()) {
    ctx.save();
    ctx.translate(-266, top + m.actualBoundingBoxAscent * sy);
    ctx.scale(sx, sy);
    ctx.fillStyle = dark ? "#090925" : "#ffffff";
    for (let d = 11; d >= 1; d--)
      ctx.fillText(line, m.actualBoundingBoxLeft + (d * 0.56) / sx, d / sy);
    ctx.fillStyle = i % 2 ? accent : title;
    ctx.fillText(line, m.actualBoundingBoxLeft, 0);
    ctx.restore();
    top += h + gap;
  }
  ctx.restore();

  // Sparkles and a pair of speed chevrons.
  ctx.save();
  ctx.translate(cx, 360);
  ctx.fillStyle = paper;
  for (const [x, y, r] of [
    [-204, -273, 30],
    [217, 237, 35],
    [234, -255, 17],
  ]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r);
    ctx.fill(new Path2D("M0 -1 Q.14 -.14 1 0 Q.14 .14 0 1 Q-.14 .14 -1 0 Q-.14 -.14 0 -1"));
    ctx.restore();
  }
  ctx.restore();
  ctx.save();
  ctx.fillStyle = accent;
  ctx.translate(tx + 157, 618);
  for (let i = 0; i < 3; i++) {
    ctx.fill(new Path2D("M0 0H25L42 24L20 48H-5L16 24Z"));
    ctx.translate(41, 0);
  }
  ctx.restore();
  const size = 553;
  return { ink, paper, x: cx - size / 2, size };
}
