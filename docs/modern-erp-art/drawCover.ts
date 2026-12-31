// Executed in Chrome by render.ts. Keep the layout independent of files and network access.
interface Cover {
  index: number;
  sheet: number;
  folio: string;
  lines: string[];
}
export function drawCover({ index, sheet, folio, lines }: Cover) {
  const width = 1280,
    height = 720;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const ink = "#101e32",
    paper = "#fff3d6",
    gold = "#ffbe0e",
    red = "#e83e1c",
    blue = "#044bc0",
    teal = "#006e6f";
  // Background, title, second line, illustration field and sweep accent.
  const palettes = [
    [paper, ink, red, blue, gold],
    [gold, ink, ink, red, paper],
    [blue, paper, gold, "#008d98", paper],
    ["#b0e1d5", ink, teal, blue, gold],
    [red, paper, ink, gold, paper],
    [paper, ink, blue, teal, red],
    [ink, paper, gold, blue, red],
    ["#56c9be", ink, ink, gold, paper],
    [paper, ink, red, gold, blue],
  ];
  const [field, primary, accent, side, stripe] = palettes[index % palettes.length];
  const draw = (path: string, fill: string) => {
    ctx.fillStyle = fill;
    ctx.fill(new Path2D(path));
  };
  ctx.fillStyle = field;
  ctx.fillRect(0, 0, width, height);
  // A sweeping curve and two stripes tie the series together.
  const sweep = new Path2D("M360 755 C970 651 575 182 1030 -10 L1320 -10 V755Z");
  ctx.save();
  ctx.translate(-54, 0);
  ctx.fillStyle = stripe;
  ctx.fill(sweep);
  ctx.translate(21, 0);
  ctx.fillStyle = field;
  ctx.fill(sweep);
  ctx.restore();
  ctx.fillStyle = side;
  ctx.fill(sweep);
  ctx.save();
  ctx.clip(sweep);
  ctx.fillStyle = ink;
  ctx.globalAlpha = 0.38;
  ctx.beginPath();
  for (let y = -8; y < 750; y += 11)
    for (let x = 335 + (y % 2) * 5.5; x < 1300; x += 11) {
      const radius = 4.6 * Math.max(0, 1 - Math.hypot(x - 1250, y - 680) / 615);
      if (radius > 0.5) {
        ctx.moveTo(x + radius, y);
        ctx.arc(x, y, radius, 0, Math.PI * 2);
      }
    }
  ctx.fill();
  ctx.restore();
  // Letterpress masthead.
  ctx.save();
  ctx.translate(65, 90);
  if (index === 0) ctx.scale(1.5, 1.5);
  const mark =
    field === gold || field === red
      ? [ink, paper, blue]
      : [red, gold, field === blue ? paper : blue];
  mark.forEach((color, x) => {
    ctx.save();
    ctx.translate(x * 22, 0);
    draw("M0 38 L15 0 H33 L18 38Z", color);
    ctx.restore();
  });
  if (index) {
    ctx.fillStyle = primary;
    ctx.font = "900 40px 'Avenir Next',Arial,sans-serif";
    ctx.letterSpacing = "-1.5px";
    ctx.fillText("MODERN ERP", 96, 34);
    ctx.translate(96 + ctx.measureText("MODERN ERP").width + 25, 0);
    draw("M0 46 L14 -8 H114 L100 46Z", primary);
    ctx.fillStyle = field;
    ctx.textAlign = "center";
    ctx.font = "900 37px 'Avenir Next',Arial,sans-serif";
    ctx.letterSpacing = "0px";
    ctx.fillText(folio, 57, 32);
  }
  ctx.restore();
  // Size the two lines by their printed widths, keeping a generous cap height.
  ctx.save();
  ctx.translate(65, index ? 403 : 366);
  ctx.transform(1, -0.05, -0.068, 1, 0, 0);
  ctx.font = '160px Impact, "Avenir Next Condensed", sans-serif';
  ctx.letterSpacing = ".2px";
  const measures = lines.map((t) => ctx.measureText(t));
  const sizes = measures.map((m) => Math.min(index ? 1.36 : 1.85, 573 / m.width));
  const scales = sizes.map((x) => Math.max(0.8, Math.min(index ? 1.3 : 1.75, Math.sqrt(x) * 1.06)));
  const heights = scales.map((s, j) => measures[j].actualBoundingBoxAscent * s);
  const gap = 21;
  for (let j = 0; j < lines.length; j++) {
    const m = measures[j],
      sy = scales[j];
    ctx.save();
    const firstBaseline = (heights[0] - heights[1] - gap) / 2;
    ctx.translate(0, firstBaseline + (j === 0 ? 0 : heights[1] + gap));
    ctx.scale(sizes[j], sy);
    ctx.fillStyle = j === 0 ? primary : accent;
    ctx.fillText(lines[j], m.actualBoundingBoxLeft, 0);
    ctx.restore();
  }
  ctx.restore();
  // Use the matching spot illustration as a paper cutout.
  const art = document.getElementById("art" + sheet) as HTMLImageElement;
  const tile = index ? (index - 1) % 9 : 0;
  const n = art.width / (index ? 3 : 1);
  const size = index ? 560 : 598,
    x = index ? 680 : 657,
    y = (height - size) / 2 - 2;
  const cut = canvas.cloneNode() as HTMLCanvasElement;
  const d = cut.getContext("2d")!;
  const placeArt = (target: CanvasRenderingContext2D) =>
    target.drawImage(art, (tile % 3) * n, Math.floor(tile / 3) * n, n, n, x, y, size, size);
  placeArt(d);
  d.globalCompositeOperation = "source-in";
  d.fillStyle = paper;
  d.fillRect(0, 0, width, height);
  const sticker = canvas.cloneNode() as HTMLCanvasElement;
  const s = sticker.getContext("2d")!;
  for (let k = 0; k < 60; k++) {
    s.drawImage(
      cut,
      Math.round(13 * Math.cos((k * Math.PI) / 30)),
      Math.round(13 * Math.sin((k * Math.PI) / 30)),
    );
  }
  ctx.shadowColor = ink;
  ctx.shadowOffsetX = 7;
  ctx.shadowOffsetY = 11;
  ctx.drawImage(sticker, 0, 0);
  ctx.shadowColor = "transparent";
  placeArt(ctx);
  // A subtle, deterministic paper grain.
  const print = ctx.getImageData(0, 0, width, height);
  const data = print.data;
  let seed = index + 1;
  for (let j = 0; j < data.length; j += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const delta = (seed / 4294967296 - 0.53) * 11;
    data[j] += delta;
    data[j + 1] += delta;
    data[j + 2] += delta;
  }
  ctx.putImageData(print, 0, 0);
  return canvas.toDataURL("image/jpeg", 0.84).split(",")[1];
}
