import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { apiClient } from "../../../infra/client/apiClient";
import { ME_QUERY_KEY, useAuth } from "../../../infra/client/auth/useAuth";
import { MAX_COMPLETIONS_PER_REQUEST, type LearnerProgress } from "../../../infra/lessons/progress";
import { progressKeys } from "../../../infra/lessons/queryKeys";
import { REQUEST_TIMEOUT_MS } from "../lib/catalogRequest";
import { forgetFinishes, updateDeviceProgress, useDeviceProgress } from "./deviceProgress";

function forAccount(data: LearnerProgress, userId: string | undefined) {
  if (data.userId !== userId) throw new Error("Account changed");
  return data;
}

interface SaveRequest {
  userId: string;
  slugs: string[];
  importing?: boolean;
}

// Commit each batch to the cache and clear only the acknowledged device
// entries. If the connection breaks midway, the next import can resume.
async function saveFinishes(client: QueryClient, { userId, slugs, importing }: SaveRequest) {
  const queryKey = progressKeys.account(userId);
  for (let start = 0; start < slugs.length; start += MAX_COMPLETIONS_PER_REQUEST) {
    const batch = slugs.slice(start, start + MAX_COMPLETIONS_PER_REQUEST);
    const { data } = await apiClient.post<LearnerProgress>(
      "/progress",
      { userId, slugs: batch },
      { timeout: REQUEST_TIMEOUT_MS },
    );
    forAccount(data, userId);
    await client.cancelQueries({ queryKey });
    if (client.getQueryData<{ id: string } | null>(ME_QUERY_KEY)?.id !== userId) return;
    client.setQueryData(queryKey, data);
    forgetFinishes(client, importing ? undefined : userId, batch);
  }
}

export function useProgress(enabled = true) {
  const client = useQueryClient();
  const { user, isLoading } = useAuth({ enabled });
  const userId = user?.id;
  const queryKey = progressKeys.account(userId);
  const pending = useDeviceProgress(userId);
  const guest = useDeviceProgress();
  const remote = useQuery({
    queryKey,
    enabled: enabled && !!userId,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    queryFn: async ({ signal }) => {
      const { data } = await apiClient.get<LearnerProgress>("/progress", {
        timeout: REQUEST_TIMEOUT_MS,
        signal,
      });
      return forAccount(data, userId);
    },
  });

  // Writes survive an immediate navigation to the next lesson. Serialize them
  // per account so an older response can't roll back a newer completion.
  const saving = useIsMutating({ mutationKey: queryKey }) > 0;
  const save = useMutation({
    mutationKey: queryKey,
    scope: { id: `progress:${userId}` },
    mutationFn: (request: SaveRequest) => saveFinishes(client, request),
  });

  const completed = new Set(remote.data?.completed);
  const playlistCounts = { ...remote.data?.playlistCounts };
  for (const [slug, playlist] of Object.entries(isLoading ? {} : pending)) {
    if (completed.has(slug)) continue;
    completed.add(slug);
    if (playlist) {
      const count = Object.hasOwn(playlistCounts, playlist) ? playlistCounts[playlist] : 0;
      playlistCounts[playlist] = count + 1;
    }
  }

  const outstanding = Object.keys(pending);
  const needsSync = Boolean(userId && outstanding.length && !saving);
  const record = (slug: string, listSlug?: string) => {
    if (!enabled || completed.has(slug)) return;
    updateDeviceProgress(client, userId, (current) => ({ ...current, [slug]: listSlug ?? null }));
    if (userId) save.mutate({ userId, slugs: [slug] });
  };

  return {
    user,
    completed,
    playlistCounts,
    record,
    saving,
    loading: isLoading || Boolean(userId && remote.isPending),
    error: needsSync || remote.isError || (save.isError && save.variables.userId === userId),
    retry: () => {
      if (userId && needsSync) save.mutate({ userId, slugs: outstanding });
      else if (save.isError && save.variables.userId === userId) {
        const { slugs } = save.variables;
        save.mutate({ ...save.variables, slugs: slugs.filter((slug) => !completed.has(slug)) });
      } else void remote.refetch();
    },
    hasGuestFinish: (slug: string) =>
      Boolean(userId && !completed.has(slug) && Object.hasOwn(guest, slug)),
    importGuest: (slugs: string[]) => {
      if (userId && slugs.length) save.mutate({ userId, slugs, importing: true });
    },
  };
}

export type Progress = ReturnType<typeof useProgress>;
