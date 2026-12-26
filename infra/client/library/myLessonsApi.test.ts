import { AxiosError } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { apiClient } from "../apiClient";
import {
  deleteLesson,
  fetchMyLessonBySlug,
  fetchMyLessons,
  publishLesson,
  unpublishLesson,
  updateLessonDuration,
  updateLessonName,
  updateLessonThumbnail,
} from "./myLessonsApi";

vi.mock("../apiClient", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../apiClient")>()),
  apiClient: {
    get: vi.fn<(url: string) => Promise<{ data: unknown }>>(),
    post: vi.fn<(url: string) => Promise<{ data: unknown }>>(),
    put: vi.fn<(url: string, body: unknown, config?: unknown) => Promise<{ data: unknown }>>(),
    patch: vi.fn<(url: string, body?: unknown) => Promise<{ data: unknown }>>(),
    delete: vi.fn<(url: string) => Promise<{ data: unknown }>>(),
  },
}));

const mockedGet = vi.mocked(apiClient.get);
const mockedPost = vi.mocked(apiClient.post);
const mockedPut = vi.mocked(apiClient.put);
const mockedPatch = vi.mocked(apiClient.patch);
const mockedDelete = vi.mocked(apiClient.delete);

beforeEach(() => {
  mockedGet.mockReset();
  mockedPost.mockReset();
  mockedPut.mockReset();
  mockedPatch.mockReset();
  mockedDelete.mockReset();
});

describe("fetchMyLessons", () => {
  it("returns the owner's lessons from /lessons/mine", async () => {
    const lessons = [{ id: "lesson-1", status: "draft" }];
    mockedGet.mockResolvedValueOnce({ data: { lessons } });

    await expect(fetchMyLessons()).resolves.toEqual(lessons);
    expect(mockedGet).toHaveBeenCalledWith("/lessons/mine");
  });
});

describe("fetchMyLessonBySlug", () => {
  it("returns the owner's lesson from /lessons/mine/by-slug/:slug", async () => {
    const lesson = { id: "lesson-1", slug: "my-draft", status: "draft" };
    mockedGet.mockResolvedValueOnce({ data: lesson });

    await expect(fetchMyLessonBySlug("my-draft")).resolves.toEqual({ status: "ok", lesson });
    expect(mockedGet).toHaveBeenCalledWith("/lessons/mine/by-slug/my-draft");
  });

  it("maps 401 and 404 responses to typed statuses", async () => {
    mockedGet.mockRejectedValueOnce(
      new AxiosError("Unauthorized", "ERR_BAD_REQUEST", undefined, undefined, {
        status: 401,
      } as never),
    );
    await expect(fetchMyLessonBySlug("my-draft")).resolves.toEqual({ status: "unauthenticated" });

    mockedGet.mockRejectedValueOnce(
      new AxiosError("Not Found", "ERR_BAD_REQUEST", undefined, undefined, {
        status: 404,
      } as never),
    );
    await expect(fetchMyLessonBySlug("other-draft")).resolves.toEqual({ status: "not-found" });
  });
});

describe("publishLesson", () => {
  it("posts to the publish endpoint", async () => {
    mockedPost.mockResolvedValueOnce({ data: {} });

    await publishLesson("lesson-1");

    expect(mockedPost).toHaveBeenCalledWith("/lessons/lesson-1/publish");
  });
});

describe("unpublishLesson", () => {
  it("posts to the unpublish endpoint", async () => {
    mockedPost.mockResolvedValueOnce({ data: {} });

    await unpublishLesson("lesson-1");

    expect(mockedPost).toHaveBeenCalledWith("/lessons/lesson-1/unpublish");
  });
});

describe("deleteLesson", () => {
  it("deletes the lesson by id", async () => {
    mockedDelete.mockResolvedValueOnce({ data: {} });

    await deleteLesson("lesson-1");

    expect(mockedDelete).toHaveBeenCalledWith("/lessons/lesson-1");
  });
});

describe("updateLessonName", () => {
  it("patches the lesson's title", async () => {
    mockedPatch.mockResolvedValueOnce({ data: {} });

    await updateLessonName("lesson-1", "Ownership");

    expect(mockedPatch).toHaveBeenCalledWith("/lessons/lesson-1", { title: "Ownership" });
  });
});

describe("updateLessonDuration", () => {
  it("patches the lesson's duration", async () => {
    mockedPatch.mockResolvedValueOnce({ data: {} });

    await updateLessonDuration("lesson-1", "12:34");

    expect(mockedPatch).toHaveBeenCalledWith("/lessons/lesson-1", { duration: "12:34" });
  });
});

describe("updateLessonThumbnail", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("PUTs the new image under a timestamped name, then points the lesson at it", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1_791_222_405_295);
    mockedPut.mockResolvedValueOnce({ data: { path: "media/lessons/l1/new.webp" } });
    mockedPatch.mockResolvedValueOnce({ data: {} });

    const thumbnail = new File(["webp"], "cover.webp", { type: "image/webp" });
    await updateLessonThumbnail("l1", thumbnail);

    expect(mockedPut).toHaveBeenCalledWith(
      "/uploads/l1/media/l1-thumbnail-1791222405295.webp",
      thumbnail,
      expect.objectContaining({ headers: { "Content-Type": "image/webp" } }),
    );
    expect(mockedPatch).toHaveBeenCalledWith("/lessons/l1", {
      thumbnail: "media/lessons/l1/new.webp",
    });
  });

  it("points the lesson at the default thumbnail without uploading anything", async () => {
    mockedPatch.mockResolvedValueOnce({ data: {} });

    await updateLessonThumbnail("l1", "default");

    expect(mockedPut).not.toHaveBeenCalled();
    expect(mockedPatch).toHaveBeenCalledWith("/lessons/l1", {
      thumbnail: "default-thumbnail.webp",
    });
  });
});
