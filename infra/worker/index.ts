import { Hono } from "hono";
import type { MiddlewareHandler } from "hono";
import { csrf } from "hono/csrf";
import { mount } from "hono/mount";
import type { Env } from "./env";
import { galleryRoute } from "./routes/gallery";
import { lessonsRoute } from "./routes/lessons";
import { playlistsRoute } from "./routes/playlists";
import { completionsRoute, progressRoute } from "./routes/progress";
import { authorsRoute } from "./routes/authors";
import { searchRoute } from "./routes/search";
import { mediaRoute } from "./routes/media";
import { authRoute } from "./auth/session";
import { googleAuthRoute } from "./auth/google";
import { uploadsRoute } from "./routes/uploads";
import { proxyRoute } from "./routes/proxy";
import { slideImagesRoute } from "./routes/slideImages";
import { openrouterRoute } from "./routes/openrouter";
import { goPlaygroundRoute } from "./routes/goPlayground";
import { haskellPlaygroundRoute } from "./routes/haskellPlayground";
import { kotlinPlaygroundRoute } from "./routes/kotlinPlayground";
import { rustPlaygroundRoute } from "./routes/rustPlayground";
import { zigPlaygroundRoute } from "./routes/zigPlayground";
import { collaborationRoute } from "./routes/collaboration";
import { studioRoute } from "./routes/studio";
import { athanlabRoute, athanlabTtsRoute } from "./routes/athanlab";
import { studioBooksRoute } from "./routes/studioBooks";
import { studioScriptsRoute } from "./routes/studioScripts";
import { PRIVATE_BOOKS_PATH } from "../../src/studio/plans/privateBooks";
import { PUBLISHED_SCRIPTS_PATH } from "../../src/studio/plans/publishedScripts";
import { LANDING_DOCUMENT_URLS, serveAppShell, serveLandingDocument } from "./ssr/staticDocuments";
import { serveLessonDetailDocument } from "./ssr/lessonDetailRoute";
import { serveLearnGalleryDocument } from "./ssr/learnGalleryRoute";
import { serveCompletionDocument } from "./ssr/completionRoute";
import { serveStaticFile } from "./staticAssets";
import { frameAncestorsPolicy, sameSiteFramingGuard } from "./framing";
import { requestHostGuard } from "./localDevHost";
import { isWebnodeHost, serveWebnodeHost } from "./webnodePreviewHost";

const app = new Hono<{ Bindings: Env }>();

// A webnode host runs lesson code. It serves the runtime's own pages and
// scripts and nothing of the app, so it is answered before every other route.
app.use("*", async (c, next) => {
  if (isWebnodeHost(new URL(c.req.url).hostname, c.env)) {
    return serveWebnodeHost(c.req.raw, c.env);
  }
  await next();
});

// The app answers on the PUBLIC_URL host and loopback names only: this refuses
// a DNS-rebinding Host on the local cf dev listener, and hands any other
// name a route sends here to that name's own origin, untouched, which is why
// it comes before the middleware that adds headers (localDevHost.ts).
app.use("*", requestHostGuard);

// The app requires cross-origin isolation on every response (the in-browser
// runtime needs SharedArrayBuffer). Static Assets/ASSETS.fetch don't add it, so it
// has to happen here. Copies the Response rather than mutating c.res.headers
// in place, since responses coming back from a Fetcher binding (ASSETS.fetch)
// may have immutable headers; the copy's are mutable. Copying from the
// Response itself, not a ResponseInit built from its fields, also keeps
// workerd's body encoding: a precompressed asset (encodeBody: "manual",
// staticAssets.ts) would otherwise be compressed a second time.
app.use("*", async (c, next) => {
  await next();
  // Reconstructing a 101 response drops its WebSocket handle. Cross-origin
  // isolation applies to documents and subresources, not the upgraded stream.
  if (c.req.header("Upgrade")?.toLowerCase() === "websocket") return;
  const response = new Response(c.res.body, c.res);
  response.headers.set("Cross-Origin-Embedder-Policy", "require-corp");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  // A page is kept out of other origins' frames, unless other sites embed it (framing.ts).
  const framing = frameAncestorsPolicy(c.req.path);
  if (
    framing &&
    response.headers.get("Content-Type")?.includes("text/html") &&
    !response.headers.has("Content-Security-Policy")
  ) {
    response.headers.set("Content-Security-Policy", framing);
  }
  c.res = response;
});

// A page on another origin of this site (a webnode host runs lesson code) may
// not show the app in a frame: the frame would be signed in (framing.ts).
app.use("*", sameSiteFramingGuard);

// Workers Logs indexes these fields for API and media requests. Static asset
// traffic alone would exhaust the free plan's 200k events per day.
const requestLog: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  const startedAt = Date.now();
  await next();
  console.log("request", {
    method: c.req.method,
    path: c.req.path,
    status: c.res.status,
    durationMs: Date.now() - startedAt,
  });
};
app.use("/api/*", requestLog);
app.use("/media/*", requestLog);

// SameSite=Lax keeps the session cookie off cross-site POSTs, but the response to
// a cross-site top-level form POST can still set one. So a state-changing request
// with a form-submittable body (urlencoded, multipart, text/plain or none) must
// come from this origin: otherwise another site could auto-submit a text/plain
// form whose body parses as JSON to /api/auth/google/onetap and sign the visitor
// into the attacker's account (login CSRF). For the cookie-authenticated routes
// the guard also backs up SameSite. The SPA's own requests are same-origin, and
// QStash's maintenance callback is JSON.
app.use("/api/*", csrf());

app.get("/api/health", (c) => c.json({ status: "ok" }));

app.route("/api/lessons", lessonsRoute);
app.route("/api/gallery", galleryRoute);
app.route("/api/playlists", playlistsRoute);
app.route("/api/progress", progressRoute);
app.route("/api/completions", completionsRoute);
app.route("/api/authors", authorsRoute);
app.route("/api/search", searchRoute);
app.route("/media", mediaRoute);
app.route("/api/auth", authRoute);
app.route("/api/auth/google", googleAuthRoute);
// Loaded on first use rather than with the rest of the routes: passkey sign-in
// is rare, and @simplewebauthn/server drags in the @peculiar ASN.1 stack
// (tsyringe + reflect-metadata decorators), which would otherwise evaluate on
// every isolate start. The bundle stays a single file; esbuild only defers
// running the module until this import.
app.all(
  "/api/auth/passkey/*",
  mount(async (request, env, executionCtx) => {
    const { passkeyRoute } = await import("./auth/passkey");
    return passkeyRoute.fetch(request, env, executionCtx);
  }),
);
app.route("/api/uploads", uploadsRoute);
app.route("/api/proxy", proxyRoute);
app.route("/api/openrouter", openrouterRoute);
app.route("/api/go-playground", goPlaygroundRoute);
app.route("/api/haskell-playground", haskellPlaygroundRoute);
app.route("/api/kotlin-playground", kotlinPlaygroundRoute);
app.route("/api/rust-playground", rustPlaygroundRoute);
app.route("/api/zig-playground", zigPlaygroundRoute);
app.route("/api/collaboration", collaborationRoute);
app.route("/api/studio", studioRoute);
// Burmese Studio narration with each user's own AthanLab key: key custody,
// voices and usage, and the synthesis endpoint beside /api/studio/tts/voxcpm2.
app.route("/api/studio/athanlab", athanlabRoute);
app.route("/api/studio/tts/athanlab", athanlabTtsRoute);
app.route(PRIVATE_BOOKS_PATH, studioBooksRoute);
// The published lesson scripts the studio reads (public; routes/studioScripts.ts).
app.route(PUBLISHED_SCRIPTS_PATH, studioScriptsRoute);
// Slide-image R2 ingestion. The pre-/api/proxy-rename alias /api/slide-image
// (singular) is gone: every persisted document that referenced it was
// migrated to /media/slide-images/<hash> hrefs on 2026-07-11.
app.route("/api/slide-images", slideImagesRoute);

// The public landing page with its markup in the initial HTML, for crawlers
// and answer engines; the browser app hydrates it. Prerendered by the client
// build (ssr/landing.tsx), so it is served as a static asset, as is. Its file
// has URLs of its own, which keep answering like any path with no file.
app.get("/", (c) => serveLandingDocument(c.env.ASSETS, c.req.raw));
app.on(["GET", "HEAD"], LANDING_DOCUMENT_URLS, (c) => serveAppShell(c.env.ASSETS, c.req.raw));

// Data-only SSR for the gallery (ssr/learnGalleryRoute.ts): page 0 dehydrated
// into React Query's cache and the first row's thumbnails preloaded, on top of
// the SPA shell.
app.get("/learn", (c) => serveLearnGalleryDocument(c.env, c.req.raw));

app.get("/completion/:id", (c) => serveCompletionDocument(c.env, c.req.raw, c.req.param("id")));

// Data-only SSR for lesson detail (ssr/lessonDetailRoute.ts): per-lesson
// metadata for crawlers and the row dehydrated into React Query's cache, on
// top of the SPA shell. Author profiles (/learn/@username) share the segment.
app.get("/learn/:slug", (c) => serveLessonDetailDocument(c.env, c.req.raw, c.req.param("slug")));

// `runWorkerFirst: true` (cloudflare.config.ts) sends every request through this
// Worker, so this catch-all serves all the static files too — JS chunks, the
// seed /lessons/*.json shards, images — and the "*" middleware above stamps
// COEP/COOP on them. For a path with no file (an SPA route such as /code or
// /learn/:slug, or an unimplemented API path), `notFoundHandling:
// "single-page-application"` makes ASSETS.fetch return index.html (200)
// directly, with no redirect. Hashed /assets/* files are cached for a year,
// served as the build's Brotli copy when the browser takes br, and a missing
// one is a 404 rather than that shell (staticAssets.ts).
app.all("*", (c) => serveStaticFile(c.env, c.req.raw));

export default app;
export { CollaborationRoomDurableObject } from "./collaboration/roomDurableObject";
export { CollaborationVoiceRoomDurableObject } from "./collaboration/voiceDurableObject";
