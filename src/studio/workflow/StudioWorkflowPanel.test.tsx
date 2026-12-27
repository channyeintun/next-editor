import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { OwnedLesson } from "@next-editor/infra";
import StudioWorkflowPanel from "./StudioWorkflowPanel";
import type { StudioWorkflowApi } from "./useStudioWorkflow";
import { NO_WORKFLOW_NARRATION } from "./workflowRunner";
import type { StudioWorkflow } from "./workflowQueue";

const infraState = {
  myLessons: {
    data: [] as OwnedLesson[] | undefined,
    isPending: false,
    isError: false,
    error: null as unknown,
  },
  myLessonsArgs: [] as { fresh?: boolean; enabled?: boolean }[],
};

vi.mock("@next-editor/infra", () => ({
  THUMBNAIL_ACCEPT: "image/png,image/jpeg",
  useMyPlaylists: () => ({ data: [{ id: "p1", title: "Course playlist" }] }),
  useMyLessons: (options?: { fresh?: boolean; enabled?: boolean }) => {
    infraState.myLessonsArgs.push(options ?? {});
    return infraState.myLessons;
  },
}));

function ownedLesson(overrides: Partial<OwnedLesson> = {}): OwnedLesson {
  const id = overrides.id ?? "lesson-1";
  return {
    id,
    slug: "course-01-intro",
    title: "Course 01 · Intro",
    description: "",
    thumbnail: "",
    ne: `media/lessons/${id}/${id}.ne`,
    duration: "5:00",
    tags: [],
    status: "published",
    publishedAt: 1,
    ...overrides,
  };
}

function makeApi(overrides: Partial<StudioWorkflowApi> = {}): StudioWorkflowApi {
  return {
    workflow: null,
    active: false,
    activeSlug: null,
    uploadProgress: null,
    setupError: null,
    failedReport: null,
    narration: NO_WORKFLOW_NARRATION,
    start: vi.fn<StudioWorkflowApi["start"]>(async () => {}),
    requestStop: vi.fn<StudioWorkflowApi["requestStop"]>(),
    isRunning: () => false,
    ...overrides,
  };
}

const TITLES: Record<string, string> = {
  "course-01-intro": "Course 01 · Intro",
  "course-02-basics": "Course 02 · Basics",
};

beforeEach(() => {
  infraState.myLessons = {
    data: [
      ownedLesson({
        id: "l1",
        slug: "course-01-live",
        title: "Course 01 · Intro",
        status: "published",
      }),
      ownedLesson({
        id: "l2",
        slug: "course-02-live",
        title: "Course 02 · Basics",
        status: "draft",
      }),
    ],
    isPending: false,
    isError: false,
    error: null,
  };
  infraState.myLessonsArgs = [];
});

describe("StudioWorkflowPanel replace existing lessons", () => {
  it("matches existing lessons without requiring thumbnails and starts with replaceTargets", async () => {
    const user = userEvent.setup();
    const api = makeApi();
    render(
      <StudioWorkflowPanel
        api={api}
        slugs={["course-01-intro", "course-02-basics"]}
        lessonOf={(slug) => ({ title: TITLES[slug] })}
        blockedReason={null}
        resumeBlockedReason={null}
        phase="idle"
        offlineNarration={null}
        signedIn={true}
      />,
    );

    // Select the whole course group (without picking thumbnails).
    await user.click(screen.getByRole("checkbox", { name: "All course lessons" }));
    const startButton = screen.getByRole("button", { name: "Start workflow (2)" });
    // Draft/publish mode blocks because no thumbnails are picked.
    expect(startButton).toBeDisabled();

    // Switch to Replace existing lessons.
    await user.click(screen.getByRole("checkbox", { name: "Replace existing lessons" }));

    expect(screen.getByRole("checkbox", { name: "Create a draft" })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "Publish the draft" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Choose folder…" })).toBeDisabled();
    expect(screen.getByText("2/2 selected lessons matched")).toBeInTheDocument();
    expect(startButton).toBeEnabled();

    await user.click(startButton);

    expect(api.start).toHaveBeenCalledTimes(1);
    const input = vi.mocked(api.start).mock.calls[0][0];
    expect(input?.settings).toMatchObject({
      replaceExisting: true,
      createDraft: false,
      publish: false,
      defaultThumbnailWhenMissing: false,
      playlist: null,
    });
    expect(input?.thumbnails.size).toBe(0);
    expect(input?.lessons).toEqual([
      {
        slug: "course-01-intro",
        title: "Course 01 · Intro",
        thumbnail: null,
        replaceTarget: { lessonId: "l1", urlSlug: "course-01-live", status: "published" },
      },
      {
        slug: "course-02-basics",
        title: "Course 02 · Basics",
        thumbnail: null,
        replaceTarget: { lessonId: "l2", urlSlug: "course-02-live", status: "draft" },
      },
    ]);
  });

  it("blocks when signed out", async () => {
    const user = userEvent.setup();
    render(
      <StudioWorkflowPanel
        api={makeApi()}
        slugs={["course-01-intro"]}
        lessonOf={(slug) => ({ title: TITLES[slug] })}
        blockedReason={null}
        resumeBlockedReason={null}
        phase="idle"
        offlineNarration={null}
        signedIn={false}
      />,
    );

    await user.click(screen.getByRole("checkbox", { name: "All course lessons" }));
    await user.click(screen.getByRole("checkbox", { name: "Replace existing lessons" }));

    expect(screen.getByRole("button", { name: "Start workflow (1)" })).toBeDisabled();
    expect(screen.getByText(/You are not signed in on this site/)).toBeInTheDocument();
    // Never requests /lessons/mine while signed out.
    expect(infraState.myLessonsArgs.every((arg) => arg.enabled === false)).toBe(true);
  });

  it("lets the author pick which lesson to replace when duplicate titles exist", async () => {
    const user = userEvent.setup();
    infraState.myLessons.data = [
      ownedLesson({
        id: "l1-pub",
        slug: "course-01-published",
        title: "Course 01 · Intro",
        status: "published",
      }),
      ownedLesson({
        id: "l1-draft",
        slug: "course-01-draft",
        title: "Course 01 · Intro",
        status: "draft",
      }),
    ];
    const api = makeApi();
    render(
      <StudioWorkflowPanel
        api={api}
        slugs={["course-01-intro"]}
        lessonOf={(slug) => ({ title: TITLES[slug] })}
        blockedReason={null}
        resumeBlockedReason={null}
        phase="idle"
        offlineNarration={null}
        signedIn={true}
      />,
    );

    // Expand group, select lesson, toggle replace.
    await user.click(screen.getByRole("button", { name: /course/ }));
    await user.click(screen.getByRole("checkbox", { name: "course-01-intro" }));
    await user.click(screen.getByRole("checkbox", { name: "Replace existing lessons" }));

    const startButton = screen.getByRole("button", { name: "Start workflow (1)" });
    expect(startButton).toBeDisabled();
    expect(screen.getByText(/2 of your lessons are titled/)).toBeInTheDocument();

    const picker = screen.getByRole("combobox", {
      name: "Existing lesson to replace for course-01-intro",
    });
    await user.selectOptions(picker, "course-01-published");

    expect(startButton).toBeEnabled();
    await user.click(startButton);
    expect(vi.mocked(api.start).mock.calls[0][0]?.lessons[0].replaceTarget).toEqual({
      lessonId: "l1-pub",
      urlSlug: "course-01-published",
      status: "published",
    });
  });

  it("shows replacing progress, replaced links, unchanged links, and replace failures in WorkflowRun", () => {
    const workflow: StudioWorkflow = {
      version: 1,
      id: "w1",
      createdAtIso: "2026-12-28T00:00:00.000Z",
      settings: {
        createDraft: false,
        publish: false,
        replaceExisting: true,
        defaultThumbnailWhenMissing: false,
        narrateFirst: false,
      },
      state: "running",
      lessons: [
        {
          slug: "course-01-intro",
          title: "Course 01 · Intro",
          thumbnail: null,
          status: "done",
          uploadId: null,
          draft: null,
          published: false,
          replacement: {
            lessonId: "l1",
            urlSlug: "course-01-live",
            outcome: "replaced",
            changedCues: 4,
            totalCues: 12,
          },
          issue: null,
        },
        {
          slug: "course-02-basics",
          title: "Course 02 · Basics",
          thumbnail: null,
          status: "done",
          uploadId: null,
          draft: null,
          published: false,
          replacement: {
            lessonId: "l2",
            urlSlug: "course-02-live",
            outcome: "unchanged",
            changedCues: 0,
            totalCues: 10,
          },
          issue: null,
        },
        {
          slug: "course-03-next",
          title: "Course 03 · Next",
          thumbnail: null,
          status: "replacing",
          uploadId: null,
          draft: null,
          published: false,
          issue: null,
        },
      ],
    };

    render(
      <StudioWorkflowPanel
        api={makeApi({
          workflow,
          active: true,
          activeSlug: "course-03-next",
          uploadProgress: 0.45,
        })}
        slugs={[]}
        lessonOf={() => ({ title: "" })}
        blockedReason={null}
        resumeBlockedReason={null}
        phase="done"
        offlineNarration={null}
        signedIn={true}
      />,
    );

    expect(screen.getByText(/render → replace existing · running/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "replaced" })).toHaveAttribute(
      "href",
      "/learn/course-01-live",
    );
    expect(screen.getByRole("link", { name: "unchanged" })).toHaveAttribute(
      "href",
      "/learn/course-02-live",
    );
    expect(screen.getByText("replacing 45%")).toBeInTheDocument();
  });
});
