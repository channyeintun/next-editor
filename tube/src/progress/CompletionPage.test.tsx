import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import {
  completionHref,
  completionKey,
  type SharedCompletion,
} from "../../../infra/lessons/progress";
import { findCatalogItem } from "../lib/catalogRequest";
import CompletionPage from "./CompletionPage";

vi.mock("../lib/catalogRequest", () => ({ findCatalogItem: vi.fn<typeof findCatalogItem>() }));

const completion: SharedCompletion = {
  id: "shared-progress",
  username: "ada",
  kind: "playlist",
  slug: "rust-from-zero",
  title: "Rust from Zero",
  lessonCount: 20,
  completedAt: Date.UTC(2026, 9, 12),
};

function visit(cached?: SharedCompletion | null) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  if (cached !== undefined) client.setQueryData(completionKey(completion.id), cached);
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[completionHref(completion.id)]}>
        <Routes>
          <Route path="/completion/:id" element={<CompletionPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("public completion page", () => {
  it("renders the shared playlist from the server cache without a session or another lookup", () => {
    visit(completion);
    expect(screen.getByRole("heading", { name: "Rust from Zero" })).toBeInTheDocument();
    expect(screen.getByText("@ada")).toBeInTheDocument();
    expect(screen.getByText("20 lessons")).toBeInTheDocument();
    expect(screen.getByText("October 12, 2026")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View playlist" })).toHaveAttribute(
      "href",
      "/learn/playlist/rust-from-zero",
    );
    expect(document.title).toBe("@ada completed Rust from Zero | Next Editor");
    expect(findCatalogItem).not.toHaveBeenCalled();
  });

  it("fetches the public share on client navigation and links directly to a standalone lesson", async () => {
    vi.mocked(findCatalogItem).mockResolvedValue({ ...completion, kind: "lesson", lessonCount: 1 });
    visit();
    expect(await screen.findByRole("link", { name: "Try this lesson" })).toHaveAttribute(
      "href",
      "/learn/rust-from-zero",
    );
    expect(screen.getByText("1 lesson")).toBeInTheDocument();
    expect(findCatalogItem).toHaveBeenCalledWith("/api/completions/shared-progress");
  });

  it("distinguishes a missing share from a failed lookup that can be retried", async () => {
    vi.mocked(findCatalogItem)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(null);
    visit();
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Completion not found" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse lessons" })).toHaveAttribute("href", "/learn");
  });
});
