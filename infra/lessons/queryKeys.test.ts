import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vite-plus/test";
import {
  authorKeys,
  lessonKeys,
  ownerScopedLessonQueryKeys,
  playlistKeys,
  primeLessonDetails,
  primeOwnedLessonDetails,
  searchKeys,
} from "./queryKeys";
import type { OwnedLesson } from "../db/types";
import type { Lesson } from "./types";

// The SSR payload already dehydrated into served documents, and prefix
// invalidation between tube and infra, both depend on these exact values.
describe("lesson and playlist query keys", () => {
  it("keeps the lesson keys' values", () => {
    expect(lessonKeys.all).toEqual(["lessons"]);
    expect(lessonKeys.infinite).toEqual(["lessons", "infinite"]);
    expect(lessonKeys.mine).toEqual(["lessons", "mine"]);
    expect(lessonKeys.ownedBySlug("rust-ownership")).toEqual([
      "lessons",
      "mine",
      "by-slug",
      "rust-ownership",
    ]);
    expect(lessonKeys.detail("rust-ownership")).toEqual(["lessons", "detail", "rust-ownership"]);
  });

  it("keeps the playlist keys' values", () => {
    expect(playlistKeys.all).toEqual(["playlists"]);
    expect(playlistKeys.mine).toEqual(["playlists", "mine"]);
    expect(playlistKeys.forLesson("l1")).toEqual(["playlists", "mine", "for-lesson", "l1"]);
    expect(playlistKeys.allMembers).toEqual(["playlists", "members"]);
    expect(playlistKeys.members("p1")).toEqual(["playlists", "members", "p1"]);
    expect(playlistKeys.detail("intro")).toEqual(["playlists", "detail", "intro"]);
  });

  it("keeps the author profile and search keys' values", () => {
    expect(authorKeys.all).toEqual(["authors"]);
    expect(authorKeys.profile("chan")).toEqual(["authors", "chan"]);
    expect(searchKeys.all).toEqual(["search"]);
    expect(searchKeys.query("rust")).toEqual(["search", "rust"]);
  });

  // A lesson mutation invalidates these prefixes and relies on React Query's
  // prefix match to reach the public gallery, details, profiles and searches.
  it("puts every lesson, author and search key under its prefix", () => {
    const groups = [
      [
        lessonKeys.all,
        [lessonKeys.infinite, lessonKeys.mine, lessonKeys.ownedBySlug("a"), lessonKeys.detail("a")],
      ],
      [authorKeys.all, [authorKeys.profile("chan")]],
      [searchKeys.all, [searchKeys.query("rust")]],
    ] as const;
    for (const [prefix, keys] of groups) {
      for (const key of keys) {
        expect(key.slice(0, prefix.length)).toEqual(prefix);
      }
    }
  });

  // A playlist mutation invalidates playlistKeys.all and relies on React Query's
  // prefix match to reach every playlist query, tube's public detail included.
  it("puts every playlist key under playlistKeys.all", () => {
    const keys = [
      playlistKeys.mine,
      playlistKeys.forLesson("l1"),
      playlistKeys.allMembers,
      playlistKeys.members("p1"),
      playlistKeys.detail("intro"),
    ];
    for (const key of keys) {
      expect(key.slice(0, playlistKeys.all.length)).toEqual(playlistKeys.all);
    }
  });

  // Signing out drops these by prefix, so each owner-only key must sit under
  // one, and no public key may.
  it("puts exactly the owner-only keys under an owner-scoped prefix", () => {
    const isOwnerScoped = (key: readonly unknown[]) =>
      ownerScopedLessonQueryKeys.some((prefix) =>
        prefix.every((part, index) => key[index] === part),
      );

    for (const key of [
      lessonKeys.mine,
      lessonKeys.ownedDetail("l1"),
      lessonKeys.ownedBySlug("draft-a"),
      playlistKeys.mine,
      playlistKeys.forLesson("l1"),
      playlistKeys.members("p1"),
    ]) {
      expect(isOwnerScoped(key)).toBe(true);
    }
    for (const key of [
      lessonKeys.infinite,
      lessonKeys.detail("a"),
      playlistKeys.detail("intro"),
      authorKeys.profile("chan"),
      searchKeys.query("rust"),
    ]) {
      expect(isOwnerScoped(key)).toBe(false);
    }
  });
});

describe("primeLessonDetails", () => {
  it("seeds each lesson's detail query from a list", () => {
    const queryClient = new QueryClient();
    const lessons: Lesson[] = ["a", "b"].map((slug) => ({
      slug,
      title: slug,
      description: "",
      thumbnail: `lessons/${slug}/thumb.webp`,
      ne: `lessons/${slug}/lesson.ne`,
    }));

    primeLessonDetails(queryClient, lessons);

    expect(queryClient.getQueryData(lessonKeys.detail("a"))).toBe(lessons[0]);
    expect(queryClient.getQueryData(lessonKeys.detail("b"))).toBe(lessons[1]);
  });
});

describe("primeOwnedLessonDetails", () => {
  it("seeds each owned lesson's by-slug query under lessons.mine", () => {
    const queryClient = new QueryClient();
    const lessons: OwnedLesson[] = [
      {
        id: "l1",
        slug: "draft-intro",
        title: "Draft Intro",
        description: "",
        thumbnail: "thumbs/intro.webp",
        ne: "media/lessons/l1/l1.ne",
        duration: "1:00",
        tags: [],
        status: "draft",
        publishedAt: null,
      },
    ];

    primeOwnedLessonDetails(queryClient, lessons);

    expect(queryClient.getQueryData(lessonKeys.ownedBySlug("draft-intro"))).toEqual({
      status: "ok",
      lesson: lessons[0],
    });
    expect(queryClient.getQueryData(lessonKeys.detail("draft-intro"))).toBeUndefined();
  });
});
