import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { Recording } from "@app/core/src";
import { MAX_CAPTION_BYTES } from "../../lessons/uploadLimits";
import UploadCaptionsField from "./UploadCaptionsField";
import { useUploadCaptions } from "./useUploadCaptions";

const generate = vi.hoisted(() =>
  vi.fn<typeof import("@app/captions/generateCaptions").generateCaptions>(),
);
vi.mock("@app/captions/generateCaptions", () => ({ generateCaptions: generate }));

const recording = { id: "take", audioBlob: new Blob(["audio"]) } as Recording;
const cues = [{ start: 0, end: 1000, text: "Hello" }];
const vtt = "WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nHello\n";
const english = new File([vtt], "lesson.en.vtt");
const spanish = new File(["1\n00:00:00,000 --> 00:00:01,000\nHola\n"], "lesson.es.srt");

function Field({ disabled = false, take = recording }: { disabled?: boolean; take?: Recording }) {
  const captions = useUploadCaptions(take);
  return <UploadCaptionsField captions={captions} disabled={disabled} />;
}

function selectFiles(...files: File[]) {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error("no file input");
  fireEvent.change(input, { target: { files } });
}

const transcribe = () => screen.getByRole("button", { name: "Transcribe" });
const picker = () => screen.getByRole("button", { name: /Add caption file/ });
const model = () => screen.getByRole("combobox", { name: "Caption transcription" });

afterEach(() => {
  generate.mockReset();
  vi.restoreAllMocks();
});

describe("UploadCaptionsField", () => {
  it("lists the attached tracks and removes one", async () => {
    render(<Field />);
    selectFiles(english, spanish);
    expect(await screen.findByText("lesson.en.vtt")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove en captions" }));
    expect(screen.queryByText("lesson.en.vtt")).toBeNull();
    expect(screen.getByText("lesson.es.srt")).toBeInTheDocument();
  });

  it("refuses an oversized file without attaching anything", async () => {
    render(<Field />);
    selectFiles(english, new File([new Uint8Array(MAX_CAPTION_BYTES + 1)], "huge.vtt"));
    expect((await screen.findByRole("alert")).textContent).toBe(
      '"huge.vtt" is too large — 2MB max.',
    );
    expect(screen.queryByText(english.name)).toBeNull();
  });

  it("disables its controls while the form uploads", async () => {
    const { rerender } = render(<Field />);
    selectFiles(english);
    await screen.findByText(english.name);
    rerender(<Field disabled />);
    expect(screen.getByRole("button", { name: "Remove en captions" })).toBeDisabled();
    expect(picker()).toBeDisabled();
    expect(model()).toBeDisabled();
    expect(transcribe()).toBeDisabled();
  });

  it("still accepts files without narration or while applying audio edits", () => {
    const { rerender } = render(<Field take={{ ...recording, audioBlob: undefined }} />);
    expect(transcribe()).toBeDisabled();
    expect(picker()).toBeEnabled();
    rerender(<Field take={{ ...recording, pendingAudioEdit: {} }} />);
    expect(transcribe()).toBeDisabled();
    expect(picker()).toBeEnabled();
    rerender(<Field />);
    expect(transcribe()).toBeEnabled();
  });

  it("preserves the attached track when the model detects the same language", async () => {
    generate.mockResolvedValue({ language: "en", cues });
    render(<Field />);
    selectFiles(english);
    await screen.findByText(english.name);
    fireEvent.click(transcribe());
    expect(await screen.findByRole("alert")).toHaveTextContent("already attached");
    expect(screen.getByText(english.name)).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Remove en captions" }));
    fireEvent.click(transcribe());
    expect(await screen.findByText("Transcribed with TinyASR")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("reports a silent take and lets the author retry with another recognizer", async () => {
    generate
      .mockResolvedValueOnce({ language: "und", cues: [] })
      .mockResolvedValueOnce({ language: "my", cues });
    render(<Field />);
    fireEvent.click(transcribe());
    expect(await screen.findByRole("alert")).toHaveTextContent("No speech");
    fireEvent.change(model(), { target: { value: "my" } });
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(transcribe());
    expect(await screen.findByRole("button", { name: "Remove my captions" })).toBeEnabled();
    expect(generate).toHaveBeenLastCalledWith(
      recording,
      recording.audioBlob,
      expect.objectContaining({ recognizer: "my" }),
    );
  });

  it("ignores success after cancel, and aborts when the form closes", async () => {
    let finish!: () => void;
    generate.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = () => resolve({ language: "en", cues });
        }),
    );
    const { unmount } = render(<Field />);
    fireEvent.click(transcribe());
    await waitFor(() => expect(generate).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole("button", { name: "Cancel transcription" }));
    expect(generate.mock.calls[0][2]?.signal?.aborted).toBe(true);
    await act(async () => finish());
    expect(screen.queryByRole("listitem")).toBeNull();
    expect(transcribe()).toBeEnabled();
    fireEvent.click(transcribe());
    await waitFor(() => expect(generate).toHaveBeenCalledTimes(2));
    unmount();
    expect(generate.mock.calls[1][2]?.signal?.aborted).toBe(true);
  });
});
