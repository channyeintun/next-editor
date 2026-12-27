import { colabClient, type ColabJob } from "./colabClient";
import {
  exportStatusOf,
  importStatusOf,
  offlineNarrationStore,
  type OfflineNarrationApi,
  type OfflineNarrationStatus,
} from "./offlineNarration";

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));
const store = offlineNarrationStore;
const note = (text: string) => store.trigger.reported({ status: { tone: "ok", text } });

// The workflow view can unmount while the GPU runs. Keep the job and its stop
// control alive for exactly as long as the offline narration operation.
let active: { stop: boolean } | null = null;

export function stopColabJob() {
  if (active) {
    active.stop = true;
    note("Stopping after the current part…");
  }
}

async function follow(
  client: ReturnType<typeof colabClient>,
  first: ColabJob,
  api: OfflineNarrationApi,
  control: { stop: boolean },
): Promise<OfflineNarrationStatus> {
  let job = first;
  let index = 0;
  let kept = 0;
  let stopping = false;
  for (;;) {
    if (control.stop && !stopping && job.phase === "running") {
      await client.stop(job.id);
      stopping = true;
    }
    while (index < job.parts) {
      note(`Importing Colab part ${index + 1} of ${job.parts}…`);
      const file = await client.part(job.id, index);
      const imported = await api.importAudio([file], (takes) =>
        store.trigger.progressed({ takes: kept + takes }),
      );
      const result = importStatusOf(imported);
      if (result.tone !== "ok") {
        if (job.phase === "running") await client.stop(job.id);
        return {
          tone: "error",
          text: `${result.text} The helper keeps the ZIPs on this computer.`,
        };
      }
      kept += imported.imported + imported.alreadyCached;
      index++;
    }
    const count = `${kept} of ${job.total} dialogs in this browser.`;
    if (job.phase === "complete" && kept === job.total) {
      return { tone: "ok", text: `Colab finished. ${count}` };
    }
    if (job.phase !== "running") {
      return {
        tone: job.phase === "stopped" ? "warning" : "error",
        text: `${job.message} ${count} Run again for missing dialogs.`,
      };
    }
    note(`${count} ${stopping ? "Stopping after the current part…" : job.message}`);
    await new Promise((resolve) => setTimeout(resolve, 5_000));
    const next = await client.current();
    if (next?.id !== first.id) throw new Error("The helper is on another job. Check its terminal.");
    job = next;
  }
}

/** Reconnect imports any parts missed during a reload without requesting another GPU. */
export async function runColabJob(
  api: OfflineNarrationApi,
  slugs: readonly string[],
  code: string,
  reconnect = false,
) {
  if (store.getSnapshot().context.busy !== null) return;
  const control = { stop: false };
  active = control;
  store.trigger.started({
    kind: "colab",
    status: { tone: "ok", text: "Connecting to Colab helper…" },
  });
  try {
    const client = colabClient(code);
    let job = await client.current();
    if (!reconnect) {
      if (job?.phase === "running") throw new Error("A Colab job is running. Use Reconnect.");
      if (api.exportBlockedReason) throw new Error(api.exportBlockedReason);
      if (slugs.length === 0) throw new Error("Pick lessons first.");
      note("Checking which dialogs still need narration…");
      const exported = await api.exportRequests(slugs);
      if (exported.cacheUnavailable) {
        throw new Error(`Cannot store narration in this browser. ${exported.cacheUnavailable}`);
      }
      if (!exported.pack) {
        store.trigger.finished({ status: exportStatusOf(exported) });
        return;
      }
      if (control.stop) {
        store.trigger.finished({ status: { tone: "ok", text: "Stopped before upload." } });
        return;
      }
      job = await client.start(exported.pack);
    }
    if (!job) throw new Error("No job to reconnect to. Pick lessons and run on Colab.");
    store.trigger.finished({ status: await follow(client, job, api, control) });
  } catch (error) {
    store.trigger.finished({ status: { tone: "error", text: messageOf(error) } });
  } finally {
    active = null;
  }
}
