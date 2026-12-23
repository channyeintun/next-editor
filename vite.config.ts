import { defineConfig, lazyPlugins, loadEnv } from "vite-plus";
import tailwindcss from "@tailwindcss/vite";
import wasm from "vite-plugin-wasm";
import { fileURLToPath } from "node:url";

import { proxyPlugin } from "./tube/vite/proxyPlugin";
import { openrouterProxyPlugin } from "./tube/vite/openrouterProxyPlugin";
import { DEV_SERVER_FS_DENY } from "./tube/vite/devServerFsDeny";
import { rrwebRecorderBundlePlugin } from "./build/rrwebRecorderBundlePlugin";
import { webnodeBundlePlugin } from "./build/webnodeBundlePlugin";
import { excalidrawFontsPlugin } from "./build/excalidrawFontsPlugin";
import { pyodideAssetsPlugin } from "./build/pyodideAssetsPlugin";
import { posthogReleasePlugins } from "./build/posthogReleasePlugins";
import { landingPrerenderPlugin } from "./build/landingPrerenderPlugin";
import { precompressAssetsPlugin } from "./build/precompressAssetsPlugin";
import { lessonScriptsDevPlugin } from "./build/lessonScriptsDevPlugin";

const crossOriginHeaders = {
  "Cross-Origin-Embedder-Policy": "require-corp",
  "Cross-Origin-Opener-Policy": "same-origin",
};

const monacoTestMock = fileURLToPath(new URL("./src/test/monaco-editor.mock.ts", import.meta.url));

const MONACO_MODULE = /[\\/]node_modules[\\/](@monaco-editor|monaco-editor)[\\/]/;
// What Monaco itself loads on demand, through the dynamic import()s in each
// language's register.js, as paths under monaco-editor/esm/. The "editor"
// group below leaves these out, so each stays the lazy chunk Monaco intends
// instead of riding in the eager editor chunk (a group captures a matching
// module wherever it is imported, dynamic imports included). Every language
// still loads, on first use.
const MONACO_ON_DEMAND_PATHS = [
  // The grammars: languages/definitions/<lang>/<lang>.js. Each register.js
  // beside them stays eager.
  /^vs\/languages\/definitions\/[^/]+\/(?!register\.js$)[^/]+\.js$/,
  // The language-service modes, and the modules only they import.
  /^vs\/languages\/features\/[^/]+\/(?:\w+Mode|languageFeatures|workerManager|tokenization)\.js$/,
  /^vs\/languages\/features\/(?:common\/lspLanguageFeatures|typescript\/lib\/lib\.index)\.js$/,
  /^external\/(?:vscode-languageserver-types|jsonc-parser)\//,
];

function isMonacoOnDemandModule(id: string): boolean {
  const [, path] = id.replaceAll("\\", "/").split("/monaco-editor/esm/");
  return path !== undefined && MONACO_ON_DEMAND_PATHS.some((pattern) => pattern.test(path));
}

function quoteShellArgument(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

function stagedChecks(stagedFileNames: readonly string[]): string[] {
  const files = stagedFileNames.map(quoteShellArgument);
  const lintableFiles = stagedFileNames
    .filter((fileName) => /\.[cm]?[jt]sx?$/.test(fileName))
    .map(quoteShellArgument);

  return [
    // The formatter takes every staged file and skips what it does not format.
    // A commit of only such files (images, a notebook and its Python sources)
    // matches nothing, which is not an error.
    ...(files.length > 0
      ? [`vp fmt --threads=1 --no-error-on-unmatched-pattern ${files.join(" ")}`]
      : []),
    // Vite+ bundles its own oxlint (it no longer ships an `oxlint` binary), and
    // `vp lint` applies the `lint` block below — plugins, rules, denyWarnings.
    ...(lintableFiles.length > 0 ? [`vp lint --fix --threads=1 ${lintableFiles.join(" ")}`] : []),
  ];
}

// https://viteplus.dev/ alignment
export default ({ mode }: { mode: string }) => {
  // Merge non-VITE_ prefixed vars (e.g. POSTHOG_API_KEY) into process.env so
  // build-time plugins can read them. Vite only puts VITE_-prefixed vars in
  // import.meta.env; everything else needs this explicit merge.
  process.env = { ...process.env, ...loadEnv(mode, process.cwd(), "") };
  return defineConfig({
    // Staged checks run serially on the low-memory deployment host. The
    // embedded `vp check` linter otherwise starts one worker per CPU and can
    // exhaust the allocator before analysis begins.
    staged: stagedChecks,
    plugins: [
      rrwebRecorderBundlePlugin(),
      // The webnode runtime's worker scripts and, in dev, its preview hosts
      // (`*.localhost`); see src/runtime/node/engine.ts.
      webnodeBundlePlugin(),
      // Excalidraw's fonts on the app's own origin, instead of esm.sh at runtime.
      excalidrawFontsPlugin(),
      // The Python interpreter (Pyodide) on the app's own origin as well,
      // instead of jsDelivr at runtime; see src/runtime/pythonPlayground.
      pyodideAssetsPlugin(),
      // Dev-server equivalent of infra/worker/routes/proxy.ts: lets
      // `bun run dev` resolve the same /api/proxy route the Worker
      // serves in production.
      proxyPlugin(),
      // Dev-server equivalent of infra/worker/routes/studioScripts.ts: the
      // studio reads the lesson scripts straight from the folder under
      // `vp dev` and `vp preview`, ahead of the /api/studio proxy below.
      lessonScriptsDevPlugin(),
      // Dev-server equivalent of infra/worker/routes/openrouter.ts: lets
      // `bun run dev` resolve the same /api/openrouter/responses route the
      // Worker serves in production (see src/shared/openrouterProxy.ts).
      openrouterProxyPlugin(),
      wasm(),
      // Source-map upload. Chunks carry a constant release so their names
      // survive deploys; index.html carries the deploy's own release.
      ...posthogReleasePlugins({
        personalApiKey: process.env.POSTHOG_API_KEY!,
        projectId: process.env.POSTHOG_PROJECT_ID,
        host: process.env.POSTHOG_HOST,
        sourcemaps: { deleteAfterUpload: true },
      }),
      // Brotli-11 copies of dist/assets, served by the Worker (staticAssets.ts).
      precompressAssetsPlugin(),
      tailwindcss(),
      // Writes dist/landing.html, the landing page the Worker serves at `/`
      // (infra/worker/ssr/landing.tsx rendered once per build).
      landingPrerenderPlugin(),
      lazyPlugins(async () => {
        const { default: react, reactCompilerPreset } = await import("@vitejs/plugin-react");
        const { default: babel } = await import("@rolldown/plugin-babel");
        return [
          ...react(),
          // React Compiler (babel-plugin-react-compiler) runs through Rolldown's
          // Babel pass; default target is React 19, so no runtime shim is needed.
          // The plugin's default exclude already skips node_modules.
          //
          // @babel/core is pinned to 7.x in devDependencies on purpose. Under
          // Babel 8, @babel/types dropped AssignmentPattern from its LVal alias,
          // and the compiler's `isLVal()` guard in lowerAssignment then bails on
          // EVERY component with a defaulted destructured prop
          // (`({ x = true }) => …`) — silently, with no build error. That was 28
          // functions across 15 files here, all of them running unmemoized while
          // the codebase (and the disabled exhaustive-deps rule below) assumed
          // otherwise. Verify after any Babel bump: compiled output must contain
          // `const $ = _c(`. Vitest runs this plugin too, but a function it skips
          // still renders, so no render test notices; src/reactCompilerCoverage.test.ts
          // fails on every component or hook it would skip.
          babel({ presets: [reactCompilerPreset()] }),
        ];
      }),
    ],
    resolve: {
      // tube/ installs its own dependencies (it is not a root workspace), so a
      // package it depends on resolves React from tube/node_modules while the
      // app's react-dom resolves the root copy — two React instances, whose
      // shared internals are then null ("Cannot read properties of null
      // (reading 'useEffect')"). Its source is compiled by this config, so it
      // has to share this config's React.
      //
      // @tanstack/react-query is on the list for the same reason, one level up:
      // a second copy means a second QueryClientContext, so tube's useQuery
      // never sees the provider App.tsx renders from the root copy ("No
      // QueryClient set, use QueryClientProvider to set one" on /learn). Dev
      // hides this — the dep optimizer keys pre-bundles by bare specifier, so
      // both importers land on one chunk — but the build resolves per importer
      // and shipped two react-query copies. query-core carries QueryClient
      // itself, so it has to travel with react-query.
      //
      // The rest of tube's peer dependencies follow: a stale tube/node_modules
      // otherwise hands tube its own, older lucide-react and react-virtual while
      // the app gets the root versions.
      dedupe: [
        "react",
        "react-dom",
        "@tanstack/react-query",
        "@tanstack/query-core",
        "@tanstack/react-virtual",
        "lucide-react",
      ],
      alias: {
        // Compile the tube workspace package from source so it goes through the
        // app's JSX/Tailwind/React-Compiler pipeline (not pre-bundled from
        // node_modules). Mounted at the /learn route.
        "@next-editor/tube": fileURLToPath(new URL("./tube/src/index.tsx", import.meta.url)),
        // Same idea for the infra client package (AuthMenu, UploadLessonModal, etc).
        "@next-editor/infra": fileURLToPath(new URL("./infra/client/index.ts", import.meta.url)),
        // Lets the tube package import the app's Editor for the /learn detail view.
        "@app": fileURLToPath(new URL("./src", import.meta.url)),
        // y-monaco (0.1.6, still the latest) imports Monaco's pre-0.56 deep path.
        // monaco-editor 0.56+ maps its `exports` onto esm/vs/, so that specifier
        // would resolve to esm/vs/esm/vs/…; send it to the same module the app
        // reaches through `monaco-editor/editor`, keeping a single Monaco instance.
        "monaco-editor/esm/vs/editor/editor.api.js": "monaco-editor/editor/editor.api.js",
      },
    },
    worker: {
      // ES-module workers tolerate the top-level await that vite-plugin-wasm emits
      // in the generated wasm module (the recording worker is already type:module).
      format: "es",
      plugins: () => [wasm()],
    },
    test: {
      globals: true,
      // jsdom is held at 27.4, the last release whose internals match the Blob
      // conversion behind this environment's URL.createObjectURL and Blob/FormData
      // request bodies in the bundled Vitest 5.0.1: jsdom 28 renamed the byte
      // store, so Blobs silently arrive as the text "undefined"
      // (https://github.com/vitest-dev/vitest/issues/11294), and 30.1 moved it
      // behind a private field, so they throw
      // (https://github.com/vitest-dev/vitest/issues/11336). Lift the hold once a
      // Vite+ release bundles both fixes.
      environment: "jsdom",
      setupFiles: ["./vitest.setup.ts"],
      include: [
        "src/**/*.{test,spec}.{ts,tsx}",
        "tube/src/**/*.{test,spec}.{ts,tsx}",
        // The dev-server plugins and their rules (Node-side; each test file
        // opts into the node environment).
        "tube/vite/**/*.{test,spec}.ts",
        // The build's own steps (Node-side, the node environment as well).
        "build/**/*.{test,spec}.ts",
        // The studio driver's pure parts (argument parsing, the published-id
        // check, the SQL for a local session); Node-side as well.
        "scripts/studio-driver/**/*.{test,spec}.ts",
        // The hand-run check of real recordings: its table, hash and cleanup.
        "scripts/recordings-check/**/*.{test,spec}.ts",
        // LoRA dataset preparation and WAV header validation for VoxCPM2.
        "scripts/prepare-voxcpm2-lora-dataset.test.ts",
        // infra/worker/** deliberately excluded: it runs in the Workers runtime,
        // not a browser — that side is tested against real wrangler dev + local
        // D1/R2 (see docs/progress.md), not jsdom.
        "infra/client/**/*.{test,spec}.{ts,tsx}",
        // infra/db/** is plain SQL-building logic against the D1 interface, so it
        // runs here rather than in the Workers-runtime suite.
        "infra/db/**/*.{test,spec}.{ts,tsx}",
        // infra/lessons/** holds the lesson rules the client and the Worker share,
        // plain logic with no runtime of its own.
        "infra/lessons/**/*.{test,spec}.{ts,tsx}",
      ],
      alias: {
        // y-monaco imports Monaco's deep editor API entrypoint. Keep it inline
        // so Vitest resolves that import through this mock instead of asking
        // Node to load Monaco's CSS-bearing ESM graph directly.
        "monaco-editor/esm/vs/editor/editor.api.js": monacoTestMock,
        // The first-party grammars import Monaco's editor entry point. It has to
        // precede the bare package alias, which would otherwise prefix-match it.
        "monaco-editor/editor": monacoTestMock,
        // The fuzzy matcher src/monaco/fuzzyMatch.ts wraps is plain functions
        // with no CSS, so tests rank with the real one. Also ahead of the bare alias.
        "monaco-editor/base/common/filters": fileURLToPath(
          new URL("./node_modules/monaco-editor/esm/vs/base/common/filters.js", import.meta.url),
        ),
        "monaco-editor": monacoTestMock,
      },
      server: {
        deps: {
          // y-monaco imports Monaco's deep editor API entrypoint (see the alias
          // above). tube's React-importing peers are inlined so their `react`
          // import goes through this config's resolver — externalized, Node
          // resolves it to tube/node_modules/react and `resolve.dedupe` never
          // sees it (lucide-react's icons then call hooks on a second React).
          inline: ["y-monaco", "@tanstack/react-query", "@tanstack/react-virtual", "lucide-react"],
        },
      },
    },
    fmt: {
      ignorePatterns: ["dist/**", "public/**", "src/studio/tts/pocket/vendor/**"],
    },
    lint: {
      jsPlugins: ["oxlint-tailwindcss"],
      plugins: ["eslint", "typescript", "unicorn", "oxc", "react", "vitest"],
      settings: {
        tailwindcss: {
          entryPoint: "src/index.css",
          rootFontSize: 16,
        },
      },
      rules: {
        // The React Compiler (babel-plugin-react-compiler) is the memoization
        // authority now, so manual useMemo/useCallback were removed across the
        // app. oxlint's exhaustive-deps isn't compiler-aware and false-positives
        // with "changes every render" on values the compiler already memoizes.
        // rules-of-hooks stays on. See [[react-compiler-babel-preset]].
        "react-hooks/exhaustive-deps": "off",
        // oxlint 1.78+ ports the React Compiler's own diagnostics (rules of React:
        // mutated props and globals, refs read during render, setState in effects,
        // impure render calls). They flag components the compiler already skips —
        // pre-existing bailouts, not regressions — so they stay off until those
        // are refactored, rather than failing denyWarnings all at once.
        "react/globals": "off",
        "react/immutability": "off",
        "react/purity": "off",
        "react/refs": "off",
        "react/set-state-in-effect": "off",
        "tailwindcss/enforce-canonical": "warn",
        "tailwindcss/enforce-shorthand": "warn",
        "tailwindcss/no-unnecessary-arbitrary-value": "warn",
      },
      // The studio's vendored sentencepiece build (third-party, generated) is
      // excluded — it is not first-party code and never will lint clean.
      ignorePatterns: ["dist/**", "public/**", "src/studio/tts/pocket/vendor/**"],
      options: {
        denyWarnings: true,
      },
    },
    build: {
      // Match tsconfig `target: ES2022` so first-party code is never down-leveled
      // to ES5 (avoids Lighthouse "Legacy JavaScript" transpilation overhead).
      target: "es2022",
      // Target browsers support <link rel="modulepreload"> natively; skip the polyfill.
      modulePreload: { polyfill: false },
      minify: "oxc",
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                // Vite's __vitePreload helper (the virtual \0vite/preload-helper)
                // is imported by every chunk with a dynamic import(), the entry
                // included. onnxruntime-web has one too, and groups capture
                // their modules' dependencies, so without a group of its own
                // the helper joined "ort" and made every page modulepreload and
                // evaluate ORT. Not "vendor" either: the ort chunk runs as a
                // pthread worker script and would then import react-dom.
                name: "preload-helper",
                test: /vite[\\/]preload-helper/,
                priority: 1,
              },
              {
                // onnxruntime-web must live alone: its threaded WASM runtime
                // spawns pthread workers from `import.meta.url`, so the chunk
                // it sits in is executed as a worker script — any co-bundled
                // app code touching `window` at module top level would crash
                // every worker (the studio's pocket-tts synthesis hangs).
                name: "ort",
                test: /[\\/]node_modules[\\/]onnxruntime-web[\\/]/,
              },
              {
                name: "vendor",
                test: /[\\/]node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
              },
              {
                name: "editor",
                test: (id) => MONACO_MODULE.test(id) && !isMonacoOnDemandModule(id),
              },
              {
                name: "terminal",
                test: /[\\/]node_modules[\\/]@xterm[\\/]/,
              },
              {
                name: "xstate",
                test: /[\\/]node_modules[\\/](xstate|@xstate\/react)[\\/]/,
              },
              {
                name: "utils",
                test: /[\\/]node_modules[\\/]@msgpack[\\/]/,
              },
              {
                // First-party modules the entry loads that lazy routes import
                // too: the routes' loading skeletons and their parts, route
                // recovery, analytics. Rolldown gives each distinct set of
                // importers its own chunk, so every first page load fetched
                // these as a scatter of tiny files (21 in the entry closure),
                // and each route split added more. `$initial` holds the group
                // to modules the entry loads anyway, so no route downloads a
                // byte more; modules only the entry imports stay in it.
                name: "app-shell",
                test: /[\\/](?:src|tube[\\/]src|infra[\\/]client)[\\/]/,
                tags: ["$initial"],
                minShareCount: 2,
              },
              {
                // Each icon shared by a different set of routes was its own
                // sub-1 KB chunk. Grouped by the set of entries that use them,
                // a route loads its icons in a few requests. Subgroups under
                // 6 KB merge into their nearest neighbour, which can hand a
                // route a few icons it never draws (about 2 KB br on /learn).
                name: "icons",
                test: /[\\/]node_modules[\\/]lucide-react[\\/]/,
                entriesAware: true,
                entriesAwareMergeThreshold: 6144,
              },
            ],
          },
        },
      },
      chunkSizeWarningLimit: 4096,
      reportCompressedSize: false,
      sourcemap: true,
    },
    server: {
      headers: crossOriginHeaders,
      // Vite's default lets any `*.localhost` page read the dev server. Those
      // hosts run lesson code under the webnode runtime (webnodeBundlePlugin),
      // so only the dev server's own origin may.
      cors: { origin: /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/ },
      hmr: {
        overlay: true, // Show errors in overlay
      },
      fs: {
        // Vite's defaults plus the Worker's secrets and local Miniflare state.
        // This array replaces Vite's own list rather than adding to it, so the
        // defaults are restated there (tube/vite/devServerFsDeny.ts).
        deny: DEV_SERVER_FS_DENY,
      },
      // Every route the Worker mounts in infra/worker/index.ts (`bun run
      // dev:worker`, see infra/wrangler.toml), so `bun run dev:all` behaves
      // like production. Add a line here whenever the Worker gains a mount: a
      // GET this table misses falls through to Vite's SPA fallback and comes
      // back as index.html with a 200, which the app then fails to parse. The
      // table is explicit, not a blanket "/api", so it reads as that list.
      proxy: {
        "/api/health": "http://localhost:8787",
        "/api/lessons": "http://localhost:8787",
        "/api/gallery": "http://localhost:8787",
        // Public catalog reads: playlists, author profiles and search.
        "/api/playlists": "http://localhost:8787",
        "/api/authors": "http://localhost:8787",
        "/api/search": "http://localhost:8787",
        "/api/auth": "http://localhost:8787",
        "/api/uploads": "http://localhost:8787",
        // Authenticated Studio capabilities and the D1-gated Modal TTS proxy.
        "/api/studio": "http://localhost:8787",
        // Authenticated collaboration HTTP and WebSocket routes.
        "/api/collaboration": "http://localhost:8787",
        // Slide-image R2 ingestion (Worker-only — R2 lives behind wrangler).
        // Without `dev:worker` running this proxy 500s and the import falls
        // back to /api/proxy hrefs client-side (src/googleSlides/storeImageHrefs.ts).
        "/api/slide-images": "http://localhost:8787",
        // Language playground compile/run proxies for the pure-language
        // lessons (auth + kill switch live in the Worker). Each requires
        // `dev:worker` plus its own <LANG>_PLAYGROUND_ENABLED flag (e.g. in
        // infra/.dev.vars) to actually execute; without an entry here the
        // browser's POST hits vite's SPA fallback, which only serves GET, and
        // the Run button reports a bogus "service unavailable".
        "/api/go-playground": "http://localhost:8787",
        "/api/kotlin-playground": "http://localhost:8787",
        "/api/rust-playground": "http://localhost:8787",
        "/api/zig-playground": "http://localhost:8787",
        "/api/haskell-playground": "http://localhost:8787",
        "/media": "http://localhost:8787",
        // /api/proxy and /api/openrouter are deliberately NOT proxied here: the
        // Worker implements them too (infra/worker/routes/proxy.ts, used for
        // Slides images and avatars, and routes/openrouter.ts), but the plugins
        // above answer them inside the vite dev server, so plain `bun run dev`
        // (no `dev:worker`) keeps working unchanged for both. They add their
        // middleware in configureServer, which Vite runs before this proxy,
        // so they would win over a blanket "/api" entry as well.
      },
    },
    preview: {
      headers: crossOriginHeaders,
    },
  });
};
