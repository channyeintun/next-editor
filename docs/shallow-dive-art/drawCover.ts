import type { Cover } from "../illustrated-thumbnails/placeArtwork";

export function drawCover({ index, folio, lines }: Cover) {
  const canvas = document.querySelector("canvas")!;
  const ctx = canvas.getContext("2d")!;
  const ink = "#082742",
    paper = "#fff8df",
    lemon = "#ffda38",
    aqua = "#64f1db",
    blue = "#113fae",
    coral = "#ff6744",
    lagoon = "#00727c",
    sea = "#008aa5";
  // Sky, headline, emphasis, water and the two crests.
  const palettes = [
    [ink, paper, lemon, blue, aqua, sea],
    [paper, ink, "#cc3724", lagoon, lemon, aqua],
    [lemon, ink, ink, blue, paper, sea],
    [blue, paper, aqua, ink, coral, sea],
    ["#aaf4e0", ink, blue, lagoon, paper, coral],
    [ink, paper, lemon, sea, aqua, blue],
    [paper, ink, blue, sea, coral, lemon],
    ["#ffa16c", ink, ink, blue, paper, aqua],
    [lagoon, paper, lemon, ink, aqua, sea],
    [lemon, ink, ink, lagoon, coral, paper],
    [blue, paper, lemon, sea, aqua, ink],
    ["#b3eafa", ink, "#b52e21", blue, paper, sea],
    [ink, paper, aqua, blue, lemon, coral],
    [paper, ink, lagoon, ink, sea, aqua],
  ];
  const [sky, primary, emphasis, water, foam, surf] = palettes[index % palettes.length];
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // The swell frames the illustration and runs out below the title.
  const wave = new Path2D(
    "M-20 755 V688 Q104 649 224 680 C514 746 777 672 794 363 C806 137 974 142 1006 -18 H1330 V755 Z",
  );
  for (const [n, color] of [foam, surf, water].entries()) {
    ctx.save();
    ctx.translate((n - 2) * 31, (n - 2) * 15);
    ctx.fillStyle = color;
    ctx.fill(wave);
    ctx.restore();
  }
  ctx.save();
  ctx.clip(wave);
  ctx.lineWidth = 4;
  ctx.strokeStyle = paper;
  for (const [x, y, r] of [
    [1036, 58, 21],
    [986, 96, 9],
    [1176, 80, 11],
    [1230, 43, 6],
    [643, 632, 18],
    [614, 678, 8],
    [676, 598, 8],
    [823, 681, 11],
    [1188, 667, 16],
    [1237, 615, 9],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 5;
  for (let y = 530; y < 880; y += 24) {
    ctx.beginPath();
    ctx.moveTo(430, y);
    ctx.bezierCurveTo(885, y + 210, 845, y - 210, 1320, y - 135);
    ctx.stroke();
  }
  ctx.restore();

  // Three waves mark this series, including the separately recorded opening.
  ctx.save();
  ctx.translate(63, index ? 91 : 57);
  for (const [i, color] of [
    primary,
    sky === ink || sky === blue || sky === lagoon ? aqua : sea,
    primary,
  ].entries()) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 8;
    ctx.stroke(new Path2D("M0 10 Q18 -3 36 10 T72 10"));
    if (i < 2) ctx.translate(0, 14);
  }
  if (index) {
    ctx.fillStyle = primary;
    ctx.font = "900 39px 'Avenir Next', Arial, sans-serif";
    ctx.letterSpacing = "-1.5px";
    const label = "AI: A SHALLOW DIVE";
    ctx.fillText(label, 95, 10);
    const x = 95 + ctx.measureText(label).width + 22;
    ctx.beginPath();
    ctx.roundRect(x, -31, 86, 53, 27);
    ctx.fill();
    ctx.fillStyle = sky;
    ctx.textAlign = "center";
    ctx.letterSpacing = "0px";
    ctx.fillText(folio, x + 43, 10);
  }
  ctx.restore();

  ctx.font = '160px Impact, "Avenir Next Condensed", sans-serif';
  const rows = lines.map((line) => {
    const m = ctx.measureText(line);
    const sx = Math.min(
      index ? 1.52 : 1.68,
      553 / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight),
    );
    const sy = index ? Math.max(0.82, Math.min(1.34, 1.14 * Math.sqrt(sx))) : 1.05;
    return {
      line,
      sx,
      sy,
      left: m.actualBoundingBoxLeft,
      ascent: m.actualBoundingBoxAscent * sy,
      descent: Math.max(0, m.actualBoundingBoxDescent * sy),
    };
  });
  const gap = 21;
  const total = rows.reduce((sum, r) => sum + r.ascent + r.descent, 0) + gap * (rows.length - 1);
  ctx.save();
  ctx.translate(62, index ? 393 : 378);
  ctx.transform(1, -0.033, -0.038, 1, 0, 0);
  let y = -total / 2;
  for (const [j, row] of rows.entries()) {
    y += row.ascent;
    ctx.save();
    ctx.translate(0, y);
    ctx.scale(row.sx, row.sy);
    ctx.fillStyle = j === 1 ? emphasis : primary;
    ctx.fillText(row.line, row.left, 0);
    ctx.restore();
    y += row.descent + gap;
  }
  ctx.restore();
  return { ink, paper, x: 684, size: 552 };
}
