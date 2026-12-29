export type TinyAsrChoice = "tinyasr" | "en" | "my";

export type CaptionRecognizer = TinyAsrChoice | "whisper" | "raj";
export type ReferenceRecognizer = TinyAsrChoice | "raj";

export function tinyAsrLocale(choice: TinyAsrChoice) {
  return choice === "tinyasr" ? undefined : choice;
}
