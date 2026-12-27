import { describe, expect, it, vi } from "vite-plus/test";
import type { WorkflowSettings } from "./workflowQueue";
import { acceptedThumbnails, planWorkflowStart, type WorkflowStartRequest } from "./workflowStart";

vi.mock("@next-editor/infra", () => ({ THUMBNAIL_ACCEPT: "image/png,image/jpeg,image/webp" }));

const SETTINGS: WorkflowSettings = {
  createDraft: true,
  publish: true,
  defaultThumbnailWhenMissing: false,
  playlist: null,
  narrateFirst: true,
};

const png = (name: string) => new File(["png"], name, { type: "image/png" });

function request(overrides: Partial<WorkflowStartRequest> = {}): WorkflowStartRequest {
  return {
    slugs: ["css-course-02-box-model", "css-course-01-basics"],
    settings: SETTINGS,
    thumbnails: [png("01-basics.png"), png("02-box-model.png")],
    lessonOf: (slug) => ({ title: slug.toUpperCase() }),
    blockedReason: null,
    ...overrides,
  };
}

describe("planWorkflowStart", () => {
  it("starts the lessons in course order, each with the image its name matches", () => {
    const plan = planWorkflowStart(request());

    expect(plan.queue.map((lesson) => lesson.slug)).toEqual([
      "css-course-01-basics",
      "css-course-02-box-model",
    ]);
    if (!("start" in plan.outcome)) throw new Error(plan.outcome.refused);
    expect(plan.outcome.start.lessons).toEqual([
      { slug: "css-course-01-basics", title: "CSS-COURSE-01-BASICS", thumbnail: "01-basics.png" },
      {
        slug: "css-course-02-box-model",
        title: "CSS-COURSE-02-BOX-MODEL",
        thumbnail: "02-box-model.png",
      },
    ]);
    expect(plan.outcome.start.thumbnails.get("css-course-01-basics")?.name).toBe("01-basics.png");
    expect(plan.outcome.start.settings).toEqual(SETTINGS);
  });

  it("refuses with the studio's own reason first", () => {
    const plan = planWorkflowStart(request({ blockedReason: "A render is running.", slugs: [] }));
    expect(plan.outcome).toEqual({ refused: "A render is running." });
  });

  it("refuses an empty pick", () => {
    expect(planWorkflowStart(request({ slugs: [] })).outcome).toEqual({
      refused: "Pick at least one lesson.",
    });
  });

  it("refuses drafts with no thumbnail unless the default is allowed", () => {
    const missing = request({ thumbnails: [png("01-basics.png")] });

    const refused = planWorkflowStart(missing);
    expect(refused.missingThumbnails).toEqual(["css-course-02-box-model"]);
    expect("refused" in refused.outcome && refused.outcome.refused).toMatch(
      /^1 of 2 lessons have no thumbnail in the picked folder \(css-course-02-box-model\)/,
    );

    const allowed = planWorkflowStart({
      ...missing,
      settings: { ...SETTINGS, defaultThumbnailWhenMissing: true },
    });
    if (!("start" in allowed.outcome)) throw new Error(allowed.outcome.refused);
    expect(allowed.outcome.start.thumbnails.has("css-course-02-box-model")).toBe(false);

    // A render-only workflow uploads nothing, so it needs no image.
    const renderOnly = planWorkflowStart({
      ...missing,
      thumbnails: [],
      settings: { ...SETTINGS, createDraft: false, publish: false },
    });
    expect(renderOnly.missingThumbnails).toEqual([]);
    expect("start" in renderOnly.outcome).toBe(true);
  });

  it("holds a start that publishes without asking for drafts to the drafts' thumbnail rule", () => {
    // The workflow turns drafts on to publish, so it would upload these.
    const plan = planWorkflowStart(
      request({
        thumbnails: [],
        settings: { ...SETTINGS, createDraft: false, publish: true },
      }),
    );
    expect(plan.missingThumbnails).toEqual(["css-course-01-basics", "css-course-02-box-model"]);
    expect("refused" in plan.outcome && plan.outcome.refused).toMatch(
      /^2 of 2 lessons have no thumbnail/,
    );

    const allowed = planWorkflowStart(
      request({
        thumbnails: [],
        settings: {
          ...SETTINGS,
          createDraft: false,
          publish: true,
          defaultThumbnailWhenMissing: true,
        },
      }),
    );
    if (!("start" in allowed.outcome)) throw new Error(allowed.outcome.refused);
    expect(allowed.outcome.start.settings.createDraft).toBe(true);
  });

  it("ignores a file that is not an accepted image type", () => {
    const notAnImage = new File(["text"], "01-basics.png", { type: "text/plain" });
    expect(
      acceptedThumbnails([notAnImage, png("02-box-model.png")]).map((file) => file.name),
    ).toEqual(["02-box-model.png"]);

    const plan = planWorkflowStart(request({ thumbnails: [notAnImage, png("02-box-model.png")] }));
    expect(plan.queue[0]).toEqual({ slug: "css-course-01-basics", thumbnail: null });
    expect("refused" in plan.outcome).toBe(true);
  });

  it("refuses a lesson the workflow cannot take, naming it", () => {
    const plan = planWorkflowStart(
      request({
        lessonOf: (slug) =>
          slug === "css-course-02-box-model"
            ? { error: "needs Burmese narration" }
            : { title: slug },
      }),
    );
    expect(plan.outcome).toEqual({ refused: "css-course-02-box-model: needs Burmese narration" });
  });

  it("takes a lesson asked for twice once", () => {
    const plan = planWorkflowStart(
      request({ slugs: ["css-course-01-basics", "css-course-01-basics"] }),
    );
    expect(plan.queue).toHaveLength(1);
  });

  it("matches existing lessons and skips thumbnails when replacing existing lessons", () => {
    const targets = new Map([
      [
        "css-course-01-basics",
        { lessonId: "l1", urlSlug: "css-basics", status: "published" as const },
      ],
      [
        "css-course-02-box-model",
        { lessonId: "l2", urlSlug: "css-box-model", status: "draft" as const },
      ],
    ]);
    const plan = planWorkflowStart(
      request({
        thumbnails: [],
        settings: {
          ...SETTINGS,
          replaceExisting: true,
          playlist: { id: "p1", title: "CSS" },
        },
        replaceTargetOf: (slug) => {
          const target = targets.get(slug);
          return target ? { target } : { refused: `No existing lesson for ${slug}` };
        },
      }),
    );

    expect(plan.missingThumbnails).toEqual([]);
    if (!("start" in plan.outcome)) throw new Error(plan.outcome.refused);
    expect(plan.outcome.start.settings).toEqual({
      createDraft: false,
      publish: false,
      replaceExisting: true,
      defaultThumbnailWhenMissing: false,
      playlist: null,
      narrateFirst: true,
    });
    expect(plan.outcome.start.thumbnails.size).toBe(0);
    expect(plan.outcome.start.lessons).toEqual([
      {
        slug: "css-course-01-basics",
        title: "CSS-COURSE-01-BASICS",
        thumbnail: null,
        replaceTarget: { lessonId: "l1", urlSlug: "css-basics", status: "published" },
      },
      {
        slug: "css-course-02-box-model",
        title: "CSS-COURSE-02-BOX-MODEL",
        thumbnail: null,
        replaceTarget: { lessonId: "l2", urlSlug: "css-box-model", status: "draft" },
      },
    ]);
  });

  it("refuses a replace workflow when blocked, unmatched, or two scripts target one lesson", () => {
    const replaceSettings: WorkflowSettings = { ...SETTINGS, replaceExisting: true };

    expect(
      planWorkflowStart(
        request({
          thumbnails: [],
          settings: replaceSettings,
          replaceBlockedReason: "You are not signed in on this site.",
        }),
      ).outcome,
    ).toEqual({ refused: "You are not signed in on this site." });

    expect(
      planWorkflowStart(
        request({
          thumbnails: [],
          settings: replaceSettings,
          replaceTargetOf: (slug) =>
            slug === "css-course-01-basics"
              ? { target: { lessonId: "l1", urlSlug: "css-basics", status: "published" } }
              : { refused: 'None of your 1 lessons is titled "CSS-COURSE-02-BOX-MODEL".' },
        }),
      ).outcome,
    ).toEqual({
      refused:
        'css-course-02-box-model: None of your 1 lessons is titled "CSS-COURSE-02-BOX-MODEL".',
    });

    expect(
      planWorkflowStart(
        request({
          thumbnails: [],
          settings: replaceSettings,
          replaceTargetOf: (_slug, title) => ({
            refused: `None of your 0 lessons is titled "${title}".`,
          }),
        }),
      ).outcome,
    ).toEqual({
      refused: expect.stringMatching(
        /^2 of 2 lessons cannot be matched to an existing lesson \(css-course-01-basics, css-course-02-box-model\)/,
      ),
    });

    expect(
      planWorkflowStart(
        request({
          thumbnails: [],
          settings: replaceSettings,
          replaceTargetOf: () => ({
            target: { lessonId: "same-id", urlSlug: "shared-slug", status: "published" },
          }),
        }),
      ).outcome,
    ).toEqual({
      refused: 'css-course-02-box-model and css-course-01-basics would both replace "shared-slug".',
    });
  });
});
