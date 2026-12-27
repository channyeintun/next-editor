import { THUMBNAIL_ACCEPT } from "@next-editor/infra";
import { matchThumbnail, orderWorkflowLessons } from "./workflowLessons";
import {
  effectiveWorkflowSettings,
  type WorkflowLessonInput,
  type WorkflowReplaceTarget,
  type WorkflowSettings,
} from "./workflowQueue";
import type { NewWorkflowInput } from "./workflowRunner";

/**
 * Every rule a new studio workflow must pass before it starts, in one pure
 * function: the Start workflow button and the automation surface both ask it,
 * so a workflow started without a click is held to exactly what a click is.
 */

const ACCEPTED_THUMBNAIL_TYPES: ReadonlySet<string> = new Set(THUMBNAIL_ACCEPT.split(","));

/** The images among `files` that a lesson thumbnail may be, by their type. */
export function acceptedThumbnails(files: Iterable<File>): File[] {
  return [...files].filter((file) => ACCEPTED_THUMBNAIL_TYPES.has(file.type));
}

/** What the workflow knows about one lesson: its title, or why it cannot take it. */
export type WorkflowLessonInfo = { title: string } | { error: string };

export interface WorkflowStartRequest {
  /** The lessons asked for, in any order. */
  slugs: Iterable<string>;
  settings: WorkflowSettings;
  /** The picked images; matched to lessons by file name. */
  thumbnails: Iterable<File>;
  /** The lesson's title from the lesson list, or why the workflow cannot take it. */
  lessonOf: (slug: string) => WorkflowLessonInfo;
  /** Why the studio cannot start a new workflow now (busy, narration not set up), or null. */
  blockedReason: string | null;
  /**
   * For a replace-existing workflow (`settings.replaceExisting`), why existing
   * lessons cannot be matched yet (not signed in, still loading, or failed to
   * list), or null once `replaceTargetOf` can answer.
   */
  replaceBlockedReason?: string | null;
  /**
   * For a replace-existing workflow, the existing lesson each selected script
   * replaces in place, or why it cannot be matched.
   */
  replaceTargetOf?: (
    slug: string,
    title: string,
  ) => { target: WorkflowReplaceTarget } | { refused: string };
}

export interface WorkflowStartPlan {
  /** The lessons in the order the workflow takes them, each with its matched image's name. */
  queue: { slug: string; thumbnail: string | null }[];
  /** The lessons no picked image matches, when the workflow creates drafts. */
  missingThumbnails: string[];
  /** What to start, or the reason it cannot start, in words for the person who asked. */
  outcome: { start: NewWorkflowInput } | { refused: string };
}

export function planWorkflowStart(request: WorkflowStartRequest): WorkflowStartPlan {
  const images = new Map(acceptedThumbnails(request.thumbnails).map((file) => [file.name, file]));
  const names = [...images.keys()];
  // Course order also decides the order lessons join a playlist in.
  const queue = orderWorkflowLessons(
    [...new Set(request.slugs)].map((slug) => ({ slug, thumbnail: matchThumbnail(slug, names) })),
  );
  // As the workflow will run: publishing turns drafts on, so it needs the
  // drafts' thumbnails too.
  const settings = effectiveWorkflowSettings(request.settings);
  const missingThumbnails = settings.createDraft
    ? queue.filter((lesson) => !lesson.thumbnail).map((lesson) => lesson.slug)
    : [];
  const refused = (reason: string): WorkflowStartPlan => ({
    queue,
    missingThumbnails,
    outcome: { refused: reason },
  });

  if (request.blockedReason !== null) return refused(request.blockedReason);
  if (queue.length === 0) return refused("Pick at least one lesson.");
  if (settings.replaceExisting) {
    if (request.replaceBlockedReason) return refused(request.replaceBlockedReason);
    if (!request.replaceTargetOf) {
      return refused("Your existing lessons have not been read yet: try again in a moment.");
    }
  } else if (missingThumbnails.length > 0 && !settings.defaultThumbnailWhenMissing) {
    const named = `${missingThumbnails.slice(0, 3).join(", ")}${missingThumbnails.length > 3 ? ", …" : ""}`;
    return refused(
      `${missingThumbnails.length} of ${queue.length} lessons have no thumbnail in the picked folder (${named}). Pick the course's thumbnail folder, or allow the default thumbnail.`,
    );
  }

  // A lesson the workflow cannot narrate (or match to an existing lesson when
  // replacing) fails before the workflow starts, not hours in.
  const lessons: WorkflowLessonInput[] = [];
  const thumbnails = new Map<string, File>();
  const unmatched: { slug: string; reason: string }[] = [];
  const seenTargets = new Map<string, string>();
  for (const lesson of queue) {
    const info = request.lessonOf(lesson.slug);
    if ("error" in info) return refused(`${lesson.slug}: ${info.error}`);
    if (settings.replaceExisting) {
      const matched = request.replaceTargetOf!(lesson.slug, info.title);
      if ("refused" in matched) {
        unmatched.push({ slug: lesson.slug, reason: matched.refused });
        continue;
      }
      const earlier = seenTargets.get(matched.target.lessonId);
      if (earlier) {
        return refused(
          `${lesson.slug} and ${earlier} would both replace "${matched.target.urlSlug}".`,
        );
      }
      seenTargets.set(matched.target.lessonId, lesson.slug);
      lessons.push({
        slug: lesson.slug,
        title: info.title,
        thumbnail: null,
        replaceTarget: matched.target,
      });
    } else {
      lessons.push({ ...lesson, title: info.title });
      const image = lesson.thumbnail ? images.get(lesson.thumbnail) : undefined;
      if (image) thumbnails.set(lesson.slug, image);
    }
  }
  if (unmatched.length === 1) {
    return refused(`${unmatched[0].slug}: ${unmatched[0].reason}`);
  }
  if (unmatched.length > 1) {
    const named = `${unmatched
      .slice(0, 3)
      .map((entry) => entry.slug)
      .join(", ")}${unmatched.length > 3 ? ", …" : ""}`;
    return refused(
      `${unmatched.length} of ${queue.length} lessons cannot be matched to an existing lesson (${named}). First: ${unmatched[0].reason}`,
    );
  }
  return {
    queue,
    missingThumbnails,
    outcome: { start: { lessons, settings, thumbnails } },
  };
}
