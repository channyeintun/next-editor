import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import type { Recording } from "../core/src";
import { decompressBinaryToRecording } from "./recordingCodecClient";
import { attachCompanionMedia } from "./recordingImport";
import { withResolvedMediaUrls } from "./recordingSiblingMedia";
import { readScreenClipReferences } from "./screenClipFiles";
import { buildRecordingFiles, exportRecordingFiles } from "./recordingExport";

function createRecording(overrides: Partial<Recording> = {}): Recording {
  return {
    version: 4,
    id: "recording-1",
    name: "Export test recording",
    createdAt: 1_700_000_000_000,
    duration: 1000,
    keyframeInterval: 120,
    frames: [
      {
        isKeyframe: true,
        timestamp: 0,
        state: {
          content: "hello",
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
    ],
    ...overrides,
  };
}

const downloads = vi.hoisted(() => ({ saved: [] as Array<{ filename: string; blob: Blob }> }));

vi.mock("../utils/downloadBlob", () => ({
  downloadBlob: (blob: Blob, filename: string) => {
    downloads.saved.push({ filename, blob });
  },
}));

async function exportAndDecode(recording: Recording, filename?: string): Promise<Recording> {
  const downloaded = downloads.saved;
  downloaded.length = 0;

  await exportRecordingFiles(recording, filename);

  const neEntry = downloaded.find((entry) => entry.filename.endsWith(".ne"));
  if (!neEntry) throw new Error("Expected a .ne download");
  const bytes = new Uint8Array(await neEntry.blob.arrayBuffer());
  return decompressBinaryToRecording(bytes);
}

describe("buildRecordingFiles", () => {
  it("returns only a .ne blob for a recording with no media", async () => {
    const recording = createRecording();
    const files = await buildRecordingFiles(recording, "my-lesson");

    expect(files.audio).toBeUndefined();
    expect(files.camera).toBeUndefined();
    const bytes = new Uint8Array(await files.ne.arrayBuffer());
    const decoded = await decompressBinaryToRecording(bytes);
    expect(decoded.id).toBe(recording.id);
  });

  it("externalizes audio/camera blobs under the given baseFilename", async () => {
    const audioBlob = new Blob(["audio"], { type: "audio/ogg" });
    const cameraBlob = new Blob(["camera"], { type: "video/webm" });
    const recording = createRecording({ audioBlob, cameraBlob });

    const files = await buildRecordingFiles(recording, "my-lesson");

    expect(files.audio).toEqual({ name: "my-lesson.ogg", blob: audioBlob });
    expect(files.camera).toEqual({ name: "my-lesson.webm", blob: cameraBlob });
  });

  it("exports each screen video once and resolves clips by name on disk and online", async () => {
    const blob = new Blob(["first"], { type: "video/webm" });
    const recording = createRecording({
      cameraFile: "lesson.webm",
      screenClips: [
        { start: 20, end: 100, blob, url: "blob:local" },
        { start: 100, end: 200, blob, offsetMs: 180 },
        { start: 500, end: 800, blob: new Blob(["second"], { type: "video/mp4" }) },
      ],
    });
    const files = await buildRecordingFiles(recording, "lesson");
    expect(files.screens?.map((file) => file.name)).toEqual([
      "lesson-screen-1.webm",
      "lesson-screen-2.mp4",
    ]);
    const decoded = await decompressBinaryToRecording(new Uint8Array(await files.ne.arrayBuffer()));
    expect(decoded.screenClips).toEqual([
      { start: 20, end: 100, file: "lesson-screen-1.webm" },
      { start: 100, end: 200, offsetMs: 180, file: "lesson-screen-1.webm" },
      { start: 500, end: 800, file: "lesson-screen-2.mp4" },
    ]);
    const hosted = withResolvedMediaUrls(decoded, "https://example.test/path/lesson.ne");
    expect(hosted.screenClips?.[2].url).toBe("https://example.test/path/lesson-screen-2.mp4");
    const video = new File([blob], "lesson-screen-1.webm");
    const local = attachCompanionMedia(decoded, {
      neFile: new File([files.ne], "lesson.ne"),
      videoFiles: [video],
      audioFiles: [],
    });
    expect(local.screenClips?.[0].blob).toBe(video);
    expect(local.screenClips?.[1].blob).toBe(video);
    expect(local.screenClips?.[2].blob).toBeUndefined();
    expect(local.cameraUrl).toBeUndefined();
    await expect(buildRecordingFiles(local, "copy")).rejects.toThrow("Missing screen clip");
  });

  it("accepts only well-formed sibling references and non-overlapping intervals", () => {
    expect(
      readScreenClipReferences([
        null,
        { start: 1, end: 10, file: "https://elsewhere.test/clip.mp4" },
        { start: 5, end: 10, file: "../clip.mp4" },
        { start: 5, end: 10, file: "clip.mp4", url: "https://elsewhere.test" },
        { start: 6, end: 7, file: "overlap.webm" },
        { start: 11, end: Infinity, file: "clip.webm" },
        { start: 11, end: 15, rate: 0 },
      ]),
    ).toEqual([{ start: 5, end: 10, file: "clip.mp4" }]);
  });

  it("names the narration file by audioBaseFilename, and the .ne records that name", async () => {
    const audioBlob = new Blob(["audio"], { type: "audio/ogg" });
    const cameraBlob = new Blob(["camera"], { type: "video/webm" });
    const recording = createRecording({ audioBlob, cameraBlob });

    const files = await buildRecordingFiles(recording, "lesson-1", {
      audioBaseFilename: "lesson-1-0123abcd",
    });

    expect(files.audio).toEqual({ name: "lesson-1-0123abcd.ogg", blob: audioBlob });
    // Only the narration is renamed; the camera keeps the base name.
    expect(files.camera?.name).toBe("lesson-1.webm");
    const decoded = await decompressBinaryToRecording(new Uint8Array(await files.ne.arrayBuffer()));
    expect(decoded.audioFile).toBe("lesson-1-0123abcd.ogg");
  });

  it("declares sibling caption files in the encoded .ne, replacing any stale declaration", async () => {
    const recording = createRecording({ captionFiles: ["stale.en.vtt"] });

    const withCaptions = await buildRecordingFiles(recording, "lesson-1", {
      captionFiles: ["lesson-1.en.vtt", "lesson-1.my.vtt"],
    });
    const decodedWith = await decompressBinaryToRecording(
      new Uint8Array(await withCaptions.ne.arrayBuffer()),
    );
    expect(decodedWith.captionFiles).toEqual(["lesson-1.en.vtt", "lesson-1.my.vtt"]);

    // Without the option (the plain export path) the existing declaration is preserved.
    const withoutOption = await buildRecordingFiles(recording, "lesson-1");
    const decodedWithout = await decompressBinaryToRecording(
      new Uint8Array(await withoutOption.ne.arrayBuffer()),
    );
    expect(decodedWithout.captionFiles).toEqual(["stale.en.vtt"]);
  });

  it("produces byte-identical .ne output to exportRecordingFiles for the same recording", async () => {
    const recording = createRecording();
    const viaBuild = await buildRecordingFiles(recording, "recording-1");
    const viaExport = await exportAndDecode(recording);
    const decodedFromBuild = await decompressBinaryToRecording(
      new Uint8Array(await viaBuild.ne.arrayBuffer()),
    );

    expect(decodedFromBuild.id).toBe(viaExport.id);
    expect(decodedFromBuild.frames).toEqual(viaExport.frames);
  });
});

/** Serves the narration a recording only links by URL, as its host would. */
function stubNarrationHost(contentType = "audio/webm") {
  const fetchMock = vi.fn<typeof fetch>(
    async () =>
      new Response(new TextEncoder().encode("narration"), {
        headers: { "content-type": contentType },
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("exportRecordingFiles", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("strips blob: cameraUrl/audioUrl before encoding — they'd defeat sibling resolution on next load", async () => {
    const recording = createRecording({
      cameraFile: "lesson.webm",
      cameraUrl: "blob:https://example.com/1234-5678",
      audioFile: "lesson.weba",
      audioUrl: "blob:https://example.com/abcd-efgh",
    });
    stubNarrationHost();

    const decoded = await exportAndDecode(recording, "lesson");

    expect(decoded.cameraUrl).toBeUndefined();
    expect(decoded.audioUrl).toBeUndefined();
    // Sibling filenames still get written so basename/same-folder resolution keeps working.
    expect(decoded.cameraFile).toBe("lesson.webm");
    expect(decoded.audioFile).toBe("lesson.weba");
  });

  it("strips data: cameraUrl/audioUrl the same way", async () => {
    const recording = createRecording({
      audioFile: "lesson.weba",
      audioUrl: "data:audio/webm;base64,AAAA",
    });

    const decoded = await exportAndDecode(recording, "lesson");

    expect(decoded.audioUrl).toBeUndefined();
  });

  it("strips an https:// URL auto-resolved from a prior ?url= load (stale-host bug)", async () => {
    // This is what the URL loader's `withResolvedMediaUrls` produces — it can't survive a
    // re-export as-is, since a present `cameraUrl`/`audioUrl` is preferred over the sibling
    // filename on the next load.
    const recording = createRecording({
      audioFile: "lesson.weba",
      audioUrl: "https://old-host.example.com/lesson.weba",
      cameraFile: "lesson.webm",
      cameraUrl: "https://old-host.example.com/lesson.webm",
    });
    stubNarrationHost();

    const decoded = await exportAndDecode(recording, "lesson");

    expect(decoded.audioUrl).toBeUndefined();
    expect(decoded.cameraUrl).toBeUndefined();
    expect(decoded.audioFile).toBe("lesson.weba");
    expect(decoded.cameraFile).toBe("lesson.webm");
  });

  // A lesson loaded from a URL streams its narration and holds no copy of it.
  it("downloads a narration that is only linked, so the export still carries it", async () => {
    const recording = createRecording({
      audioFile: "published.ogg",
      audioUrl: "https://host.example.com/published.ogg",
    });
    const fetchMock = stubNarrationHost("audio/ogg");

    const decoded = await exportAndDecode(recording, "copy");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(decoded.audioFile).toBe("copy.ogg");
    const narration = downloads.saved.find((entry) => entry.filename === "copy.ogg");
    expect(narration?.blob.type).toBe("audio/ogg");
    expect(narration?.blob.size).toBe("narration".length);
  });

  it("fails, rather than export a lesson without its narration, when the download does", async () => {
    const recording = createRecording({
      audioFile: "published.ogg",
      audioUrl: "https://host.example.com/published.ogg",
    });
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => new Response(null, { status: 503 })),
    );

    await expect(exportRecordingFiles(recording, "copy")).rejects.toThrow(
      "Failed to export recording: The narration could not be loaded (503).",
    );
  });
});
