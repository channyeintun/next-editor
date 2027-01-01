// @vitest-environment node
import { describe, expect, it } from "vite-plus/test";
import type { Recording } from "../core/src";
import { PDF_SHEET_TARGET } from "../core/src/pdf";
import { getRrwebReplayLead } from "../core/src/utils/previewReplayLead";
import {
  mapTimeThroughSpanEdits,
  retimeRecordingForSpanEdits,
  unmapTimeFromSpanEdits,
  type TimelineSpanEdit,
} from "./retimeRecording";

function makeRecording(): Recording {
  return {
    version: 4,
    id: "rec-original",
    name: "Lesson",
    createdAt: 1_700_000_000_000,
    duration: 10_000,
    keyframeInterval: 120,
    frames: [
      {
        isKeyframe: true,
        timestamp: 500,
        state: {
          content: "a",
          position: { lineNumber: 1, column: 1 },
          selection: {
            startLineNumber: 1,
            startColumn: 1,
            endLineNumber: 1,
            endColumn: 1,
            selectionStartLineNumber: 1,
            selectionStartColumn: 1,
            positionLineNumber: 1,
            positionColumn: 1,
          },
          viewState: null,
        },
      },
      {
        isKeyframe: true,
        timestamp: 2000, // midpoint of [1000, 3000]
        state: {
          content: "ab",
          position: { lineNumber: 1, column: 2 },
          selection: {
            startLineNumber: 1,
            startColumn: 2,
            endLineNumber: 1,
            endColumn: 2,
            selectionStartLineNumber: 1,
            selectionStartColumn: 2,
            positionLineNumber: 1,
            positionColumn: 2,
          },
          viewState: null,
        },
      },
      {
        isKeyframe: true,
        timestamp: 5000, // after [1000, 3000]
        state: {
          content: "abc",
          position: { lineNumber: 1, column: 3 },
          selection: {
            startLineNumber: 1,
            startColumn: 3,
            endLineNumber: 1,
            endColumn: 3,
            selectionStartLineNumber: 1,
            selectionStartColumn: 3,
            positionLineNumber: 1,
            positionColumn: 3,
          },
          viewState: null,
        },
      },
    ],
    chapters: [
      { time: 0, title: "Intro" },
      { time: 4000, title: "Part 2" },
    ],
    previewInitialDocuments: [
      {
        version: 1,
        time: 100,
        documentId: "doc-1",
        events: [{ type: 2, data: {}, timestamp: 60_100 }],
      },
    ],
    previewPatchBatches: [
      {
        version: 1,
        time: 5000,
        source: "runtime-preview",
        documentId: "doc-1",
        events: [{ type: 3, data: {}, timestamp: 65_000 }],
      },
    ],
    captions: [
      {
        id: "en-1",
        language: "en",
        default: true,
        cues: [
          { start: 1000, end: 3000, text: "First" },
          {
            start: 4000,
            end: 6000,
            text: "Second",
            words: [{ start: 4000, end: 5000, text: "Second" }],
          },
        ],
      },
    ],
    tracks: [{ id: "audio-1", kind: "audio", durationMs: 10_000 }],
  };
}

describe("retimeRecording", () => {
  it("keeps a reading pointer and its PDF highlight together when voicing a silent rehearsal", () => {
    const recording = makeRecording();
    recording.tracks = [{ id: "editor", kind: "editor", durationMs: recording.duration }];
    const area = { left: 0.1, top: 0.2, width: 0.4, height: 0.05 };
    const target = {
      id: PDF_SHEET_TARGET,
      rect: { left: 0, top: 0, width: 500, height: 800 },
      x: 150,
      y: 180,
      focusArea: area,
      reading: { progress: 0.5 },
    };
    recording.cursorEvents = [
      { timestamp: 2000, x: 150, y: 180, visible: true, pointing: "rest", target },
    ];
    const highlights = [
      { page: 1, x: area.left, y: area.top, width: area.width, height: area.height },
    ];
    const view = { isOpen: true, page: 1, zoom: 1, x: 0, y: 0, sourceIndex: 0 };
    recording.pdfEvents = [
      { ...view, timestamp: 2000, highlights },
      { ...view, timestamp: 4000, zoom: 2, highlightsIndex: 0 },
    ];
    const retimed = retimeRecordingForSpanEdits(
      recording,
      [{ oldStart: 1000, oldEnd: 3000, newDurationMs: 2600 }],
      { audioBlob: new Blob(["voice"], { type: "audio/ogg" }) },
    );
    expect(retimed.cursorEvents).toEqual([{ ...recording.cursorEvents[0], timestamp: 2300 }]);
    expect(retimed.pdfEvents).toEqual([
      { ...view, timestamp: 2300, highlights },
      { ...view, timestamp: 4600, zoom: 2, highlightsIndex: 0 },
    ]);
    expect(recording.cursorEvents[0].timestamp).toBe(2000);
    expect(retimed.tracks).toEqual([
      { id: "editor", kind: "editor", durationMs: 10600 },
      { id: "audio", kind: "audio", durationMs: 10600, startOffsetMs: 0, mimeType: "audio/ogg" },
    ]);
  });

  it("maps and unmaps timestamps cleanly across longer and shorter replacements", () => {
    const edits: TimelineSpanEdit[] = [
      { oldStart: 1000, oldEnd: 3000, newDurationMs: 3000 }, // +1000ms
      { oldStart: 5000, oldEnd: 7000, newDurationMs: 1000 }, // -1000ms
    ];

    // Before first edit: unchanged.
    expect(mapTimeThroughSpanEdits(500, edits)).toBe(500);
    // Midpoint of first edit [1000, 3000] -> [1000, 4000] midpoint = 2500.
    expect(mapTimeThroughSpanEdits(2000, edits)).toBe(2500);
    // Between edits: shifted by +1000ms.
    expect(mapTimeThroughSpanEdits(4000, edits)).toBe(5000);
    // Midpoint of second edit [5000, 7000] -> [6000, 7000] midpoint = 6500.
    expect(mapTimeThroughSpanEdits(6000, edits)).toBe(6500);
    // After second edit: net offset is 0.
    expect(mapTimeThroughSpanEdits(9000, edits)).toBe(9000);

    // Exact inverse across every region.
    for (const sample of [0, 500, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 9000]) {
      const mapped = mapTimeThroughSpanEdits(sample, edits);
      expect(unmapTimeFromSpanEdits(mapped, edits)).toBeCloseTo(sample, 6);
    }
  });

  it("retimes frames, preview rrweb segments, chapters, captions, tracks, and duration while preserving id", () => {
    const original = makeRecording();
    const edits: TimelineSpanEdit[] = [
      { oldStart: 1000, oldEnd: 3000, newDurationMs: 3200 }, // +1200ms
    ];
    const nextBlob = new Blob(["spliced"], { type: "audio/ogg" });

    const retimed = retimeRecordingForSpanEdits(original, edits, {
      audioBlob: nextBlob,
      clearCaptionFiles: true,
    });

    expect(retimed.id).toBe("rec-original");
    expect(retimed.duration).toBe(11_200);
    expect(retimed.frames.map((frame) => frame.timestamp)).toEqual([500, 2600, 6200]);
    expect(retimed.chapters).toEqual([
      { time: 0, title: "Intro" },
      { time: 5200, title: "Part 2" },
    ]);
    expect(retimed.captions?.[0].cues).toEqual([
      { start: 1000, end: 4200, text: "First" },
      {
        start: 5200,
        end: 7200,
        text: "Second",
        words: [{ start: 5200, end: 6200, text: "Second" }],
      },
    ]);
    expect(retimed.tracks?.[0]).toEqual({
      id: "audio-1",
      kind: "audio",
      durationMs: 11_200,
      mimeType: "audio/ogg",
    });

    // rrweb replay lead is rebased to 0 and patch timestamp shifts by +1200ms.
    expect(getRrwebReplayLead(retimed.previewInitialDocuments!, retimed.previewPatchBatches!)).toBe(
      0,
    );
    expect(retimed.previewPatchBatches?.[0].time).toBe(6200);
    expect(retimed.previewPatchBatches?.[0].events?.[0].timestamp).toBe(6200);
  });
});

it("maps screen footage through a variable-length narration replacement", () => {
  const recording = makeRecording();
  recording.screenClips = [{ file: "demo.webm", start: 500, end: 5_000 }];
  const retimed = retimeRecordingForSpanEdits(recording, [
    { oldStart: 1_000, oldEnd: 3_000, newDurationMs: 4_000 },
  ]);
  expect(retimed.screenClips).toEqual([
    { file: "demo.webm", start: 500, end: 1_000 },
    { file: "demo.webm", start: 1_000, end: 5_000, rate: 0.5, offsetMs: 500 },
    { file: "demo.webm", start: 5_000, end: 7_000, offsetMs: 2_500 },
  ]);
});
