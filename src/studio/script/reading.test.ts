import { describe, expect, it } from "vite-plus/test";
import { readingProgress, readingSchema } from "../reading";
import { parseStudioPlan, planActionBusyMs } from "../plan";
import { extractNarration } from "./markers";
import { alignReading } from "./reading";
import { parseLessonScript, type ScriptAction } from "./schema";
import { compileWithEstimatedNarration, estimateByTokens } from "./estimatedCompile";
import { critiqueScript } from "./critic";

const point = {
  type: "editor.point",
  id: "read",
  at: { mark: "start", offsetMs: 0 },
  readUntil: "done",
  target: { file: "main.py", text: "count += 1", occurrence: 1 },
  timeoutMs: 5000,
} as const satisfies ScriptAction;

const narration = "Look. [[mark:start]] Count plus equals one. [[mark:done]]";
function scriptWith(action: unknown, after: unknown[] = []) {
  return parseLessonScript({
    schemaVersion: 1,
    lesson: {
      slug: "read-this",
      title: "One more",
      locale: "en-US",
      workspace: {
        lessonType: "python",
        name: "Visits",
        entryFilePath: "main.py",
        files: { "main.py": "count = 0\ncount += 1\n" },
      },
      whiteboardAssets: [{ id: "box", kind: "rectangle", x: 10, y: 10, width: 210, height: 80 }],
    },
    build: { voiceProfile: "pocket-alba-v1", seed: 31 },
    runtime: {
      kind: "python-playground",
      defaultMode: "fixture",
      fixture: { latencyMs: 100, result: { status: "success", exitCode: 0, output: "1\n" } },
    },
    scenes: [
      { id: "start-here", narration, actions: [action, ...after] },
      {
        id: "again",
        narration: "Try it again. [[mark:next]] What changed?",
        actions: [
          {
            id: "again",
            type: "editor.point",
            at: { mark: "next" },
            target: { file: "main.py", text: "1" },
          },
        ],
      },
    ],
    checks: [{ type: "timing.p95Ms", max: 300 }],
  });
}

describe("reading a phrase", () => {
  it("follows just the bracketed words, remaining still during gaps", () => {
    const extracted = extractNarration([
      { sceneId: "line", narration: "Look. [[mark:start]] Up now [[mark:done]] please." },
    ]);
    const reading = alignReading(point, extracted, {
      durationMs: 2000,
      tokens: [
        { text: "Look.", startMs: 50, endMs: 260 },
        { text: "Up", startMs: 500, endMs: 700 },
        { text: "now", startMs: 1000, endMs: 1400 },
        { text: "please.", startMs: 1500, endMs: 1800 },
      ],
    })!;
    expect(reading).toEqual([
      { startMs: 500, endMs: 700, edge: 1 / 3 },
      { startMs: 1000, endMs: 1400, edge: 1 },
    ]);
    expect(readingProgress(reading, 100)).toBe(0);
    expect(readingProgress(reading, 600)).toBeCloseTo(1 / 6);
    expect(readingProgress(reading, 730)).toBe(readingProgress(reading, 950));
    expect(readingProgress(reading, 1200)).toBeCloseTo(2 / 3);
    expect(readingProgress(reading, 1600)).toBe(1);
  });

  it("reserves the whole reading for dependents, leaving captions and subsequent speech intact", () => {
    const script = scriptWith(point, [
      {
        id: "look",
        type: "editor.point",
        target: { file: "main.py", text: "1" },
        at: { afterAction: "read" },
      },
    ]);
    const { plan } = compileWithEstimatedNarration(script, estimateByTokens);
    const action = plan.actions[0];
    if (action.type !== "editor.point" || !action.reading) throw Error("Missing reading");
    expect(action.reading).toHaveLength(4);
    expect(action.reading[0].startMs).toBe(action.arriveByMs);
    const end = action.reading.at(-1)!.endMs;
    expect(planActionBusyMs(action) + action.at).toBe(end);
    expect(plan.actions[1]).toMatchObject({ id: "look", at: end });
    expect(plan.narration.captions.cues.map((c) => c.text).join(" ")).toContain(
      "Count plus equals one.",
    );
    const notes = critiqueScript(
      script,
      extractNarration(script.scenes.map((s) => ({ sceneId: s.id, narration: s.narration }))),
    );
    expect(notes.notes.filter((n) => n.id === "marker.unused")).toHaveLength(0);
    expect(() =>
      parseStudioPlan({ ...plan, actions: [{ ...action, reading: [] }, ...plan.actions.slice(1)] }),
    ).toThrow(/Invalid studio plan/i);
    expect(() =>
      parseStudioPlan({
        ...plan,
        actions: [{ ...action, arriveByMs: action.arriveByMs! - 1 }, ...plan.actions.slice(1)],
      }),
    ).toThrow(/marked word/);
  });

  it("requires an ordered start and end in one scene before any synthesis", () => {
    for (const readUntil of ["unknown", "start"])
      expect(() => scriptWith({ ...point, readUntil })).toThrow(/later mark/);
    expect(() => scriptWith({ ...point, readUntil: "next" })).toThrow(/one scene/);
    expect(() => scriptWith({ ...point, at: { scene: "start" } })).toThrow(/start mark/);
    expect(() => scriptWith({ ...point, at: { mark: "start", offsetMs: 50 } })).toThrow(
      /without an offset/,
    );
  });

  it("refuses to draw an implied line across two rows, a single pixel or a shape", () => {
    expect(() => scriptWith({ ...point, target: { file: "main.py", text: "0\ncount" } })).toThrow(
      /one line/,
    );
    expect(() => scriptWith({ ...point, type: "slide.point", target: { x: 0.5, y: 0.4 } })).toThrow(
      /width and height/,
    );
    expect(() =>
      scriptWith({ ...point, type: "whiteboard.point", target: { assetId: "box" } }),
    ).toThrow(/whiteboard text/);
  });

  it("rejects malformed, reversed and unfinished readings", () => {
    const word = { startMs: 100, endMs: 180, edge: 0.4 };
    for (const bad of [
      [],
      [word],
      [word, { ...word, edge: 1 }],
      [{ startMs: 130, endMs: 120, edge: 1 }],
      [word, { startMs: 200, endMs: 250, edge: 0.2 }, { startMs: 270, endMs: 330, edge: 1 }],
    ])
      expect(readingSchema.safeParse(bad).success).toBe(false);
  });
});
