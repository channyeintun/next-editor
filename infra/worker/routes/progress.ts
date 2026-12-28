import { Hono, type Context } from "hono";
import { getSharedCompletion, learnerProgress, shareCompletion } from "../../db/progressQueries";
import { MAX_COMPLETIONS_PER_REQUEST } from "../../lessons/progress";
import { requireUser, type SignedInEnv } from "../auth/requireUser";
import type { Env } from "../env";
import { isJsonObject, readJsonWithLimit } from "../httpBody";
import { chargeUserWriteBudget } from "../rateLimit";

export const progressRoute = new Hono<{ Bindings: Env }>();
export const completionsRoute = new Hono<{ Bindings: Env }>();

// The public catalog is common to everyone. Progress is always private to
// the current session, including on a browser shared by several learners.
progressRoute.use("*", async (c, next) => {
  c.header("Cache-Control", "private, no-store");
  await next();
});

progressRoute.get("/", requireUser, async (c) => {
  return c.json(await learnerProgress(c.env.DB, c.get("user").id));
});

async function writeBody(c: Context<SignedInEnv>) {
  const limited = await chargeUserWriteBudget(
    c,
    c.env.CONTENT_CREATE_RATE_LIMITER,
    c.get("user").id,
    "Saving progress",
  );
  if (limited) return limited;
  const read = await readJsonWithLimit(c.req.raw, 32 * 1024);
  if (read.status === "too-large") return c.json({ error: "request body is too large" }, 413);
  if (read.status !== "ok" || !isJsonObject(read.value)) {
    return c.json({ error: "invalid body" }, 400);
  }
  // Another tab may have replaced the session since this lesson started.
  if (read.value.userId !== c.get("user").id) {
    return c.json({ error: "account changed" }, 403);
  }
  return read.value;
}

progressRoute.post("/", requireUser, async (c) => {
  const body = await writeBody(c);
  if (body instanceof Response) return body;
  const { slugs } = body;
  if (
    !Array.isArray(slugs) ||
    !slugs.length ||
    slugs.length > MAX_COMPLETIONS_PER_REQUEST ||
    !slugs.every((slug) => typeof slug === "string" && slug)
  ) {
    return c.json({ error: `slugs must be 1 to ${MAX_COMPLETIONS_PER_REQUEST} lesson slugs` }, 400);
  }

  return c.json(await learnerProgress(c.env.DB, c.get("user").id, slugs));
});

progressRoute.post("/share", requireUser, async (c) => {
  const body = await writeBody(c);
  if (body instanceof Response) return body;
  const { kind, slug } = body;
  if ((kind !== "lesson" && kind !== "playlist") || typeof slug !== "string" || !slug) {
    return c.json({ error: "invalid completion target" }, 400);
  }

  const result = await shareCompletion(c.env.DB, c.get("user").id, { kind, slug });
  if (result === "not_found") return c.json({ error: "not found" }, 404);
  if (result === "incomplete") return c.json({ error: "incomplete" }, 409);
  return c.json(result);
});

completionsRoute.get("/:id", async (c) => {
  const completion = await getSharedCompletion(c.env.DB, c.req.param("id"));
  if (!completion) return c.json({ error: "not found" }, 404);
  return c.json(completion);
});
