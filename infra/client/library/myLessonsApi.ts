import { apiClient, isNotFoundError, isUnauthorizedError } from "../apiClient";
import { uploadFile } from "../upload/uploadFile";
import type { OwnedLesson } from "../../db/types";
import { DEFAULT_THUMBNAIL_PATH } from "../../lessons/defaultThumbnail";
import { thumbnailExtension, thumbnailFilename } from "../../lessons/thumbnailFiles";

export type MyLessonResult =
  | { status: "ok"; lesson: OwnedLesson }
  | { status: "unauthenticated" }
  | { status: "not-found" };

export async function fetchMyLessons(): Promise<OwnedLesson[]> {
  const res = await apiClient.get<{ lessons: OwnedLesson[] }>("/lessons/mine");
  return res.data.lessons;
}

/**
 * Fetch one lesson verified by the server to belong to the signed-in user
 * (draft or published). 401 and 404 resolve as typed statuses instead of
 * throwing so callers can distinguish sign-in from non-ownership without retries.
 */
export async function fetchMyLesson(lessonId: string): Promise<MyLessonResult> {
  try {
    const res = await apiClient.get<OwnedLesson>(`/lessons/mine/${encodeURIComponent(lessonId)}`);
    return { status: "ok", lesson: res.data };
  } catch (error) {
    if (isUnauthorizedError(error)) {
      return { status: "unauthenticated" };
    }
    if (isNotFoundError(error)) {
      return { status: "not-found" };
    }
    throw error;
  }
}

/**
 * Fetch one lesson by slug verified by the server to belong to the signed-in
 * user (draft or published), backing owner draft playback at `/learn/:slug`.
 */
export async function fetchMyLessonBySlug(slug: string): Promise<MyLessonResult> {
  try {
    const res = await apiClient.get<OwnedLesson>(
      `/lessons/mine/by-slug/${encodeURIComponent(slug)}`,
    );
    return { status: "ok", lesson: res.data };
  } catch (error) {
    if (isUnauthorizedError(error)) {
      return { status: "unauthenticated" };
    }
    if (isNotFoundError(error)) {
      return { status: "not-found" };
    }
    throw error;
  }
}

export async function publishLesson(lessonId: string): Promise<void> {
  await apiClient.post(`/lessons/${lessonId}/publish`);
}

export async function unpublishLesson(lessonId: string): Promise<void> {
  await apiClient.post(`/lessons/${lessonId}/unpublish`);
}

export async function deleteLesson(lessonId: string): Promise<void> {
  await apiClient.delete(`/lessons/${lessonId}`);
}

// The replacement goes up under a new write-once name (thumbnailFiles.ts), so
// the lesson gets a fresh URL rather than browsers and the edge keeping the
// previous image's cached bytes at the old one.
export async function updateLessonThumbnail(
  lessonId: string,
  thumbnail: File | "default",
): Promise<void> {
  let thumbnailPath: string;
  if (thumbnail === "default") {
    thumbnailPath = DEFAULT_THUMBNAIL_PATH;
  } else {
    const filename = thumbnailFilename(lessonId, thumbnailExtension(thumbnail));
    thumbnailPath = await uploadFile(lessonId, { filename, blob: thumbnail }, () => {});
  }
  await apiClient.patch(`/lessons/${lessonId}`, { thumbnail: thumbnailPath });
}

export async function updateLessonName(lessonId: string, title: string): Promise<void> {
  await apiClient.patch(`/lessons/${lessonId}`, { title });
}

/** `duration` is the gallery's display text, as formatDuration (upload/uploadLesson.ts) writes it. */
export async function updateLessonDuration(lessonId: string, duration: string): Promise<void> {
  await apiClient.patch(`/lessons/${lessonId}`, { duration });
}
