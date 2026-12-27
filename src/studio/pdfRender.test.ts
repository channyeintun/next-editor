import { afterEach, expect, it, vi } from "vite-plus/test";
import { sha256Hex } from "../shared/sha256Hex";
import { preparePdf } from "./pdfRender";
import type { SharedPdf } from "./pdf";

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
  vi.unstubAllGlobals();
  vi.clearAllMocks();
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
