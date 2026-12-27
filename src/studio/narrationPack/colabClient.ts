import * as z from "zod";
import type { NarrationRequestPack } from "./requestPack";

const jobSchema = z.object({
  id: z.string().regex(/^[0-9a-f]{24}$/),
  phase: z.enum(["running", "stopped", "error", "complete"]),
  total: z.number().int().positive(),
  done: z.number().int().nonnegative(),
  parts: z.number().int().nonnegative(),
  message: z.string(),
});

export type ColabJob = z.infer<typeof jobSchema>;

/** A pairing code only selects a loopback port. Never send a voice or a key to a redirect. */
export function colabClient(code: string) {
  const match = /^(\d{4,5})\.([A-Za-z0-9_-]{32})$/.exec(code.trim());
  if (!match || Number(match[1]) < 1024 || Number(match[1]) > 65535) {
    throw new Error("Paste the pairing code printed by bun run colab:studio.");
  }
  const [, port, token] = match;
  const request = async (path: string, method = "GET", pack?: NarrationRequestPack) => {
    const response = await fetch(`http://127.0.0.1:${port}/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(pack ? { "Content-Type": "application/json" } : {}),
      },
      body: pack ? JSON.stringify(pack) : undefined,
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(path.startsWith("audio/") ? 120_000 : 20_000),
    }).catch(() => {
      throw new Error("Cannot reach the local Colab helper. Check its terminal and reconnect.");
    });
    if (!response.ok) {
      const problem = await response.json().catch(() => null);
      throw new Error(problem?.error ?? `The local Colab helper returned HTTP ${response.status}.`);
    }
    return response;
  };
  return {
    async current(): Promise<ColabJob | null> {
      const status = await (await request("job")).json();
      return status.phase === "idle" ? null : jobSchema.parse(status);
    },
    async start(pack: NarrationRequestPack) {
      return jobSchema.parse(await (await request("job", "POST", pack)).json());
    },
    async part(id: string, index: number) {
      const data = await (await request(`audio/${id}/${index}`)).blob();
      return new File([data], `audio-${index + 1}.zip`, { type: "application/zip" });
    },
    async stop(id: string) {
      await request(`stop/${id}`, "POST");
    },
  };
}
