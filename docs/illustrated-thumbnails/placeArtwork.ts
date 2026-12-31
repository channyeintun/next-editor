// Composited in Chrome after the course-specific art direction and typography.
export interface Cover {
  index: number;
  folio: string;
  lines: string[];
}
export interface Artwork {
  ink: string;
  paper: string;
  x: number;
  size: number;
}

interface Tile extends Artwork {
  sheet: number;
  tile: number;
  columns: number;
  index: number;
  format: "png" | "jpg";
}

export function placeArtwork({ index, sheet, tile, columns, ink, paper, size, x, format }: Tile) {
  const canvas = document.querySelector("canvas")!;
  const { width, height } = canvas;
  const ctx = canvas.getContext("2d")!;
  const art = document.getElementById("art" + sheet) as HTMLImageElement;
  const n = art.naturalWidth / columns;
  const y = (height - size) / 2 - 2;
  const cut = canvas.cloneNode() as HTMLCanvasElement;
  const d = cut.getContext("2d")!;
  const placeArt = (target: CanvasRenderingContext2D) =>
    target.drawImage(
      art,
      (tile % columns) * n,
      Math.floor(tile / columns) * n,
      n,
      n,
      x,
      y,
      size,
      size,
    );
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
  if (format === "png") return canvas.toDataURL("image/png").split(",")[1];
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
