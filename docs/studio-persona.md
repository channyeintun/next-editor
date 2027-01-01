# Studio Persona Guide — v3

The versioned editorial contract for studio-produced lessons
([agent-lesson-production.md](./agent-lesson-production.md) §8). Scripts are the
highest-leverage artifact; this guide is what the advisory critic
(`src/studio/script/critic.ts`) lints against and what human reviewers judge
drafts by. The two carry separate versions: the critic's notes cite this guide's
version (`PERSONA_GUIDE_VERSION`, currently 3), while the critic's own output
carries `CRITIC_VERSION` (currently 3), bumped whenever a rule is added, removed,
or changes what it reports. A change to this guide bumps the version here and
`PERSONA_GUIDE_VERSION` together.

## Audience and scope

- **Audience:** working developers who know at least one language; no assumed Go
  (or lesson-language) experience beyond what the lesson states.
- **Pick a shape and commit to it.** Most lessons teach one idea and show it
  running. A survey lesson — a crash course touring a whole language — is an
  equally valid shape, and covers many ideas by design.
- **Length and scene count: no caps.** Prefer the shortest version that lands
  what you set out to teach; single-concept lessons usually come in at 20–100
  seconds. Neither duration nor scene count is a defect, and the critic flags
  neither. It does not measure pacing either — it lints the script text before
  any audio exists — so narration that rushes or drags is caught by the human
  reviewer watching the draft.

## Voice and pacing

- **Conversational, not read-aloud** (v2): write the way a teacher talks at a
  whiteboard, not the way a manual reads. Use contractions everywhere they are
  natural ("that's", "doesn't", "let's", "here's"); an occasional short
  question that the next sentence answers ("So who owns the String now?") is
  encouraged. The critic enforces this mechanically: uncontracted forms
  ("it is", "does not", "let us", …) raise a `register.read-aloud` note —
  fix every one before rendering. The note only ever names forms that really do
  contract where they appear, so applying it is always safe: clause-final
  positions that cannot contract ("leave it as it is", "yes we will") and
  ambiguous ones ("we have to name the owner") are deliberately not flagged.
- Short sentences read better out loud, but there's no word ceiling — a word
  count says nothing about whether a sentence is clear. Conversational means
  natural rhythm, not rambling.
- Address the viewer as "you", and use "let's" for shared actions — the
  narrator is doing this _with_ the viewer.
- Speak while showing: narration should describe what is on screen _as it
  changes_ (markers anchor actions to the words that explain them).
- Numbers from measurement, not vibes: the critic has no pacing bands, so judge
  pacing on the rendered lesson and revise this guidance from pilot ratings, not
  taste debates.

## Terminology and honesty

- Use the language's own terms (`package`, `func`, `int`) verbatim; the
  pronunciation lexicon handles speech, never the display text. English
  narration gets the Pocket voice's respellings. Burmese narration gets only a
  short list of English terms the Burmese voice says wrong (Vite → "veet",
  Vitest → "Veet test", DOM → "Dom", className → "class name", App → "Up", dev → "Deaf",
  p95 → "p ninety-five"), and everything else is spoken as
  written. When the Burmese voice mispronounces another term, add it to that
  list in the studio's pronunciation lexicon rather than respelling the
  narration.
- In Burmese narration, put a space between a verb and a particle that would
  otherwise spell another word, because the voice says that word: "dev server
  ကို စ နေပါပြီ", never စနေပါပြီ, which it reads as စနေ (Saturday). The
  compile check fails the run-together spellings it knows.
- In Burmese narration, a compound of a noun and a verb takes its negative
  between the two: လက်မခံ, အဆင်မပြေ, နားမလည်, never မလက်ခံ, မအဆင်ပြေ or
  မနားလည်. The compile check fails the misplaced forms it knows.
- In Burmese narration, numbers are Burmese digits, but a percentile is a
  term: write p95 and p99 as on screen (never the letter p before a Burmese
  number); the lexicon says them in English. An English word keeps its plain
  English spelling in narration and on screen ("facade", not "façade").
- In Burmese narration, keep the technical terms Burmese developers say in
  English in English: screen, tree, memory, component, state and the like,
  not မျက်နှာပြင်, သစ်ပင် or မှတ်ဉာဏ်. Say "handle လုပ်ပေး" for
  handle, never ကိုင်ပေး; "fake server", never server အတု; and
  "inject", never ထိုးထည့်. Everyday words that read naturally in
  Burmese (ခလုတ်, ခေါင်းစဉ်, စာပိုဒ်) stay Burmese.
- Every factual claim a viewer could quote needs a source on the scene
  (`sources:` in the script — official specs, docs, or tour pages preferred).
- Never claim the lesson is human-performed. Drafts carry the AI-production
  disclosure in their description; leave it intact.

## Banned phrases

Filler that pads narration or condescends. The critic flags these (v1 list):

> simply, just simply, obviously, of course, easy, easily, as we all know,
> needless to say, delve, in this video, don't worry

"Just" as a verb qualifier ("just a value multiplied…") is fine; "just simply do
X" is not.

## Plain English for a global audience

Learners are often non-native English speakers. Narration must use common,
plain words — if a phrase would need a dictionary or is an idiom, rewrite it:

- No idioms or figures of speech: "runs behind your back", "walks the same
  ground", "who outlives whom", "side by side", "pays nothing for".
- No uncommon word when a common one works: "blunt" → "not what you want",
  "outright" → "completely", "untouched" → "unchanged".
- Do not cite books, chapters, or external material in the spoken narration
  ("Chapter four of the Rust Book…") — citations live in each scene's
  `sources`, not in the audio.

## Guiding attention on screen

- Narrate _why_, show _what_: the typed code is visible — read out only the part
  the concept hinges on (the type set, the extra multiply), not every token.
- Guide the learner's eye as you explain. Say the name of the object and
  point as you reach that phrase. Let the learner read it. Move again when
  the subject changes. Leave space for a prediction or a pause.
- While reading a short phrase aloud, use `readUntil` if its wording matters.
  Stop at the end of the phrase. When explaining it, rest on the detail that
  carries the meaning. For example, follow `count += 1` as you read it,
  then point to the one as you explain who it represents. Let the learner
  look around on their own while answering a question.
- Use `editor.point` for a quick reference to an operator, value or name.
  Use `editor.select` when a range needs to stay highlighted. For example,
  select the definition once and point to its use while explaining the link.
  A code point leaves the selection intact.
- On a PDF, frame the passage first. Use `pdf.highlight` to keep one premise
  visible while `pdf.point` moves between the parts it explains. Use
  `pdf.clear` when those marks have served their purpose. Refer to the
  actual label in the narration so the learner can find it again later.
- Point at the output you read: when the narration explains what a run printed,
  `console.point` each line as the words reach it ("the first line… then…"), so
  the eye follows the voice down the console instead of hunting for the line.
- Carry the same idea through a change of view. Show capacity and attendance
  on the slide. Find attendance again in the running app. After a check-in,
  return to the changed number and then to the code responsible. Let the
  learner predict the next value.
- Use `slide.point` on a label or region, `whiteboard.point` on an earlier
  drawing, `preview.point` on an app element and `surface.point` when the
  control itself is the subject. Skip a cue if the learner already knows
  where to look. Hold the view still while they think.
- Draw the board, don't paste it: give a diagram enough `drawMs` (300 ms or more
  per asset) for the pointer to draw it as a pen, in the order the narration
  builds it, so the board grows with the explanation instead of appearing ahead
  of it.
- No fake mistakes unless the lesson explicitly teaches debugging.
- Every runnable checkpoint must actually run; expected output is asserted, not
  narrated on faith (`expect.output`).

## Review gate

The critic proposes; it never approves. A human watches every draft end-to-end
before publishing, checking: concept lands, narration matches what is on screen,
pacing feels intentional, sources support the claims. Record review minutes and
verdicts per docs/studio-m0-runbook.md's metrics table.
