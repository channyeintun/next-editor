// Render formulas before distributing the book. Neither KaTeX nor a
// Markdown engine needs to run on a learner's phone.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join } from "node:path";
import katex from "katex";
import { marked } from "marked";

const dist = dirname(createRequire(import.meta.url).resolve("katex"));

export function mathStyles() {
  const license = readFileSync(join(dist, "../LICENSE"), "utf8");
  const css = readFileSync(join(dist, "katex.min.css"), "utf8").replace(
    /src:url\((fonts\/[\w-]+\.woff2)\)[^}]+/g,
    (_, font) =>
      `src:url(data:font/woff2;base64,${readFileSync(join(dist, font)).toString("base64")}) format("woff2")`,
  );
  if (css.includes("url(fonts/")) throw new Error("External KaTeX font");
  return `/* ${license} */\n${css}`;
}

const routes = {
  "algorithm-design-course.md": "#start",
  "algorithm-design-reference.md": "#books",
  "algorithm-design-teaching.md": "#teach",
  "teaching-with-pointers.md": "#pointing",
  "README.md": "#plan",
  "festival.md": "#fair",
  "festival-solutions.md": "#key",
};
function destination(url) {
  if (/^https?:\/\//.test(url)) return url;
  const [path, fragment] = url.split("#");
  const file = basename(path) + (fragment ? "#" + fragment : "");
  const lesson = file.match(/^algo-(\d\d[a-n]?)-.*\.yaml$/);
  if (lesson) return "#" + lesson[1];
  if (/^module-0\d\.md$/.test(file)) return "#" + file.slice(0, -3);
  if (routes[file]) return routes[file];
  if (/^(algorithm-design-(review\.html|[\w-]+\.pdf)|festival-schedule\.mjs)(#.*)?$/.test(file))
    return file;
  throw new Error("No offline destination for " + url);
}

// Protect code first so a dollar in a JS template string stays a dollar.
// Pass token names through GFM so pipes inside formulas never split tables.
export function markdown(source) {
  const formulas = [];
  const prepared = source.replace(
    /^```[\s\S]*?^```$|`[^`\n]+`|\$\$([\s\S]+?)\$\$|\$([^\n$]+?)\$/gm,
    (whole, block, inline) => {
      if (whole.startsWith("`")) return whole;
      const formula = katex.renderToString(block ?? inline, {
        displayMode: block !== undefined,
        throwOnError: true,
        strict: "ignore",
        trust: false,
      });
      const id = formulas.push(formula) - 1;
      return `NEFORMULA${id}END`;
    },
  );
  return marked
    .parse(prepared, { async: false })
    .replace(/href="([^"]+)"/g, (_, url) => `href="${destination(url)}"`)
    .replace(/<table>/g, '<div class="table" tabindex="0"><table>')
    .replace(/<\/table>/g, "</table></div>")
    .replace(/NEFORMULA(\d+)END/g, (_, i) => formulas[i]);
}
