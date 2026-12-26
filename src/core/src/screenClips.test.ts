import { describe, expect, it } from "vite-plus/test";
import { editScreenClips, screenClipAt } from "./screenClips";
import { applyRecordingEdit } from "./recordingEdit";
import type { Recording } from "./types";

describe("screen clips", () => {
  const clips = [
    { start: 600_000, end: 900_000, file: "demo.webm" },
    { start: 1_000_000, end: 1_010_000, file: "demo2.webm" },
  ];

  it("finds the active clip on forward and backward seeks, excluding the end", () => {
    expect(screenClipAt(clips, 599_999)).toBeUndefined();
    expect(screenClipAt(clips, 600_000)).toBe(clips[0]);
    expect(screenClipAt(clips, 900_000)).toBeUndefined();
    expect(screenClipAt(clips, 1_000_001)).toBe(clips[1]);
    expect(screenClipAt(clips, 705_000)).toBe(clips[0]);
    expect(screenClipAt(clips, 1_500_000)).toBeUndefined();
  });

  it("removes discarded clips and seeks past a retake in the middle of a capture", () => {
    expect(
      editScreenClips(
        clips,
        [
          { start: 100_000, end: 150_000 },
          { start: 650_000, end: 720_000 },
          { start: 950_000, end: 1_020_000 },
        ],
        { duration: 1_500_000 },
      ),
    ).toEqual([
      { start: 550_000, end: 600_000, file: "demo.webm" },
      { start: 600_000, end: 780_000, file: "demo.webm", offsetMs: 120_000 },
    ]);
  });

  it("bounds the last clip by the narration even when its end event is delayed", () => {
    expect(editScreenClips(clips, [], { duration: 899_900 })).toEqual([
      { start: 600_000, end: 899_900, file: "demo.webm" },
    ]);
  });

  it("cuts on the edited lesson clock and removes the track when all clips are cut", () => {
    const recording: Recording = {
      version: 4,
      name: "test",
      id: "1",
      createdAt: 1,
      duration: 1_500_000,
      keyframeInterval: 120,
      frames: [],
      screenClips: clips,
      tracks: [{ id: "screen", kind: "screen" }],
    };
    const edited = applyRecordingEdit(recording, {
      cuts: [{ start: 570_000, end: 700_000 }],
      mutes: [],
    });
    expect(edited.screenClips).toEqual([
      { start: 570_001, end: 770_001, offsetMs: 100_000, file: "demo.webm" },
      { start: 870_001, end: 880_001, file: "demo2.webm" },
    ]);
    const cut = applyRecordingEdit(edited, { cuts: [{ start: 570_000, end: 900_000 }], mutes: [] });
    expect(cut.screenClips).toBeUndefined();
    expect(cut.tracks).toEqual([]);
  });
});
