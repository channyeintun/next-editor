import { describe, expect, it } from "vite-plus/test";
import { POINTER_AIM_MAX_MS } from "../../core/src/utils/pointerMotion";
import { extractNarration } from "./markers";
import { pointArrivals } from "./pointTiming";
import type { PlacedAction } from "./pointerChoreography";
import type { ScriptAction } from "./schema";

const extracted = extractNarration([
  { sceneId: "check", narration: "Guess. [[mark:answer]] Pine. [[mark:end]]" },
]);

function timing({
  anchor = { mark: "answer", offsetMs: 0 },
  gap = 480,
  busy = 0,
  dependent = false,
}: { anchor?: ScriptAction["at"]; gap?: number; busy?: number; dependent?: boolean } = {}) {
  const actions: PlacedAction[] = [
    {
      at: 1000,
      action: {
        id: "draw",
        type: "editor.select",
        at: { scene: "start", offsetMs: 0 },
        target: { file: "main.py", text: "stops", occurrence: 1 },
        timeoutMs: 1000,
      },
    },
    {
      at: 3000,
      action: {
        id: "look",
        type: "editor.point",
        at: anchor,
        target: { file: "main.py", text: "1", occurrence: 1 },
        timeoutMs: 1000,
      },
    },
  ];
  return pointArrivals(
    actions,
    new Map([["draw", busy]]),
    extracted,
    {
      tokens: [
        { text: "Guess.", startMs: 10, endMs: 3000 - gap },
        { text: "Pine.", startMs: 3000, endMs: 3300 },
      ],
      durationMs: 4000,
    },
    new Set(dependent ? ["look"] : []),
  ).get("look");
}

describe("point arrivals", () => {
  it("uses the gap before the marked word, bounded by distance budget and previous work", () => {
    expect(timing()).toEqual({ at: 2520, arriveByMs: 3000 });
    expect(timing({ gap: 1500 })?.at).toBe(3000 - POINTER_AIM_MAX_MS);
    expect(timing({ busy: 1700 })?.at).toBe(2700);
  });
  it("does not steal the previous word or disturb an afterAction chain", () => {
    expect(timing({ gap: 60 })).toEqual({ at: 3000, arriveByMs: 3000 });
    expect(timing({ busy: 2000 })?.at).toBe(3000);
    expect(timing({ dependent: true })?.at).toBe(3000);
  });
  it("respects manual timing and a marker without a following word", () => {
    expect(timing({ anchor: { scene: "start", offsetMs: 0 } })).toBeUndefined();
    expect(timing({ anchor: { afterAction: "draw" } })).toBeUndefined();
    expect(timing({ anchor: { mark: "answer", offsetMs: 75 } })).toBeUndefined();
    expect(timing({ anchor: { mark: "answer", offsetMs: -600 } })).toBeUndefined();
    expect(timing({ anchor: { mark: "end", offsetMs: 0 } })).toBeUndefined();
  });
});
