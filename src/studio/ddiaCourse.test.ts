import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vite-plus/test";
import { parseLessonScriptYaml } from "./script/parseYaml";

interface LessonReading {
  n: number;
  slug: string;
  pin: { asset: string; sha256: string; pages: [number, number] };
  reading: { p: number; folio?: string; anchor: string; text: string; zoom: number; y: number }[];
}

// The offline reader verifies the instructor's copy against Studio's shared edition.
it("teaches the same original DDIA passages in Studio and offline", () => {
  const asset = "Designing-data-intensive-applications.pdf";
  const book = readFileSync(resolve(__dirname, "scripts", asset));
  const digest = createHash("sha256").update(book).digest("hex");
  expect(digest).toBe("3480da3ae9a353067c574924e296bee55b63adfb4af43cbb852a98fdd91e0394");
  const html = readFileSync(resolve(__dirname, "../../docs/ddia-review.html"), "utf8");
  const data = html.match(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/);
  if (!data) throw new Error("Missing offline DDIA readings");
  const lessons: LessonReading[] = JSON.parse(data[1]);
  expect(lessons).toHaveLength(140);
  const opening = parseLessonScriptYaml(
    readFileSync(resolve(__dirname, "scripts/ddia-001-system-boundary.yaml"), "utf8"),
  );
  expect(opening.scenes[0].id).toBe("why-learn");
  expect(lessons[0].pin.pages).toEqual([15, 27]);
  expect(lessons[0].reading.slice(0, 4).map(({ folio }) => folio)).toEqual([
    "xiii",
    "xiv",
    "xv",
    "xvi",
  ]);
  const pages = new Set<number>();
  const anchors = new Set<string>();
  for (const [i, part] of lessons.entries()) {
    const slug = `ddia-${String(i + 1).padStart(3, "0")}-${part.slug}`;
    const yaml = readFileSync(resolve(__dirname, `scripts/${slug}.yaml`), "utf8");
    const script = parseLessonScriptYaml(yaml);
    expect(script.lesson.slug).toBe(slug);
    expect(script.lesson.locale).toBe("my-MM");
    expect(script.lesson.pdf).toEqual(part.pin);
    expect(part.pin.asset).toBe(asset);
    expect(part.pin.sha256).toBe(digest);
    const [first, last] = part.pin.pages;
    const stops = script.scenes.flatMap((scene) =>
      scene.actions.flatMap((action) => {
        if (action.type !== "pdf.show") return [];
        const page = first + action.page - 1;
        expect(page).toBeLessThanOrEqual(last);
        const p = page - 22;
        pages.add(p);
        const folio = ["xiii", "xiv", "xv", "xvi"][page - 15];
        const chapterPrefix = `p. ${folio ?? p} · `;
        expect(scene.chapter?.startsWith(chapterPrefix)).toBe(true);
        const anchor = scene.chapter!.slice(chapterPrefix.length);
        anchors.add(anchor);
        return [
          {
            p,
            ...(folio ? { folio } : {}),
            anchor,
            text: scene.narration,
            zoom: action.zoom,
            y: action.y,
          },
        ];
      }),
    );
    expect(stops.length).toBeGreaterThanOrEqual(2);
    expect(stops).toEqual(part.reading);
  }
  // The 2017 edition's twelve reading spans, including maps, part
  // introductions and the final paragraph before each bibliography.
  for (const [start, end] of [
    [1, 23],
    [26, 64],
    [68, 104],
    [110, 140],
    [145, 193],
    [198, 218],
    [220, 267],
    [272, 312],
    [320, 375],
    [385, 431],
    [438, 481],
    [488, 544],
  ]) {
    for (let p = start; p <= end; p++) {
      expect(pages.has(p), `printed page ${p}`).toBe(p !== 149);
    }
  }
  expect([...anchors].filter((s) => s.startsWith("Figure "))).toHaveLength(90);
  expect([...anchors].filter((s) => s.startsWith("Example "))).toHaveLength(17);
}, 20000);
