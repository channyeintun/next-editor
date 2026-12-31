import { validateNarrationLanguage, type StudioNarrationLanguage } from "../narrationLanguage";
import {
  publishedObjectIds,
  encodePublishedScriptIndex,
  type PublishedScriptIndex,
} from "./publishedScripts";

/**
 * What a publish of the lesson scripts puts, decided from the index it would
 * write and the index that is live. Pure: the publisher
 * (scripts/lesson-scripts.ts) reads git and the bucket, and this says what to
 * do with what it read.
 *
 * The live index is the only record of what was published. Objects are named
 * by their bytes and never rewritten, so every object the live index names is
 * in the bucket; anything else is put, and the index last.
 */

/** A lesson the studio opens on when the URL names none, and the voice it opens with. */
export interface DefaultLesson {
  slug: string;
  language: StudioNarrationLanguage;
}

export interface LessonChanges {
  /** Slugs at the source that the live index does not name. */
  added: string[];
  /** Slugs whose script is not the one the live index names. */
  changed: string[];
  /** Slugs the live index names and the source does not have. */
  removed: string[];
}

export interface PublishPlan extends LessonChanges {
  /** Ids of the objects to put, in slug order, each once. */
  puts: string[];
  /** Whether the index itself must be put, after the objects. */
  putIndex: boolean;
  /** The index text to put. */
  indexText: string;
  /** Every reason not to publish. Nothing is put while there is one. */
  refusals: string[];
}

export interface PublishPlanInput {
  /** The index this publish would write. */
  next: PublishedScriptIndex;
  /** The live index and its stored text, or null when nothing was published yet. */
  live: { index: PublishedScriptIndex; text: string } | null;
  /** Whether a slug may leave the live index. */
  allowRemovals: boolean;
  /** A scoped publish preserves unrelated entries, including any existing defaults. */
  course?: string | null;
  /** The lessons the studio opens on: each must be there, in its voice's language. */
  defaultLessons: readonly DefaultLesson[];
}

/** Whether a lesson slug belongs to the given course prefix (e.g. "life-mastery"). */
export function matchesCourse(slug: string, course: string): boolean {
  const prefix = course.endsWith("-") ? course : `${course}-`;
  return slug === course || slug.startsWith(prefix);
}

/** The lessons that differ between a live index (or none) and the next one. */
export function lessonChanges(
  next: PublishedScriptIndex,
  live: PublishedScriptIndex | null,
): LessonChanges {
  // Own keys only: a slug such as `constructor` must not find an inherited member.
  const liveLessons = live?.lessons ?? {};
  const has = (lessons: object, slug: string) => Object.hasOwn(lessons, slug);
  const nextSlugs = Object.keys(next.lessons).sort();
  return {
    added: nextSlugs.filter((slug) => !has(liveLessons, slug)),
    changed: nextSlugs.filter(
      (slug) => has(liveLessons, slug) && liveLessons[slug].id !== next.lessons[slug].id,
    ),
    removed: Object.keys(liveLessons)
      .filter((slug) => !has(next.lessons, slug))
      .sort(),
  };
}

export function planPublish(input: PublishPlanInput): PublishPlan {
  const { next, live, allowRemovals, defaultLessons, course } = input;
  const changes = lessonChanges(next, live?.index ?? null);
  const refusals: string[] = [];

  if (changes.removed.length > 0 && !allowRemovals) {
    refusals.push(
      `${changes.removed.length} published lesson(s) would disappear: ${changes.removed.join(", ")} (--allow-removals removes them)`,
    );
  }
  for (const { slug, language } of defaultLessons) {
    const entry = next.lessons[slug];
    if (!entry) {
      // An index built one course at a time may never have included the
      // other courses' defaults. Still protect every default already live.
      if (
        course &&
        !matchesCourse(slug, course) &&
        !Object.hasOwn(live?.index.lessons ?? {}, slug)
      ) {
        continue;
      }
      refusals.push(`the studio opens on "${slug}" for ${language} narration, and it is missing`);
      continue;
    }
    const problem = validateNarrationLanguage(entry.locale, language);
    if (problem) {
      refusals.push(`the studio opens on "${slug}" for ${language} narration: ${problem}`);
    }
  }

  const published = new Set(
    live ? Object.values(live.index.lessons).flatMap(publishedObjectIds) : [],
  );
  const puts: string[] = [];
  for (const slug of Object.keys(next.lessons).sort()) {
    for (const id of publishedObjectIds(next.lessons[slug])) {
      if (published.has(id)) continue;
      published.add(id);
      puts.push(id);
    }
  }

  const indexText = encodePublishedScriptIndex(next);
  return {
    ...changes,
    puts,
    putIndex: live === null || live.text !== indexText,
    indexText,
    refusals,
  };
}

/**
 * Why the index must not be put after all, or null when it may: the live index
 * is read again just before the put, and anything other than what this publish
 * planned from means another publish wrote it meanwhile. Putting over it could
 * put back an older commit's lessons. The bucket has no conditional put, so
 * this narrows the window to the moment between the read and the put.
 */
export function liveIndexMovedProblem(
  planned: { text: string } | null,
  now: { text: string } | null,
): string | null {
  if ((planned?.text ?? null) === (now?.text ?? null)) return null;
  return "the live index changed during this publish (another publish wrote it): nothing was put over it; run the publish again";
}

/**
 * The code a published script is read with on the site: the schema and the
 * Director that turns a script into a lesson. A lesson that needs a change
 * here works on the site only once a studio built with that change is deployed.
 */
export const LESSON_SCRIPT_READER_PATHS: readonly string[] = [
  "src/studio/script/",
  "src/studio/inPageDirector.ts",
  "src/studio/pdf.ts",
  "src/studio/pdfRender.ts",
  "src/studio/plans/privateBooks.ts",
  "infra/worker/routes/studioBooks.ts",
];

/**
 * The files of `changed` (paths from the repository root) that the site reads
 * scripts with. Tests and their fixtures are not built into the site.
 */
export function lessonScriptReaderFiles(changed: readonly string[]): string[] {
  return changed.filter(
    (file) =>
      !/\.test\.tsx?$/.test(file) &&
      !file.includes("/__fixtures__/") &&
      LESSON_SCRIPT_READER_PATHS.some((path) =>
        path.endsWith("/") ? file.startsWith(path) : file === path,
      ),
  );
}
