import type { ContextType } from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vite-plus/test";
import LessonCard from "../components/LessonCard";
import PlaylistSummaryCard from "../components/PlaylistSummaryCard";
import { CardProgress, GalleryProgress } from "./CardProgress";
import { useProgress } from "./useProgress";

vi.mock("./useProgress", () => ({
  useProgress: vi.fn<() => ContextType<typeof CardProgress>>(() => ({
    completed: new Set(["variables"]),
    playlistCounts: { rust: 2 },
  })),
}));

const lesson = {
  slug: "variables",
  title: "Variables",
  description: "",
  ne: "lesson.ne",
  thumbnail: "cover.webp",
};
const playlist = { slug: "rust", title: "Rust", description: "", lessonCount: 3, thumbnail: null };

describe("gallery progress badges", () => {
  it("reads progress once and describes the badges without changing either link name", () => {
    render(
      <MemoryRouter>
        <GalleryProgress>
          <LessonCard lesson={lesson} />
          <PlaylistSummaryCard playlist={playlist} />
        </GalleryProgress>
      </MemoryRouter>,
    );

    expect(useProgress).toHaveBeenCalledOnce();
    expect(screen.getByTitle("Completed")).toBeInTheDocument();
    expect(screen.getByText("2 / 3")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Variables" })).toHaveAccessibleDescription(
      "Completed",
    );
    expect(screen.getByRole("link", { name: "Rust, 3 lessons" })).toHaveAccessibleDescription(
      "2 of 3 lessons completed",
    );
  });

  it.each([
    [0, ""],
    [2, ""],
    [3, "Completed"],
  ] as const)(
    "checks three completions against %i published lessons before showing a badge",
    (lessonCount, description) => {
      render(
        <MemoryRouter>
          <CardProgress value={{ completed: new Set(), playlistCounts: { rust: 3 } }}>
            <PlaylistSummaryCard playlist={{ ...playlist, lessonCount }} />
          </CardProgress>
        </MemoryRouter>,
      );
      expect(screen.getByRole("link")).toHaveAccessibleDescription(description);
    },
  );
});
