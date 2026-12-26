import { bindings, defineConfig, exports, triggers } from "cf/config";

const workerName = "next-editor-tube";
const domain = "nexteditor.dev";

// The resource commands take the D1 UUID and R2 bucket name directly.
export const databaseId = "c9dc42e5-2602-4740-86a1-71b5646b7bbf";
export const bucketName = "next-editor-tube-media";

// Namespaces are account-wide. Keep 7101–7114 distinct across Workers.
// The routes' 429 responses tell callers to retry in a minute.
function perMinute(namespace: string, limit: number) {
  return bindings.rateLimit({ namespace, simple: { limit, period: 60 } });
}

export default defineConfig({
  worker: {
    name: workerName,
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-07-05",
    // Cancel the upstream Studio job when the client disconnects.
    compatibilityFlags: ["nodejs_compat", "enable_request_signal"],
    observability: { enabled: true, traces: { enabled: true } },
    assets: {
      notFoundHandling: "single-page-application",
      // The Worker adds COEP/COOP even to exact static file matches.
      runWorkerFirst: true,
    },
    domains: [domain],
    // Requires a proxied wildcard DNS record. localDevHost.ts passes other
    // subdomains through to their origins, leaving only webnode hosts here.
    triggers: [triggers.fetch({ pattern: `*.${domain}/*`, zone: domain })],
    env: {
      // Must match Google's registered OAuth callback origin byte for byte.
      PUBLIC_URL: bindings.text(`https://${domain}`),
      // Match VITE_WEBNODE_PREVIEW_HOST in the SPA build.
      WEBNODE_PREVIEW_HOST: bindings.text(domain),
      // Local secrets live in .dev.vars. See .dev.vars.example for auth,
      // QStash, Realtime, Modal and AthanLab, and the deploy guide for production.
      VOICE_CHAT_ENABLED: bindings.text("true"),
      GO_PLAYGROUND_ENABLED: bindings.text("true"),
      HASKELL_PLAYGROUND_ENABLED: bindings.text("true"),
      KOTLIN_PLAYGROUND_ENABLED: bindings.text("true"),
      RUST_PLAYGROUND_ENABLED: bindings.text("true"),
      ZIG_PLAYGROUND_ENABLED: bindings.text("true"),

      ASSETS: bindings.assets(),
      DB: bindings.d1({ name: "next-editor-tube", id: databaseId }),
      BUCKET: bindings.r2({ name: bucketName }),
      // Reuse the deployed KV binding or provision it on first deployment.
      CACHE: bindings.kv({}),
      COLLABORATION_ROOMS: bindings.durableObject({
        worker: workerName,
        exportName: "CollaborationRoomDurableObject",
      }),
      COLLABORATION_VOICE_ROOMS: bindings.durableObject({
        worker: workerName,
        exportName: "CollaborationVoiceRoomDurableObject",
      }),

      // Per caller, charged only on a cache miss. Haskell shares a small
      // compiler pool. Zig's 5/minute upstream cap covers both Run and Format
      // for everyone sharing our egress, so also limit the whole Worker.
      GO_RUN_RATE_LIMITER: perMinute("7101", 10),
      GO_FORMAT_RATE_LIMITER: perMinute("7102", 20),
      RUST_RUN_RATE_LIMITER: perMinute("7103", 10),
      RUST_FORMAT_RATE_LIMITER: perMinute("7104", 20),
      KOTLIN_RUN_RATE_LIMITER: perMinute("7105", 10),
      HASKELL_RUN_RATE_LIMITER: perMinute("7106", 6),
      ZIG_UPSTREAM_RATE_LIMITER: perMinute("7107", 4),
      ZIG_UPSTREAM_TOTAL_RATE_LIMITER: perMinute("7114", 5),
      // Key checks also share a failed-auth budget (worker/athanlab/breaker.ts).
      ATHANLAB_KEY_RATE_LIMITER: perMinute("7108", 5),
      ATHANLAB_API_RATE_LIMITER: perMinute("7109", 30),
      PROXY_RATE_LIMITER: perMinute("7110", 120),
      // Signed-in writes to shared D1 and R2 storage, counted per user.
      CONTENT_CREATE_RATE_LIMITER: perMinute("7111", 20),
      MEDIA_UPLOAD_RATE_LIMITER: perMinute("7112", 60),
      SLIDE_IMAGE_RATE_LIMITER: perMinute("7113", 30),
    },
    // Both existing namespaces were created with new_sqlite_classes. Voice
    // stores its ephemeral roster in hibernating WebSocket attachments.
    exports: {
      CollaborationRoomDurableObject: exports.durableObject({ storage: "sqlite" }),
      CollaborationVoiceRoomDurableObject: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
