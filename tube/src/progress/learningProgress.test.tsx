import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useParams } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { playbackSettingsStore } from "@app/stores/playbackSettingsStore";
import { ME_QUERY_KEY } from "../../../infra/client/auth/useAuth";
import { playlistKeys, progressKeys } from "../../../infra/lessons/queryKeys";
import LessonDetail from "../components/LessonDetail";
import PlaylistDetail from "../components/PlaylistDetail";
import { updateDeviceProgress } from "./deviceProgress";
import { PlaylistProgress } from "./ProgressControls";
import { useCompletion } from "./useCompletion";

const post = vi.hoisted(() => vi.fn<(url: string, body: unknown) => Promise<unknown>>());
const copy = vi.hoisted(() => vi.fn<(text: string) => Promise<boolean>>());
vi.mock("../../../infra/client/apiClient", () => ({ apiClient: { post } }));
vi.mock("@app/utils/clipboard", () => ({ copyTextToClipboard: copy }));
vi.mock("../hooks/useWarmLessonRoute", () => ({
  useWarmLessonRoute: () => {},
  useOnScreenThumbnailsSettled: () => {},
}));
vi.mock("@app/components/Editor", () => ({
  default: ({ breadcrumb, onEnded }: { breadcrumb: ReactNode; onEnded: () => void }) => (
    <>
      {breadcrumb}
      <button type="button" onClick={onEnded}>
        Finish playback
      </button>
    </>
  ),
}));

const lessons = ["start", "end"].map((slug) => ({
  slug,
  title: slug === "start" ? "Getting started" : "Wrapping up",
  ne: slug + ".ne",
  thumbnail: "cover.webp",
  description: "",
}));
const playlist = { slug: "basics", title: "Go & Rust", description: "", lessons };
const start = "/learn/start?list=basics";
const end = "/learn/end?list=basics";
const list = "/learn/playlist/basics";

function saved(completed: string[], userId = "ada") {
  return { userId, completed, playlistCounts: { basics: completed.length } };
}

function open(path: string, account?: string[], draft = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(ME_QUERY_KEY, account ? { id: "ada", username: "ada" } : null);
  if (account) client.setQueryData(progressKeys.account("ada"), saved(account));
  client.setQueryData(playlistKeys.detail(playlist.slug), playlist);
  function Player() {
    const { slug } = useParams();
    return (
      <LessonDetail lesson={lessons.find((lesson) => lesson.slug === slug)!} isDraft={draft} />
    );
  }
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/learn/:slug" element={<Player />} />
          <Route path={list} element={<PlaylistDetail playlist={playlist} />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, client };
}

function finish() {
  fireEvent.click(screen.getByRole("button", { name: "Finish playback" }));
}

beforeEach(() => {
  localStorage.clear();
  post.mockReset();
  copy.mockReset().mockResolvedValue(true);
});

afterEach(() => {
  playbackSettingsStore.trigger.setContinueToNext({ continueToNext: false });
  localStorage.clear();
});

describe("playlist progress", () => {
  it.each([
    [29, 100, "29%"],
    [249, 250, "99%"],
  ] as const)(
    "keeps the exact count and a working Continue link at %i of %i",
    (count, total, percent) => {
      const course = {
        ...playlist,
        lessons: Array.from({ length: total }, (_, i) => ({
          ...lessons[0],
          slug: `part-${i + 1}`,
        })),
      };
      const client = new QueryClient();
      client.setQueryData(ME_QUERY_KEY, { id: "ada", username: "ada" });
      client.setQueryData(
        progressKeys.account("ada"),
        saved(course.lessons.slice(0, count).map((l) => l.slug)),
      );
      function Header() {
        return <PlaylistProgress result={useCompletion(course)} slug={course.slug} />;
      }
      render(
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <Header />
          </MemoryRouter>
        </QueryClientProvider>,
      );
      expect(screen.getByRole("progressbar")).toHaveAttribute(
        "aria-valuetext",
        `${count} of ${total} lessons completed`,
      );
      expect(screen.getByText(percent)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Continue" })).toHaveAttribute(
        "href",
        `/learn/part-${count + 1}?list=basics`,
      );
      expect(screen.queryByRole("button", { name: "Share completion" })).toBeNull();
    },
  );

  it("imports 250 lessons in bounded requests and resumes after an interrupted batch", async () => {
    const client = new QueryClient();
    client.setQueryData(ME_QUERY_KEY, { id: "ada", username: "ada" });
    client.setQueryData(progressKeys.account("ada"), saved([]));
    const slugs = Array.from({ length: 250 }, (_, i) => `part-${i + 1}`);
    const course = { ...playlist, lessons: slugs.map((slug) => ({ ...lessons[0], slug })) };
    updateDeviceProgress(client, undefined, () =>
      Object.fromEntries(slugs.map((slug) => [slug, course.slug])),
    );
    const { result } = renderHook(() => useCompletion(course), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    post
      .mockResolvedValueOnce({ data: saved(slugs.slice(0, 100)) })
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ data: saved(slugs.slice(0, 200)) })
      .mockResolvedValueOnce({ data: saved(slugs) });

    act(() => result.current.saveFromDevice());
    await waitFor(() => expect(result.current.progress.error).toBe(true));
    expect(result.current.total).toBe(250);
    expect(result.current.count).toBe(100);
    expect(result.current.fromDevice).toEqual(slugs.slice(100));
    expect(result.current.complete).toBe(false);
    expect(result.current.dialog).toBeNull();

    act(() => result.current.progress.retry());
    await waitFor(() => expect(result.current.complete).toBe(true));
    expect(result.current.count).toBe(250);
    expect(result.current.dialog).not.toBeNull();
    expect(post.mock.calls.map(([, body]) => (body as { slugs: string[] }).slugs)).toEqual([
      slugs.slice(0, 100),
      slugs.slice(100, 200),
      slugs.slice(100, 200),
      slugs.slice(200),
    ]);
  });

  it("retains guest progress across page loads, counts a replay once and offers the first unfinished lesson", async () => {
    const player = open(start);
    finish();
    await screen.findByText("1/2");
    finish();
    fireEvent.click(screen.getByRole("button", { name: /Lessons in Go/ }));
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
    expect(screen.getByRole("link", { current: "page" })).toHaveAccessibleName(
      "Getting started, completed",
    );
    player.unmount();

    open(list);
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Getting started" })).toHaveAccessibleDescription(
      "Completed",
    );
    expect(screen.getByRole("link", { name: "Continue" })).toHaveAttribute("href", end);
    expect(screen.queryByRole("button", { name: "Share completion" })).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });

  it("records before auto-advance and waits for every member, even when played out of order", async () => {
    playbackSettingsStore.trigger.setContinueToNext({ continueToNext: true });
    const last = open(end);
    finish();
    await screen.findByText("1/2");
    expect(screen.queryByRole("dialog")).toBeNull();
    last.unmount();
    open(start);
    finish();
    const dialog = await screen.findByRole("dialog", { name: "Playlist complete" });
    expect(dialog).toHaveTextContent(playlist.title);
    const login = screen.getByRole("link", { name: "Sign in to share" });
    expect(new URL(login.getAttribute("href")!).searchParams.get("returnTo")).toBe(list);
    expect(post).not.toHaveBeenCalled();
  });

  it("keeps a save alive across auto-advance and excludes other accounts' progress", async () => {
    playbackSettingsStore.trigger.setContinueToNext({ continueToNext: true });
    let finishSaving!: () => void;
    post.mockReturnValueOnce(
      new Promise((resolve) => {
        finishSaving = () => resolve({ data: saved(["start"]) });
      }),
    );
    const { client } = open(start, []);
    finish();
    await screen.findByText("Wrapping up");
    expect(await screen.findByText("1/2")).toBeInTheDocument();
    finishSaving();
    await waitFor(() =>
      expect(client.getQueryData(progressKeys.account("ada"))).toEqual(saved(["start"])),
    );
    act(() => {
      client.setQueryData(progressKeys.account("lin"), saved([], "lin"));
      client.setQueryData(ME_QUERY_KEY, { id: "lin", username: "lin" });
    });
    expect(await screen.findByText("0/2")).toBeInTheDocument();
  });

  it("imports only relevant guest lessons on explicit request and retries a failed import", async () => {
    const guest = open(start);
    finish();
    await screen.findByText("1/2");
    guest.unmount();
    post
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ data: saved(["start", "end"]) });
    open(list, ["end"]);
    expect(post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Save 1 lesson from this device" }));
    fireEvent.click(await screen.findByRole("button", { name: "Retry progress sync" }));
    expect(await screen.findByRole("dialog", { name: "Playlist complete" })).toBeInTheDocument();
    expect(post.mock.calls[1].slice(0, 2)).toEqual([
      "/progress",
      { userId: "ada", slugs: ["start"] },
    ]);
  });

  it("persists a failed save for this account alone and can sync it after reloading", async () => {
    post
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ data: saved(["start", "end"]) });
    const first = open(end, ["start"]);
    finish();
    await screen.findByRole("button", { name: "Retry saving progress" });
    first.unmount();
    const guest = open(list);
    expect(screen.getByText("0%")).toBeInTheDocument();
    guest.unmount();
    open(list, ["start"]);
    fireEvent.click(screen.getByRole("button", { name: "Retry progress sync" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Share completion" })).toBeEnabled(),
    );
    expect(post.mock.calls[1].slice(0, 2)).toEqual([
      "/progress",
      { userId: "ada", slugs: ["end"] },
    ]);
  });

  it("shares a public link only on request after the final save, with encoded social links", async () => {
    post.mockResolvedValueOnce({ data: saved(["start", "end"]) }).mockResolvedValueOnce({
      data: {
        id: "abc",
        title: playlist.title,
        lessonCount: 2,
        completedAt: Date.UTC(2026, 9, 12),
      },
    });
    open(end, ["start"]);
    finish();
    const dialog = await screen.findByRole("dialog", { name: "Playlist complete" });
    expect(dialog).toHaveTextContent("@ada");
    const create = await screen.findByRole("button", { name: "Create public link" });
    expect(post).toHaveBeenCalledTimes(1);
    fireEvent.click(create);
    const url = window.location.origin + "/completion/abc";
    await screen.findByDisplayValue(url);
    expect(dialog).toHaveTextContent("October 12, 2026");
    expect(screen.getByRole("button", { name: "Copy link" })).toHaveFocus();
    expect(post.mock.calls[1].slice(0, 2)).toEqual([
      "/progress/share",
      { userId: "ada", kind: "playlist", slug: "basics" },
    ]);
    for (const name of ["LinkedIn", "Facebook", "X"]) {
      const link = screen.getByRole("link", { name });
      const params = new URL(link.getAttribute("href")!).searchParams;
      expect(params.get(name === "Facebook" ? "u" : "url")).toBe(url);
    }
    const tweet = screen.getByRole("link", { name: "X" });
    expect(new URL(tweet.getAttribute("href")!).searchParams.get("text")).toContain(playlist.title);
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await screen.findByText("Link copied");
    expect(copy).toHaveBeenCalledWith(url);
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Share completion" })).toBeEnabled();
  });

  it("supports a standalone lesson and never treats a foreign list as complete", async () => {
    post.mockResolvedValueOnce({ data: saved(["start"]) });
    const { client } = open(start, []);
    act(() => {
      client.setQueryData(playlistKeys.detail("basics"), { ...playlist, lessons: [lessons[1]] });
    });
    await waitFor(() => expect(screen.queryByText("0/2")).toBeNull());
    finish();
    await screen.findByRole("dialog", { name: "Lesson complete" });
    expect(post.mock.calls[0].slice(0, 2)).toEqual([
      "/progress",
      { userId: "ada", slugs: ["start"] },
    ]);
  });

  it.each([
    ["/learn/start?embed=true", false],
    ["/learn/start", true],
  ] as const)("excludes embedded lessons and drafts at %s", async (url, draft) => {
    const player = open(url, [], draft);
    finish();
    player.unmount();
    open(list);
    expect(screen.getByText("0%")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });
});
