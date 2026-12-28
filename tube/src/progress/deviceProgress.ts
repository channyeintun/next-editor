import { useEffect } from "react";
import { skipToken, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { readStoredPreference, writeStoredPreference } from "@app/stores/preferenceStorage";

// A guest's record, or a signed-in learner's unsynced finishes. Keep only the
// lesson slug and the playlist it was played from for the gallery badge.
type Finishes = Record<string, string | null>;

function readFinishes(key: string): Finishes {
  try {
    const data = JSON.parse(readStoredPreference(key) ?? "{}");
    return Object.fromEntries(
      Object.entries(data).filter(([, list]) => list === null || typeof list === "string"),
    ) as Finishes;
  } catch {
    return {};
  }
}

function deviceKey(userId?: string) {
  return `next-editor:progress:v1:${userId ?? "guest"}`;
}

// QueryClient keeps updates visible across auto-advance (and in memory when
// browser storage is denied). Other tabs learn of a change via storage.
export function useDeviceProgress(userId?: string) {
  const client = useQueryClient();
  const key = deviceKey(userId);
  const { data } = useQuery({
    queryKey: [key],
    queryFn: skipToken,
    initialData: () => readFinishes(key),
  });
  useEffect(() => {
    const update = (event: StorageEvent) => {
      if (event.key === key || event.key === null) client.setQueryData([key], readFinishes(key));
    };
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, [client, key]);
  return data ?? {};
}

export function updateDeviceProgress(
  client: QueryClient,
  userId: string | undefined,
  change: (current: Finishes) => Finishes,
) {
  const key = deviceKey(userId);
  const current = client.getQueryData<Finishes>([key]) ?? readFinishes(key);
  const next = change(current);
  writeStoredPreference(key, Object.keys(next).length ? JSON.stringify(next) : null);
  client.setQueryData([key], next);
}

export function forgetFinishes(client: QueryClient, userId: string | undefined, slugs: string[]) {
  updateDeviceProgress(client, userId, (current) => {
    const next = { ...current };
    for (const slug of slugs) delete next[slug];
    return next;
  });
}
