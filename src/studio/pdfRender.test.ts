import { afterEach, expect, it, vi } from "vite-plus/test";
import { PDF_BYTE_LIMIT } from "../core/src/pdf";
import { sha256Hex } from "../shared/sha256Hex";
import { bookDigest, chooseBook, forgetBook } from "./localBook";
import { preparePdf } from "./pdfRender";
import type { LocalPdf, SharedPdf } from "./pdf";
import * as privateBooks from "./plans/privateBooks";

const { destroy, extractPages } = vi.hoisted(() => ({
  destroy: vi.fn<() => void>(),
  extractPages: vi.fn<() => Promise<Uint8Array>>(
    async () => new Uint8Array(new TextEncoder().encode("%PDF-1.7\nselected")),
  ),
}));
vi.mock("../components/pdf/loadPdf", () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 15, extractPages }), destroy }),
}));
afterEach(() => {
  forgetBook();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});
function localPlan(sha256: string) {
  const pdf: LocalPdf = { local: "original.pdf", sha256, pages: [13, 15] };
  return { lesson: { slug: "example" }, pdf, actions: [{ type: "pdf.show", page: 3 }] };
}
it("refuses absent, mismatched or removed local books without fetching a replacement", async () => {
  vi.stubGlobal("fetch", vi.fn());
  const plan = localPlan(await sha256Hex("%PDF-1.7\nbook"));
  await expect(preparePdf(plan)).rejects.toThrow(/matching local PDF/);
  await expect(chooseBook(new Blob(["%PDF-1.7\nwrong"]), plan.pdf.sha256)).rejects.toThrow(
    /does not match/,
  );
  expect(bookDigest()).toBeUndefined();
  await chooseBook(new Blob(["%PDF-1.7\nbook"]), plan.pdf.sha256);
  await expect(preparePdf(localPlan("c".repeat(64)))).rejects.toThrow(/matching local PDF/);
  forgetBook();
  await expect(preparePdf(plan)).rejects.toThrow(/matching local PDF/);
  expect(extractPages).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
});
it("reuses a large verified local book but only returns the pinned excerpt", async () => {
  vi.stubGlobal("fetch", vi.fn());
  const bytes = new Uint8Array(PDF_BYTE_LIMIT + 1);
  bytes.set(new TextEncoder().encode("%PDF-1.7\nbook"));
  const plan = localPlan(await sha256Hex(bytes));
  await chooseBook(new Blob([bytes]), plan.pdf.sha256);
  expect(bookDigest()).toBe(plan.pdf.sha256);
  const document = await preparePdf(plan);
  expect(extractPages).toHaveBeenCalledWith([{ document: null, includePages: [[12, 14]] }]);
  expect(document).toEqual({
    name: "example.pdf",
    bytes: new Uint8Array(new TextEncoder().encode("%PDF-1.7\nselected")),
    excerpt: { sha256: plan.pdf.sha256, pages: [13, 15] },
  });
  await preparePdf({ ...plan, pdf: { ...plan.pdf, pages: [1, 3] } });
  expect(extractPages).toHaveBeenLastCalledWith([{ document: null, includePages: [[0, 2]] }]);
  expect(destroy).toHaveBeenCalledTimes(2);
  expect(fetch).not.toHaveBeenCalled();
});
it("enforces the recording size limit on the extracted pages", async () => {
  const book = "%PDF-1.7\nbook";
  const plan = localPlan(await sha256Hex(book));
  await chooseBook(new Blob([book]), plan.pdf.sha256);
  const oversized = new Uint8Array(PDF_BYTE_LIMIT + 1);
  oversized.set(new TextEncoder().encode("%PDF-1.7"));
  extractPages.mockResolvedValueOnce(oversized);
  await expect(preparePdf(plan)).rejects.toThrow(/Cannot extract pages/);
  expect(destroy).toHaveBeenCalledOnce();
});
async function sharedPlan(source: string | Uint8Array<ArrayBuffer>) {
  const pin: SharedPdf = { asset: "book.pdf", sha256: await sha256Hex(source), pages: [13, 15] };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(source)),
  );
  return { lesson: { slug: "example" }, pdf: pin, actions: [{ type: "pdf.show", page: 3 }] };
}
it("extracts each worksheet from the same verified book and releases each PDF.js task", async () => {
  const plan = await sharedPlan("%PDF-1.7\nworksheets");
  const excerpt = await preparePdf(plan);
  expect(fetch).toHaveBeenCalledWith("/api/studio/scripts/objects/" + plan.pdf.sha256 + ".pdf", {
    redirect: "error",
  });
  expect(extractPages).toHaveBeenCalledWith([{ document: null, includePages: [[12, 14]] }]);
  expect(excerpt?.excerpt).toEqual({ sha256: plan.pdf.sha256, pages: [13, 15] });
  expect(new TextDecoder().decode(excerpt?.bytes)).toBe("%PDF-1.7\nselected");
  await preparePdf({ ...plan, pdf: { ...plan.pdf, pages: [1, 3] } });
  expect(extractPages).toHaveBeenLastCalledWith([{ document: null, includePages: [[0, 2]] }]);
  expect(fetch).toHaveBeenCalledOnce();
  expect(destroy).toHaveBeenCalledTimes(2);
});
it("revalidates private book access before reusing verified bytes and forgets denied copies", async () => {
  const bytes = "%PDF-1.7\nprivate";
  const plan = await sharedPlan(bytes);
  const digest = plan.pdf.sha256;
  // Use a synthetic book to exercise the real digest check without a private file.
  vi.spyOn(privateBooks, "isPrivateBook").mockImplementation((id) => id === digest);
  const etag = '"copy-1"';
  const request = vi
    .mocked(fetch)
    .mockResolvedValueOnce(new Response(bytes, { headers: { etag } }))
    .mockResolvedValueOnce(new Response(null, { status: 304 }))
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response(null, { status: 304 }));
  const url = "/api/studio/books/" + digest;
  const options = { credentials: "same-origin", cache: "no-store", redirect: "error" };
  expect((await preparePdf(plan))?.excerpt?.pages).toEqual([13, 15]);
  expect(request).toHaveBeenNthCalledWith(1, url, options);
  await preparePdf({ ...plan, pdf: { ...plan.pdf, pages: [1, 3] } });
  expect(request).toHaveBeenNthCalledWith(2, url, {
    ...options,
    headers: { "If-None-Match": etag },
  });
  expect(extractPages).toHaveBeenLastCalledWith([{ document: null, includePages: [[0, 2]] }]);
  await expect(preparePdf(plan)).rejects.toThrow(/does not have access/);
  await expect(preparePdf(plan)).rejects.toThrow(/HTTP 304/);
  expect(request).toHaveBeenNthCalledWith(4, url, options);
  expect(request).toHaveBeenCalledTimes(4);
  expect(extractPages).toHaveBeenCalledTimes(2);
});
it.each(Object.values(privateBooks.PRIVATE_BOOKS))(
  "never falls back to public storage or records a whole private book for $asset",
  async ({ asset, sha256 }) => {
    const plan = await sharedPlan("%PDF-1.7\nwrong edition");
    plan.pdf = { asset, sha256, pages: [1, 3] };
    const request = vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 401 }));
    await expect(preparePdf(plan)).rejects.toThrow(/Sign in to Studio/);
    await expect(preparePdf(plan)).rejects.toThrow(/digest mismatch/);
    await expect(preparePdf({ ...plan, pdf: { asset, sha256 } })).rejects.toThrow(/page range/);
    expect(request.mock.calls.map(([url]) => url)).toEqual([
      "/api/studio/books/" + sha256,
      "/api/studio/books/" + sha256,
    ]);
    expect(extractPages).not.toHaveBeenCalled();
  },
);
it("allows a large shared book only as the source of a recording-sized excerpt", async () => {
  const bytes = new Uint8Array(PDF_BYTE_LIMIT + 1);
  bytes.set(new TextEncoder().encode("%PDF-1.7\nbook"));
  const plan = await sharedPlan(bytes);
  const headers = { "content-length": String(bytes.length) };
  vi.mocked(fetch).mockResolvedValueOnce(new Response(bytes, { headers }));
  expect((await preparePdf(plan))?.excerpt?.pages).toEqual([13, 15]);
  const whole = { ...plan, pdf: { ...plan.pdf, pages: undefined } };
  await expect(preparePdf(whole)).rejects.toThrow(/Invalid PDF/);
  vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { headers }));
  await expect(preparePdf(whole)).rejects.toThrow(/exceeds 16 MiB/);
  expect(extractPages).toHaveBeenCalledOnce();
});
it("rejects a shared source over 32 MiB even when extracting a range", async () => {
  const plan = await sharedPlan("%PDF-1.7\noversized");
  const response = new Response(null, {
    headers: { "content-length": String(32 * 1024 * 1024 + 1) },
  });
  vi.mocked(fetch).mockResolvedValueOnce(response);
  await expect(preparePdf(plan)).rejects.toThrow(/exceeds 32 MiB/);
  expect(extractPages).not.toHaveBeenCalled();
});
it("rejects a changed book, a missing source page or an out-of-range local page", async () => {
  const plan = await sharedPlan("%PDF-1.7\nchanged");
  await expect(
    preparePdf({ ...plan, pdf: { ...plan.pdf, sha256: "a".repeat(64) } }),
  ).rejects.toThrow(/digest mismatch/);
  await expect(preparePdf({ ...plan, pdf: { ...plan.pdf, pages: [14, 16] } })).rejects.toThrow(
    /past page 15/,
  );
  await expect(preparePdf({ ...plan, actions: [{ type: "pdf.show", page: 4 }] })).rejects.toThrow(
    /exceeds 3 pages/,
  );
  expect(extractPages).not.toHaveBeenCalled();
  expect(destroy).toHaveBeenCalledTimes(2);
});
