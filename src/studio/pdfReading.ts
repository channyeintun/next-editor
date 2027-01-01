import {
  PDF_SHEET_TARGET,
  type PdfDocument,
  type PdfHighlight,
  type PdfState,
  type PdfView,
} from "../core/src/pdf";
import { isPdfCue, pdfViewAfter } from "./pdfCues";
import { compileWithEstimatedNarration, estimateForLocale } from "./script/estimatedCompile";
import type { LessonScript } from "./script/schema";

export interface PdfReadingStop {
  view: PdfState;
  /** The reader is self-paced. Show the complete phrase while stopped here
   * without adding it to the marks that persist across pages. */
  passage?: PdfHighlight;
  heading: string;
  text: string;
}

/** A cue's page and any earlier marks depend on performance order, which
 * may differ from YAML order. Keep each stop distinct, even on one page. */
export function pdfReadingStops(script: LessonScript, document: PdfDocument): PdfReadingStop[] {
  const {
    plan,
    narration: { extracted: narration },
  } = compileWithEstimatedNarration(script, estimateForLocale(script.lesson.locale));
  const anchors = new Map(
    script.scenes.flatMap((scene, i) =>
      scene.actions.map(
        (action) => [action.id, { action, scene, text: narration.scenes[i] }] as const,
      ),
    ),
  );
  const stops: PdfReadingStop[] = [];
  let current: PdfView | undefined;
  for (const action of plan.actions) {
    let passage: PdfHighlight | undefined;
    if (isPdfCue(action)) {
      current = pdfViewAfter(current, action);
    } else if (
      action.type === "surface.point" &&
      action.target.id === PDF_SHEET_TARGET &&
      action.target.region &&
      current?.isOpen
    ) {
      passage = { ...action.target.region, page: current.page };
    } else continue;
    if (!current.isOpen) continue;
    const { scene, text, action: authored } = anchors.get(action.id)!;
    const { at } = authored;
    const first =
      "mark" in at ? narration.markers.get(at.mark)?.beforeTokenIndex : text.firstTokenIndex;
    const start = first ?? text.firstTokenIndex;
    const until =
      "readUntil" in authored && authored.readUntil
        ? narration.markers.get(authored.readUntil)?.beforeTokenIndex
        : undefined;
    const end =
      until ??
      text.markers.find((m) => m.beforeTokenIndex > start)?.beforeTokenIndex ??
      text.firstTokenIndex + text.tokens.length;
    stops.push({
      view: { ...current, document },
      passage,
      heading: scene.chapter ?? `PDF · ${(document.excerpt?.pages[0] ?? 1) + current.page - 1}`,
      text: narration.tokens.slice(start, end).join(" "),
    });
  }
  if (!stops.length) throw new Error("This lesson has no PDF views.");
  return stops;
}
