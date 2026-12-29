import type { CaptionCue } from "../core/src/types";
import { importWithChunkRecovery } from "../routeRecovery";

export type ParsedCaptionFile = { cues: CaptionCue[]; language: string } | { error: string };

/**
 * A picked caption file's cues and language, or what to tell the viewer when it gives none.
 * The parser loads on demand, so the player pays for it only when a file is picked; and since
 * the React Compiler cannot compile a function holding `import()`, the picker's hook
 * (components/mediaControls/useCaptionFileImport.ts) calls this rather than holding it.
 */
export async function parseCaptionFile(
  file: File,
  { reloadOnChunkError = true } = {},
): Promise<ParsedCaptionFile> {
  // The parser yields zero cues for any file whose timestamp lines miss its
  // format — timestamps with no fractional part, a non-subtitle file picked
  // past the accept filter, a UTF-16 file that decodes as mojibake. A bare
  // return there meant "Import captions…" appeared to do nothing at all.
  let parseCaptions: typeof import("./parseCaptions");
  let text: string;
  try {
    // A share form can hold the only copy of a recording, so it opts out of reloading.
    const load = () => import("./parseCaptions");
    parseCaptions = await (reloadOnChunkError
      ? importWithChunkRecovery(load, "parseCaptions")
      : load());
    text = await file.text();
  } catch {
    return { error: `Couldn't read "${file.name}" — try selecting it again.` };
  }

  const { detectAndParse, inferLanguageFromFilename } = parseCaptions;
  const cues = detectAndParse(file.name, text);
  if (cues.length === 0) {
    return { error: `No captions found in "${file.name}" — expected WebVTT or SRT.` };
  }

  return { cues, language: inferLanguageFromFilename(file.name) ?? "en" };
}
