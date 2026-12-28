// Rebuild with bun docs/shallow-dive-thumbnails/render.ts [my|vi|th] and Chrome.
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { localizedCovers, type LocalizedThumbnailLocale } from "./localized";

const latinFont = readFileSync(
  join(import.meta.dir, "../../public/fonts/space-grotesk-latin.woff2"),
  "base64",
);

const covers = [
  ["course", "AI အခြေခံ", "လေ့လာကြမယ်"],
  ["00-thanks", "သူငယ်ချင်းကို", "ကျေးဇူးတင်စကား"],
  ["01-rules", "စည်းမျဉ်းလား", "သင်ယူတာလား"],
  ["02-history", "AI ဘာလို့", "အခုမှ ခေတ်စားလဲ"],
  ["03-families", "AI အမျိုးအစား", "ဘယ်လို ခွဲမလဲ"],
  ["04-learning", "အိမ်ဈေးကို", "ခန့်မှန်းကြည့်မယ်"],
  ["05-math", "ဂဏန်းကနေ", "ဖြစ်နိုင်ခြေဆီ"],
  ["06-neurons", "Neuron တစ်လုံး", "ဘာတွက်သလဲ"],
  ["07-backprop", "ရှေ့ကို တွက်", "နောက်ပြန် တွက်"],
  ["08-loss", "Loss ဘာလို့", "ခုန်တက်သလဲ"],
  ["09-tokens", "မြန်မာစာကို", "ဘယ်လို ခွဲသလဲ"],
  ["10-embeddings", "စကားလုံးတွေ", "ဘယ်လောက် နီးလဲ"],
  ["11-attention", "ဘယ်စကားလုံးကို", "အလေးပေးမလဲ"],
  ["12-transformer", "Transformer ကို", "ဖွင့်ကြည့်မယ်"],
  ["13-cache", "အရင်စာတွေကို", "ပြန်တွက်ရသလား"],
  ["14-sampling", "AI က အဖြေကို", "ဘယ်လို ရွေးသလဲ"],
  ["15-size", "Model အရွယ်နဲ့", "လိုမယ့် memory"],
  ["16-training", "ဘာတွေကို", "ထပ်သင်ပေးမလဲ"],
  ["17-config", "တစ်ပတ်မှာ", "ဘယ်နှလှမ်းလဲ"],
  ["18-evaluation", "တတ်တာလား", "ကျက်ထားတာလား"],
  ["19-lora", "နည်းနည်းပဲ ပြင်ပြီး", "ထပ်သင်မယ်"],
  ["20-deployment", "ကိုယ့်စက်မှာ", "ဆံ့ပါ့မလား"],
  ["21-loop", "သင်ချိန်နဲ့", "ဖြေချိန်"],
  ["22-review", "၁၄ ခွန်း", "ဖြေနိုင်ပြီလား"],
] as const;

const ink = "#141917",
  paper = "#fffdf4",
  sun = "#ffda49",
  mint = "#79f3c4",
  sea = "#2954f5";

type ThumbnailLocale = "my" | LocalizedThumbnailLocale;

// The illustrations share the book's pool colours. Coordinates are in the right-hand 440px square.
function path(d: string, stroke = paper, width = 8, fill = "none") {
  return `<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="${fill}" stroke-linejoin="round" stroke-linecap="round"/>`;
}
function dot(x: number, y: number, r = 20, fill = sun) {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${ink}" stroke-width="6"/>`;
}
function text(x: number, y: number, s: string, size = 42, fill = ink) {
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle" dominant-baseline="central" font-weight="800">${s}</text>`;
}
function tile(x: number, y: number, w: number, h: number, fill = paper, label = "", size = 42) {
  const box = (offset: number, color: string) =>
    `<rect x="${x - w / 2 + offset}" y="${y - h / 2 + offset}" width="${w}" height="${h}" fill="${color}" rx="9" stroke="${ink}" stroke-width="6"/>`;
  return box(8, ink) + box(0, fill) + text(x, y, label, size);
}
function repeat(n: number, fn: (i: number) => string) {
  return Array.from({ length: n }, (_, i) => fn(i)).join("");
}
function graph(line: string, points: number[][]) {
  return (
    path("M36 38V389H421", paper, 6) +
    path(line, ink, 16) +
    path(line, sun, 7) +
    points.map(([x, y]) => dot(x, y, 17, paper)).join("")
  );
}
function blocks(labels: string[]) {
  return labels
    .map((label, i) => tile(220, 106 + i * 115, 316, 88, [paper, sun, mint][i], label))
    .join("");
}
function grid(
  rows: number,
  cols: number,
  step: number,
  left: number,
  top: number,
  fill: (i: number, j: number) => string,
) {
  return repeat(rows, (i) =>
    repeat(cols, (j) => tile(left + j * step, top + i * step, step - 11, step - 11, fill(i, j))),
  );
}
function illustration(key: string, locale: ThumbnailLocale) {
  const copy = locale === "my" ? undefined : localizedCovers[locale];
  switch (key) {
    case "course":
      return (
        repeat(3, (i) =>
          repeat(4, (j) =>
            path(`M54 ${98 + i * 120}L221 ${38 + j * 120}L386 ${150 + (i % 2) * 140}`, paper, 4),
          ),
        ) +
        repeat(3, (i) => dot(54, 98 + i * 120, 27, paper)) +
        repeat(4, (i) => dot(221, 38 + i * 120, 29, i === 2 ? mint : sun)) +
        dot(386, 150, 30, mint) +
        dot(386, 290, 30, mint)
      );
    case "00":
    case "01":
      return (
        tile(220, 268, 366, 232, sun) +
        path("M40 372L221 221L399 372", ink, 6) +
        path("M39 155L220 303L401 155Z", ink, 7, paper) +
        (key === "00"
          ? path("M220 251L120 148C54 62 166 -9 220 74C274 -9 386 62 320 148Z", ink, 7, "#ff7064")
          : dot(331, 117, 79, mint) + text(331, 117, "?", 104))
      );
    case "02":
      return (
        path("M138 70H335Q395 70 395 142T335 216H98Q35 216 35 291T98 365H300") +
        tile(133, 70, 185, 85, paper, "1950", 54) +
        tile(222, 216, 185, 85, mint, "2012", 54) +
        tile(305, 365, 185, 85, sun, "2017", 54)
      );
    case "03":
      return (
        tile(220, 220, 396, 355) +
        text(220, 98, "AI", 55) +
        tile(220, 263, 308, 226, mint) +
        text(220, 199, "ML", 52) +
        tile(220, 300, 220, 99, sun, "DL", 56)
      );
    case "04":
      return graph("M55 354L413 63", [
        [82, 308],
        [142, 310],
        [178, 238],
        [250, 172],
        [302, 171],
        [395, 54],
      ]);
    case "05":
      return (
        grid(2, 2, 112, 80, 166, (i) => (i ? paper : sun)) +
        text(80, 166, "1") +
        text(192, 166, "2") +
        text(80, 278, "3") +
        text(192, 278, "4") +
        text(284, 223, "×", 54, paper) +
        tile(367, 222, 99, 214, mint) +
        text(367, 166, "5") +
        text(367, 278, "7")
      );
    case "06":
      return (
        path("M55 80L240 219L55 355M240 219H394M240 219V58") +
        dot(55, 80, 42, paper) +
        dot(55, 355, 42, paper) +
        dot(240, 58, 32, mint) +
        dot(394, 219, 32, mint) +
        dot(240, 219, 82) +
        text(240, 212, "Σ", 92)
      );
    case "07":
      return (
        path("M44 104H396L336 44M396 104L336 164M396 333H44L104 273M44 333L104 393", ink, 24) +
        path("M44 104H396L336 44M396 104L336 164", sun, 12) +
        path("M396 333H44L104 273M44 333L104 393", mint, 12) +
        repeat(3, (i) => dot(67 + 151 * i, 219, 41, i === 1 ? sun : paper))
      );
    case "08":
      return (
        graph("M65 56Q239 640 410 56", [
          [65, 56],
          [410, 56],
          [125, 219],
          [201, 335],
          [238, 348],
        ]) + path("M65 56L362 198L162 289L269 340", mint, 7)
      );
    case "09":
      if (copy) {
        const tokenizers = ["GPT-2", "cl100k", "o200k"];
        return (
          tile(220, 98, 368, 122, sun, copy.tokenExample, 58) +
          copy.tokenCounts
            .map((count, index) => {
              const x = 80 + 140 * index;
              return (
                path(`M220 165L${x} 272`, paper, 5) +
                tile(x, 310, 114, 92, index === 2 ? mint : paper, String(count), 55) +
                text(x, 391, tokenizers[index], 29, paper)
              );
            })
            .join("")
        );
      }
      return (
        tile(220, 98, 368, 122, sun, "မြန်မာစာ", 54) +
        repeat(
          4,
          (i) =>
            path(`M220 165L${58 + 106 * i} 286`, paper, 5) +
            tile(
              58 + 106 * i,
              333,
              92,
              103,
              i === 2 ? mint : paper,
              ["မြ", "န်", "မာ", "စာ"][i],
              35,
            ),
        )
      );
    case "10":
      return (
        path("M36 38V389H421", paper, 5) +
        path("M36 389L203 58M36 389L264 76M36 389L398 304", sun, 8) +
        dot(203, 58, 24) +
        dot(264, 76, 24) +
        dot(398, 304, 24, mint)
      );
    case "11":
      return (
        path("M219 99L60 328", sun, 22) +
        path("M219 99V328", paper, 10) +
        path("M219 99L378 328", paper, 5) +
        dot(219, 99, 65, sun) +
        text(219, 99, "Q", 70) +
        repeat(3, (i) => tile(60 + 159 * i, 328, 107, 105, i ? paper : mint, "K", 63))
      );
    case "12":
      return repeat(
        3,
        (i) =>
          tile(252 - 30 * i, 104 + 110 * i, 318, 118, paper) +
          tile(330 - 30 * i, 104 + 110 * i, 162, 118, sun, "FFN", 38) +
          text(174 - 30 * i, 104 + 110 * i, "Attn", 37),
      );
    case "13":
      return (
        repeat(
          3,
          (i) =>
            tile(196, 91 + 120 * i, 325, 94, i === 2 ? sun : paper) +
            text(103, 91 + 120 * i, "K", 51) +
            text(275, 91 + 120 * i, "V", 51) +
            path(`M185 ${47 + 120 * i}v87`, ink, 5),
        ) + path("M362 330H407V94H370M393 72L370 94L393 116", mint, 9)
      );
    case "14":
      return (
        [305, 180, 100, 63]
          .map((h, i) => tile(63 + 103 * i, 374 - h / 2, 76, h, [sun, mint, paper, paper][i]))
          .join("") + path("M23 399H420", paper, 6)
      );
    case "15":
      return (
        tile(223, 215, 354, 344) +
        text(222, 126, "7B", 121) +
        text(222, 220, "FP16", 46) +
        tile(219, 315, 282, 104, sun, "14 GB", 68)
      );
    case "16":
      return blocks(copy?.trainingStages ?? ["Base", "SFT", "Assistant"]);
    case "17":
      return (
        grid(2, 4, 92, 78, 105, (i) => (i ? paper : sun)) +
        path("M74 255V280H355V255M220 280V324", paper, 6) +
        tile(220, 357, 251, 84, mint, copy?.update ?? "1 step", 48)
      );
    case "18":
      return (
        graph("M64 46Q114 355 401 356", []) +
        path("M67 48Q149 320 402 158", mint, 11) +
        dot(245, 219, 20, mint)
      );
    case "19":
      return (
        grid(4, 4, 55, 44, 132, () => paper) +
        text(268, 216, "+", 53, paper) +
        tile(327, 218, 48, 211, sun) +
        tile(375, 89, 148, 48, mint)
      );
    case "20":
      return (
        repeat(6, (i) => path(`M${84 + i * 55} 21V419M21 ${84 + i * 55}H419`, paper, 10)) +
        tile(220, 220, 322, 312, sun) +
        tile(220, 220, 239, 217, mint, "GPU", 73)
      );
    case "21":
      return (
        path("M68 160A164 164 0 0 1 372 160L383 89M372 160L302 144", sun, 14) +
        path("M372 280A164 164 0 0 1 68 280L57 351M68 280L138 296", mint, 14) +
        tile(220, 220, 171, 104, paper, "W", 76)
      );
    case "22":
      return (
        tile(218, 223, 301, 361) +
        tile(218, 43, 157, 62, sun) +
        repeat(
          3,
          (i) =>
            path(`M86 ${129 + 96 * i}l26 25 47 -55`, ink, 12) +
            path(`M193 ${130 + 96 * i}h121`, sea, 13),
        )
      );
    default:
      throw new Error(key);
  }
}

function thumbnail(file: string, top: string, bottom: string, locale: ThumbnailLocale) {
  const [key] = file.split("-");
  const copy = locale === "my" ? undefined : localizedCovers[locale];
  const fontFamily = copy?.fontFamily ?? 'Arial,"Noto Sans Myanmar","Myanmar Sangam MN",sans-serif';
  const bubbles = [
    [794, 128, 11],
    [849, 69, 17],
    [911, 105, 6],
    [1182, 75, 14],
    [1156, 112, 5],
    [1226, 588, 13],
    [767, 530, 8],
    [733, 578, 17],
    [890, 614, 8],
  ];
  return `<!doctype html><html lang="${locale}"><meta charset="utf-8"><style>
    @font-face{font-family:Space;font-weight:300 700;src:url(data:font/woff2;base64,${latinFont})}
    body{margin:0;background:${paper};color:${ink};font:700 28px Space,${fontFamily}}
    header{position:absolute;top:62px;left:66px;display:flex;align-items:center;gap:23px}
    strong{display:block;background:${sun};padding:10px 20px;font-size:30px;letter-spacing:.8px;border:4px solid;box-shadow:6px 6px}
    b{background:${ink};color:white;font-size:34px;padding:11px 20px}
    main{position:absolute;top:179px;height:346px;left:64px;display:flex;flex-direction:column;justify-content:center;white-space:nowrap;line-height:1.68;font-weight:700;font-size:92px;width:max-content}
    main div:last-child{color:${sea}}
    footer{position:absolute;top:618px;left:69px;color:white;display:flex;align-items:center;gap:20px;font-size:26px}
    footer span{font-size:24px;color:${sun}}
    aside{position:absolute;top:621px;right:67px;color:white;letter-spacing:-1px;font-size:32px}
    svg{display:block}
  </style><svg width="1280" height="720" xmlns="http://www.w3.org/2000/svg">
  <defs><pattern id="grid" width="34" height="34" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.9" fill="white" opacity=".23"/></pattern></defs>
  ${path("M-8 565q32 -19 64 0t64 0t64 0t64 0t64 0t64 0t64 0t64 0t64 0t64 0C805 555 627 224 807 60Q870 2 946 -9H1290V730H-8Z", ink, 5, sea)}
  <path d="M785 209Q840 36 1060 24H1290V571H779Z" fill="url(#grid)"/>
  ${bubbles.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" stroke="${paper}" fill="none" stroke-width="3"/>`).join("")}
  <g transform="translate(780 137)">${illustration(key, locale)}</g>
  </svg>
  <header><strong>A SHALLOW DIVE</strong><b>${key === "course" ? "VOL. 01" : "AI &nbsp;/&nbsp; " + key}</b></header>
  <main><div>${top}</div><div>${bottom}</div></main>
  <footer><span>${copy?.bookCredit ?? "မူရင်းစာအုပ်"}</span> Aung Zay Thant</footer><aside>Next Editor</aside></html>`;
}

const [locale = "my", ...extraArgs] = process.argv.slice(2);
if (extraArgs.length > 0 || (locale !== "my" && locale !== "vi" && locale !== "th")) {
  throw new Error("Usage: bun docs/shallow-dive-thumbnails/render.ts [my|vi|th]");
}

const output =
  locale === "my" ? import.meta.dir : join(import.meta.dir, `../shallow-dive-${locale}-thumbnails`);
mkdirSync(output, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  for (const [file, burmeseTop, burmeseBottom] of covers) {
    if (locale !== "my" && file === "00-thanks") continue;
    const [top, bottom] =
      locale === "my" || file === "00-thanks"
        ? [burmeseTop, burmeseBottom]
        : localizedCovers[locale].titles[file];
    const outputName =
      locale === "my" || file === "course" ? file : `shallow-dive-${locale}-${file}`;
    await page.setContent(thumbnail(file, top, bottom, locale));
    await page.evaluate(async () => {
      await document.fonts.ready;
      const title = document.querySelector("main")!;
      for (let size = 92; title.offsetWidth > 615 && size > 55; size--)
        title.style.fontSize = size + "px";
      if (title.offsetWidth > 615 || title.scrollHeight > title.offsetHeight)
        throw new Error(title.innerText);
    });
    await page.screenshot({ path: join(output, outputName + ".png") });
  }
} finally {
  await browser.close();
}
