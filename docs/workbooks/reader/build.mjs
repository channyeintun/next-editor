// From the repository root, run bun docs/workbooks/reader/build.mjs.
// Optionally pass --renders=DIR with Studio's silent test-render folders.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { markdown, mathStyles } from "./markdown.mjs";
import { readCourse } from "./lessons.mjs";
import { embedMyanmar } from "./myanmar.mjs";

const reader = fileURLToPath(new URL(".", import.meta.url));
const docs = resolve(reader, "../..");
const scripts = resolve(docs, "../src/studio/scripts");
const { values } = parseArgs({
  options: { walks: { type: "boolean" }, renders: { type: "string" }, out: { type: "string" } },
});
const out = resolve(values.out ?? join(docs, "../studio-out/algorithm-design"));
const read = (folder, name) => readFileSync(join(folder, name), "utf8");
const book = (name) => read(docs, "workbooks/" + name + ".md");
const review = "algorithm-design-review.html";
const { lessons, modules, recordings, entries } = readCourse(
  scripts,
  read(docs, review),
  values.renders,
  out,
);

if (values.walks) {
  const { makeWalks } = await import("./walk/build.mjs");
  await makeWalks(entries, scripts, out);
}
const pages = {
  plan: markdown(book("README")),
  fair: markdown(book("festival")),
  key: markdown(book("festival-solutions")),
  books: markdown(read(docs, "algorithm-design-reference.md")),
  teach: markdown(
    read(docs, "algorithm-design-teaching.md").split("## Updating and checking a lesson")[0],
  ),
  pointing: markdown(read(docs, "teaching-with-pointers.md")),
};
for (const group of modules.keys()) {
  const route = "module-0" + group;
  const sections = book(route).split(/(?=^## Problem \d+ · )/m);
  if (sections.length !== 6) throw new Error("Expected five problems in " + route);
  for (const [index, text] of sections.entries()) {
    const path = index ? route + "/" + index : route;
    pages[path] = markdown(text);
    if (!index) continue;
    // A problem already names the lessons it draws on. Reuse those links
    // for the journey back from an experiment to an independent problem.
    for (const [, id] of text.matchAll(/#notes\/(\d\d[a-n]?)\)/g)) {
      const lesson = lessons.find((l) => l.id === id);
      if (!lesson) throw new Error("Unknown workbook reference " + id);
      (lesson.problems ??= []).push({ path, index });
    }
  }
}
const runtime = await Bun.build({
  entrypoints: [join(reader, "reader.js")],
  target: "browser",
  format: "iife",
  write: false,
});
if (!runtime.success) throw new AggregateError(runtime.logs, "Reader build failed");
const js = await runtime.outputs[0].text();
const data = JSON.stringify({ lessons, modules, pages }).replaceAll("<", "\\u003c");

const html = read(reader, "reader.html")
  .replace("%%CSS%%", () => mathStyles() + "\n" + read(reader, "reader.css"))
  .replace("%%DATA%%", () => data)
  .replace("%%JS%%", () => js.replaceAll("</script", "<\\/script"));
mkdirSync(out, { recursive: true });
writeFileSync(join(out, review), embedMyanmar(read(docs, review)));
for (const file of ["algorithm-design-pocket.pdf", "algorithm-design-practice.pdf"]) {
  copyFileSync(join(docs, file), join(out, file));
}
copyFileSync(join(docs, "workbooks/festival-schedule.mjs"), join(out, "festival-schedule.mjs"));
copyFileSync(
  join(scripts, "algorithm-design-festival.pdf"),
  join(out, "algorithm-design-festival.pdf"),
);
if (recordings.length)
  writeFileSync(join(out, "recordings.json"), JSON.stringify(recordings, null, 2) + "\n");
writeFileSync(join(out, "index.html"), embedMyanmar(html));
console.log(
  `${lessons.length} experiments, ${Object.keys(pages).length} reading sections, ${recordings.length} silent recordings → ${out}`,
);
