import { afterEach, expect, it, vi } from "vite-plus/test";
import { PDF_BYTE_LIMIT } from "../core/src/pdf";
import { sha256Hex } from "../shared/sha256Hex";
import { bookDigest, chooseBook, forgetBook } from "./localBook";
import { preparePdf } from "./pdfRender";
import type { LocalPdf, SharedPdf } from "./pdf";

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
async function sharedPlan() {
  const source = "%PDF-1.7\nbook";
  const pin: SharedPdf = { asset: "book.pdf", sha256: await sha256Hex(source), pages: [13, 15] };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(source)),
  );
  return { lesson: { slug: "example" }, pdf: pin, actions: [{ type: "pdf.show", page: 3 }] };
}
it("extracts local worksheet pages from the verified book, then releases the source", async () => {
  const plan = await sharedPlan();
  const excerpt = await preparePdf(plan);
  expect(fetch).toHaveBeenCalledWith("/api/studio/scripts/objects/" + plan.pdf.sha256 + ".pdf", {
    redirect: "error",
  });
  expect(extractPages).toHaveBeenCalledWith([{ document: null, includePages: [[12, 14]] }]);
  expect(excerpt?.excerpt).toEqual({ sha256: plan.pdf.sha256, pages: [13, 15] });
  expect(new TextDecoder().decode(excerpt?.bytes)).toBe("%PDF-1.7\nselected");
  expect(destroy).toHaveBeenCalledOnce();
});
it("rejects a changed book, a missing source page or an out-of-range local page", async () => {
  const plan = await sharedPlan();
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
