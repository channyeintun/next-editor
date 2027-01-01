import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

// A local font URL can be blocked when a learner opens a file directly.
// Use only the Myanmar subset and keep its OFL with each standalone lesson.
const directory = dirname(
  createRequire(import.meta.url).resolve("@fontsource-variable/noto-sans-myanmar/wght.css"),
);
const license = readFileSync(join(directory, "LICENSE"), "utf8");
const woff = readFileSync(join(directory, "files/noto-sans-myanmar-myanmar-wght-normal.woff2"));
const font = `<style>
/* ${license} */
@font-face {
  font-family: "Noto Sans Myanmar Variable";
  font-style: normal;
  font-weight: 100 900;
  font-display: swap;
  unicode-range: U+1000-109F, U+200B-200D, U+25CC, U+A92E, U+A9E0-A9FE, U+AA60-AA7F;
  src: url(data:font/woff2;base64,${woff.toString("base64")}) format("woff2");
}
</style>`;

export const embedMyanmar = (html) => html.replace("</head>", () => font + "\n</head>");
