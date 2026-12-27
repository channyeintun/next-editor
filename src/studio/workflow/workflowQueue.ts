/**
 * The studio workflow: a queue of lessons the studio takes through render →
 * draft → publish one after another, unattended, and stops at the first
 * failure with an issue report. This module is the queue and its rules — what
 * each lesson still needs, and what a reload does to a run that was in flight —
 * kept pure so they are tested without mounting the studio. useStudioWorkflow
 * drives it; workflowStorage persists it.
 */

export type WorkflowStep = "render" | "draft" | "replace" | "publish" | "playlist";

export type WorkflowLessonStatus =
  | "queued"
  | "rendering"
  | "uploading"
  | "replacing"
  | "publishing"
  | "adding"
  | "done"
  | "failed";

export interface WorkflowSettings {
  /** Upload every passing render as a draft lesson. */
  createDraft: boolean;
  /** Publish every draft. Requires createDraft. */
  publish: boolean;
  /**
   * Replace each lesson's existing published or draft lesson in place
   * (keeping its id, URL, thumbnail, playlist position and publish date)
   * instead of uploading a new draft. Absent, and off, in workflows stored
   * before it.
   */
  replaceExisting?: boolean;
  /** Give a lesson no picked image matches the site's default thumbnail. */
  defaultThumbnailWhenMissing: boolean;
  /**
   * The playlist every published lesson joins, at its end, so a course lands
   * in course order. Requires publish. Absent in workflows stored before it.
   */
  playlist?: { id: string; title: string } | null;
  /**
   * Synthesize every lesson's narration before the first lesson renders
   * (the runner's narration pass), instead of each lesson's as it renders.
   * Absent, and off, in workflows stored before it: resuming one of those
   * goes on lesson by lesson rather than narrating the rest first.
   */
  narrateFirst?: boolean;
  /**
   * Render each lesson off the wall clock where the lesson allows it (no live
   * preview, no real runtime): it then renders as fast as the machine runs.
   * Absent, and off, in workflows stored before it.
   */
  fullSpeed?: boolean;
}

/** The draft lesson a passing render was uploaded as. */
export interface WorkflowDraft {
  /** The server's lesson id. */
  lessonId: string;
  /** The lesson's URL slug (/learn/<slug>). */
  urlSlug: string;
}

/** The existing lesson a replace workflow puts a new render in place of. */
export interface WorkflowReplaceTarget {
  /** The server's lesson id. */
  lessonId: string;
  /** The lesson's URL slug (/learn/<slug>). */
  urlSlug: string;
  status: "draft" | "published";
}

/** The outcome of replacing an existing lesson in place. */
export interface WorkflowReplacement {
  lessonId: string;
  urlSlug: string;
  outcome: "replaced" | "unchanged";
  changedCues: number;
  totalCues: number;
}

export interface WorkflowIssue {
  step: WorkflowStep;
  message: string;
  /** The render phase the failure happened in; null outside the render step. */
  phase: string | null;
  atIso: string;
  /** Everything needed to fix it, as Markdown to paste into Claude (workflowIssue.ts). */
  report: string;
}

export interface WorkflowLesson {
  slug: string;
  title: string;
  /** File name of the picked thumbnail, or null for the default (or none). */
  thumbnail: string | null;
  status: WorkflowLessonStatus;
  /**
   * The lesson id reserved for this lesson's upload, so a retried upload
   * writes over the same storage keys instead of leaving another copy behind.
   */
  uploadId: string | null;
  draft: WorkflowDraft | null;
  published: boolean;
  /** Added to the settings' playlist. Absent in workflows stored before it. */
  inPlaylist?: boolean;
  /** Existing lesson pinned at workflow start when `replaceExisting` is on. */
  replaceTarget?: WorkflowReplaceTarget | null;
  /** Outcome once the existing lesson has been replaced (or found identical). */
  replacement?: WorkflowReplacement | null;
  issue: WorkflowIssue | null;
}

export type WorkflowState =
  /** Built, never started. */
  | "ready"
  | "running"
  /** Running, and finishes the current lesson before it stops. */
  | "stopping"
  | "stopped"
  | "failed"
  | "finished";

export interface StudioWorkflow {
  version: 1;
  id: string;
  createdAtIso: string;
  settings: WorkflowSettings;
  state: WorkflowState;
  lessons: WorkflowLesson[];
}

export interface WorkflowLessonInput {
  slug: string;
  title: string;
  thumbnail: string | null;
  /** Existing lesson to replace in place when `replaceExisting` is on. */
  replaceTarget?: WorkflowReplaceTarget | null;
}

/**
 * The settings a workflow actually runs with: replacing existing lessons turns
 * draft, publish, thumbnail and playlist options off (the lesson keeps all of
 * them); otherwise publishing needs a draft to publish, and only a published
 * lesson can join a playlist. The start rules (workflowStart.ts) check these,
 * not the settings as asked, so a start that asks to publish without drafts is
 * held to the drafts' rules too.
 */
export function effectiveWorkflowSettings(settings: WorkflowSettings): WorkflowSettings {
  if (settings.replaceExisting) {
    return {
      ...settings,
      replaceExisting: true,
      createDraft: false,
      publish: false,
      defaultThumbnailWhenMissing: false,
      playlist: null,
    };
  }
  return {
    ...settings,
    createDraft: settings.createDraft || settings.publish,
    playlist: settings.publish ? (settings.playlist ?? null) : null,
  };
}

export function createWorkflow(input: {
  id: string;
  createdAtIso: string;
  settings: WorkflowSettings;
  lessons: readonly WorkflowLessonInput[];
}): StudioWorkflow {
  return {
    version: 1,
    id: input.id,
    createdAtIso: input.createdAtIso,
    settings: effectiveWorkflowSettings(input.settings),
    state: "ready",
    lessons: input.lessons.map((lesson) => ({
      ...lesson,
      status: "queued",
      uploadId: null,
      draft: null,
      published: false,
      inPlaylist: false,
      ...(lesson.replaceTarget ? { replaceTarget: lesson.replaceTarget } : {}),
      issue: null,
    })),
  };
}

/**
 * A stored workflow as a fresh page load finds it. Nothing survives a reload
 * mid-step — the render's recording lived in that page — so a lesson caught
 * rendering, uploading, replacing or publishing is queued again (keeping a
 * draft it already has), and a workflow that was running is stopped until
 * resumed.
 */
export function restoreWorkflow(stored: StudioWorkflow): StudioWorkflow {
  const interrupted = stored.state === "running" || stored.state === "stopping";
  return {
    ...stored,
    state: interrupted ? "stopped" : stored.state,
    lessons: stored.lessons.map((lesson) =>
      lesson.status === "rendering" ||
      lesson.status === "uploading" ||
      lesson.status === "replacing" ||
      lesson.status === "publishing" ||
      lesson.status === "adding"
        ? { ...lesson, status: "queued" }
        : lesson,
    ),
  };
}

/**
 * The next step a lesson needs, or null once it is complete. A lesson with a
 * draft never renders again: resuming after a failed publish only publishes,
 * and after a failed playlist add only adds.
 */
export function nextStepOf(
  lesson: WorkflowLesson,
  settings: WorkflowSettings,
): WorkflowStep | null {
  if (settings.replaceExisting) {
    return lesson.status === "done" || lesson.replacement ? null : "render";
  }
  if (!lesson.draft) {
    if (lesson.status === "done") return null;
    return "render";
  }
  if (settings.publish && !lesson.published) return "publish";
  if (settings.playlist && lesson.published && !lesson.inPlaylist) return "playlist";
  return null;
}

/** Index of the first lesson that still needs a step, or -1 when all are done. */
export function nextLessonIndex(workflow: StudioWorkflow): number {
  return workflow.lessons.findIndex((lesson) => lesson.status !== "done");
}

export function updateLesson(
  workflow: StudioWorkflow,
  slug: string,
  patch: Partial<Omit<WorkflowLesson, "slug">>,
): StudioWorkflow {
  return {
    ...workflow,
    lessons: workflow.lessons.map((lesson) =>
      lesson.slug === slug ? { ...lesson, ...patch } : lesson,
    ),
  };
}

export function withWorkflowState(workflow: StudioWorkflow, state: WorkflowState): StudioWorkflow {
  return { ...workflow, state };
}

/**
 * Stop the workflow at a lesson's failure. The lesson keeps whatever it got
 * before the failing step (a draft survives a failed publish), so resuming
 * picks up at that step.
 */
export function failLesson(
  workflow: StudioWorkflow,
  slug: string,
  issue: WorkflowIssue,
): StudioWorkflow {
  return withWorkflowState(updateLesson(workflow, slug, { status: "failed", issue }), "failed");
}

export function workflowProgressOf(workflow: StudioWorkflow): { done: number; total: number } {
  return {
    done: workflow.lessons.filter((lesson) => lesson.status === "done").length,
    total: workflow.lessons.length,
  };
}

/** Whether the workflow is taking a lesson through its steps right now. */
export function isWorkflowActive(workflow: StudioWorkflow | null): boolean {
  return workflow?.state === "running" || workflow?.state === "stopping";
}

/** The issue that stopped the workflow, if it is stopped at one. */
export function workflowIssueOf(
  workflow: StudioWorkflow | null,
): { lesson: WorkflowLesson; issue: WorkflowIssue } | null {
  if (workflow?.state !== "failed") return null;
  const lesson = workflow.lessons.find(
    (candidate) => candidate.issue && candidate.status === "failed",
  );
  return lesson?.issue ? { lesson, issue: lesson.issue } : null;
}

/** Whether a parsed value has the stored workflow's shape (workflowStorage). */
export function isStudioWorkflow(value: unknown): value is StudioWorkflow {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<StudioWorkflow>;
  return (
    candidate.version === 1 &&
    typeof candidate.id === "string" &&
    typeof candidate.state === "string" &&
    typeof candidate.settings === "object" &&
    candidate.settings !== null &&
    Array.isArray(candidate.lessons) &&
    candidate.lessons.every(
      (lesson) =>
        typeof lesson === "object" &&
        lesson !== null &&
        typeof lesson.slug === "string" &&
        typeof lesson.status === "string",
    )
  );
}
