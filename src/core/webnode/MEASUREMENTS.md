# webnode: measured baseline, 2026-11-19

What webnode measured on the lessons and starters on one day, to compare
later runs against. The rule in the README's "Scope" says a change to webnode
needs a measured gain and may not make these numbers worse: this file is what
"these numbers" were.

Every figure here comes from a recorded run of
`scripts/webnode-scenarios/measure.ts` (its header says exactly what a run
does) or `scripts/webnode-scenarios/editor-check.ts`. The tables were
generated from the recorded runs, not typed.

## How to read the numbers

- **A run** is one headless Chrome of its own (Chrome 157.0.8103.79 through
  playwright-core, `channel: "chrome"`), with a fresh profile unless the table
  says the profile was kept. The webnode scripts are built minified, as a
  deployment ships them. Both engines install from the npm registry.
- **Install s**: the lesson's init command (`pnpm install`), to its exit.
- **Preview s**: from the start of the run command (`pnpm dev`) until the
  preview shows the lesson's page; for a testing lesson, with its first test
  result; for a program without a page, until it has printed its output.
- **Peak MB / End MB**: the sum of the physical footprint of Chrome's renderer
  processes (the figure its task manager shows), sampled four times a second.
  Peak is the highest sum of the run. End is the last one: about 12 s after
  the first preview, after the lesson's final files were written in.
- **Each figure is the median of three runs** unless it says otherwise.
- **The machine**: Apple M1, 8 GB, macOS 26.6.2, Bun 1.4.4, in everyday use
  with other apps open (4.1 of 5.1 GB of swap was in use during the memory
  work). A home uplink whose speed to the npm registry changed a lot over the
  day.
- **How far to trust a difference.** On the same code, End MB moved by about
  ±10 MB between passes on the lessons and ±30 MB on the React starter; Peak MB
  by up to ±40 MB. Install times follow the network: compare them only between
  runs made close together. To judge a change, measure before and after it on
  the same day rather than against this file alone.

## 1. webnode and WebContainer, first visit

WebContainer was removed from the app later the same day, so this section is
the last comparison and cannot be measured again: the script measures webnode
alone now. The bar for a later change is section 2.

Code: commit `a20900e6` (before the two memory changes of the same day, see
section 5). WebContainer is `@webcontainer/api` 1.6.4. For each target the two
engines ran in turn, three runs each, so both saw the same network. Each cell
is webnode / WebContainer.

| Setup (lessons)                              | Target                                           | Pass      | Install s   | Preview s  | Peak MB     | End MB      |
| -------------------------------------------- | ------------------------------------------------ | --------- | ----------- | ---------- | ----------- | ----------- |
| No dependencies (120)                        | `a11y-course-01-why`                             | 3/3 / 3/3 | – / –       | 0.1 / 4.7  | 128 / 784   | 128 / 784   |
| Vite 5 (49)                                  | `css-course-01-basics`                           | 3/3 / 3/3 | 5.5 / 19.9  | 0.9 / 2.6  | 568 / 1609  | 432 / 1344  |
| Vite 5, TypeScript 6 (31)                    | `typescript-course-07-functions`                 | 3/3 / 2/3 | 9.2 / 33.7  | 1.6 / 4.2  | 616 / 1662  | 507 / 1645  |
| Vite 7, Vitest 5 (26)                        | `testing-course-02-first-vitest-test`            | 3/3 / 3/3 | 7.2 / 24.3  | 1.4 / 3.8  | 570 / 1684  | 465 / 1397  |
| Vite 5, esbuild (20)                         | `ai-course-07-generative-loop`                   | 3/3 / 3/3 | 7.0 / 23.7  | 1.0 / 3.1  | 553 / 1596  | 454 / 1363  |
| Vite 5, dom-accessibility-api, tabbable (13) | `a11y-course-08-keyboard-focus`                  | 3/3 / 3/3 | 7.7 / 25.2  | 0.9 / 2.8  | 593 / 1584  | 468 / 1395  |
| Vite 5, React 19 (11)                        | `react-crash-course-03-state-events`             | 3/3 / 3/3 | 9.0 / 40.3  | 1.4 / 3.4  | 568 / 1531  | 512 / 1378  |
| Vitest, Testing Library DOM, happy-dom (2)   | `testing-course-19-dom-testing`                  | 3/3 / 3/3 | 16.0 / 41.0 | 1.6 / 5.1  | 600 / 1722  | 526 / 1438  |
| Vite 7, plugin-rsc (2)                       | `react-crash-course-12-server-components`        | 3/3 / 3/3 | 8.7 / 31.3  | 2.7 / 9.0  | 664 / 1545  | 636 / 1510  |
| Vite 5, axe-core (2)                         | `a11y-course-18-automated-testing`               | 3/3 / 3/3 | 7.9 / 29.8  | 0.9 / 2.7  | 625 / 1607  | 566 / 1469  |
| Vitest, ESLint 10 (1)                        | `testing-course-23-static-analysis`              | 3/3 / 3/3 | 12.1 / 34.5 | 1.4 / 4.0  | 584 / 1732  | 533 / 1401  |
| Vite 5, Tailwind 4 (1)                       | `css-course-43-tailwind`                         | 3/3 / 3/3 | 16.2 / 54.1 | 1.2 / 3.7  | 637 / 1604  | 504 / 1435  |
| Vitest, Testing Library React (1)            | `testing-course-20-component-testing`            | 3/3 / 3/3 | 15.0 / 47.4 | 1.8 / 5.1  | 705 / 1581  | 598 / 1429  |
| Vite 5, React, TypeScript (1)                | `typescript-course-33-react`                     | 3/3 / 3/3 | 13.3 / 44.3 | 2.0 / 4.5  | 677 / 1873  | 585 / 1789  |
| Vitest, coverage-istanbul (1)                | `testing-course-24-coverage`                     | 3/3 / 3/3 | 13.1 / 35.4 | 1.6 / 9.6  | 667 / 1864  | 558 / 1573  |
| Vitest, fast-check (1)                       | `testing-course-31-test-quality`                 | 3/3 / 3/3 | 8.4 / 26.2  | 1.4 / 4.2  | 586 / 1618  | 487 / 1342  |
| Vite 5, TypeScript, ms (1)                   | `typescript-course-25-modules-declaration-files` | 3/3 / 3/3 | 10.2 / 33.1 | 1.7 / 4.0  | 634 / 1690  | 516 / 1650  |
| Vite 5, TypeScript, zod (1)                  | `typescript-course-32-zod`                       | 3/3 / 3/3 | 10.4 / 36.4 | 1.9 / 4.4  | 664 / 1748  | 563 / 1727  |
| Starter: React (TanStack Start, Vite 8)      | `starter:react`                                  | 3/3 / 3/3 | 40.9 / 90.8 | 3.6 / 12.8 | 1341 / 2795 | 1341 / 2795 |
| Starter: Vue                                 | `starter:vue`                                    | 3/3 / 3/3 | 13.5 / 29.2 | 1.3 / 9.6  | 721 / 1867  | 641 / 1604  |
| Starter: Solid                               | `starter:solid`                                  | 3/3 / 3/3 | 16.1 / 34.6 | 1.5 / 10.2 | 770 / 1857  | 675 / 1633  |
| Starter: Svelte                              | `starter:svelte`                                 | 3/3 / 3/3 | 11.1 / 24.0 | 2.5 / 11.8 | 776 / 1816  | 776 / 1808  |
| Starter: HTML/CSS                            | `starter:htmlCss`                                | 3/3 / 3/3 | 9.8 / 20.2  | 0.9 / 8.6  | 590 / 1755  | 466 / 1529  |
| Starter: HTMX + Express                      | `starter:htmx`                                   | 3/3 / 3/3 | 1.5 / 19.6  | 0.7 / 2.4  | 253 / 1383  | 218 / 1112  |
| Starter: Alpine + Express                    | `starter:alpine`                                 | 3/3 / 3/3 | 1.4 / 20.7  | 0.4 / 2.2  | 254 / 1405  | 219 / 1149  |
| Starter: Express + TypeScript (tsx watch)    | `starter:expressTs`                              | 3/3 / 3/3 | 13.2 / 29.8 | 0.5 / 3.1  | 387 / 1766  | 307 / 1434  |
| Starter: JavaScript (node)                   | `starter:javascript`                             | 3/3 / 3/3 | 0.1 / 4.0   | 0.2 / 0.9  | 175 / 1102  | 175 / 1102  |
| Starter: TypeScript (tsx)                    | `starter:typescript`                             | 3/3 / 3/3 | 9.3 / 23.0  | 0.2 / 1.8  | 321 / 1538  | 321 / 1523  |
| Starter: Kite + Vite                         | `starter:kiteWeb`                                | 3/3 / 3/3 | 10.8 / 20.0 | 1.0 / 8.4  | 848 / 1816  | 608 / 1664  |

- Boot (not in the table): 71 ms on webnode, 5743 ms on WebContainer.
- webnode passed 87 of 87 runs. WebContainer passed 85 of 87 in the first
  pass; both failures were npm registry socket timeouts (one is the 2/3 above).
- `testing-course-02-first-vitest-test` and
  `react-crash-course-12-server-components` first ran during a registry stall
  that hit both engines (webnode installs of 287 s and 113 s, WebContainer one
  timeout and 175 s). The table has their re-run.
- After each lesson's final files were written in, the preview's text was the
  same on both engines, for every lesson.

## 2. webnode on the deployed code, first visit

Code: commit `2ac90ae7`, deployed that evening as runtime build `mwn9j7yp`
(with both changes of section 5). webnode alone, three runs, a fresh profile
each. **This is the table to compare memory against.**

| Target                                           | Pass | Install s | Preview s | Peak MB | End MB |
| ------------------------------------------------ | ---- | --------- | --------- | ------- | ------ |
| `a11y-course-01-why`                             | 3/3  | –         | 0.2       | 119     | 119    |
| `css-course-01-basics`                           | 3/3  | 5.7       | 0.9       | 580     | 419    |
| `typescript-course-07-functions`                 | 3/3  | 9.0       | 1.7       | 627     | 493    |
| `testing-course-02-first-vitest-test`            | 3/3  | 6.7       | 1.4       | 552     | 462    |
| `ai-course-07-generative-loop`                   | 3/3  | 5.0       | 1.0       | 554     | 441    |
| `a11y-course-08-keyboard-focus`                  | 3/3  | 5.3       | 0.9       | 586     | 454    |
| `react-crash-course-03-state-events`             | 3/3  | 7.6       | 1.3       | 552     | 488    |
| `testing-course-19-dom-testing`                  | 3/3  | 13.8      | 2.3       | 575     | 500    |
| `react-crash-course-12-server-components`        | 3/3  | 21.6      | 2.9       | 642     | 639    |
| `a11y-course-18-automated-testing`               | 3/3  | 6.2       | 1.0       | 587     | 544    |
| `testing-course-23-static-analysis`              | 3/3  | 12.5      | 1.4       | 561     | 525    |
| `css-course-43-tailwind`                         | 3/3  | 13.9      | 1.1       | 604     | 480    |
| `testing-course-20-component-testing`            | 3/3  | 16.5      | 1.8       | 643     | 548    |
| `typescript-course-33-react`                     | 3/3  | 14.3      | 2.0       | 633     | 567    |
| `testing-course-24-coverage`                     | 3/3  | 19.1      | 1.6       | 620     | 539    |
| `testing-course-31-test-quality`                 | 3/3  | 8.9       | 1.4       | 559     | 471    |
| `typescript-course-25-modules-declaration-files` | 3/3  | 9.8       | 1.7       | 588     | 506    |
| `typescript-course-32-zod`                       | 3/3  | 17.9      | 2.0       | 634     | 552    |
| `starter:react`                                  | 3/3  | 51.6 \*   | 2.9       | 1266    | 1266   |
| `starter:vue`                                    | 3/3  | 34.5 \*   | 1.5       | 683     | 595    |
| `starter:solid`                                  | 3/3  | 64.5 \*   | 1.6       | 719     | 632    |
| `starter:svelte`                                 | 3/3  | 53.2 \*   | 2.5       | 739     | 735    |
| `starter:htmlCss`                                | 3/3  | 19.4 \*   | 1.0       | 555     | 445    |
| `starter:htmx`                                   | 3/3  | 33.0 \*   | 0.8       | 213     | 195    |
| `starter:alpine`                                 | 3/3  | 29.4 \*   | 0.4       | 232     | 200    |
| `starter:expressTs`                              | 3/3  | 78.6 \*   | 0.5       | 414     | 275    |
| `starter:javascript`                             | 3/3  | 0.1       | 0.2       | 157     | 157    |
| `starter:typescript`                             | 3/3  | 34.9 \*   | 0.2       | 306     | 306    |
| `starter:kiteWeb`                                | 3/3  | 34.9 \*   | 1.1       | 786     | 596    |

\* The registry was slow while the starters ran (right after, `curl` took
13.5 s for one 0.8 MB metadata file): these install times are the network's,
not a baseline. The installer did not change that day; for install times use
webnode's column in section 1.

Boot: 74 ms.

## 3. Every lesson that installs something, once

Code: commit `a20900e6`. All 164 lessons with dependencies, one run each on
webnode (`measure.ts lessons`), each also with its final files written in.

- All 164 pass. (160 passed outright; the other four tripped two assumptions
  of the script, fixed in `22e770d4`, and pass on both engines since.)
- Install: median 6.5 s, longest 14.5 s.
- First preview: median 1.1 s, longest 2.8 s.
- Peak: median 587 MB, highest 669 MB. End: median 467 MB, highest 654 MB.

## 4. Later visits

The browser's profile kept between runs (`PROFILE=<dir>`): a first visit held
110 s so that the prepared forms of the large modules get made and kept, then
three later visits, which the table shows. Both columns install from the
browser's HTTP cache, which is why installs take a second or two.

| Target                                |          | Install s | Preview s | Peak MB | End MB |
| ------------------------------------- | -------- | --------- | --------- | ------- | ------ |
| `css-course-01-basics`                | before   | 0.6       | 0.9       | 527     | 416    |
|                                       | deployed | 0.7       | 0.7       | 364     | 311    |
| `testing-course-02-first-vitest-test` | before   | 1.0       | 1.4       | 532     | 456    |
|                                       | deployed | 1.1       | 1.3       | 451     | 393    |
| `starter:react`                       | before   | 2.3       | 3.0       | 1236    | 1236   |
|                                       | deployed | 2.3       | 2.6       | 1106    | 1106   |

"before" is the same day's code without the kept rewrites (commit `c4c33350`).

## 5. The two memory changes of that day

**The runtime's scripts in ASCII alone** (`9e1cc88b`). Chrome keeps a script
with one character outside ASCII at two bytes a character, and every process
is a worker with its own copy of the process script.

- An idle shell process: 14.9 → 12.0 MB. An idle `node` process: 15.2 → 12.4 MB
  (ten of each started, the runtime process's footprint divided).

**The rewrites of large modules kept between visits** (`2ac90ae7`): section 4
is its gain. What it costs a first visit:

- Where a run is measured (its end, 12 s after the preview) a first visit is
  unchanged: see the table below.
- A first visit that lasts past a minute has the entries made then, in a
  worker of their own. That lifts memory by 60 to 110 MB for a few seconds.
  Afterwards it settled 17 MB (`css-course-01-basics`: 366 → 383) and 63 MB
  (`starter:react`: 1086 → 1149) above where the visit had come down to, one
  run each, and stayed below the level the visit had at its start (417 and
  1243).

First visits, End / Peak MB:

| Target                                | Before both (`a20900e6`) | ASCII alone (`9e1cc88b`)                  | Deployed (`2ac90ae7`, section 2) |
| ------------------------------------- | ------------------------ | ----------------------------------------- | -------------------------------- |
| `css-course-01-basics`                | 429 / 580                | 419 / 559                                 | 419 / 580                        |
| `testing-course-02-first-vitest-test` | 466 / 572                | 439 / 545, and 451 / 566 in a second pass | 462 / 552                        |
| `starter:react`                       | 1264 / 1264              | 1242 / 1242                               | 1266 / 1266                      |

## 6. Where a dev server's memory goes

`css-course-01-basics` (plain Vite 5), before the two changes, by the
footprint of the runtime frame's renderer process; all renderers together are
about 95 MB more.

- After the install: 57 to 63 MB (the kernel, and `node_modules` in the shared
  filesystem).
- With `pnpm dev` up: about 225 MB more, unchanged over five idle minutes.
- Five processes: `sh -lc pnpm dev`, `pnpm dev`, `sh -c vite …`, Vite, and
  esbuild's service. Each idle process costs about 12 MB since the ASCII change.
- Vite's own heap: about 130 MB while it starts, 20 MB once idle. esbuild's
  service: about 40 MB beside its process.
- The heap a worker used is given back slowly or not at all: a process that
  made 150 MB of objects, dropped them and went idle still cost 150 MB a minute
  later, and after it was killed; a second process then cost 10 MB, using what
  the first had let go. So what a session keeps follows the highest heap it
  reached, which is what the kept rewrites of section 5 lower.

## 7. The deploy of that evening

Worker version `fc77d892`, runtime build `mwn9j7yp`, head `2ac90ae7`.

- `editor-check.ts` (the real editor, its default project, two visits in one
  profile) passed on a local Worker serving `dist/` before the deploy and on
  https://nexteditor.dev after it. On production: first preview after 42.1 s
  (install included), 6 entries (4.4 MB) kept a minute on, the second visit
  asked for 6 of 6.
- Conformance cases, minified build: 75 of 76 locally (the one is
  `npm-lost-reader.cjs`, which depends on which pnpm is first on this
  machine's PATH). Against the production hosts 69 of 76: the six others are
  process-heavy or timed, and pass 6 of 6 against the same built files on a
  local Worker in the same mode (the harness turns the browser's HTTP cache
  off there, so each process start downloads the process script again).

## 8. The Rust rewriter (the same day; deployed that night)

The entries of large modules made at once by a Rust rewriter
(process/loader/rewriter) instead of by sucrase a minute into a first visit.
It took every large module of the three targets (3 of Vite 5's, 7 of the
Vitest lesson's, 7 of the React starter's); none was left to sucrase.

First visits, a fresh profile each, End / Peak MB and first preview:

| Target                                | Deployed (section 2) | With the Rust rewriter |
| ------------------------------------- | -------------------- | ---------------------- |
| `css-course-01-basics`                | 419 / 580, 0.9 s     | 326 / 529, 0.8 s       |
| `testing-course-02-first-vitest-test` | 462 / 552, 1.4 s     | 393 / 530, 1.4 s       |
| `starter:react`                       | 1266 / 1266, 2.9 s   | 1177 / 1218, 2.7 s     |

Later visits in the same profile are as in section 4: 316, 390 and 1141 MB at
the end. A first visit now also keeps its entries at once, so the cost of a
long first visit in section 5 is gone for these targets.

The rewrite itself, on Vite 5's main chunk (2.09 MB): 65 ms with the Rust
rewriter, the loader's other steps included (measured under Bun). sucrase
took 223 ms on a 1.5 MB module (under Node 22), and held some 55 MB of heap
after it.

Deployed as Worker version `d988dd5d`, runtime build `mwnnxh5k`, head
`29c19dc9`. It went out on the harness measurements above, the gate and one
first visit of the real editor on a local Worker serving `dist/` (preview after
63 s): `editor-check.ts` could not finish that night, before or after the
deploy, because `pnpm install` kept stalling on the npm registry.

The scripts: `prepare.js`, the worker that carries the rewriter, is 1.49 MB
and is loaded only when a large module has no entry yet; `process.js` and
`kernel.js` are unchanged in size.

## 9. Where a first preview's time and memory go (2026-11-23)

A survey, not a change: nothing in this section is in the tree. Code: head
`713a5fb2` (webnode as deployed, last changed in `57ceff4a`), with timers
added for the runs and removed after them. They timed, in each process, its
start, the loader's rewrite of each module, the compile of each module's
wrapper and each WebAssembly compile. One run a row, a fresh profile, unless
it says otherwise.

| Target                                | First preview | Until the dev server's first line | Rewrite in its process | Large modules' entries | Wrapper compiles |
| ------------------------------------- | ------------- | --------------------------------- | ---------------------- | ---------------------- | ---------------- |
| `css-course-01-basics`                | 0.85 s        | 162 ms                            | 29 ms, 12 files        | 152 ms                 | 22 ms            |
| `testing-course-02-first-vitest-test` | 1.4 s         | 163 ms                            | 95 ms, 79 files        | 187 ms                 | 36 ms            |
| `typescript-course-07-functions`      | 1.7 s         | 165 ms                            | 261 ms, 18 files       | 157 ms                 | 83 ms            |
| `starter:htmlCss`                     | 0.9 s         | 163 ms                            | 62 ms, 59 files        | 134 ms                 | 27 ms            |
| `starter:react`                       | 2.8 s         | 180 ms                            | 309 ms, 732 files      | 244 ms                 | 111 ms           |

- **Until the dev server's first line** is four process starts in a row:
  `sh -lc pnpm dev`, `pnpm dev`, `sh -c vite …`, then `node`. A process takes
  36 to 40 ms to start: 24 ms until the script's first statement (the worker,
  and the browser compiling the 1.5 MB script, which it does again for every
  worker), 12 ms for the script's own start, 1 ms until it is told what to run.
- **Rewrite** is the loader's work on each module in JavaScript. In the React
  starter 214 of the 309 ms are sucrase on 434 ES modules (4.1 MB); the thread
  that renders on the server spends 116 to 140 ms more on 239 files.
- **`typescript.js` (9.1 MB) is rewritten twice** in every lesson that loads
  TypeScript: 156 ms and 69 ms. A CommonJS file an ES module imports is
  prepared once to learn that it is CommonJS, and that result is dropped
  before the file is loaded. One pass over it is 56 ms finding module syntax,
  75 ms compiling the whole file to learn that it has no top-level `await`,
  and 41 ms looking for `eval`.
- **Large modules' entries** is a first visit: 27 ms for the page's first
  answer, about 70 ms to start the worker that makes them, 28 ms a megabyte to
  rewrite. A later visit takes 17 ms.
- **WebAssembly compiles cost nothing to speak of**: esbuild's module (Go,
  11.7 MB) 10 ms, rolldown's (12.1 MB) 17 ms, lightningcss's (15.8 MB) 16 ms.
  The browser compiles a function when it is first called.

**What a worker costs**, twenty idle ones in a page, each: 2.5 MB with an
empty script, 6.4 MB with the process script loaded and not run, 13.3 MB with
it run. The 6.9 MB of running it is spread over the whole script: no one
module stands out.

**Threads.** rolldown starts 3 threads for the HTML/CSS starter and 12 for
the React one, as it needs them. Each takes about 40 ms to start and 27 ms to
rewrite the same three ES modules again. Twelve idle threads of the napi
runtime's worker script took the page from 149 to 362 MB: 17.8 MB a thread,
before a thread rewrites anything.

**`node_modules` in the filesystem.** React starter: 124.1 MB in 8,445 files,
of which 47.5 MB (38%) had been read once the preview was up; a second
rolldown binding of 12.7 MB is installed and never read. TypeScript lesson:
43.9 MB, 27.0 MB read. Vite 5 lesson: 19.5 MB, 14.9 MB read.

**Two changes tried, three runs each, the two versions in turn:**

| Change                                                     | Target                           | Before                   | After               |
| ---------------------------------------------------------- | -------------------------------- | ------------------------ | ------------------- |
| The dev command and its script started without their shell | `css-course-01-basics`           | preview 841, 851, 880 ms | 764, 771, 800 ms    |
|                                                            |                                  | end 324, 326, 327 MB     | 298, 302, 305 MB    |
| A CommonJS file an ES module imports is prepared once      | `typescript-course-07-functions` | rewrite 265, 272, 283 ms | 195, 203, 211 ms    |
|                                                            |                                  | preview 1569, 1581, 1652 | 1460, 1502, 1557 ms |

The second was measured in a kept profile (installs from the browser's cache).

**Tried, with no effect:** `UV_THREADPOOL_SIZE`, `TOKIO_WORKER_THREADS`,
`RAYON_NUM_THREADS` and `ROLLDOWN_MAX_BLOCKING_THREADS` set to 1 leave the
React starter at 11 to 13 threads.

## 10. The two changes of 2026-11-23

What section 9 found, done: a CommonJS file is prepared and compiled once
(`73deb77d`), and a program is started without the shell that would only
start it (`7b69e73a`). Measured on the code before both (`6ff80d1b`) and
after both, the two in turn, three runs each, a fresh profile each run (first
visits). Each cell is the median, with the three runs after it.

| Target                           |        | Preview ms              | End MB                  | Peak MB                 |
| -------------------------------- | ------ | ----------------------- | ----------------------- | ----------------------- |
| `css-course-01-basics`           | before | 820 (780, 820, 917)     | 324 (323, 324, 329)     | 519 (518, 519, 530)     |
|                                  | after  | 738 (678, 738, 748)     | 292 (292, 292, 293)     | 473 (462, 473, 477)     |
| `typescript-course-07-functions` | before | 1647 (1638, 1647, 1701) | 482 (446, 482, 487)     | 630 (591, 630, 631)     |
|                                  | after  | 1416 (1378, 1416, 1642) | 419 (409, 419, 427)     | 532 (522, 532, 562)     |
| `starter:react`                  | before | 2878 (one run)          | 1093                    | 1137                    |
|                                  | after  | 2624 (2615, 2624, 2675) | 1114 (1094, 1114, 1120) | 1152 (1130, 1152, 1158) |

- The React starter's memory did not move: two more runs of the old code
  that morning ended at 1152 and 1231 MB (section 9's runs, with the timers),
  so the old code's three are 1093, 1152 and 1231.
- A dev server is now three processes where it was five: `pnpm dev`, the
  server, and what the server starts (esbuild's service under Vite 5 and 7).
- Before these went out: the unit tests (159 files, 4,837 tests), the
  conformance cases on the minified build (75 of 76, and the 76th,
  `npm-lost-reader.cjs`, with pnpm 9 first on the PATH), the twelve scenarios
  of `gate.sh` on the minified build, and `editor-check.ts` on a local Worker
  serving `dist/` (both visits).
- The change to the loader's rewrite (transform.ts) gives the kept entries of
  large modules a new version: a browser that had them makes them once more.

Deployed the same day as Worker version `76770d4d`, runtime build `mwsg5h5b`,
head `0ebf55b2`. `editor-check.ts` passed on a local Worker serving that
`dist/` before the deploy and on https://nexteditor.dev after it: there, the
first preview after 49.5 s (install included), 7 entries (4.6 MB) kept a
minute on, and the second visit asked for 7 of 7.

## 11. Prepared installs (2026-11-24)

On a first visit an install's time is the network, so the two things an
install takes from the registry are now prepared ahead of time: the plan (what
resolving and hoisting gave) and each package's files (its tarball, gunzipped
and stored with Brotli). The README says how, under "An install can come from
a prepared plan". Code: `859d5381` to `113a98b8`, with the index of the 27
plans.

Not every figure of this section is a run of `measure.ts`. The first table and
its notes come from timers added to the installer for single runs and removed
after them (no run file keeps them). The weights come from the builder's
records. The tables under "Measured" and "Later visits" are `measure.ts`
runs, kept in the files named at the end.

**Where a first-visit install's time went**, before the change: head
`d1d16380`, with timers added for the runs and removed after them. One run a
row, a fresh profile.

| Target                           | Install | Registry requests          | Over the wire    | Gunzip, tar, integrity and writes, summed |
| -------------------------------- | ------- | -------------------------- | ---------------- | ----------------------------------------- |
| `css-course-01-basics`           | 6.7 s   | 12 metadata, 8 tarballs    | 0.64 + 5.03 MB   | 0.15 s                                    |
| `typescript-course-07-functions` | 11.9 s  | 13 metadata, 9 tarballs    | 0.65 + 9.55 MB   | 0.12 s                                    |
| `starter:react`                  | 59.3 s  | 193 metadata, 140 tarballs | 14.27 + 29.26 MB | 1.3 s                                     |

- After the last network byte an install ended within 0.1 s: its own work
  runs while other requests are in flight.
- A request took 0.1 to 0.8 s to its first byte (most of them 0.3 to 0.5 s),
  tarballs wait for one of 8 places, and the link gave about 0.85 MB/s on the
  lessons and 0.73 MB/s on the React starter. On the React starter the
  metadata alone is a third of the bytes and its requests last 45 s.
- A first run of the React starter took 78.8 s: the registry gave 0.14 MB/s
  for half a minute.

**What the objects weigh**, from the builder (`bun scripts/webnode-deps.ts`).
An archive is a package's tar with Brotli (quality 11, a 16 MB window). The
gzip column is the size of the tarballs in the timed runs above, so it is
missing for the manifests those runs did not cover.

| Manifest                           | Packages | Files | Tar      | The registry's gzip tarballs | Archives | Plan    |
| ---------------------------------- | -------- | ----- | -------- | ---------------------------- | -------- | ------- |
| vite 5 (49 lessons)                | 8        | 187   | 19.7 MB  | 5.02 MB                      | 3.39 MB  | 1.7 KB  |
| typescript 6 + vite 5 (31 lessons) | 9        | 327   | 44.1 MB  | 9.53 MB                      | 5.47 MB  | 1.9 KB  |
| vite 7 + vitest 5 (26 lessons)     | 30       | 549   | 25.8 MB  | not measured                 | 4.53 MB  | 5.5 KB  |
| `starter:react`                    | 140      | 8,428 | 126.7 MB | 29.17 MB                     | 16.54 MB | 22.8 KB |
| `starter:htmx`                     | 65       | 566   | 2.8 MB   | not measured                 | 0.56 MB  | 10.4 KB |

The 27 manifests that install something (17 from lessons, 10 from starters)
share 423 archives, 39.4 MB in all. Kept apart for each manifest they would be
151 MB.

**Measured**: head `113a98b8` with the 27 plans, minified. Three arms in turn,
three rounds, a fresh profile each run:

- **off**: `WEBNODE_DEPS=0`, an install from the registry as before.
- **on**: the objects come from the harness on the same machine. The download
  costs nothing there, so this is the floor: what is left of an install when
  the network is free.
- **on, held**: all object downloads in flight share 850 kB/s, and each waits
  200 ms for its first byte. It stands in for a link, and a slower one than
  the off arm had: the 5.67 MB the timed run of the Vite 5 lesson took, over
  the off arm's 5.6 s install, is 1.0 MB/s with every request's wait counted
  in (1.1 MB/s by the same sum on the TypeScript lesson and the React
  starter).

Install, in seconds: the median, then the three runs.

| Target                                | off                     | on                  | on, held                |
| ------------------------------------- | ----------------------- | ------------------- | ----------------------- |
| `css-course-01-basics`                | 5.6 (5.7, 5.4, 5.6)     | 0.2 (0.2, 0.3, 0.2) | 4.7 (4.7, 4.7, 4.7)     |
| `typescript-course-07-functions`      | 9.0 (8.7, 9.5, 9.0)     | 0.3 (0.3, 0.3, 0.3) | 7.0 (7.0, 7.0, 7.0)     |
| `testing-course-02-first-vitest-test` | 6.9 (6.6, 6.9, 7.2)     | 0.2 (0.2, 0.2, 0.2) | 6.2 (6.3, 6.2, 6.2)     |
| `starter:react`                       | 39.7 (40.6, 39.7, 38.7) | 0.7 (0.7, 0.7, 0.8) | 20.1 (20.1, 20.1, 20.1) |
| `starter:htmx`                        | 2.9 (4.0, 2.9, 1.6)     | 0.2 (0.1, 0.2, 0.2) | 2.7 (2.7, 2.7, 2.7)     |

The rest of the same runs, medians, in the order off / on / on, held:

| Target                                | Preview s       | Peak MB            | End MB             |
| ------------------------------------- | --------------- | ------------------ | ------------------ |
| `css-course-01-basics`                | 0.8 / 0.8 / 0.8 | 442 / 420 / 471    | 294 / 288 / 289    |
| `typescript-course-07-functions`      | 1.5 / 1.5 / 1.5 | 559 / 552 / 585    | 417 / 422 / 420    |
| `testing-course-02-first-vitest-test` | 1.3 / 1.4 / 1.4 | 466 / 500 / 472    | 364 / 369 / 368    |
| `starter:react`                       | 3.6 / 3.7 / 2.8 | 1168 / 1165 / 1186 | 1138 / 1125 / 1162 |
| `starter:htmx`                        | 0.8 / 0.8 / 0.6 | 199 / 186 / 186    | 173 / 166 / 166    |

**Later visits**: a first visit held 110 s, then three later ones, one
profile for each target and arm. Medians, off then on.

| Target                                | Install s | Preview s | Peak MB     | End MB      |
| ------------------------------------- | --------- | --------- | ----------- | ----------- |
| `css-course-01-basics`                | 0.6 → 0.1 | 0.6 → 0.7 | 356 → 378   | 282 → 278   |
| `testing-course-02-first-vitest-test` | 0.9 → 0.1 | 1.2 → 1.2 | 433 → 392   | 358 → 355   |
| `starter:react`                       | 2.2 → 0.2 | 2.5 → 2.5 | 1098 → 1098 | 1098 → 1098 |

- A later visit asks for nothing: the plan and the archives come from Cache
  Storage, each checked against its id. With plans off the installer fetches
  every packument again (it keeps them for one install only), and the
  browser's HTTP cache answers for as long as the registry's headers allow
  (`max-age=300` today) and asks the registry after that. These later visits
  came within those five minutes, so the off column is the registry path at
  its best.
- Memory moved within what "How far to trust a difference" allows, in both
  directions (the Vitest lesson's later-visit peak by 41 MB down, at its
  edge).
- On a link like this one the gain on a lesson's first visit is small (a
  tenth to a fifth of the install) and about half on the React starter; what
  the floor shows is how much a faster link would gain.
- **Every target once with plans on** (one lesson for each setup and every
  starter, 29 targets, `RUNS=1`): 29 of 29 passed. The 27 that have a plan
  installed from it in 0.1 to 0.6 s; the other two have no dependencies.
- **One run of the 63 failed**, in the off arm: the React starter's first
  later visit. Its dev server ended in `path_open`, called by rolldown's
  WebAssembly module, and the preview showed a 502. 36 more runs of that
  target with plans off passed (24 in one browser, then the same sequence
  three times), and all 11 of its runs with plans on. The cause is not known:
  the report then kept only the last 6 lines and 900 characters of a dead
  server's output, which cut the message off. It keeps 40 lines and 4,000
  characters now. `@tybys/wasm-util` rethrows an error whose code it has no
  WASI number for, which ends the process. The row above is from the two runs
  that passed (peak and end 1098 and 1131 MB; `measure.ts` takes the lower of
  two as the median).
- One preview of `starter:htmx` took 28.4 s (on, held; the other two 0.6 s):
  its page loads htmx from unpkg.com.
- Before these went out: the unit tests (744 files, 11,491 tests), the Worker
  tests, `vp check`, the filesystem crate's tests (145), the conformance cases
  on the minified build (75 of 76, and the 76th, `npm-lost-reader.cjs`, with
  pnpm 9 first on the PATH), and the thirteen scenarios of `gate.sh` on the
  minified build. The Worker's answer for an object was checked on a local
  `wrangler dev` with the objects in its bucket: the bytes that leave are the
  stored Brotli bytes, and they decode to the object's id.

The runs are kept as `prepared-first.jsonl`, `prepared-later.jsonl` and
`prepared-all-on.jsonl` in `node_modules/.cache/webnode-measure`.

**Deployed** the same day. The 450 objects went into the bucket first, then
Worker version `333af6a0` (runtime build `mwtut7k8`, head `194e8c8a`), then
Worker version `33fb2575` (head `99d889e6`, the same runtime build) for the
fix described at the end of this section.

`editor-check.ts` passed on a local Worker serving that `dist/` with the
objects in its bucket (the first preview after 4.5 s; the Worker answered 141
object requests, all 200, and none on the second visit), and on
https://nexteditor.dev after the fix: the first preview after 18.8 s, install
included (49.5 s on 2026-11-23, section 10), and the second visit's after
1.0 s.

**On production**, the first install of each target with plans off
(`WEBNODE_DEPS=0`) and on, in turn, three rounds, a browser of its own for
each run: the harness against the deployment (`WEBNODE_HARNESS_TARGET`), with
`lessons.ts` and `starters.ts`, which time the install and nothing else. The
same uplink and the same ten minutes. Seconds: the median, then the three runs.

| Target                                | off                     | on                      |
| ------------------------------------- | ----------------------- | ----------------------- |
| `css-course-01-basics`                | 6.2 (6.2, 6.4, 5.7)     | 4.4 (3.8, 4.7, 4.4)     |
| `typescript-course-07-functions`      | 12.1 (15.0, 12.1, 10.1) | 5.5 (5.5, 5.5, 17.3)    |
| `testing-course-02-first-vitest-test` | 7.6 (7.6, 7.3, 8.2)     | 5.7 (5.1, 5.8, 5.7)     |
| `starter:react`                       | 40.4 (40.5, 40.0, 40.4) | 16.3 (16.3, 15.0, 21.5) |
| `starter:htmx`                        | 3.2 (3.2, 1.7, 3.4)     | 2.6 (2.4, 2.6, 2.7)     |

- On this uplink a first install is a quarter to a half shorter on the
  lessons and 60% shorter on the React starter.
- One install with plans on took 17.3 s (the TypeScript lesson, its third
  run), and one took 22.9 s in an earlier pass (the Vite 5 lesson). Why is not
  known; an install's time follows the network with plans on as with them off.

**What the first deploy showed.** For the 24 minutes between the two deploys
(22:49 to 23:13 UTC on 2026-11-23), the runtime host answered about one request in twenty with a 500 on its ordinary
paths (the runtime frame, `kernel.js`, `process.js`): 6 of 100 requests, each
on a connection of its own, and four of the first thirty production runs above
did not boot ("did not answer as a runtime"). The Worker's log gave the
reason: "This promise was created by a request that has since ended, so it can
never settle." `serveWebnodeHost` kept the promise of the served build's id
for the life of an isolate. When the first request of a fresh isolate ended
before that read did, the promise never settled, and every later request of
the isolate that waited on it failed. The code was older than this change; a
deploy makes every isolate fresh, and browsers that a test closes end requests
early. It keeps the id now, and a request that finds none reads for itself
(`99d889e6`). After that deploy: 60 requests cut off after 0.12 s, then 300
more, all 200, and the thirty production runs of the table above all passed.

## 12. Worker downloads and editor file watching (2026-12-26)

Local headless Chrome 159 on an M1, comparing `d5fd6246` with early worker
downloads. A local harness served a named, minified build with the runtime
host's immutable headers. The three worker scripts (Brotli level 6) and the
prepared objects shared 3,000,000 bytes/s with 150 ms to first byte. The
standard harness throttles only the objects. Each figure is the median of
three cold runs, alternating builds. Total is each run's boot, install and
preview or output time added together, excluding mount and editor loading.

| Target and download timing             | Boot ms | Install ms | Preview or output ms | Total ms | Peak MiB |
| -------------------------------------- | ------: | ---------: | -------------------: | -------: | -------: |
| `css-course-01-basics` on demand       |     254 |       1957 |                 1025 |     3231 |      491 |
| Same lesson, process and prepare early |     280 |       1724 |                  734 |     2734 |      483 |
| `a11y-course-01-why` on demand         |     258 |          – |                  439 |      697 |      109 |
| Same lesson, process early             |     278 |          – |                  210 |      485 |      109 |

The process download competes with the kernel during boot. The first output
still arrived 212 ms sooner and the CSS lesson reached its page 497 ms sooner.
Each script transferred once. The concept lesson skipped the 459 KB prepare
script. An earlier five-run comparison measured savings of 201 and 473 ms.

The ordinary harness has no editor watch. With the editor's recursive watch
and local unthrottled prepared objects, five React starter installs per
variant took a median of 591 ms before and 578 ms after filtering. The times
overlap. The clearer difference is in callbacks the editor discarded, down
from a median of 18,124 to zero. All ten runs delivered the following edit to
`src/routes/index.tsx`.

## Measuring again

```bash
# Section 2: every target, three runs each (about half an hour).
bun scripts/webnode-scenarios/measure.ts

# Section 3: every lesson that installs something, once.
RUNS=1 bun scripts/webnode-scenarios/measure.ts lessons

# Section 4: a first visit that lasts, then three later ones, in one profile.
RUNS=1 HOLD=110 PROFILE=node_modules/.cache/webnode-measure/profile bun scripts/webnode-scenarios/measure.ts css-course-01-basics
RUNS=3 PROFILE=node_modules/.cache/webnode-measure/profile bun scripts/webnode-scenarios/measure.ts css-course-01-basics

# Section 7: the real editor on production.
bun scripts/webnode-scenarios/editor-check.ts https://nexteditor.dev

# Section 11: prepared installs off, on, and on with the link held, the three
# arms in turn for each of three rounds, into one runs file (RESUME=1 keeps
# the other arms' runs; RUNS=$round adds that round's run). The plans and
# archives must be in the local store first: bun scripts/webnode-deps.ts build
targets="css-course-01-basics typescript-course-07-functions testing-course-02-first-vitest-test starter:react starter:htmx"
held="WEBNODE_HARNESS_DEPS=1 WEBNODE_HARNESS_DEPS_BPS=850000 WEBNODE_HARNESS_DEPS_TTFB_MS=200"
for round in 1 2 3; do
  for arm in "WEBNODE_HARNESS_DEPS=0" "WEBNODE_HARNESS_DEPS=1" "$held"; do
    env $arm RESUME=1 RUNS=$round MEASURE_RUNS=/tmp/prepared.jsonl bun scripts/webnode-scenarios/measure.ts $targets
  done
done

# Section 11: every target once from its plan.
WEBNODE_HARNESS_DEPS=1 RUNS=1 bun scripts/webnode-scenarios/measure.ts
```

`bun scripts/webnode-scenarios/measure.ts --table` prints the table of the
runs recorded last (`node_modules/.cache/webnode-measure/runs.jsonl`;
`MEASURE_RUNS` names another file).
