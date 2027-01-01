import sharp from "sharp";

// Use the lesson's own HTML, stylesheet and ES modules with no external
// requests. The mobile-width teaching frame is static in the printed notes.
export async function openExamples(browser, files) {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 432, height: 720 },
    deviceScaleFactor: 1.5,
  });
  page.setDefaultTimeout(4000);
  let failure, image;
  page.on("pageerror", (error) => {
    failure = error;
  });
  await page.route("http://lesson.test/**", (route) => {
    const path = new URL(route.request().url()).pathname.slice(1) || "index.html";
    if (!Object.hasOwn(files, path)) return route.fulfill({ status: 404, body: "" });
    const contentType = path.endsWith("html")
      ? "text/html"
      : path.endsWith("css")
        ? "text/css"
        : "text/javascript";
    return route.fulfill({ contentType: contentType + "; charset=utf-8", body: files[path] });
  });
  async function load() {
    if (page.url() === "about:blank") await page.goto("http://lesson.test/");
    else await page.reload();
    await page.evaluate(() => document.fonts.ready);
    image = undefined;
    if (failure) throw failure;
  }
  async function frame() {
    if (failure) throw failure;
    if (!image) {
      const height = await page.evaluate(() => {
        let bottom = 0;
        for (const node of document.body.querySelectorAll("*")) {
          const r = node.getBoundingClientRect();
          if (r.width && r.height) bottom = Math.max(bottom, r.bottom);
        }
        return Math.min(720, Math.ceil(bottom + 10));
      });
      const shot = await page.screenshot({
        clip: { x: 0, y: 0, width: 432, height },
        animations: "disabled",
      });
      const webp = await sharp(shot).webp({ quality: 94, smartSubsample: true }).toBuffer();
      image = { width: 432, height, src: "data:image/webp;base64," + webp.toString("base64") };
    }
    return image;
  }
  return {
    load,
    close: () => page.close(),
    async check({ target, textContains }) {
      const value = await page.getByTestId(target.value).textContent();
      if (!value.includes(textContains))
        throw new Error(target.value + " expected " + textContains + " but found " + value);
    },
    async capture(action) {
      const node = action && page.getByTestId(action.target.value);
      if (action?.type === "preview.click") {
        await node.evaluate((el) => el.click());
        image = undefined;
      }
      const shot = await frame();
      if (!node) return { shot };
      const box = await node.boundingBox();
      if (!box) throw new Error("Invisible example " + action.id);
      const target = {
        x: box.x / shot.width,
        y: box.y / shot.height,
        width: box.width / shot.width,
        height: box.height / shot.height,
      };
      if (
        target.x < -0.01 ||
        target.y < -0.01 ||
        target.x + target.width > 1.01 ||
        target.y + target.height > 1.01
      )
        throw new Error("Example falls outside its frame " + action.id);
      return { shot, target };
    },
  };
}
