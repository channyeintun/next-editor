import type { ScreenClip } from "../core/src";
import {
  cameraExtensionFromMime,
  cameraMimeFromFilename,
  isRecordingVideoFileName,
} from "../shared/recordingMediaFiles";
import { fetchNextEditorUrl } from "./recordingFetch";

export type ScreenClipReference = Omit<ScreenClip, "blob" | "url">;

/** Explicit allowlist in both directions. Neither object URLs nor bytes belong in a header. */
export function screenClipReferences(
  clips: readonly ScreenClip[] | undefined,
): ScreenClipReference[] | undefined {
  return clips?.map(({ start, end, offsetMs, rate, file }) => ({
    start,
    end,
    offsetMs,
    rate,
    file,
  }));
}

export function readScreenClipReferences(value: unknown): ScreenClipReference[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const clips: ScreenClipReference[] = [];
  let previousEnd = 0;
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const { start, end, offsetMs, rate, file } = entry as ScreenClipReference;
    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < previousEnd ||
      end <= start ||
      (offsetMs !== undefined && (!Number.isFinite(offsetMs) || offsetMs < 0)) ||
      (rate !== undefined && (!Number.isFinite(rate) || rate <= 0)) ||
      (file !== undefined &&
        (typeof file !== "string" || !isRecordingVideoFileName(file) || /[/\\]/.test(file)))
    )
      continue;
    clips.push({ start, end, offsetMs, rate, file });
    previousEnd = end;
  }
  return clips.length ? clips : undefined;
}

export interface ScreenClipFile {
  name: string;
  blob: Blob;
}

async function screenVideo(clip: ScreenClip): Promise<Blob> {
  if (clip.blob?.size) return clip.blob;
  if (clip.url && /^https?:\/\//i.test(clip.url)) {
    const response = await fetchNextEditorUrl(clip.url);
    if (response.ok) {
      const blob = await response.blob();
      if (blob.size && !blob.type.includes("text/html")) return blob;
    }
  }
  throw new Error(
    `Missing screen clip ${clip.file ?? ""}. Include the companion video with the lesson.`,
  );
}

/** An edit can refer to the same source several times. Write it just once. */
export async function buildScreenClipFiles(clips: readonly ScreenClip[], base: string) {
  const sources = new Map<Blob | string, ScreenClipFile>();
  const references: ScreenClipReference[] = [];
  for (const clip of clips) {
    const key = clip.blob ?? clip.url ?? "";
    let source = sources.get(key);
    if (!source) {
      const blob = await screenVideo(clip);
      const type = blob.type.startsWith("video/") ? blob.type : cameraMimeFromFilename(clip.file);
      const name = `${base}-screen-${sources.size + 1}.${cameraExtensionFromMime(type)}`;
      source = { name, blob };
      sources.set(key, source);
    }
    const { start, end, offsetMs, rate } = clip;
    references.push({ start, end, offsetMs, rate, file: source.name });
  }
  return { files: Array.from(sources.values()), references };
}
