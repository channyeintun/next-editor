// Builds the print-ready A4 Classroom Textbook & Workbook PDF for the
// Life, Learning & Career Mastery course (19 lessons across 5 modules).
//
// Usage:
//   bun docs/life-mastery-book/build-pdf.ts
//   bun docs/life-mastery-book/build-pdf.ts --out docs/life-mastery-course-print.pdf
//   bun docs/life-mastery-book/build-pdf.ts --html-only   # emit HTML without launching Chrome
//
// Design principles:
// - A4 duplex-safe margins (22mm binding gutter on inner edge, 16mm outer edge).
// - Print-friendly white background with subtle module accents (B&W photocopy safe).
// - All 201 dark-mode SVG slides automatically re-themed to crisp light-paper vectors.
// - All 38 whiteboard diagrams (19 concept frameworks + 19 worked quizzes) rendered as vector SVGs.
// - Full Burmese prose (organized into readable beat paragraphs), Key Takeaways,
//   fillable 15-minute classroom worksheets with writing lines, and References.
// - Two-pass Chrome PDF render so the printed Table of Contents has exact verified page numbers.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { chromium } from "playwright-core";
import { parse } from "yaml";

const ROOT = resolve(import.meta.dir, "../..");
const SCRIPTS_DIR = resolve(ROOT, "src/studio/scripts");
const DEFAULT_OUT_PDF = resolve(ROOT, "docs/life-mastery-course-print.pdf");
const DEBUG_HTML_PATH = resolve(ROOT, "docs/life-mastery-book/book.html");

interface ModuleInfo {
  id: number;
  en: string;
  my: string;
  accent: string;
  tint: string;
  border: string;
  tagline: string;
  description: string;
}

const MODULES: readonly ModuleInfo[] = [
  {
    id: 1,
    en: "Learning Mastery",
    my: "သင်ယူမှု စွမ်းရည်",
    accent: "#b45309",
    tint: "#fffbeb",
    border: "#f59e0b",
    tagline: "Learn faster, spot blindspots, build deliberate habits, and maximize real-world ROI.",
    description:
      "ဘဝနဲ့ အသက်မွေးဝမ်းကျောင်း တစ်ခုလုံးကို ပြောင်းလဲပေးမယ့် အခြေခံအကျဆုံး အုတ်မြစ်ဖြစ်တဲ့ မှန်ကန်စွာ သင်ယူနည်း၊ မသိသေးတာကို သိမြင်နည်း၊ Deliberate Practice နဲ့ လက်တွေ့အကျိုးအမြတ် (Learning ROI) တည်ဆောက်ပုံကို လေ့လာရမယ့် အပိုင်း ဖြစ်ပါတယ်။",
  },
  {
    id: 2,
    en: "Inner Foundation",
    my: "အတွင်းစိတ် အခြေခံအုတ်မြစ်",
    accent: "#0f766e",
    tint: "#f0fdfa",
    border: "#14b8a6",
    tagline:
      "Character, mental clarity, resilience through impermanence, attention mastery, and wise mentors.",
    description:
      "နည်းပညာနဲ့ အရည်အချင်း ဘယ်လောက်တော်တော် အတွင်းစိတ် အုတ်မြစ် မခိုင်မာရင် ရေရှည် မရပ်တည်နိုင်ပါဘူး။ ကိုယ်ကျင့်တရား၊ နီဝရဏတရား ၅ ပါး၊ လောကဓံခံနိုင်ရည်၊ Attention Economy နဲ့ ဆရာကောင်း ပတ်ဝန်းကျင်ကောင်း ရွေးချယ်တတ်မှုကို လေ့လာရမယ့် အပိုင်း ဖြစ်ပါတယ်။",
  },
  {
    id: 3,
    en: "Mindset & Thinking",
    my: "တွေးခေါ်ပုံနှင့် အမြင်ကျယ်မှု",
    accent: "#6d28d9",
    tint: "#f5f3ff",
    border: "#8b5cf6",
    tagline:
      "Balanced reading, cognitive biases, emotional intelligence, and connecting dots with open minds.",
    description:
      "ပိုမို ကြည်လင်တိကျတဲ့ ဆုံးဖြတ်ချက်တွေ ချနိုင်ဖို့ သုတနဲ့ ရသ မျှတစွာ စာဖတ်ခြင်း၊ System 1 vs. System 2 နဲ့ Cognitive Biases များ၊ Emotional Intelligence (EQ) နဲ့ အမြင်ကျယ်စွာ Signal စစ်ထုတ် Dots ချိတ်ဆက်တတ်မှုကို လေ့လာရမယ့် အပိုင်း ဖြစ်ပါတယ်။",
  },
  {
    id: 4,
    en: "People & Communication",
    my: "လူမှုဆက်ဆံရေးနှင့် ပြောဆိုဆက်သွယ်မှု",
    accent: "#1d4ed8",
    tint: "#eff6ff",
    border: "#3b82f6",
    tagline:
      "Expanding your Luck Surface Area through empathy, depth, warmth, and giver networking.",
    description:
      "ဘဝရဲ့ အကြီးမားဆုံး အခွင့်အလမ်းတွေဟာ လူတွေကနေတစ်ဆင့် ရောက်လာတတ်ပါတယ်။ People Skills၊ Luck Surface Area၊ နက်နဲနွေးထွေးတဲ့ ပြောဆိုဆက်ဆံရေး၊ Presentation၊ Interview နဲ့ Giver Networking အတတ်ပညာတွေကို လေ့လာရမယ့် အပိုင်း ဖြစ်ပါတယ်။",
  },
  {
    id: 5,
    en: "Career, Systems & Strategy",
    my: "အသက်မွေးဝမ်းကျောင်း၊ စနစ်များနှင့် မဟာဗျူဟာ",
    accent: "#15803d",
    tint: "#f0fdf4",
    border: "#22c55e",
    tagline:
      "Career portfolios, understanding education & money systems, and strategic thinking via Game Theory.",
    description:
      "လက်တွေ့ ကမ္ဘာကြီးရဲ့ စနစ်တွေထဲမှာ အောင်မြင်စွာ ရပ်တည်နိုင်ဖို့ Career Portfolio တည်ဆောက်ခြင်း၊ ပညာရေးနဲ့ ငွေကြေးဘဏ်စနစ်ရဲ့ သမိုင်းကို နားလည်ခြင်းနဲ့ Reality vs. Perspective၊ Game Theory မဟာဗျူဟာ အမြင်တို့ကို ပေါင်းစည်းလေ့လာရမယ့် နောက်ဆုံးအပိုင်း ဖြစ်ပါတယ်။",
  },
];

interface LessonMeta {
  number: number;
  slug: string;
  moduleId: number;
  anchor: string;
}

const LESSON_METAS: readonly LessonMeta[] = [
  {
    number: 1,
    slug: "life-mastery-01-feynman-technique",
    moduleId: 1,
    anchor: "Notebook of Things I Don't Know About",
  },
  {
    number: 2,
    slug: "life-mastery-02-knowns-unknowns",
    moduleId: 1,
    anchor: "Dual Burden of Incompetence",
  },
  {
    number: 3,
    slug: "life-mastery-03-ten-thousand-hours-habits",
    moduleId: 1,
    anchor: "1.01 ^ 365 = 37.78x  ·  Deliberate Practice",
  },
  {
    number: 4,
    slug: "life-mastery-04-learning-roi-execution",
    moduleId: 1,
    anchor: "Real Value = Knowledge × Execution",
  },
  {
    number: 5,
    slug: "life-mastery-05-morals-ethics-discipline",
    moduleId: 2,
    anchor: "10 × 0 = 0  ·  Character Ethic & Bright-Line Rules",
  },
  {
    number: 6,
    slug: "life-mastery-06-mental-hindrances-clarity",
    moduleId: 2,
    anchor: "Name It to Tame It  ·  5 Water Bowls",
  },
  {
    number: 7,
    slug: "life-mastery-07-impermanence-resilience",
    moduleId: 2,
    anchor: "Suffering = Pain × Resistance",
  },
  {
    number: 8,
    slug: "life-mastery-08-fulfillment-attention-economy",
    moduleId: 2,
    anchor: "Spike → Crash  ·  Friction → Flow",
  },
  {
    number: 9,
    slug: "life-mastery-09-choosing-mentors",
    moduleId: 2,
    anchor: "Critical Prism  ·  Skin in the Game",
  },
  {
    number: 10,
    slug: "life-mastery-10-balanced-reading",
    moduleId: 3,
    anchor: "1-for-1 Balanced Reading Diet",
  },
  {
    number: 11,
    slug: "life-mastery-11-system1-system2-biases",
    moduleId: 3,
    anchor: "High IQ ≠ Immunity to Cognitive Biases",
  },
  {
    number: 12,
    slug: "life-mastery-12-emotional-intelligence",
    moduleId: 3,
    anchor: "Low Road (~12ms)  vs.  90-Second Chemical Rule",
  },
  {
    number: 13,
    slug: "life-mastery-13-open-mindedness-dots",
    moduleId: 3,
    anchor: "The Map is Not the Territory",
  },
  {
    number: 14,
    slug: "life-mastery-14-people-skills-luck",
    moduleId: 4,
    anchor: "Luck Surface Area = Doing × Telling",
  },
  {
    number: 15,
    slug: "life-mastery-15-effective-communication",
    moduleId: 4,
    anchor: "Warmth × Competence  ·  Depth Before Polish",
  },
  {
    number: 16,
    slug: "life-mastery-16-soft-skills-networking",
    moduleId: 4,
    anchor: "Dig Your Well Before You're Thirsty",
  },
  {
    number: 17,
    slug: "life-mastery-17-career-portfolio-job-hunt",
    moduleId: 5,
    anchor: "Permanent Beta  ·  3x Career Capital",
  },
  {
    number: 18,
    slug: "life-mastery-18-history-systems-money",
    moduleId: 5,
    anchor: "Passive Consumer → Value Producer",
  },
  {
    number: 19,
    slug: "life-mastery-19-reality-game-theory",
    moduleId: 5,
    anchor: "Nash Equilibrium (၁, ၁)  vs.  Pareto Optimum (၃, ၃)",
  },
];

interface SlideSpec {
  id: string;
  name?: string;
  content: string;
}

interface WhiteboardAsset {
  id: string;
  kind: "text" | "rectangle" | "freedraw";
  x: number;
  y: number;
  width: number;
  height: number;
  text?: string;
  align?: "left" | "center" | "right";
  fontSize?: number;
  strokeColor?: string;
  backgroundColor?: string;
  fillStyle?: string;
  rounded?: boolean;
  stroke?: string;
}

interface SceneSource {
  title: string;
  url: string;
}

interface SceneAction {
  type: string;
  slideId?: string;
  clear?: boolean;
  upsertIds?: string[];
  text?: string;
}

interface SceneSpec {
  id: string;
  chapter: string;
  narration: string;
  sources?: SceneSource[];
  actions?: SceneAction[];
}

interface ParsedLesson {
  meta: LessonMeta;
  module: ModuleInfo;
  rawTitle: string;
  shortTitle: string;
  notesMd: string;
  editorTypeText: string;
  slides: Map<string, SlideSpec>;
  whiteboardAssets: Map<string, WhiteboardAsset>;
  scenes: SceneSpec[];
  uniqueSources: SceneSource[];
}

// ---------- Helpers ----------

const MY_DIGITS = ["၀", "၁", "၂", "၃", "၄", "၅", "၆", "၇", "၈", "၉"];
function toMyNum(n: number): string {
  return String(n).replace(/\d/g, (d) => MY_DIGITS[Number(d)]);
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function escHtml(s: string): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ---------- Dark-to-Light Print Color Engine for SVG Slides ----------

function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace("#", "").trim().toLowerCase();
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;
  return [h * 360, s, l];
}

type HueBucket =
  | "red"
  | "orange"
  | "amber"
  | "lime"
  | "green"
  | "teal"
  | "sky"
  | "blue"
  | "violet"
  | "pink";

function hueBucket(h: number): HueBucket {
  if (h < 14 || h >= 342) return "red";
  if (h < 34) return "orange";
  if (h < 58) return "amber";
  if (h < 95) return "lime";
  if (h < 160) return "green";
  if (h < 185) return "teal";
  if (h < 212) return "sky";
  if (h < 245) return "blue";
  if (h < 298) return "violet";
  return "pink";
}

// High-contrast ink colors for text on white / light-pastel paper (WCAG AAA >= 6.5:1)
const TEXT_INK: Record<HueBucket, string> = {
  red: "#b91c1c",
  orange: "#c2410c",
  amber: "#b45309",
  lime: "#4d7c0f",
  green: "#047857",
  teal: "#0f766e",
  sky: "#0369a1",
  blue: "#1d4ed8",
  violet: "#6d28d9",
  pink: "#be185d",
};

// Crisp print borders & chart strokes
const STROKE_INK: Record<HueBucket, string> = {
  red: "#dc2626",
  orange: "#ea580c",
  amber: "#d97706",
  lime: "#65a30d",
  green: "#059669",
  teal: "#0d9488",
  sky: "#0284c7",
  blue: "#2563eb",
  violet: "#7c3aed",
  pink: "#db2777",
};

// Soft paper tints for converted dark outer cards (barely uses toner, clear visual grouping)
const TINT_SOFT: Record<HueBucket, string> = {
  red: "#fef2f2",
  orange: "#fff7ed",
  amber: "#fffbeb",
  lime: "#f7fee7",
  green: "#ecfdf5",
  teal: "#f0fdfa",
  sky: "#f0f9ff",
  blue: "#eff6ff",
  violet: "#f5f3ff",
  pink: "#fdf2f8",
};

// Slightly stronger pastel tints for nested dark boxes / pills
const TINT_MID: Record<HueBucket, string> = {
  red: "#fee2e2",
  orange: "#ffedd5",
  amber: "#fef3c7",
  lime: "#ecfccb",
  green: "#d1fae5",
  teal: "#ccfbf1",
  sky: "#e0f2fe",
  blue: "#dbeafe",
  violet: "#ede9fe",
  pink: "#fce7f3",
};

// Vivid chart bar / solid badge fills (print well in color and distinct in grayscale)
const SOLID_ACCENT: Record<HueBucket, string> = {
  red: "#dc2626",
  orange: "#ea580c",
  amber: "#f59e0b",
  lime: "#65a30d",
  green: "#16a34a",
  teal: "#0d9488",
  sky: "#0284c7",
  blue: "#2563eb",
  violet: "#7c3aed",
  pink: "#db2777",
};

function mapTextColor(hex: string): string {
  const lc = hex.toLowerCase();
  // Pure #fff / #ffffff in these slides is ONLY used inside solid colored notification/node badges
  if (lc === "#fff" || lc === "#ffffff") return "#ffffff";
  if (lc === "#f8fafc" || lc === "#e2e8f0") return "#0f172a";
  if (lc === "#cbd5e1") return "#334155";
  if (lc === "#94a3b8") return "#475569";
  if (lc === "#64748b") return "#475569";

  const [r, g, b] = hexToRgb(lc);
  const [h, s, l] = rgbToHsl(r, g, b);

  // Already dark ink (e.g., #0b1120, #052e16, #0c4a6e on bright pills): keep crisp dark!
  if (l < 0.25) return "#0f172a";
  // Neutral grays
  if (s < 0.16) return l > 0.65 ? "#0f172a" : "#334155";
  return TEXT_INK[hueBucket(h)];
}

function mapStrokeColor(hex: string): string {
  const lc = hex.toLowerCase();
  if (lc === "#fff" || lc === "#ffffff") return "#ffffff";
  if (lc === "#f8fafc" || lc === "#e2e8f0") return "#334155";
  if (lc === "#cbd5e1") return "#64748b";
  if (lc === "#94a3b8") return "#64748b";
  if (lc === "#64748b") return "#94a3b8";
  if (lc === "#475569") return "#94a3b8";
  if (lc === "#334155") return "#cbd5e1";
  if (lc === "#1e293b" || lc === "#0f172a" || lc === "#0b1120") return "#cbd5e1";

  const [r, g, b] = hexToRgb(lc);
  const [h, s, l] = rgbToHsl(r, g, b);
  if (s < 0.16) return l > 0.6 ? "#475569" : "#94a3b8";
  return STROKE_INK[hueBucket(h)];
}

function mapShapeFillColor(hex: string, isCanvasBg = false): string {
  const lc = hex.toLowerCase();
  if (isCanvasBg || lc === "#0b1120") return "#ffffff";
  if (lc === "#0f172a") return "#f8fafc";
  if (lc === "#1e293b") return "#f1f5f9";
  if (lc === "#334155") return "#e2e8f0";
  if (lc === "#475569") return "#cbd5e1";
  if (lc === "#64748b") return "#94a3b8";
  if (lc === "#94a3b8") return "#64748b";
  if (lc === "#cbd5e1") return "#e2e8f0";
  if (lc === "#e2e8f0") return "#e2e8f0";
  if (lc === "#f8fafc" || lc === "#fff" || lc === "#ffffff") {
    return "#f1f5f9";
  }

  const [r, g, b] = hexToRgb(lc);
  const [h, s, l] = rgbToHsl(r, g, b);
  const bucket = hueBucket(h);

  // Dark slate-blue / dark card backgrounds
  if (l < 0.3) {
    if (s < 0.2) {
      return l < 0.15 ? "#f8fafc" : "#f1f5f9";
    }
    return l < 0.17 ? TINT_SOFT[bucket] : TINT_MID[bucket];
  }

  // Soft pastel shape fills -> keep soft pastel
  if (l >= 0.72) {
    return TINT_MID[bucket];
  }

  // Vivid mid-tone accent fills (bars, badges, circles, arrows) -> keep vibrant & print-crisp!
  // Slightly soften amber/green/sky if dark text might sit on them (checked: #f59e0b, #34d399, #38bdf8 all have >7:1 with #0f172a!)
  if (lc === "#f59e0b" || lc === "#fbbf24") return "#fbbf24";
  if (lc === "#34d399" || lc === "#4ade80") return "#4ade80";
  if (lc === "#38bdf8" || lc === "#7dd3fc") return "#38bdf8";
  return SOLID_ACCENT[bucket];
}

function mapStopColor(hex: string): string {
  const lc = hex.toLowerCase();
  if (lc === "#0b1120") return "#bae6fd";
  if (lc === "#0e2a3a") return "#e0f2fe";
  return mapShapeFillColor(lc);
}

function transformCssBlock(css: string, svgUid: string): string {
  // 1. Remove @keyframes and @media prefers-reduced-motion blocks completely
  let out = "";
  let i = 0;
  while (i < css.length) {
    if (css.startsWith("@keyframes", i) || css.startsWith("@media", i)) {
      const openBrace = css.indexOf("{", i);
      if (openBrace === -1) break;
      let depth = 1;
      let j = openBrace + 1;
      while (j < css.length && depth > 0) {
        if (css[j] === "{") depth++;
        else if (css[j] === "}") depth--;
        j++;
      }
      i = j;
    } else {
      out += css[i];
      i++;
    }
  }

  // 2. Transform each CSS rule: scope selector to #svgUid, remove animations, re-theme colors
  out = out.replace(/([^{}]+)\{([^{}]*)\}/g, (_match, rawSelector: string, rawDecls: string) => {
    const selectors = rawSelector
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (selectors.length === 0) return "";

    const isBgRule = selectors.some((s) => s === ".bg");
    const isTextRule =
      !isBgRule &&
      selectors.some((s) =>
        /^\.(title|h1|h2|h3|body|sub|tag|num|label|small|caption|mono|quote|k|v|txt)/.test(s),
      );

    const decls = rawDecls
      .split(";")
      .map((d) => d.trim())
      .filter(Boolean)
      .filter((d) => {
        const key = d.split(":")[0]?.trim().toLowerCase() || "";
        if (key === "animation" || key.startsWith("animation-")) return false;
        if (key === "stroke-dashoffset") return false;
        // Strip single-number draw-reveal dasharrays (e.g., stroke-dasharray:1200 or :1)
        if (key === "stroke-dasharray") {
          const val = d.split(":")[1]?.trim() || "";
          if (/^\d+(\.\d+)?$/.test(val)) return false;
        }
        return true;
      })
      .map((d) => {
        const colon = d.indexOf(":");
        if (colon === -1) return d;
        const prop = d.slice(0, colon).trim().toLowerCase();
        let val = d.slice(colon + 1).trim();
        if (prop === "fill") {
          val = val.replace(/#[0-9a-fA-F]{3,6}\b/g, (hex) =>
            isBgRule ? "#ffffff" : isTextRule ? mapTextColor(hex) : mapShapeFillColor(hex),
          );
        } else if (prop === "stroke") {
          val = val.replace(/#[0-9a-fA-F]{3,6}\b/g, (hex) => mapStrokeColor(hex));
        }
        return `${prop}:${val}`;
      });

    if (decls.length === 0) return "";
    const scopedSel = selectors.map((s) => `#${svgUid} ${s}`).join(", ");
    return `${scopedSel} { ${decls.join("; ")}; }`;
  });

  return out;
}

function convertSlideSvgToLightPrint(rawSvg: string, svgUid: string): string {
  let svg = rawSvg.trim();

  // 1. Add unique id and responsive print sizing on root <svg>
  svg = svg.replace(/<svg\b([^>]*)>/i, (_m, attrs: string) => {
    let cleanAttrs = attrs.replace(/\sstyle="[^"]*"/i, "").replace(/\sid="[^"]*"/i, "");
    return `<svg id="${svgUid}" class="slide-svg"${cleanAttrs}>`;
  });

  // 2. Scope internal SVG id="..." and url(#...) references (e.g. gradients, markers)
  const internalIds = new Set<string>();
  for (const m of svg.matchAll(/<(?!svg\b)[a-zA-Z0-9_-]+[^>]*\bid="([^"]+)"/g)) {
    internalIds.add(m[1]);
  }
  for (const id of internalIds) {
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    svg = svg.replace(new RegExp(`\\bid="${escaped}"`, "g"), `id="${svgUid}-${id}"`);
    svg = svg.replace(new RegExp(`url\\(#${escaped}\\)`, "g"), `url(#${svgUid}-${id})`);
  }

  // 3. Transform <style>...</style> blocks
  svg = svg.replace(/<style>([\s\S]*?)<\/style>/gi, (_m, css: string) => {
    return `<style>${transformCssBlock(css, svgUid)}</style>`;
  });

  // 4. Hide blinking terminal cursor <tspan class="cur">|</tspan> cleanly (optional: keep subtle)
  svg = svg.replace(/<tspan\b[^>]*class="cur"[^>]*>[^<]*<\/tspan>/gi, "");

  // 5. Transform inline colors on SVG elements based on tag type
  svg = svg.replace(/<([a-zA-Z0-9_-]+)(\s[^>]*)?>/g, (full, tagName: string, attrs?: string) => {
    if (!attrs) return full;
    const tag = tagName.toLowerCase();
    if (tag === "svg" || tag === "style") return full;

    const isText = tag === "text" || tag === "tspan";
    const isStop = tag === "stop";
    const isFullBgRect =
      tag === "rect" &&
      (/\bclass="[^"]*\bbg\b[^"]*"/.test(attrs) ||
        (/\bwidth="1600"/.test(attrs) && /\bheight="900"/.test(attrs)));

    let updated = attrs;

    // Replace fill="#..."
    updated = updated.replace(/\bfill="(#[0-9a-fA-F]{3,6})"/gi, (_m, hex: string) => {
      const mapped = isText ? mapTextColor(hex) : mapShapeFillColor(hex, isFullBgRect);
      return `fill="${mapped}"`;
    });

    // Replace stroke="#..."
    updated = updated.replace(/\bstroke="(#[0-9a-fA-F]{3,6})"/gi, (_m, hex: string) => {
      return `stroke="${mapStrokeColor(hex)}"`;
    });

    // Replace stop-color="#..."
    if (isStop) {
      updated = updated.replace(/\bstop-color="(#[0-9a-fA-F]{3,6})"/gi, (_m, hex: string) => {
        return `stop-color="${mapStopColor(hex)}"`;
      });
    }

    // Replace inline style="..." fill/stroke colors and strip animation
    updated = updated.replace(/\bstyle="([^"]*)"/gi, (_m, styleStr: string) => {
      const parts = styleStr
        .split(";")
        .map((p) => p.trim())
        .filter(Boolean)
        .filter((p) => !p.toLowerCase().startsWith("animation"))
        .map((p) => {
          const colon = p.indexOf(":");
          if (colon === -1) return p;
          const k = p.slice(0, colon).trim().toLowerCase();
          let v = p.slice(colon + 1).trim();
          if (k === "fill") {
            v = v.replace(/#[0-9a-fA-F]{3,6}\b/g, (hex) =>
              isText ? mapTextColor(hex) : mapShapeFillColor(hex, isFullBgRect),
            );
          } else if (k === "stroke") {
            v = v.replace(/#[0-9a-fA-F]{3,6}\b/g, (hex) => mapStrokeColor(hex));
          }
          return `${k}:${v}`;
        });
      return `style="${parts.join(";")}"`;
    });

    return `<${tagName}${updated}>`;
  });

  return svg;
}

// ---------- Whiteboard Vector SVG Renderer ----------

function strokePathD(stroke: string, x: number, y: number, w: number, h: number): string {
  const p = (px: number, py: number) => `${(x + px).toFixed(1)},${(y + py).toFixed(1)}`;
  switch (stroke) {
    case "arrow-right":
      return `M ${p(0, h * 0.5)} L ${p(w, h * 0.5)} M ${p(w * 0.72, h * 0.22)} L ${p(w, h * 0.5)} L ${p(w * 0.72, h * 0.78)}`;
    case "arrow-left":
      return `M ${p(w, h * 0.5)} L ${p(0, h * 0.5)} M ${p(w * 0.28, h * 0.22)} L ${p(0, h * 0.5)} L ${p(w * 0.28, h * 0.78)}`;
    case "arrow-down":
      return `M ${p(w * 0.5, 0)} L ${p(w * 0.5, h)} M ${p(w * 0.22, h * 0.72)} L ${p(w * 0.5, h)} L ${p(w * 0.78, h * 0.72)}`;
    case "arrow-up":
      return `M ${p(w * 0.5, h)} L ${p(w * 0.5, 0)} M ${p(w * 0.22, h * 0.28)} L ${p(w * 0.5, 0)} L ${p(w * 0.78, h * 0.28)}`;
    case "check":
      return `M ${p(w * 0.1, h * 0.52)} L ${p(w * 0.4, h * 0.86)} L ${p(w * 0.94, h * 0.12)}`;
    default:
      return `M ${p(0, h * 0.5)} L ${p(w, h * 0.5)}`;
  }
}

function renderWhiteboardSvg(assets: WhiteboardAsset[], uid: string): string {
  if (assets.length === 0) return "";

  const pad = 28;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const a of assets) {
    const x1 = a.x;
    const y1 = a.y;
    const x2 = a.x + Math.max(a.width || 0, 20);
    const y2 = a.y + Math.max(a.height || 0, (a.fontSize || 24) * 1.4);
    if (x1 < minX) minX = x1;
    if (y1 < minY) minY = y1;
    if (x2 > maxX) maxX = x2;
    if (y2 > maxY) maxY = y2;
  }

  const vx = Math.floor(minX - pad);
  const vy = Math.floor(minY - pad);
  const vw = Math.ceil(maxX - minX + pad * 2);
  const vh = Math.ceil(maxY - minY + pad * 2);

  // Build subtle hatch patterns for any hachure-filled boxes
  const patterns: string[] = [];
  const bgColorToPat = new Map<string, string>();
  const getHatchId = (bg: string): string => {
    const key = bg.toLowerCase();
    const existing = bgColorToPat.get(key);
    if (existing) return existing;
    const id = `${uid}-h${bgColorToPat.size}`;
    bgColorToPat.set(key, id);
    patterns.push(
      `<pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
        `<rect width="10" height="10" fill="${bg}" fill-opacity="0.42"/>` +
        `<line x1="0" y1="0" x2="0" y2="10" stroke="${bg}" stroke-width="3.2" stroke-opacity="0.72"/>` +
        `</pattern>`,
    );
    return id;
  };

  // Render rectangles first, then freedraw strokes, then text on top so text is never occluded
  const rects = assets.filter((a) => a.kind === "rectangle");
  const strokes = assets.filter((a) => a.kind === "freedraw");
  const texts = assets.filter((a) => a.kind === "text");

  const parts: string[] = [];

  for (const r of rects) {
    const stroke = r.strokeColor || "#334155";
    let fill = "#ffffff";
    if (r.backgroundColor && r.backgroundColor !== "transparent") {
      fill =
        r.fillStyle === "hachure" ? `url(#${getHatchId(r.backgroundColor)})` : r.backgroundColor;
    }
    const rx = r.rounded ? 12 : 4;
    parts.push(
      `<rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="2.6"/>`,
    );
  }

  for (const s of strokes) {
    const stroke = s.strokeColor || "#334155";
    const d = strokePathD(s.stroke || "arrow-right", s.x, s.y, s.width, s.height);
    parts.push(
      `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`,
    );
  }

  for (const t of texts) {
    const fill = t.strokeColor || "#0f172a";
    const fs = Math.round((t.fontSize || 26) * 0.88);
    const align = t.align || "left";
    const anchor = align === "center" ? "middle" : align === "right" ? "end" : "start";
    const tx = align === "center" ? t.x + t.width / 2 : align === "right" ? t.x + t.width : t.x;
    const lines = String(t.text || "").split("\n");
    const lineHeight = fs * 1.4;
    const totalH = lines.length * lineHeight;
    const startY = t.y + Math.max(fs, (t.height - totalH) / 2 + fs * 0.85);
    const fw = (t.fontSize || 26) >= 32 ? 700 : 600;

    for (let li = 0; li < lines.length; li++) {
      parts.push(
        `<text x="${tx.toFixed(1)}" y="${(startY + li * lineHeight).toFixed(1)}" text-anchor="${anchor}" ` +
          `font-family="'Noto Sans Myanmar', 'Inter', system-ui, sans-serif" font-size="${fs}" font-weight="${fw}" fill="${fill}">` +
          `${escHtml(lines[li])}</text>`,
      );
    }
  }

  return (
    `<svg class="wb-svg" xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}">` +
    (patterns.length ? `<defs>${patterns.join("")}</defs>` : "") +
    `<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="#ffffff"/>` +
    parts.join("") +
    `</svg>`
  );
}

// ---------- Narration Paragraph Builder ----------

function narrationToParagraphs(raw: string): string[] {
  const normalized = raw.replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  // Split along [[mark:...]] topical beats so paragraphs follow the teacher's natural rhythm
  const beats = normalized
    .split(/\[\[mark:[^\]]+\]\]/g)
    .map((b) => b.trim())
    .filter(Boolean);

  const paragraphs: string[] = [];
  let buffer = "";

  for (const beat of beats) {
    if (!buffer) {
      buffer = beat;
    } else if (buffer.length < 230 && buffer.length + beat.length < 620) {
      buffer = `${buffer} ${beat}`;
    } else {
      paragraphs.push(buffer);
      buffer = beat;
    }
  }
  if (buffer) paragraphs.push(buffer);
  return paragraphs;
}

// ---------- Simple Markdown Renderer for notes.md & Worksheets ----------

function renderInlineMd(text: string): string {
  let out = escHtml(text);
  // Bold **...**
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  // Inline code `...`
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  return out;
}

function renderNotesMarkdown(md: string): string {
  const lines = md.split("\n");
  const out: string[] = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      out.push("</ul>");
      inUl = false;
    }
    if (inOl) {
      out.push("</ol>");
      inOl = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeLists();
      continue;
    }
    if (line.startsWith("# ")) continue; // skip duplicate lesson title
    if (line.startsWith("## ")) {
      closeLists();
      out.push(`<h4 class="notes-h">${renderInlineMd(line.slice(3).trim())}</h4>`);
      continue;
    }
    if (line.startsWith("### ")) {
      closeLists();
      out.push(`<h5 class="notes-h5">${renderInlineMd(line.slice(4).trim())}</h5>`);
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      if (inOl) {
        out.push("</ol>");
        inOl = false;
      }
      if (!inUl) {
        out.push('<ul class="notes-ul">');
        inUl = true;
      }
      out.push(`<li>${renderInlineMd(line.replace(/^[-*]\s+/, ""))}</li>`);
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      if (inUl) {
        out.push("</ul>");
        inUl = false;
      }
      if (!inOl) {
        out.push('<ol class="notes-ol">');
        inOl = true;
      }
      out.push(`<li>${renderInlineMd(line.replace(/^\d+\.\s+/, ""))}</li>`);
      continue;
    }
    closeLists();
    out.push(`<p class="notes-p">${renderInlineMd(line)}</p>`);
  }
  closeLists();
  return out.join("\n");
}

function renderWorksheetMarkdown(md: string): string {
  const lines = md.split("\n");
  const out: string[] = [];
  let inUl = false;

  const closeList = () => {
    if (inUl) {
      out.push("</ul>");
      inUl = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      continue;
    }
    if (line.startsWith("## ") || line.startsWith("### ")) {
      closeList();
      const title = line.replace(/^#{2,3}\s+/, "").trim();
      out.push(`<h4 class="ws-subhead">${renderInlineMd(title)}</h4>`);
      continue;
    }

    const bulletMatch = line.match(/^(?:[-*]|\d+\.)\s+(.*)$/);
    const content = bulletMatch ? bulletMatch[1] : line;

    // Detect fillable blank prompts (ends with `:` or `:**` or contains `___`)
    const isFillPrompt = /:\s*(\*\*)?$/.test(content) || content.includes("___");

    if (isFillPrompt) {
      closeList();
      // Replace ___ with crisp inline fill-in underscores
      let rendered = renderInlineMd(content).replace(
        /_{2,}/g,
        `<span class="inline-blank"></span>`,
      );
      const needsLineAfter = /:\s*(<\/strong>)?$/.test(rendered);
      out.push(
        `<div class="ws-prompt">` +
          `<div class="ws-prompt-label">${rendered}</div>` +
          (needsLineAfter ? `<div class="ws-write-line"></div>` : "") +
          `</div>`,
      );
      continue;
    }

    if (bulletMatch) {
      if (!inUl) {
        out.push(`<ul class="ws-list">`);
        inUl = true;
      }
      out.push(`<li>${renderInlineMd(content)}</li>`);
    } else {
      closeList();
      out.push(`<p class="ws-p">${renderInlineMd(content)}</p>`);
    }
  }
  closeList();
  return out.join("\n");
}

function splitNotesAndExercise(notesMd: string): {
  summaryMd: string;
  exerciseTitle: string;
  exerciseMd: string;
} {
  const lines = notesMd.split("\n");
  const idx = lines.findIndex((l) => l.startsWith("## ") && l.includes("လက်တွေ့ လေ့ကျင့်ခန်း"));
  if (idx === -1) {
    return { summaryMd: notesMd, exerciseTitle: "လက်တွေ့ လေ့ကျင့်ခန်း", exerciseMd: "" };
  }
  const summaryMd = lines.slice(0, idx).join("\n").trim();
  const exerciseTitle = lines[idx].replace(/^##\s+(\d+\.\s*)?/, "").trim();
  const exerciseMd = lines
    .slice(idx + 1)
    .join("\n")
    .trim();
  return { summaryMd, exerciseTitle, exerciseMd };
}

// ---------- Load All 19 Lessons ----------

function loadLessons(): ParsedLesson[] {
  return LESSON_METAS.map((meta) => {
    const yamlPath = resolve(SCRIPTS_DIR, `${meta.slug}.yaml`);
    const doc = parse(readFileSync(yamlPath, "utf8"));
    const rawTitle: string = doc.lesson?.title || meta.slug;
    const shortTitle = rawTitle.replace(/^Life Mastery \d+:\s*/, "").trim();
    const notesMd: string = doc.lesson?.workspace?.files?.["notes.md"] || "";

    const slides = new Map<string, SlideSpec>();
    for (const s of doc.lesson?.slides || []) {
      slides.set(s.id, s);
    }

    const whiteboardAssets = new Map<string, WhiteboardAsset>();
    for (const w of doc.lesson?.whiteboardAssets || []) {
      whiteboardAssets.set(w.id, w);
    }

    const scenes: SceneSpec[] = doc.scenes || [];

    let editorTypeText = "";
    const seenUrls = new Set<string>();
    const uniqueSources: SceneSource[] = [];

    for (const sc of scenes) {
      for (const a of sc.actions || []) {
        if (a.type === "editor.type" && a.text) {
          editorTypeText += (editorTypeText ? "\n" : "") + a.text;
        }
      }
      for (const src of sc.sources || []) {
        const key = src.url.trim().toLowerCase();
        if (!seenUrls.has(key)) {
          seenUrls.add(key);
          uniqueSources.push(src);
        }
      }
    }

    const module = MODULES.find((m) => m.id === meta.moduleId)!;
    return {
      meta,
      module,
      rawTitle,
      shortTitle,
      notesMd,
      editorTypeText: editorTypeText.trim(),
      slides,
      whiteboardAssets,
      scenes,
      uniqueSources,
    };
  });
}

// ---------- HTML Generation ----------

function buildLessonHtml(lesson: ParsedLesson): string {
  const num = lesson.meta.number;
  const numStr = pad2(num);
  const mod = lesson.module;

  // Replay scenes to map slides & whiteboard snapshots per scene
  const board = new Map<string, WhiteboardAsset>();
  const shownSlideIds = new Set<string>();
  let figureIndex = 0;

  const roadmapItems = lesson.scenes
    .map(
      (sc, i) => `<li><span class="rm-num">${toMyNum(i + 1)}.</span> ${escHtml(sc.chapter)}</li>`,
    )
    .join("");

  const sceneBlocks: string[] = [];

  for (let si = 0; si < lesson.scenes.length; si++) {
    const sc = lesson.scenes[si];
    const isQuizScene =
      /quiz/i.test(sc.id) || /quiz/i.test(sc.chapter) || sc.chapter.includes("စမ်းသပ်");

    // Collect slides shown in this scene (preserve order, avoid duplicates)
    const sceneSlides: SlideSpec[] = [];
    let wbTouched = false;
    let wbCleared = false;
    for (const a of sc.actions || []) {
      if (a.type === "slide.show" && a.slideId && !shownSlideIds.has(a.slideId)) {
        const slide = lesson.slides.get(a.slideId);
        if (slide) {
          shownSlideIds.add(a.slideId);
          sceneSlides.push(slide);
        }
      }
      if (a.type === "whiteboard.apply") {
        if (a.clear) {
          board.clear();
          wbCleared = true;
        }
        if (a.upsertIds && a.upsertIds.length > 0) {
          wbTouched = true;
          for (const id of a.upsertIds) {
            const asset = lesson.whiteboardAssets.get(id);
            if (asset) board.set(id, asset);
          }
        }
      }
    }

    const wbSnapshot = wbTouched ? [...board.values()] : [];
    const paragraphs = narrationToParagraphs(sc.narration);

    // Interleave paragraphs and figures cleanly so figures appear right beside their narrative
    const figHtmls: string[] = [];
    for (const sl of sceneSlides) {
      figureIndex++;
      const uid = `svg-l${numStr}-f${figureIndex}`;
      const lightSvg = convertSlideSvgToLightPrint(sl.content, uid);
      const caption = sl.name ? sl.name : `Visual ${num}.${figureIndex}`;
      figHtmls.push(
        `<figure class="slide-figure">` +
          `<div class="slide-frame">${lightSvg}</div>` +
          `<figcaption><span class="fig-tag">Figure ${num}.${figureIndex}</span> ${escHtml(caption)}</figcaption>` +
          `</figure>`,
      );
    }

    if (wbSnapshot.length > 0) {
      figureIndex++;
      const wbUid = `wb-l${numStr}-f${figureIndex}`;
      const wbSvg = renderWhiteboardSvg(wbSnapshot, wbUid);
      const wbBadge = isQuizScene || wbCleared ? "CLASSROOM QUIZ BOARD" : "WHITEBOARD FRAMEWORK";
      figHtmls.push(
        `<figure class="wb-figure ${isQuizScene ? "wb-quiz" : ""}">` +
          `<div class="wb-header"><span class="wb-badge">${wbBadge}</span><span class="wb-title">${escHtml(sc.chapter)}</span></div>` +
          `<div class="wb-frame">${wbSvg}</div>` +
          `<figcaption><span class="fig-tag">Board ${num}.${figureIndex}</span> ${escHtml(sc.chapter)}</figcaption>` +
          `</figure>`,
      );
    }

    // Interleave: put first figure after paragraph 1 (or before if only 1 paragraph), second figure mid-way
    const bodyParts: string[] = [];
    if (figHtmls.length === 0) {
      for (const p of paragraphs) bodyParts.push(`<p>${escHtml(p)}</p>`);
    } else if (paragraphs.length === 0) {
      bodyParts.push(...figHtmls);
    } else {
      // Distribute figures evenly through the paragraphs of this section.
      // For quiz scenes with a single Quiz Board, place it before the final explanation paragraph.
      const step =
        isQuizScene && figHtmls.length === 1 && paragraphs.length >= 2
          ? paragraphs.length - 1
          : Math.max(1, Math.floor(paragraphs.length / figHtmls.length));
      let figCursor = 0;
      for (let pi = 0; pi < paragraphs.length; pi++) {
        bodyParts.push(`<p>${escHtml(paragraphs[pi])}</p>`);
        if (figCursor < figHtmls.length && (pi + 1) % step === 0) {
          bodyParts.push(figHtmls[figCursor]);
          figCursor++;
        }
      }
      while (figCursor < figHtmls.length) {
        bodyParts.push(figHtmls[figCursor]);
        figCursor++;
      }
    }

    const sectionNumber = `${toMyNum(num)}.${toMyNum(si + 1)}`;
    sceneBlocks.push(
      `<section class="lesson-section ${isQuizScene ? "quiz-section" : ""}">` +
        `<h3 class="sec-heading">` +
        `<span class="sec-num">${sectionNumber}</span>` +
        `<span class="sec-title">${escHtml(sc.chapter)}</span>` +
        (isQuizScene ? `<span class="quiz-pill">CLASSROOM QUIZ</span>` : "") +
        `</h3>` +
        `<div class="sec-body">${bodyParts.join("\n")}</div>` +
        `</section>`,
    );
  }

  // Split notes.md into Key Takeaways vs 15-Minute Classroom Worksheet
  const { summaryMd, exerciseTitle, exerciseMd } = splitNotesAndExercise(lesson.notesMd);
  const combinedExerciseMd = [exerciseMd, lesson.editorTypeText].filter(Boolean).join("\n\n");

  const sourcesHtml =
    lesson.uniqueSources.length > 0
      ? `<section class="refs-box">` +
        `<h4 class="refs-heading">References &amp; Further Reading (ကိုးကားချက်နှင့် ဆက်လက်လေ့လာရန်)</h4>` +
        `<ol class="refs-list">` +
        lesson.uniqueSources
          .map(
            (s) =>
              `<li><span class="ref-title">${escHtml(s.title)}</span> ` +
              `<span class="ref-url">${escHtml(s.url)}</span></li>`,
          )
          .join("") +
        `</ol>` +
        `</section>`
      : "";

  const worksheetBodyHtml = renderWorksheetMarkdown(combinedExerciseMd);
  const promptCount = (worksheetBodyHtml.match(/class="ws-prompt"/g) || []).length;
  const noteLineCount = promptCount >= 5 ? 3 : promptCount >= 2 ? 4 : 6;
  const ruledLines = Array.from(
    { length: noteLineCount },
    () => `<div class="note-rule"></div>`,
  ).join("");

  return `
  <article id="lesson-${numStr}" class="lesson-article lesson-page-${numStr}" style="--mod-accent:${mod.accent};--mod-tint:${mod.tint};--mod-border:${mod.border};">
    <header class="lesson-header">
      <div class="lesson-kicker">
        <span class="kicker-mod">MODULE ${pad2(mod.id)} · ${escHtml(mod.en.toUpperCase())}</span>
        <span class="kicker-num">LESSON ${numStr} OF 19</span>
      </div>
      <h2 class="lesson-title">${escHtml(lesson.shortTitle)}</h2>
      <div class="lesson-anchor">
        <span class="anchor-label">KEY PRINCIPLE</span>
        <span class="anchor-text">${escHtml(lesson.meta.anchor)}</span>
      </div>
      <div class="lesson-roadmap">
        <div class="rm-label">Lesson Flow &amp; Live Teaching Outline (သင်ခန်းစာ အစီအစဉ်)</div>
        <ol class="rm-list">${roadmapItems}</ol>
      </div>
    </header>

    <div class="lesson-content">
      ${sceneBlocks.join("\n")}
    </div>

    <section class="summary-box">
      <div class="box-banner">
        <span class="box-tag">LESSON ${numStr} · QUICK REVIEW</span>
        <h3 class="box-title">အနှစ်ချုပ် မှတ်စု (Key Takeaways)</h3>
      </div>
      <div class="summary-body">
        ${renderNotesMarkdown(summaryMd)}
      </div>
    </section>

    <section class="worksheet-box">
      <div class="ws-banner">
        <span class="ws-tag">CLASSROOM WORKSHEET · LESSON ${numStr}</span>
        <h3 class="ws-title">${escHtml(exerciseTitle)}</h3>
      </div>
      <div class="ws-body">
        ${worksheetBodyHtml}
        <div class="class-notes-area">
          <div class="class-notes-title">Class Notes, Questions &amp; Reflections (အတန်းတွင်း မှတ်စုနှင့် ကိုယ်ပိုင်အတွေး)</div>
          ${ruledLines}
        </div>
      </div>
    </section>

    ${sourcesHtml}
  </article>`;
}

function buildModuleDividerHtml(mod: ModuleInfo, lessons: ParsedLesson[]): string {
  const listHtml = lessons
    .map(
      (l) =>
        `<li class="md-lesson-item">` +
        `<span class="md-lnum">${pad2(l.meta.number)}</span>` +
        `<div class="md-ltext">` +
        `<div class="md-ltitle">${escHtml(l.shortTitle)}</div>` +
        `<div class="md-lanchor">${escHtml(l.meta.anchor)}</div>` +
        `</div>` +
        `</li>`,
    )
    .join("");

  return `
  <section id="module-${mod.id}" class="module-divider" style="--mod-accent:${mod.accent};--mod-tint:${mod.tint};--mod-border:${mod.border};">
    <div class="md-top-bar"></div>
    <div class="md-inner">
      <div class="md-kicker">MODULE 0${mod.id} OF 05</div>
      <h1 class="md-en">${escHtml(mod.en)}</h1>
      <div class="md-my">${escHtml(mod.my)}</div>
      <p class="md-tagline">${escHtml(mod.tagline)}</p>
      <div class="md-desc-box">${escHtml(mod.description)}</div>
      <div class="md-list-heading">Lessons in This Module (ဤအပိုင်းတွင် ပါဝင်သော သင်ခန်းစာများ)</div>
      <ol class="md-lesson-list">${listHtml}</ol>
    </div>
  </section>`;
}

function buildFullHtml(lessons: ParsedLesson[], pageMap: Map<string, number>): string {
  const pg = (id: string) => {
    const p = pageMap.get(id);
    return p !== undefined ? String(p) : "000";
  };

  // Per-lesson named @page CSS rules so every page carries its exact Lesson running header!
  const lessonPageRules = lessons
    .map((l) => {
      const n = pad2(l.meta.number);
      const shortHeader = l.shortTitle.replace(/"/g, '\\"');
      return `
      @page lesson-${n} {
        @top-left {
          content: "MODULE 0${l.module.id} · ${l.module.en.toUpperCase()}";
          font: 600 7.2pt "Inter", system-ui, sans-serif;
          color: #64748b;
          letter-spacing: 0.08em;
          border-bottom: 0.5pt solid #cbd5e1;
          padding-bottom: 2.5mm;
          margin-bottom: 3mm;
        }
        @top-right {
          content: "Lesson ${n}: ${shortHeader}";
          font: 600 7.5pt "Noto Sans Myanmar", "Inter", sans-serif;
          color: #475569;
          border-bottom: 0.5pt solid #cbd5e1;
          padding-bottom: 2.5mm;
          margin-bottom: 3mm;
        }
      }
      .lesson-page-${n} { page: lesson-${n}; }`;
    })
    .join("\n");

  // Build Table of Contents
  const tocModulesHtml = MODULES.map((mod) => {
    const modLessons = lessons.filter((l) => l.module.id === mod.id);
    const items = modLessons
      .map((l) => {
        const id = `lesson-${pad2(l.meta.number)}`;
        return `
        <a class="toc-row" href="#${id}">
          <span class="toc-num" style="color:${mod.accent}">${pad2(l.meta.number)}</span>
          <span class="toc-label">
            <span class="toc-title">${escHtml(l.shortTitle)}</span>
            <span class="toc-sub">${escHtml(l.meta.anchor)}</span>
          </span>
          <span class="toc-dots"></span>
          <span class="toc-pgnum">${pg(id)}</span>
        </a>`;
      })
      .join("");

    return `
    <div class="toc-module${mod.id === 4 ? " toc-break-before" : ""}" style="--mod-accent:${mod.accent};--mod-tint:${mod.tint};">
      <a class="toc-mod-head" href="#module-${mod.id}">
        <span class="toc-mod-badge">MODULE 0${mod.id}</span>
        <span class="toc-mod-name">${escHtml(mod.en)} — ${escHtml(mod.my)}</span>
        <span class="toc-dots"></span>
        <span class="toc-pgnum">${pg(`module-${mod.id}`)}</span>
      </a>
      <div class="toc-items">${items}</div>
    </div>`;
  }).join("");

  // Build Module + Lesson body
  const bodySections: string[] = [];
  for (const mod of MODULES) {
    const modLessons = lessons.filter((l) => l.module.id === mod.id);
    bodySections.push(buildModuleDividerHtml(mod, modLessons));
    for (const l of modLessons) {
      bodySections.push(buildLessonHtml(l));
    }
  }

  // Appendix: Course Progress & Teaching Schedule Tracker
  const trackerRows = lessons
    .map(
      (l) => `
      <tr>
        <td class="tr-c">M${l.module.id}</td>
        <td class="tr-c"><strong>${pad2(l.meta.number)}</strong></td>
        <td class="tr-title">${escHtml(l.shortTitle)}</td>
        <td class="tr-date"></td>
        <td class="tr-c"><span class="chk-box"></span></td>
        <td class="tr-c"><span class="chk-box"></span></td>
      </tr>`,
    )
    .join("");

  return `<!doctype html>
<html lang="my">
<head>
  <meta charset="utf-8" />
  <title>Life, Learning &amp; Career Mastery — Classroom Textbook &amp; Workbook</title>
  <style>
    /* ========= PRINT PAGE SETUP (A4 DUPLEX PAPERBACK) ========= */
    @page {
      size: A4 portrait;
      margin: 20mm 16mm 21mm 22mm; /* 22mm inner binding gutter on odd/recto pages */
      @top-left {
        content: "LIFE, LEARNING & CAREER MASTERY";
        font: 600 7.2pt "Inter", system-ui, sans-serif;
        color: #64748b;
        letter-spacing: 0.08em;
        border-bottom: 0.5pt solid #cbd5e1;
        padding-bottom: 2.5mm;
        margin-bottom: 3mm;
      }
      @top-right {
        content: "CLASSROOM TEXTBOOK & WORKBOOK";
        font: 600 7.2pt "Inter", system-ui, sans-serif;
        color: #64748b;
        letter-spacing: 0.06em;
        border-bottom: 0.5pt solid #cbd5e1;
        padding-bottom: 2.5mm;
        margin-bottom: 3mm;
      }
      @bottom-center {
        content: counter(page);
        font: 600 8.5pt "Inter", system-ui, sans-serif;
        color: #475569;
      }
    }

    @page :left {
      margin: 20mm 22mm 21mm 16mm; /* 22mm inner binding gutter on even/verso pages */
    }

    @page clean {
      margin: 18mm 18mm 18mm 18mm;
      @top-left { content: none; border: none; }
      @top-right { content: none; border: none; }
      @bottom-center { content: none; }
    }

    @page divider {
      margin: 18mm 18mm 18mm 22mm;
      @top-left { content: none; border: none; }
      @top-right { content: none; border: none; }
      @bottom-center {
        content: counter(page);
        font: 600 8.5pt "Inter", system-ui, sans-serif;
        color: #64748b;
      }
    }

    ${lessonPageRules}

    /* ========= BASE TYPOGRAPHY ========= */
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #1e293b;
      font-family: "Noto Sans Myanmar", "Inter", -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: 9.8pt;
      line-height: 1.88;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    h1, h2, h3, h4, h5 {
      color: #0f172a;
      margin: 0;
      line-height: 1.45;
      break-after: avoid;
      page-break-after: avoid;
    }

    p {
      margin: 0 0 3.4mm 0;
      orphans: 3;
      widows: 3;
    }

    a { color: inherit; text-decoration: none; }

    /* ========= COVER PAGE ========= */
    .cover-page {
      page: clean;
      break-after: page;
      height: 260mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      border: 1.2pt solid #cbd5e1;
      border-radius: 4mm;
      padding: 16mm 15mm 14mm 15mm;
      position: relative;
      background: #ffffff;
    }
    .cover-stripe {
      display: flex;
      height: 3.2mm;
      border-radius: 2mm;
      overflow: hidden;
      margin-bottom: 12mm;
    }
    .cover-stripe span { flex: 1; }
    .cover-kicker {
      font: 700 8.5pt "Inter", system-ui, sans-serif;
      letter-spacing: 0.16em;
      color: #475569;
      text-transform: uppercase;
      margin-bottom: 6mm;
    }
    .cover-title-en {
      font: 800 32pt/1.15 "Inter", -apple-system, sans-serif;
      color: #0f172a;
      letter-spacing: -0.02em;
      margin-bottom: 5mm;
    }
    .cover-title-my {
      font: 700 18pt/1.65 "Noto Sans Myanmar", sans-serif;
      color: #1e293b;
      margin-bottom: 8mm;
    }
    .cover-rule {
      width: 34mm;
      height: 1.2mm;
      background: #0f172a;
      border-radius: 1mm;
      margin-bottom: 8mm;
    }
    .cover-sub {
      font-size: 10.5pt;
      line-height: 1.8;
      color: #475569;
      max-width: 138mm;
      margin-bottom: 10mm;
    }
    .cover-modules {
      display: grid;
      grid-template-columns: 1fr;
      gap: 2.6mm;
      margin-top: 4mm;
    }
    .cover-mod-row {
      display: flex;
      align-items: center;
      gap: 3.5mm;
      padding: 2.4mm 3.5mm;
      border: 0.6pt solid #e2e8f0;
      border-left: 3pt solid var(--c);
      border-radius: 1.5mm;
      background: #f8fafc;
    }
    .cover-mod-num {
      font: 700 8pt "Inter", sans-serif;
      color: var(--c);
      letter-spacing: 0.08em;
      white-space: nowrap;
    }
    .cover-mod-name {
      font-size: 9.2pt;
      font-weight: 600;
      color: #0f172a;
      line-height: 1.4;
    }
    .cover-mod-count {
      margin-left: auto;
      font: 600 8pt "Inter", sans-serif;
      color: #64748b;
      white-space: nowrap;
    }
    .cover-footer {
      border-top: 0.8pt solid #cbd5e1;
      padding-top: 6mm;
    }
    .student-box-title {
      font: 700 8pt "Inter", sans-serif;
      letter-spacing: 0.1em;
      color: #64748b;
      text-transform: uppercase;
      margin-bottom: 3.5mm;
    }
    .student-grid {
      display: grid;
      grid-template-columns: 1.4fr 1fr;
      gap: 4mm 8mm;
    }
    .student-field {
      font-size: 9pt;
      color: #334155;
      border-bottom: 0.7pt dashed #94a3b8;
      padding-bottom: 2.2mm;
    }
    .cover-meta-line {
      margin-top: 5mm;
      display: flex;
      justify-content: space-between;
      font: 600 8pt "Inter", sans-serif;
      color: #64748b;
    }

    /* ========= GUIDE / PREFACE PAGE ========= */
    .guide-page {
      break-after: page;
    }
    .front-kicker {
      font: 700 8pt "Inter", sans-serif;
      letter-spacing: 0.14em;
      color: #64748b;
      text-transform: uppercase;
      margin-bottom: 2mm;
    }
    .front-title {
      font-size: 18pt;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 5mm;
      padding-bottom: 3mm;
      border-bottom: 1.2pt solid #0f172a;
    }
    .guide-card {
      border: 0.7pt solid #cbd5e1;
      border-radius: 2.5mm;
      padding: 4.5mm 5.5mm;
      margin-bottom: 4.5mm;
      background: #f8fafc;
    }
    .guide-card h3 {
      font-size: 11pt;
      margin-bottom: 2.5mm;
      color: #0f172a;
    }
    .guide-steps {
      margin: 0;
      padding-left: 5.5mm;
    }
    .guide-steps li {
      margin-bottom: 2mm;
      font-size: 9.5pt;
      line-height: 1.78;
    }
    .rhythm-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 3.5mm;
      margin-top: 3mm;
    }
    .rhythm-item {
      border: 0.6pt solid #cbd5e1;
      border-radius: 2mm;
      padding: 3.2mm 4mm;
      background: #ffffff;
    }
    .rhythm-item strong {
      display: block;
      font-size: 9.2pt;
      color: #0f172a;
      margin-bottom: 1mm;
    }
    .rhythm-item span {
      font-size: 8.6pt;
      color: #475569;
      line-height: 1.65;
      display: block;
    }

    /* ========= TABLE OF CONTENTS ========= */
    .toc-section {
      break-after: page;
    }
    .toc-module {
      margin-bottom: 4.5mm;
      break-inside: avoid;
    }
    .toc-break-before {
      break-before: page;
    }
    .toc-summary-card {
      margin-top: 8mm;
      border: 0.7pt solid #cbd5e1;
      border-radius: 2.2mm;
      background: #f8fafc;
      padding: 4.5mm 5.5mm;
    }
    .toc-summary-title {
      font: 700 8.5pt "Inter", "Noto Sans Myanmar", sans-serif;
      letter-spacing: 0.06em;
      color: #475569;
      text-transform: uppercase;
      margin-bottom: 3mm;
    }
    .toc-stats-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 3mm;
    }
    .toc-stat {
      background: #ffffff;
      border: 0.6pt solid #e2e8f0;
      border-radius: 1.8mm;
      padding: 2.8mm 3mm;
      text-align: center;
    }
    .toc-stat-val {
      display: block;
      font: 800 14pt/1.1 "Inter", sans-serif;
      color: #0f172a;
    }
    .toc-stat-lbl {
      display: block;
      font: 600 7.4pt/1.35 "Inter", "Noto Sans Myanmar", sans-serif;
      color: #64748b;
      margin-top: 1mm;
    }
    .toc-mod-head {
      display: flex;
      align-items: baseline;
      gap: 2.5mm;
      padding: 1.8mm 2.8mm;
      background: var(--mod-tint);
      border-left: 3pt solid var(--mod-accent);
      border-radius: 1mm;
      margin-bottom: 1.6mm;
      font-weight: 700;
    }
    .toc-mod-badge {
      font: 700 7.5pt "Inter", sans-serif;
      color: var(--mod-accent);
      letter-spacing: 0.08em;
      white-space: nowrap;
    }
    .toc-mod-name {
      font-size: 9.5pt;
      color: #0f172a;
      line-height: 1.4;
    }
    .toc-items {
      padding-left: 2mm;
    }
    .toc-row {
      display: flex;
      align-items: baseline;
      gap: 2.2mm;
      padding: 1.1mm 1.5mm;
      border-bottom: 0.35pt solid #f1f5f9;
    }
    .toc-num {
      font: 700 8.5pt "Inter", sans-serif;
      width: 6.5mm;
      flex: none;
    }
    .toc-label {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .toc-title {
      font-size: 9pt;
      font-weight: 600;
      color: #1e293b;
      line-height: 1.48;
    }
    .toc-sub {
      font: 500 7.4pt/1.35 "Inter", "Noto Sans Myanmar", sans-serif;
      color: #64748b;
    }
    .toc-dots {
      flex: 1;
      border-bottom: 0.8pt dotted #cbd5e1;
      margin: 0 2mm;
      min-width: 8mm;
    }
    .toc-pgnum {
      font: 700 8.8pt "Inter", sans-serif;
      font-variant-numeric: tabular-nums;
      color: #0f172a;
      white-space: nowrap;
      min-width: 8mm;
      text-align: right;
    }
    .toc-appendix {
      margin-top: 4mm;
      border-top: 0.8pt solid #cbd5e1;
      padding-top: 2.5mm;
    }

    /* ========= MODULE DIVIDER PAGES ========= */
    .module-divider {
      page: divider;
      break-before: page;
      break-after: page;
      min-height: 245mm;
      display: flex;
      flex-direction: column;
      justify-content: center;
      position: relative;
    }
    .md-top-bar {
      height: 2.5mm;
      width: 45mm;
      background: var(--mod-accent);
      border-radius: 1.5mm;
      margin-bottom: 8mm;
    }
    .md-kicker {
      font: 700 9.5pt "Inter", sans-serif;
      letter-spacing: 0.16em;
      color: var(--mod-accent);
      margin-bottom: 3mm;
    }
    .md-en {
      font: 800 28pt/1.15 "Inter", sans-serif;
      color: #0f172a;
      letter-spacing: -0.02em;
      margin-bottom: 3mm;
    }
    .md-my {
      font-size: 16pt;
      font-weight: 700;
      color: #334155;
      line-height: 1.55;
      margin-bottom: 4mm;
    }
    .md-tagline {
      font: 500 10.5pt/1.55 "Inter", sans-serif;
      color: #64748b;
      margin-bottom: 6mm;
    }
    .md-desc-box {
      background: var(--mod-tint);
      border: 0.7pt solid var(--mod-border);
      border-left: 3.5pt solid var(--mod-accent);
      border-radius: 2mm;
      padding: 4.5mm 5.5mm;
      font-size: 10pt;
      line-height: 1.88;
      color: #1e293b;
      margin-bottom: 8mm;
    }
    .md-list-heading {
      font: 700 8.8pt "Noto Sans Myanmar", "Inter", sans-serif;
      color: #475569;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin-bottom: 3.5mm;
    }
    .md-lesson-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 3mm;
    }
    .md-lesson-item {
      display: flex;
      align-items: flex-start;
      gap: 4mm;
      padding: 3mm 4mm;
      border: 0.6pt solid #e2e8f0;
      border-radius: 2mm;
      background: #ffffff;
    }
    .md-lnum {
      font: 800 12pt/1 "Inter", sans-serif;
      color: var(--mod-accent);
      background: var(--mod-tint);
      border: 0.6pt solid var(--mod-border);
      border-radius: 1.5mm;
      padding: 2mm 2.6mm;
      flex: none;
    }
    .md-ltitle {
      font-size: 10.5pt;
      font-weight: 700;
      color: #0f172a;
      line-height: 1.5;
    }
    .md-lanchor {
      font: 500 8.2pt/1.4 "Inter", "Noto Sans Myanmar", sans-serif;
      color: #64748b;
      margin-top: 0.8mm;
    }

    /* ========= LESSON ARTICLE ========= */
    .lesson-article {
      break-before: page;
    }

    .lesson-header {
      border-bottom: 1.4pt solid var(--mod-accent);
      padding-bottom: 4.5mm;
      margin-bottom: 5.5mm;
      break-inside: avoid;
    }
    .lesson-kicker {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font: 700 7.8pt "Inter", sans-serif;
      letter-spacing: 0.1em;
      color: var(--mod-accent);
      margin-bottom: 2mm;
    }
    .kicker-num {
      background: var(--mod-tint);
      border: 0.6pt solid var(--mod-border);
      padding: 0.8mm 2.4mm;
      border-radius: 99px;
      color: var(--mod-accent);
    }
    .lesson-title {
      font-size: 16.5pt;
      font-weight: 700;
      line-height: 1.52;
      color: #0f172a;
      margin-bottom: 3mm;
    }
    .lesson-anchor {
      display: inline-flex;
      align-items: center;
      gap: 2.5mm;
      background: #f8fafc;
      border: 0.6pt solid #cbd5e1;
      border-left: 2.5pt solid var(--mod-accent);
      padding: 1.4mm 3.2mm;
      border-radius: 1.2mm;
      margin-bottom: 4mm;
    }
    .anchor-label {
      font: 700 6.8pt "Inter", sans-serif;
      letter-spacing: 0.1em;
      color: var(--mod-accent);
    }
    .anchor-text {
      font: 600 8.5pt "Inter", "Noto Sans Myanmar", sans-serif;
      color: #1e293b;
    }

    .lesson-roadmap {
      background: #f8fafc;
      border: 0.6pt solid #e2e8f0;
      border-radius: 2mm;
      padding: 3mm 4mm;
    }
    .rm-label {
      font-size: 8.2pt;
      font-weight: 700;
      color: #475569;
      margin-bottom: 1.6mm;
    }
    .rm-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1mm 5mm;
      font-size: 8.2pt;
      line-height: 1.55;
      color: #334155;
    }
    .rm-num {
      font-weight: 700;
      color: var(--mod-accent);
      margin-right: 1mm;
    }

    /* ========= SECTIONS & PROSE ========= */
    .lesson-section {
      margin-bottom: 6mm;
    }
    .sec-heading {
      display: flex;
      align-items: baseline;
      gap: 2.5mm;
      font-size: 11.6pt;
      font-weight: 700;
      color: #0f172a;
      margin: 5mm 0 2.8mm 0;
      padding-bottom: 1.5mm;
      border-bottom: 0.7pt solid #e2e8f0;
      break-after: avoid;
      page-break-after: avoid;
    }
    .sec-num {
      font-weight: 700;
      color: var(--mod-accent);
      flex: none;
    }
    .quiz-pill {
      margin-left: auto;
      font: 700 6.8pt "Inter", sans-serif;
      letter-spacing: 0.08em;
      color: #047857;
      background: #ecfdf5;
      border: 0.6pt solid #10b981;
      border-radius: 99px;
      padding: 0.6mm 2.2mm;
      white-space: nowrap;
    }
    .quiz-section {
      background: #f8fafc;
      border: 0.8pt solid #cbd5e1;
      border-left: 3pt solid #059669;
      border-radius: 2mm;
      padding: 3.5mm 4.5mm 2.5mm 4.5mm;
      margin-top: 5mm;
    }
    .quiz-section .sec-heading {
      margin-top: 0;
      border-bottom-color: #cbd5e1;
    }

    /* ========= SLIDE & WHITEBOARD FIGURES ========= */
    .slide-figure, .wb-figure {
      margin: 3.5mm auto 4.2mm auto;
      padding: 0;
      break-inside: avoid;
      page-break-inside: avoid;
      width: 100%;
    }
    .slide-frame {
      border: 0.75pt solid #cbd5e1;
      border-radius: 2mm;
      overflow: hidden;
      background: #ffffff;
      padding: 1.2mm;
    }
    .slide-svg {
      display: block;
      width: 100%;
      height: auto;
      max-height: 92mm;
    }
    .wb-figure {
      border: 0.9pt solid #94a3b8;
      border-radius: 2.2mm;
      background: #ffffff;
      overflow: hidden;
    }
    .wb-header {
      display: flex;
      align-items: center;
      gap: 2.5mm;
      padding: 1.8mm 3.2mm;
      background: #f1f5f9;
      border-bottom: 0.6pt solid #cbd5e1;
    }
    .wb-badge {
      font: 700 6.8pt "Inter", sans-serif;
      letter-spacing: 0.1em;
      color: #ffffff;
      background: #334155;
      padding: 0.5mm 2mm;
      border-radius: 1mm;
      white-space: nowrap;
    }
    .wb-quiz .wb-badge {
      background: #047857;
    }
    .wb-title {
      font-size: 8.4pt;
      font-weight: 600;
      color: #1e293b;
      line-height: 1.35;
    }
    .wb-frame {
      padding: 2.5mm 3mm;
      background: #ffffff;
    }
    .wb-svg {
      display: block;
      width: 100%;
      height: auto;
      max-height: 96mm;
    }
    figure figcaption {
      margin-top: 1.4mm;
      padding: 0 1mm 1mm 1mm;
      font-size: 8pt;
      line-height: 1.45;
      color: #475569;
      text-align: center;
    }
    .wb-figure figcaption {
      border-top: 0.4pt dashed #e2e8f0;
      padding-top: 1.4mm;
      padding-bottom: 1.8mm;
      background: #f8fafc;
      margin-top: 0;
    }
    .fig-tag {
      font: 700 7.6pt "Inter", sans-serif;
      color: var(--mod-accent);
      margin-right: 1.5mm;
    }

    /* ========= SUMMARY & WORKSHEET BOXES ========= */
    .summary-box {
      margin-top: 6mm;
      border: 0.8pt solid var(--mod-border);
      border-radius: 2.2mm;
      overflow: hidden;
      background: #ffffff;
      break-inside: avoid;
    }
    .box-banner {
      background: var(--mod-tint);
      border-bottom: 0.7pt solid var(--mod-border);
      padding: 2.6mm 4.2mm;
    }
    .box-tag {
      display: block;
      font: 700 7pt "Inter", sans-serif;
      letter-spacing: 0.1em;
      color: var(--mod-accent);
    }
    .box-title {
      font-size: 11pt;
      font-weight: 700;
      color: #0f172a;
      margin-top: 0.5mm;
    }
    .summary-body {
      padding: 3.5mm 4.5mm;
    }
    .notes-h {
      font-size: 9.8pt;
      font-weight: 700;
      color: #0f172a;
      margin: 2.8mm 0 1.4mm 0;
    }
    .notes-h:first-child { margin-top: 0; }
    .notes-h5 {
      font-size: 9.2pt;
      font-weight: 700;
      color: #334155;
      margin: 2mm 0 1mm 0;
    }
    .notes-ul, .notes-ol {
      margin: 0 0 2mm 0;
      padding-left: 5.5mm;
      font-size: 9.2pt;
      line-height: 1.78;
    }
    .notes-ul li, .notes-ol li {
      margin-bottom: 1mm;
    }
    .notes-p {
      font-size: 9.2pt;
      margin-bottom: 1.8mm;
    }

    /* Classroom Fillable Worksheet */
    .worksheet-box {
      margin-top: 5.5mm;
      border: 1pt solid #334155;
      border-radius: 2.2mm;
      overflow: hidden;
      background: #ffffff;
      break-inside: avoid-page;
    }
    .ws-banner {
      background: #f1f5f9;
      border-bottom: 0.9pt solid #334155;
      padding: 2.8mm 4.5mm;
    }
    .ws-tag {
      display: block;
      font: 700 7pt "Inter", sans-serif;
      letter-spacing: 0.12em;
      color: #334155;
    }
    .ws-title {
      font-size: 11pt;
      font-weight: 700;
      color: #0f172a;
      margin-top: 0.5mm;
    }
    .ws-body {
      padding: 3.8mm 4.8mm 4.5mm 4.8mm;
    }
    .ws-subhead {
      font-size: 9.8pt;
      font-weight: 700;
      color: var(--mod-accent);
      margin: 3mm 0 2mm 0;
    }
    .ws-list {
      margin: 0 0 3mm 0;
      padding-left: 5.5mm;
      font-size: 9.2pt;
      line-height: 1.78;
    }
    .ws-list li { margin-bottom: 1.4mm; }
    .ws-p { font-size: 9.2pt; margin-bottom: 2mm; }
    .ws-prompt {
      margin-bottom: 3.4mm;
      break-inside: avoid;
    }
    .ws-prompt-label {
      font-size: 9.2pt;
      line-height: 1.75;
      color: #0f172a;
    }
    .inline-blank {
      display: inline-block;
      min-width: 24mm;
      border-bottom: 0.75pt solid #64748b;
      margin: 0 1mm;
      vertical-align: baseline;
    }
    .ws-write-line {
      height: 7.5mm;
      border-bottom: 0.75pt dashed #94a3b8;
      margin-top: 0.5mm;
    }
    .class-notes-area {
      margin-top: 4.5mm;
      padding-top: 3mm;
      border-top: 0.7pt solid #cbd5e1;
      break-inside: avoid;
    }
    .class-notes-title {
      font-size: 8.6pt;
      font-weight: 700;
      color: #475569;
      margin-bottom: 1.5mm;
    }
    .note-rule {
      height: 8.2mm;
      border-bottom: 0.6pt solid #cbd5e1;
    }

    /* ========= REFERENCES ========= */
    .refs-box {
      margin-top: 5mm;
      padding-top: 3mm;
      border-top: 0.6pt solid #cbd5e1;
      break-inside: avoid;
    }
    .refs-heading {
      font-size: 8.6pt;
      font-weight: 700;
      color: #475569;
      margin-bottom: 1.8mm;
    }
    .refs-list {
      margin: 0;
      padding-left: 5mm;
      font-size: 7.6pt;
      line-height: 1.55;
      color: #475569;
    }
    .refs-list li { margin-bottom: 1mm; }
    .ref-title { font-weight: 600; color: #334155; }
    .ref-url {
      font-family: "JetBrains Mono", "SF Mono", Menlo, monospace;
      font-size: 6.9pt;
      color: #64748b;
      word-break: break-all;
    }

    /* ========= APPENDIX TRACKER ========= */
    .appendix-page {
      break-before: page;
    }
    .tracker-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 4mm;
      font-size: 8.5pt;
    }
    .tracker-table th {
      background: #f1f5f9;
      color: #0f172a;
      font-weight: 700;
      text-align: left;
      padding: 2.2mm 2.4mm;
      border: 0.6pt solid #94a3b8;
      line-height: 1.4;
    }
    .tracker-table td {
      padding: 1.9mm 2.4mm;
      border: 0.5pt solid #cbd5e1;
      vertical-align: middle;
      line-height: 1.45;
    }
    .tr-c { text-align: center; white-space: nowrap; }
    .tr-date { width: 22mm; }
    .chk-box {
      display: inline-block;
      width: 3.8mm;
      height: 3.8mm;
      border: 0.8pt solid #475569;
      border-radius: 0.6mm;
      vertical-align: middle;
    }
    code {
      font-family: "JetBrains Mono", "SF Mono", Menlo, monospace;
      font-size: 8.5pt;
      background: #f1f5f9;
      padding: 0.3mm 1.2mm;
      border-radius: 0.8mm;
      color: #0f172a;
    }
  </style>
</head>
<body>

  <!-- ==================== COVER PAGE ==================== -->
  <section class="cover-page">
    <div>
      <div class="cover-stripe">
        ${MODULES.map((m) => `<span style="background:${m.border}"></span>`).join("")}
      </div>
      <div class="cover-kicker">Classroom Textbook &amp; Student Workbook · Burmese Edition</div>
      <h1 class="cover-title-en">Life, Learning &amp;<br/>Career Mastery</h1>
      <div class="cover-title-my">ဘဝ၊ သင်ယူမှုနှင့် အသက်မွေးဝမ်းကျောင်း ကျွမ်းကျင်ပိုင်နိုင်မှု</div>
      <div class="cover-rule"></div>
      <p class="cover-sub">
        တက္ကသိုလ်ကျောင်းသားများနှင့် လုပ်ငန်းခွင်ဝင် လူငယ်များအတွက် လက်တွေ့အသုံးချနိုင်သော
        သင်ခန်းစာ ၁၉ ခု၊ ရုပ်ပုံကားချပ်များ၊ Whiteboard မူဘောင်များ၊ စမ်းသပ်မေးခွန်း (Quiz) များနှင့်
        အတန်းတွင်း လက်တွေ့ လေ့ကျင့်ခန်းများ စုစည်းထားသည့် စာသင်ခန်းသုံး စာအုပ်။
      </p>

      <div class="cover-modules">
        ${MODULES.map((m) => {
          const count = lessons.filter((l) => l.module.id === m.id).length;
          return `
          <div class="cover-mod-row" style="--c:${m.accent}">
            <span class="cover-mod-num">MODULE 0${m.id}</span>
            <span class="cover-mod-name">${escHtml(m.en)} — ${escHtml(m.my)}</span>
            <span class="cover-mod-count">${count} Lessons</span>
          </div>`;
        }).join("")}
      </div>
    </div>

    <div class="cover-footer">
      <div class="student-box-title">Student / Classroom Copy Information</div>
      <div class="student-grid">
        <div class="student-field">Name (အမည်):</div>
        <div class="student-field">Batch / Class (အတန်း):</div>
        <div class="student-field">Campus / Cohort:</div>
        <div class="student-field">Date Started (စတင်သည့်နေ့):</div>
      </div>
      <div class="cover-meta-line">
        <span>5 MODULES · 19 LESSONS · PRINT-READY A4 EDITION</span>
        <span>NEXT EDITOR COURSE SERIES</span>
      </div>
    </div>
  </section>

  <!-- ==================== HOW TO USE THIS BOOK ==================== -->
  <section class="guide-page">
    <div class="front-kicker">Preface &amp; Classroom Guide</div>
    <h2 class="front-title">ဤစာအုပ်ကို အတန်းတွင်းနှင့် ကိုယ်ပိုင်လေ့လာမှုတွင် အသုံးပြုနည်း</h2>

    <div class="guide-card">
      <h3>၁။ သင်တန်း၏ ရည်ရွယ်ချက်နှင့် တည်ဆောက်ပုံ</h3>
      <p style="font-size:9.4pt;margin-bottom:2mm;">
        ဤ <strong>Life, Learning &amp; Career Mastery</strong> စာအုပ်သည် ကျောင်းသင်ခန်းစာများတွင်
        မသင်ကြားပေးလေ့ရှိသော — သင်ယူမှုအတတ်ပညာ၊ အတွင်းစိတ်ခိုင်မာမှု၊ စနစ်တကျတွေးခေါ်နည်း၊
        လူမှုဆက်ဆံရေးနှင့် အသက်မွေးဝမ်းကျောင်း မဟာဗျူဟာတို့ကို အပိုင်း (Module) ၅ ခု၊
        သင်ခန်းစာ ၁၉ ခုဖြင့် အဆင့်ဆင့် စုစည်းထားသော စာသင်ခန်းသုံး ကျောင်းသုံးစာအုပ်နှင့်
        လေ့ကျင့်ခန်းစာအုပ် (Textbook &amp; Workbook) ဖြစ်ပါသည်။
      </p>
      <p style="font-size:9.4pt;margin-bottom:0;">
        ဆရာအနေဖြင့် အတန်းတွင်း တိုက်ရိုက်သင်ကြားရာတွင် (Live Teaching) လေ့ကျင့်ရန်နှင့်
        ကျောင်းသားများအတွက် စာသင်ခန်းတွင်း လက်တွေ့ချရေး ဆွေးနွေးနိုင်မည့် စာအုပ်အဖြစ်
        တစ်ပြိုင်နက် အသုံးပြုနိုင်ရန် ဒီဇိုင်းထုတ်ထားပါသည်။
      </p>
    </div>

    <div class="guide-card">
      <h3>၂။ သင်ခန်းစာတစ်ခုစီ၏ စာသင်ခန်း အစီအစဉ် (Classroom Rhythm)</h3>
      <div class="rhythm-grid">
        <div class="rhythm-item">
          <strong>၁။ Lesson Flow &amp; Hook (၅ မိနစ်)</strong>
          <span>သင်ခန်းစာ ထိပ်ဆုံးရှိ Outline ကို ကြည့်ပြီး လက်တွေ့ဖြစ်ရပ် (Hook) ဖြင့် အတန်းကို စတင်ဆွေးနွေးပါ။</span>
        </div>
        <div class="rhythm-item">
          <strong>၂။ Concepts, Diagrams &amp; Whiteboard (၁၅–၂၅ မိနစ်)</strong>
          <span>ရုပ်ပုံကားချပ် (Figures) များနှင့် Whiteboard Framework များကို အတန်းတွင်း ဘုတ်ပေါ်တွင် အဆင့်ဆင့် ဆွဲပြရှင်းလင်းပါ။</span>
        </div>
        <div class="rhythm-item">
          <strong>၃။ Classroom Quiz Discussion (၅–၁၀ မိနစ်)</strong>
          <span>Quiz မေးခွန်းကို အဖြေမဖတ်မီ ကျောင်းသားများကို အရင်ရွေးချယ်စေပြီး အကြောင်းရင်းကို ဆွေးနွေးပါ။</span>
        </div>
        <div class="rhythm-item">
          <strong>၄။ 15-Minute Written Worksheet (၁၅ မိနစ်)</strong>
          <span>သင်ခန်းစာအဆုံးရှိ လေ့ကျင့်ခန်းကွက်လပ်များကို ကျောင်းသားကိုယ်တိုင် စာအုပ်ထဲတွင် လက်တွေ့ ဖြည့်စွက်စေပါ။</span>
        </div>
      </div>
    </div>

    <div class="guide-card">
      <h3>၃။ အထိရောက်ဆုံး လေ့လာနည်း စည်းမျဉ်း ၃ ချက်</h3>
      <ol class="guide-steps">
        <li><strong>ဖတ်ရုံမဟုတ်ဘဲ ပြန်ရှင်းပြပါ (Active Recall &amp; Feynman):</strong> သင်ခန်းစာတစ်ခု ပြီးတိုင်း စာအုပ်ပိတ်ပြီး အဓိက အချက် ၃ ချက်ကို ကိုယ်ပိုင်စကားဖြင့် ပြန်ပြောကြည့်ပါ။</li>
        <li><strong>လေ့ကျင့်ခန်းကို မကျော်ပါနှင့်:</strong> အသိပညာသည် လက်တွေ့အသုံးချမှသာ တန်ဖိုးဖြစ်လာပါသည် (<code>Real Value = Knowledge × Execution</code>)။ သင်ခန်းစာတိုင်း၏ Worksheet ကို အတန်းထဲတွင်ပင် ပြီးအောင် ဖြည့်ပါ။</li>
        <li><strong>နောက်ဆုံးစာမျက်နှာရှိ Progress Tracker ကို အသုံးပြုပါ:</strong> ပြီးမြောက်သွားသော သင်ခန်းစာတိုင်းကို ရက်စွဲနှင့် အမှန်ခြစ် မှတ်သားထားပါ။</li>
      </ol>
    </div>
  </section>

  <!-- ==================== TABLE OF CONTENTS ==================== -->
  <section class="toc-section">
    <div class="front-kicker">Course Curriculum</div>
    <h2 class="front-title">မာတိကာ (Table of Contents)</h2>
    ${tocModulesHtml}
    <div class="toc-appendix">
      <a class="toc-row" href="#appendix-tracker">
        <span class="toc-num" style="color:#334155">APP</span>
        <span class="toc-label">
          <span class="toc-title">Course Progress &amp; Live Teaching Schedule Tracker (သင်ခန်းစာ မှတ်တမ်းဇယား)</span>
        </span>
        <span class="toc-dots"></span>
        <span class="toc-pgnum">${pg("appendix-tracker")}</span>
      </a>
    </div>
    <div class="toc-summary-card">
      <div class="toc-summary-title">Course At a Glance · သင်တန်း အချက်အလက် အကျဉ်းချုပ်</div>
      <div class="toc-stats-grid">
        <div class="toc-stat"><span class="toc-stat-val">5</span><span class="toc-stat-lbl">Core Modules</span></div>
        <div class="toc-stat"><span class="toc-stat-val">19</span><span class="toc-stat-lbl">Masterclass Lessons</span></div>
        <div class="toc-stat"><span class="toc-stat-val">239</span><span class="toc-stat-lbl">Diagrams &amp; Boards</span></div>
        <div class="toc-stat"><span class="toc-stat-val">19</span><span class="toc-stat-lbl">Classroom Worksheets</span></div>
      </div>
    </div>
  </section>

  <!-- ==================== 5 MODULES & 19 LESSONS ==================== -->
  ${bodySections.join("\n")}

  <!-- ==================== APPENDIX: PROGRESS TRACKER ==================== -->
  <section id="appendix-tracker" class="appendix-page">
    <div class="front-kicker">Appendix · Classroom &amp; Self-Study Tracker</div>
    <h2 class="front-title">သင်ခန်းစာ ၁၉ ခု မှတ်တမ်းဇယား (Course Progress &amp; Teaching Schedule)</h2>
    <p style="font-size:9.2pt;color:#475569;margin-bottom:3mm;">
      ဆရာအနေဖြင့် တစ်ပတ်ချင်း သင်ကြားမည့် ရက်စွဲများ မှတ်သားရန်နှင့် ကျောင်းသားများအနေဖြင့်
      သင်ခန်းစာတစ်ခုစီ ပြီးမြောက်မှုနှင့် Worksheet ဖြည့်စွက်ပြီးစီးမှုကို စစ်ဆေးရန် အသုံးပြုနိုင်ပါသည်။
    </p>
    <table class="tracker-table">
      <thead>
        <tr>
          <th class="tr-c" style="width:11mm">Mod</th>
          <th class="tr-c" style="width:12mm">No.</th>
          <th>Lesson Title (သင်ခန်းစာ ခေါင်းစဉ်)</th>
          <th style="width:24mm">Date (ရက်စွဲ)</th>
          <th class="tr-c" style="width:16mm">Studied</th>
          <th class="tr-c" style="width:19mm">Worksheet</th>
        </tr>
      </thead>
      <tbody>
        ${trackerRows}
      </tbody>
    </table>
  </section>

</body>
</html>`;
}

// ---------- Exact PDF Page Number Extractor (Zero External Dependencies) ----------

function extractNamedDestinationPages(pdfBytes: Buffer): {
  pageCount: number;
  pages: Map<string, number>;
} {
  const str = pdfBytes.toString("latin1");

  // Parse all top-level indirect objects: `N 0 obj ... endobj`
  const objects = new Map<number, string>();
  for (const m of str.matchAll(/(\d+)\s+0\s+obj\b([\s\S]*?)endobj/g)) {
    objects.set(Number(m[1]), m[2]);
  }

  // Find /Catalog -> /Pages root and /Dests object
  let pagesRootId: number | null = null;
  let destsObjId: number | null = null;

  for (const [, body] of objects) {
    if (body.includes("/Type /Catalog")) {
      const pm = body.match(/\/Pages\s+(\d+)\s+0\s+R/);
      if (pm) pagesRootId = Number(pm[1]);
      const dm = body.match(/\/Dests\s+(\d+)\s+0\s+R/);
      if (dm) destsObjId = Number(dm[1]);
      break;
    }
  }

  // Recursively walk /Pages tree in exact page order
  const orderedPageObjIds: number[] = [];
  function walkPages(objId: number) {
    const body = objects.get(objId) || "";
    if (/\/Type\s*\/Pages\b/.test(body)) {
      const kidsMatch = body.match(/\/Kids\s*\[([\s\S]*?)\]/);
      if (!kidsMatch) return;
      for (const km of kidsMatch[1].matchAll(/(\d+)\s+0\s+R/g)) {
        walkPages(Number(km[1]));
      }
    } else if (/\/Type\s*\/Page\b/.test(body)) {
      orderedPageObjIds.push(objId);
    }
  }
  if (pagesRootId !== null) walkPages(pagesRootId);

  const objIdToPageNum = new Map<number, number>();
  orderedPageObjIds.forEach((objId, idx) => objIdToPageNum.set(objId, idx + 1));

  const destPages = new Map<string, number>();

  // Parse /Dests dictionary: `/lesson-01 [16 0 R /XYZ ...]`
  const destSource = destsObjId !== null ? objects.get(destsObjId) || "" : str;
  for (const m of destSource.matchAll(/\/([a-zA-Z0-9_-]+)\s*\[\s*(\d+)\s+0\s+R\b/g)) {
    const name = m[1];
    const targetObjId = Number(m[2]);
    const pageNum = objIdToPageNum.get(targetObjId);
    if (pageNum !== undefined) {
      destPages.set(name, pageNum);
    }
  }

  return { pageCount: orderedPageObjIds.length, pages: destPages };
}

// ---------- Main Build Pipeline ----------

async function main() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf("--out");
  const outPdf =
    outIdx >= 0 && args[outIdx + 1] ? resolve(ROOT, args[outIdx + 1]) : DEFAULT_OUT_PDF;
  const htmlOnly = args.includes("--html-only");

  console.log("Loading all 19 Life Mastery lessons...");
  const lessons = loadLessons();
  console.log(
    `Loaded ${lessons.length} lessons (${lessons.reduce((a, l) => a + l.slides.size, 0)} slides, ` +
      `${lessons.reduce((a, l) => a + l.scenes.length, 0)} scenes).`,
  );

  mkdirSync(dirname(outPdf), { recursive: true });
  mkdirSync(dirname(DEBUG_HTML_PATH), { recursive: true });

  // Pass 1 HTML (with 3-digit placeholders for exact TOC width stability)
  const htmlPass1 = buildFullHtml(lessons, new Map());
  writeFileSync(DEBUG_HTML_PATH, htmlPass1, "utf8");

  if (htmlOnly) {
    console.log(`Wrote HTML only: ${DEBUG_HTML_PATH}`);
    return;
  }

  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage();

    console.log("Pass 1: Rendering PDF to measure exact TOC page numbers...");
    await page.setContent(htmlPass1, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const pdf1 = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
    });

    const info1 = extractNamedDestinationPages(pdf1);
    console.log(
      `Pass 1 complete: ${info1.pageCount} pages, ${info1.pages.size} named destinations resolved.`,
    );

    // Pass 2 HTML with exact verified page numbers in Table of Contents
    const htmlPass2 = buildFullHtml(lessons, info1.pages);
    writeFileSync(DEBUG_HTML_PATH, htmlPass2, "utf8");

    console.log("Pass 2: Rendering final PDF with exact printed TOC page numbers...");
    await page.setContent(htmlPass2, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const pdf2 = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
    });

    const info2 = extractNamedDestinationPages(pdf2);
    let mismatches = 0;
    for (const [k, v] of info1.pages) {
      if (info2.pages.get(k) !== v) {
        console.warn(`Pagination drift for #${k}: pass1=${v}, pass2=${info2.pages.get(k)}`);
        mismatches++;
      }
    }

    writeFileSync(outPdf, pdf2);
    console.log(
      `Done! Wrote ${outPdf} (${(pdf2.length / (1024 * 1024)).toFixed(2)} MB, ${info2.pageCount} pages, TOC mismatches=${mismatches}).`,
    );

    // Print concise TOC map summary
    console.log("\nVerified Table of Contents Page Map:");
    for (const m of MODULES) {
      console.log(`  Module 0${m.id} (${m.en}): p. ${info2.pages.get(`module-${m.id}`)}`);
      for (const l of lessons.filter((x) => x.module.id === m.id)) {
        const key = `lesson-${pad2(l.meta.number)}`;
        console.log(
          `    Lesson ${pad2(l.meta.number)}: p. ${info2.pages.get(key)} — ${l.shortTitle}`,
        );
      }
    }
    console.log(`  Appendix Tracker: p. ${info2.pages.get("appendix-tracker")}`);
  } finally {
    await browser.close();
  }
}

await main();
