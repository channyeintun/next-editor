import { dehydrate, QueryClient } from "@tanstack/react-query";
import { getSharedCompletion } from "../../db/progressQueries";
import {
  completionHref,
  completionKey,
  completedLessons,
  completionDate,
  completionTitle,
  type SharedCompletion,
} from "../../lessons/progress";
import type { Env } from "../env";
import {
  appendToHead,
  serverQueryStateScript,
  setCanonical,
  setMeta,
  setTitle,
} from "./documentHtml";
import { rewriteHtmlAsset } from "./rewriteHtmlAsset";
import { serveAppShell, withoutValidators } from "./staticDocuments";

function withPreview(document: string, completion: SharedCompletion, origin: string): string {
  const url = new URL(completionHref(completion.id), origin).href;
  const image = new URL("/completion.png", origin).href;
  const alt = "Completed on next-editor";
  const title = completionTitle(completion);
  const description = `${completedLessons(completion.lessonCount)} completed on ${completionDate(completion.completedAt)}.`;
  let next = setTitle(document, `${title} | Next Editor`);
  next = setCanonical(next, url);
  next = setMeta(next, "name", "description", description);
  next = setMeta(next, "property", "og:url", url);
  next = setMeta(next, "property", "og:title", title);
  next = setMeta(next, "property", "og:description", description);
  next = setMeta(next, "property", "og:image", image);
  next = setMeta(next, "property", "og:image:type", "image/png");
  next = setMeta(next, "property", "og:image:width", "1200");
  next = setMeta(next, "property", "og:image:height", "630");
  next = setMeta(next, "property", "og:image:alt", alt);
  next = setMeta(next, "name", "twitter:card", "summary_large_image");
  next = setMeta(next, "name", "twitter:image", image);
  next = setMeta(next, "name", "twitter:image:alt", alt);
  next = setMeta(next, "name", "twitter:title", title);
  return setMeta(next, "name", "twitter:description", description);
}

// Social crawlers need the preview before JS runs. Only the explicit public
// share is read here, regardless of who is opening the link.
export async function serveCompletionDocument(
  env: Env,
  request: Request,
  id: string,
): Promise<Response> {
  const [shell, completion] = await Promise.all([
    serveAppShell(env.ASSETS, withoutValidators(request)),
    getSharedCompletion(env.DB, id).catch((error: unknown) => {
      console.error("Completion lookup failed", error);
      return undefined;
    }),
  ]);

  const response = await rewriteHtmlAsset(
    shell,
    (html) => {
      const document = setMeta(html, "name", "robots", "noindex,nofollow");
      // Leave a failed lookup for the client to retry. Only a real miss is a 404.
      if (completion === undefined) return document;
      const client = new QueryClient();
      client.setQueryData(completionKey(id), completion);
      const script = serverQueryStateScript(dehydrate(client));
      client.clear();
      const page = completion
        ? withPreview(document, completion, env.PUBLIC_URL || new URL(request.url).origin)
        : setTitle(document, "Completion not found | Next Editor");
      return appendToHead(page, script);
    },
    completion === null ? { status: 404, statusText: "Not Found" } : undefined,
  );
  if (response !== shell) response.headers.set("Cache-Control", "no-store");
  return response;
}
