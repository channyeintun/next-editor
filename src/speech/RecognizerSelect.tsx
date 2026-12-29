import type { TinyAsrChoice } from "./recognizer";

export default function RecognizerSelect<Alternative extends "raj" | "whisper">({
  alternative,
  label = "Caption transcription",
  value,
  onChange,
  disabled,
}: {
  alternative: Alternative;
  label?: string;
  value: TinyAsrChoice | Alternative;
  onChange: (next: TinyAsrChoice | Alternative) => void;
  disabled?: boolean;
}) {
  return (
    <select
      aria-label={label}
      disabled={disabled}
      value={value}
      onChange={(event) => onChange(event.target.value as TinyAsrChoice | Alternative)}
      className="rounded-md border border-slate-600 bg-[#151a22] px-1.5 py-1 text-xs text-slate-200 disabled:opacity-50"
    >
      <option value="tinyasr">TinyASR · Auto</option>
      <option value="en">TinyASR · English</option>
      <option value="my">TinyASR · Burmese</option>
      <option value={alternative}>{alternative === "raj" ? "Raj 0.6B" : "Whisper"}</option>
    </select>
  );
}
