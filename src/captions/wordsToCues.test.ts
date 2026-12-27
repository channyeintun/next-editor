import { describe, expect, it } from "vite-plus/test";
import { wordsToCues } from "./wordsToCues";

describe("TinyASR caption timing", () => {
  it("keeps speech timing, folds joined pieces and clamps the last word to the lesson", () => {
    expect(
      wordsToCues(
        [
          { start: 0.1, end: 0.5, text: "Hello" },
          { start: 0.6, end: 1, text: "world." },
          { start: 1, end: 1.4, text: "ဒီနေ့" },
          { start: 1.4, end: 2.1, text: "ပါ။", join: true },
          { start: 2.1, end: 2.5, text: "Later" },
        ],
        500,
        2500,
      ),
    ).toEqual([
      {
        start: 600,
        end: 1500,
        text: "Hello world.",
        words: [
          { start: 600, end: 1000, text: "Hello" },
          { start: 1100, end: 1500, text: "world." },
        ],
      },
      {
        start: 1500,
        end: 2500,
        text: "ဒီနေ့ပါ။",
        words: [{ start: 1500, end: 2500, text: "ဒီနေ့ပါ။" }],
      },
    ]);
  });

  it("splits at pauses and text and time limits, without stretching cues into silence", () => {
    const long = "x".repeat(82);
    const cues = wordsToCues(
      [
        { start: 0, end: 1, text: long },
        { start: 1.1, end: 3, text: "two" },
        { start: 3, end: 7, text: "three" },
        { start: 7, end: 8.2, text: "four" },
        { start: 11, end: 12, text: "five" },
      ],
      0,
      14000,
    );
    expect(cues.map(({ text, end }) => [text, end])).toEqual([
      [long, 1000],
      ["two three", 7000],
      ["four", 8200],
      ["five", 12000],
    ]);
  });
});
