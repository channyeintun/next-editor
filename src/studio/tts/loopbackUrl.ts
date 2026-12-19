/**
 * Shared validation for on-device HTTP servers (Howard TTS and Raj ASR):
 * only a plain-HTTP loopback origin (`127.0.0.1`, `localhost`, `[::1]`) is
 * accepted, keeping recordings and lesson text on the author's computer and
 * satisfying HTTPS mixed-content rules for loopback access.
 */

export type LoopbackServerUrl = { ok: true; url: string } | { ok: false; error: string };

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

export function loopbackServerUrlOf(
  raw: string,
  defaultUrl: string,
  serviceName: string,
): LoopbackServerUrl {
  const text = raw.trim();
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return {
      ok: false,
      error: `"${text}" is not an address — use one like ${defaultUrl}`,
    };
  }
  if (url.protocol !== "http:" || !LOOPBACK_HOSTS.has(url.hostname)) {
    return {
      ok: false,
      error: `${serviceName} runs on this computer — use an address like ${defaultUrl}`,
    };
  }
  if (url.pathname !== "/" || url.username || url.password || url.search || url.hash) {
    return {
      ok: false,
      error: `Use the server's address alone, like ${defaultUrl}`,
    };
  }
  return { ok: true, url: url.origin };
}
