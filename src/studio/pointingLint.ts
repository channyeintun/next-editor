import type { PdfView } from "../core/src/pdf";
import { isPdfCue, pdfViewAfter } from "./pdfCues";
import type { StudioPlan } from "./plan";

/**
 * Stretches of a lesson where the narration explains something on screen and
 * the pointer never shows which thing — docs/lesson-script-authoring.md "The
 * pointer". Advisory: nothing here can tell what the words are about, only
 * that a surface stayed up, talked over, with nothing on it pointed at. An
 * author keeps a slide that is one sentence, or a preview that is only
 * operated, on purpose.
 *
 * A pen stroke already guides attention on the board. In the editor a
 * selection, a point and live typing can all identify the subject.
 */

/**
 * How long a slide may stay up before a learner needs to be shown where the
 * narration is on it: about two sentences. A shorter slide is a title or a
 * single statement, read at a glance.
 */
const UNPOINTED_MAX_MS = 8_000;
export const SLIDE_UNPOINTED_MAX_MS = UNPOINTED_MAX_MS;

const seconds = (ms: number): string => `${Math.round(ms / 1000)}s`;

/**
 * One warning per slide that stays up longer than {@link SLIDE_UNPOINTED_MAX_MS}
 * with no `slide.point` on it, one per markdown slide that is pointed at, and
 * one when the preview is open and the pointer never points into it. `plan` is a compiled plan, so the times are
 * the narration's.
 */
export function pointingGaps(plan: Pick<StudioPlan, "actions" | "narration" | "slides">): string[] {
  const warnings: string[] = readingGaps(plan);
  const endMs = plan.narration.expectedDurationMs;
  // A markdown slide's text keeps its size while the slide's box scales, so a
  // fraction of the box is a different word on a smaller screen.
  const markdownSlideIds = new Set(
    plan.slides.filter((slide) => slide.contentType === "markdown").map((slide) => slide.id),
  );
  const warnedMarkdown = new Set<string>();

  let showing: { slideId: string; at: number; pointed: boolean } | null = null;
  const closeSlide = (at: number) => {
    if (showing && !showing.pointed && at - showing.at > SLIDE_UNPOINTED_MAX_MS) {
      warnings.push(
        `slide "${showing.slideId}" stays up ${seconds(at - showing.at)} and the pointer never points at it — add a slide.point where the narration reaches each part of it`,
      );
    }
    showing = null;
  };

  let previewOpenedAt: number | null = null;
  let previewPointed = false;
  let previewTargetsChecked = 0;

  for (const action of plan.actions) {
    switch (action.type) {
      case "slide.show":
        closeSlide(action.at);
        showing = { slideId: action.slideId, at: action.at, pointed: false };
        break;
      case "slide.close":
        closeSlide(action.at);
        break;
      case "slide.point":
        if (!showing) break;
        showing.pointed = true;
        if (markdownSlideIds.has(showing.slideId) && !warnedMarkdown.has(showing.slideId)) {
          warnedMarkdown.add(showing.slideId);
          warnings.push(
            `slide "${showing.slideId}" is markdown and is pointed at — its text keeps its size while the slide scales, so the pointer rests on other words on a smaller screen; write the slide as html laid out in vw/vh`,
          );
        }
        break;
      case "preview.open":
        previewOpenedAt ??= action.at;
        break;
      case "preview.point":
        previewPointed = true;
        break;
      case "expect.preview":
        if (action.target) previewTargetsChecked += 1;
        break;
      default:
        break;
    }
  }
  closeSlide(endMs);

  // A lesson that checks elements of its app is a lesson that talks about
  // them; one that only opens the preview may just be showing that it runs.
  if (previewOpenedAt !== null && !previewPointed && previewTargetsChecked > 0) {
    warnings.push(
      `the preview is open for ${seconds(endMs - previewOpenedAt)} and the pointer never points into it — add a preview.point where the narration names an element (the lesson checks ${previewTargetsChecked} with expect.preview)`,
    );
  }

  return warnings;
}

// Report only the longest quiet view of each kind. A passage may already
// be isolated by a zoom, or an exercise may deliberately leave thinking time.
function readingGaps({ actions, narration }: Pick<StudioPlan, "actions" | "narration">) {
  const longest = new Map<string, { id: string; ms: number; suggestion: string }>();
  let pdf: PdfView | undefined;
  for (const [index, action] of actions.entries()) {
    if (isPdfCue(action)) pdf = pdfViewAfter(pdf, action);
    if (action.type !== "workspace.openFile" && action.type !== "pdf.show") continue;
    if (action.type === "pdf.show" && pdf?.highlights?.some((mark) => mark.page === action.page))
      continue;
    // The next visible gesture ends this reading interval. Checks do not.
    let next = index + 1;
    while (actions[next]?.type.startsWith("expect.")) next++;
    const following = actions[next];
    if (
      following &&
      ["pdf.point", "pdf.highlight", "editor.point", "editor.select", "editor.type"].includes(
        following.type,
      )
    )
      continue;
    const ms = (following?.at ?? narration.expectedDurationMs) - action.at;
    if (ms <= (longest.get(action.type)?.ms ?? UNPOINTED_MAX_MS)) continue;
    const suggestion =
      action.type === "pdf.show"
        ? `pdf.point or pdf.highlight on page ${action.page}`
        : `editor.point at a token in ${action.path}`;
    longest.set(action.type, { id: action.id, ms, suggestion });
  }
  return [...longest.values()].map(
    ({ id, ms, suggestion }) =>
      `"${id}" stays on screen for ${seconds(ms)} without a cue. If explaining a detail, consider ${suggestion} as you name it.`,
  );
}
