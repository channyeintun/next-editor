import { renderToString } from "react-dom/server.edge";
import { StaticRouter } from "react-router";
import LandingPage from "../../../src/components/LandingPage";
import IconDefaults from "../../../src/components/icon/IconDefaults";

// The public landing page as the Worker serves it at `/`: index.html with the
// page's markup in #root, so crawlers and answer engines receive its semantic
// content in the initial HTML, and the browser hydrates it (src/main.tsx). The
// markup depends on nothing in the request, so it is rendered once, by the
// client build (build/landingPrerenderPlugin.ts), not per request: React's
// server renderer stays out of the Worker bundle, and the Worker serves the
// result as a plain static asset (staticDocuments.ts).

const EMPTY_ROOT = '<div id="root"></div>';

// Start the landing page's one variable font before the stylesheet arrives.
// The shared shell also serves the editor, which uses its own fonts.
const LANDING_FONT_PRELOAD =
  '<link rel="preload" href="/fonts/space-grotesk-latin.woff2" as="font" type="font/woff2" crossorigin />';

export function renderLandingMarkup(): string {
  return renderToString(
    <StaticRouter location="/">
      <IconDefaults>
        <LandingPage />
      </IconDefaults>
    </StaticRouter>,
  );
}

export function injectLandingMarkup(document: string, markup = renderLandingMarkup()): string {
  if (!document.includes(EMPTY_ROOT)) {
    return document;
  }

  return document.replace(EMPTY_ROOT, `<div id="root" data-ssr="landing">${markup}</div>`);
}

/** Right after the charset declaration, ahead of the entry script and its modulepreloads. */
export function injectLandingFontPreloads(document: string): string {
  return document.replace(
    /<meta charset[^>]*>/i,
    (charset) => `${charset}\n    ${LANDING_FONT_PRELOAD}`,
  );
}

/** The landing document built from the app shell (the built index.html). */
export function buildLandingDocument(shell: string, markup = renderLandingMarkup()): string {
  return injectLandingFontPreloads(injectLandingMarkup(shell, markup));
}
