# Deploying Tube to Cloudflare

A practical runbook for deploying/redeploying the Cloudflare Worker that
serves the whole app (SPA + `/api/*` + `/media/*`) — see
[cloudflare-architecture.md](./cloudflare-architecture.md) for the _why_. This
doc is the "how do I ship a change / set this up from scratch" reference.

## Prerequisites

- Use Node.js 22.19+ and Bun. Run `bun install --frozen-lockfile` at the repo
  root. The `infra` workspace declares `cf` and its Wrangler bundler. Keep the
  hoisted install so both are available to scripts throughout the repo.
- Run all commands below from the repo root. Sign in with `bunx cf auth login`
  and check the account with `bunx cf auth whoami`. A Wrangler login does
  not carry over. CI can set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
- A CI API token must include the permissions already needed by this deployment
  plus account-level **Workers KV Storage: Edit** so the first deploy can
  provision and attach the `CACHE` namespace. Cloudflare's **Edit Cloudflare
  Workers** token template includes Workers KV write access; verify custom
  least-privilege tokens explicitly.

## Local development

```sh
bun run d1:migrate:local
bun run build          # optional for API-only work, required to serve the SPA
bun run dev:worker     # http://localhost:8787
```

The dev script creates `dist/` if missing, forwards the real Host header and pins Miniflare
to `infra/.wrangler/state` so existing databases and media remain available.
Use `--local --persist-to infra/.wrangler/state` on direct D1 or R2 commands
from the repo root. **Without `--local`, cf resource commands target the
account.** The Studio and webnode scripts still require an explicit
`--local` or `--remote`. Local secrets stay in `infra/.dev.vars`.

## Regular deploy (the common case)

```sh
bun run deploy --dry-run  # builds and validates without credentials or uploads
bun run d1:migrate:remote # only if there are pending production migrations
bun run deploy
```

`bun run deploy` builds the SPA first, then runs `cf deploy` in `infra/`.
[cloudflare.config.ts](../infra/cloudflare.config.ts) defines the Worker,
routes and bindings. [wrangler.config.ts](../infra/wrangler.config.ts)
configures bundling, source maps and the `../dist` assets directory.
`bun run build:worker` packages an existing SPA build in `infra/.cloudflare/`.
See [Cloudflare's project guide](https://developers.cloudflare.com/cf/projects/).

Lesson scripts are not in the build: `/studio` reads them from R2
(`studio-scripts/`, served by `/api/studio/scripts`), and they are put there by
`bun scripts/lesson-scripts.ts publish --remote` (a person runs it, or an agent
on that person's word; it uses their cf login and publishes the committed
lessons at `HEAD`, which must be on `origin/main`). Two cases need it around a
deploy:

- **The first deploy of an environment** (a new bucket): publish _before_ the
  build. Without it `/api/studio/scripts/index` is a 404 and `/studio` has no
  lessons.
- **A deploy that changes the script schema or the Director**
  (`src/studio/script/`, `src/studio/inPageDirector.ts`): deploy first, then
  publish the lessons that need the change. The publish warns when that code
  changed since the commit the live index was built from.

A new or changed lesson on its own needs no deploy: publishing it is enough.

**Smoke test after every deploy** (replace the domain if not yet cut over,
use the `*.workers.dev` URL instead, with `PUBLIC_URL` set to that URL: the
app is served on the `PUBLIC_URL` host only, `worker/localDevHost.ts`):

```sh
curl -s https://<your-domain>/api/health                      # {"status":"ok"}
curl -sI https://<your-domain>/api/health | grep -i cross-origin  # COEP/COOP present
curl -s https://<your-domain>/lessons/page-0.json              # seed catalog
curl -s https://<your-domain>/api/lessons                      # D1-backed gallery
```

If COEP/COOP headers are missing on a _static asset_ specifically (not an
`/api/*` route), check `worker.assets.runWorkerFirst` is still `true` in
`infra/cloudflare.config.ts` — without it, exact-match static files
bypass the Worker (and its header middleware) entirely.

Hashed `/assets/*` files go to browsers that accept Brotli as the build's
quality-11 copies (`<file>.br`, written by `bun run build`; see
`infra/worker/staticAssets.ts`). With a chunk name from the page's HTML,
`curl -sI -H 'Accept-Encoding: gzip, deflate, br, zstd' https://<your-domain>/assets/<chunk>.js`
should show `content-encoding: br` and
`cache-control: public, max-age=31536000, immutable, no-transform`. `zstd` or
`gzip` there means the edge compressed the file itself; a missing chunk answers
`404` with `cache-control: no-store`.

## One-time setup (fresh Cloudflare account / disaster recovery)

### 1. Create the D1 database

```sh
bunx cf d1 create --name next-editor-tube
```

Copy the database UUID into `databaseId` in `infra/cloudflare.config.ts`.
Both the Worker and the migration scripts read this value.

### 2. Create the R2 bucket

```sh
bunx cf r2 buckets create --name next-editor-tube-media
```

The name must match `bucketName` in the same config.

### 3. Apply the D1 schema to the real (remote) database

```sh
bun run d1:migrate:remote
DB_ID=$(bun -e 'import { databaseId } from "./infra/cloudflare.config.ts"; console.log(databaseId)')
bunx cf d1 query "$DB_ID" --sql "SELECT name FROM sqlite_master WHERE type='table';"
# expect users, sessions, lessons, playlists, playlist_lessons,
# collaboration_rooms, collaboration_members and D1's internal tables
```

The migration scripts pass `--dir infra/db/migrations` explicitly. The CLI
uses the same `d1_migrations` table and filenames as Wrangler.

### 4. Prepare production secrets

Prepare a private file outside the repo in JSON or dotenv format for the first
deploy. Pass its absolute path with `--secrets-file`. Keep values out of shell
arguments, source control, build logs and `VITE_*` variables. Remove temporary
copies after use. Never use the local `.dev.vars` file for a production deploy.

- Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `SESSION_SECRET`
  (generate the latter with `openssl rand -hex 32`).
- For AthanLab, generate `ATHANLAB_KEY_ENCRYPTION_SECRET` with
  `openssl rand -base64 32`.
- See [the binding list](../infra/.dev.vars.example) for QStash, Realtime
  and Modal. Include only configured integrations.

Use a **different** `SESSION_SECRET` than local dev's `infra/.dev.vars` —
it's what signs the OAuth handshake cookie, no reason to share it across
environments.

`ATHANLAB_KEY_ENCRYPTION_SECRET` encrypts the AthanLab API keys users connect
in Studio (AES-256-GCM, stored in D1). Without it, AthanLab narration stays off.
Keep it stable: rotating it leaves every stored key unreadable, so each user
has to connect their key again.

### 5. Prepare the Workers KV cache

The playground Run/Format routes cache their results in the `CACHE` Workers KV
binding (see
[cloudflare-architecture.md](./cloudflare-architecture.md#caching--cloudflare-workers-kv));
the public lesson and playlist endpoints read D1 directly. No cache
credentials, `.dev.vars` entries, or data migration are required. The cache
starts empty.

The config declares `CACHE: bindings.kv({})`. The dev server persists a local
namespace. [Production deployments](https://developers.cloudflare.com/cf/projects/#deploy)
can provision missing resources without writing IDs into the config. To pin
an existing namespace, set `CACHE: bindings.kv({ id: "<namespace-id>" })`.
To create one manually, use `bunx cf kv namespaces create --title next-editor-tube-cache`.

See Cloudflare's
[API token permission reference](https://developers.cloudflare.com/fundamentals/api/reference/permissions/)
for the **Workers KV Storage: Edit** scope.

### 6. First deploy (no custom domain yet)

For a new account without the zone, remove `worker.domains` and the wildcard
fetch trigger temporarily. Set `workersDev: true` on the Worker and point
`PUBLIC_URL` at its `https://<worker-name>.<your-subdomain>.workers.dev` URL.
Publish the lesson scripts before the first build. Set `SECRETS_FILE` to the
absolute path prepared in step 4.

```sh
bun scripts/lesson-scripts.ts publish --remote
bun run deploy --secrets-file "$SECRETS_FILE"
bunx cf kv namespaces list
```

Smoke test the workers.dev URL before changing DNS.

Also confirm **Workers & Pages → next-editor-tube → Settings → Bindings** shows
`CACHE` as a KV namespace, then run the same playground program twice. The
first Run is a cold miss; cache failures are fail-open and still return the
upstream's result.

After smoke-testing, remove the obsolete Redis-cache Worker secrets if they
exist:

```sh
bunx cf workers secrets delete --worker next-editor-tube UPSTASH_REDIS_REST_URL
bunx cf workers secrets delete --worker next-editor-tube UPSTASH_REDIS_REST_TOKEN
bunx cf workers secrets delete --worker next-editor-tube COLLAB_REDIS_REST_URL
bunx cf workers secrets delete --worker next-editor-tube COLLAB_REDIS_REST_TOKEN
```

### Required for live collaboration

Live collaboration is fail-closed and does not reuse the `CACHE` KV binding. Apply every D1
migration, retain the `CollaborationRoomDurableObject` SQLite export, and confirm the
`COLLABORATION_ROOMS` binding is present. Every room uses binary WebSocket protocol v2 and its
Durable Object's SQLite document log.

Production should also configure `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, and
`QSTASH_NEXT_SIGNING_KEY` for delayed closed-room cleanup. See
[Collaboration Deployment and Operations](./deployment-operations-collaboration.md) for the full
smoke and release gate.

## Custom domain cutover

This is the part with real gotchas — read this section before running
anything.

### Step 1 — Add the domain to Cloudflare and point nameservers at it

Cloudflare has to be the domain's DNS host for a Custom Domain to work, even
if you only intend to route one subdomain to the Worker:

1. dash.cloudflare.com → **Add a domain** → enter the domain → **Free** plan
2. Let Cloudflare scan/import the existing DNS records (so nothing currently
   working breaks when nameservers switch)
3. Cloudflare gives you two nameservers (`xxx.ns.cloudflare.com`,
   `yyy.ns.cloudflare.com`) — set those at wherever the domain is
   **registered** (may or may not be the same place it's currently hosted)
4. Wait for Cloudflare to show the zone as Active. Public resolvers (Google
   `8.8.8.8`, Cloudflare `1.1.1.1`) usually pick this up within minutes; your
   _own_ device/ISP resolver can lag much longer (see Troubleshooting).

### Step 2 — Update `infra/cloudflare.config.ts`

Set `domain` to the bare hostname, restore `worker.domains` and the wildcard
fetch trigger, and remove any temporary `workersDev` override. `PUBLIC_URL`
uses that domain as the OAuth origin. The wildcard route requires a proxied
wildcard DNS record for the webnode hosts. Match `VITE_WEBNODE_PREVIEW_HOST`
to `WEBNODE_PREVIEW_HOST` before building the SPA.

### Step 3 — Register the production OAuth redirect URI

In Google Cloud Console (the same OAuth client used for local dev), add
under **Authorized redirect URIs**:

```
https://<your-domain>/api/auth/google/callback
```

The exact full path, not just the origin — Google matches this byte-for-byte.

### Step 4 — Deploy

```sh
bun run deploy
```

**If this fails with a 409 Conflict** on
`.../workers/scripts/<name>/domains/records`: Cloudflare imported an
existing DNS record at your domain's bare hostname when the zone was added
(e.g. old A records pointing at a previous host), and refuses to silently
overwrite a record at a name the Custom Domain needs to claim.

Fix: in the Cloudflare dashboard → **DNS → Records**, delete _only_ the
record(s) for the bare domain itself (not `www`, not wildcard, not `CAA`,
not any `_domainconnect`-style artifacts — those are unrelated). Then
re-run `bun run deploy`.

### Step 5 — Verify for real

DNS propagation to _your own_ resolver can lag well behind public resolvers
even after the zone is active. To verify the deploy itself is correct
without waiting on that:

```sh
FRESH_IP=$(dig @1.1.1.1 <your-domain> +short | head -1)
curl -s --resolve <your-domain>:443:$FRESH_IP https://<your-domain>/api/health
curl -sI --resolve <your-domain>:443:$FRESH_IP https://<your-domain>/api/health | grep -i cross-origin
curl -sI --resolve <your-domain>:443:$FRESH_IP "https://<your-domain>/api/auth/google/login" | grep -i location
# confirm the redirect_uri in that Location header matches Google Cloud Console exactly
```

If that all checks out, the deploy is correct — any remaining "site looks
wrong" report from a real device is DNS propagation, not the deploy (see
Troubleshooting).

## Rollback

Find a known-good version that is compatible with the current D1 schema,
secrets and Durable Object namespaces. Replace `VERSION_UUID` below. Review
the dry run before repeating the deployment command without `--dry-run`.

```sh
bunx cf workers versions list --worker next-editor-tube
bunx cf workers deployments create --worker next-editor-tube --strategy percentage \
  --versions '[{"version_id":"VERSION_UUID","percentage":100}]' --dry-run
```

This changes the Worker version serving traffic. D1 data and DNS stay in
place. For a domain cutover rollback, disable the Custom Domain and restore
the previous host's DNS records.

## Troubleshooting

- **"Cannot find module 'hono'" (or `hono/cookie`) during `cf dev`/`cf deploy`**:
  esbuild's Yarn PnP detection can walk up past the repo root and false-positive
  on an unrelated `.pnp.cjs` elsewhere on the machine (a parent directory or
  `~`). Move that stray manifest out of the way. Don't reach for Cloudflare's
  documented alias workaround (`hono: "hono"`): self-aliases resolve
  through Node's `require.resolve`, so every aliased package is bundled from its
  CJS/node build instead of its workerd/browser ESM, which made the Worker about
  1.6 MB larger with those aliases.
- **A worker-side file typechecks under the root `tsc -b tsconfig.json` but fails
  under `infra/worker/tsconfig.json`**: the root config's `@app/*` alias is a
  Vite-only alias — Wrangler's bundler doesn't read `vite.config.ts` at all, so
  worker code needs relative imports like every other file under `infra/worker/`.
- **"It works when you curl it but my browser/phone still shows the old site"**:
  DNS propagation lag on that specific device/network, not a real problem —
  confirm by checking `https://www.whatsmydns.net/#A/<your-domain>` (shows
  resolution from many global resolvers at once) or by querying `8.8.8.8`/`1.1.1.1`
  directly with `dig`. Public resolvers usually catch up in minutes; a specific
  ISP/router/device cache can take much longer. Flushing the local machine's DNS
  cache only fixes that one machine, not the underlying propagation.
- **Custom Domain deploy 409s** — see "Custom domain cutover" Step 4 above.
