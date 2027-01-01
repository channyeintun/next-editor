import { fetchPublishedDeck } from "../googleSlides/fetchPublishedDeck";
import { sha256HexOfJson } from "./hash";
import { prepareScriptPdf } from "./pdfRender";
import { pointingGaps } from "./pointingLint";
import { previewLoadRoom } from "./previewRoomLint";
import { critiqueScript } from "./script/critic";
import {
  compileWithEstimatedNarration,
  estimateForLocale,
  narrationOf,
} from "./script/estimatedCompile";
import { resolveScriptSlides } from "./script/googleSlides";
import type { LessonScript } from "./script/schema";

/** Build the full visual performance and captions without touching a voice or dialog cache. */
export async function buildTestRender(
  script: LessonScript,
  { onPhase }: { onPhase?: (phase: string) => void } = {},
) {
  const pdfSource = await prepareScriptPdf(script);
  onPhase?.("slides");
  const slides = await resolveScriptSlides(script.lesson.slides, fetchPublishedDeck);
  onPhase?.("compile");
  const narration = narrationOf(script);
  const { plan, warnings } = compileWithEstimatedNarration(
    script,
    estimateForLocale(script.lesson.locale),
    narration,
    slides,
  );

  // The plan's narration path is an opaque identity. Separate caption-only
  // estimates from actual takes, even if their timings happen to coincide.
  const { captions, expectedDurationMs } = plan.narration;
  const key = await sha256HexOfJson({ captions, expectedDurationMs });
  return {
    plan: {
      ...plan,
      narration: { ...plan.narration, audioPath: `studio-test://${key}`, mimeType: "none" },
    },
    pdfSource,
    narration: null,
    warnings: [
      ...warnings,
      ...pointingGaps(plan),
      ...previewLoadRoom(plan),
      ...critiqueScript(script, narration.extracted).notes.map((note) => note.message),
    ],
  };
}
