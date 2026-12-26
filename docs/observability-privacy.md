# Observability privacy contract

## Browser

The app does not send product events, session replays, or exception reports to an analytics
service. Lesson recording is a separate feature. It captures the author's lesson for playback.

In development and tests, [performanceMetrics.ts](../src/utils/performanceMetrics.ts) keeps
bounded samples of timings, sizes, and counts in memory. Metric names and dimensions describe
system behavior, such as the transport or operation outcome. Keep identifiers, filenames, URLs,
source text, and other user input out of these samples.

## Worker

The [request logger](../infra/worker/index.ts) records the method, path, response status, and
elapsed time for API and media requests in Workers Logs. Paths can contain resource IDs. The
logger omits query strings, headers, and request and response bodies. Cloudflare also provides
[Worker traces](../infra/cloudflare.config.ts).

Keep credentials, invitation tokens, cookies, and API keys out of logs. The same rule applies to
workspace files, agent conversations, runner output, slides, drawings, captions, and recordings.
