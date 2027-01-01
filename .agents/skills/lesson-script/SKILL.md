---
name: lesson-script
description: Author, revise, or debug narrated Next Editor Studio lessons in LessonScript YAML. Use for interactive lessons, teaching with slides, whiteboards, previews, code, output or PDFs, pointing and highlighting, timing a spoken explanation, silent test renders, or debugging a Studio render.
---

# Author a Next Editor lesson

Read the [authoring contract](../../../docs/lesson-script-authoring.md) and
[persona guide](../../../docs/studio-persona.md) before writing. Choose the
closest runnable example and trace its movements in Studio.

- [Follow the count](examples/follow-the-count.yaml) carries a question from
  a slide through the Preview tab into a running app, then to code and back.
- [Point and highlight](examples/point-and-highlight.yaml) follows a value
  from a PDF worksheet to Python and the console.
- [Which quotes?](examples/which-quotes.yaml) compares two whiteboard labels,
  points to the quotation marks in code and follows the printed words.
- [Six tickets](../../../src/studio/scripts/algo-01-algorithms-loop-invariants.yaml)
  leaves the learner at the exact value to change. [Hall times](../../../src/studio/scripts/algo-13-greedy-stays-ahead-exchange.yaml)
  and [hall fees](../../../src/studio/scripts/algo-16-dp-foundations-dag.yaml)
  use the same PDF twice. The second question changes where to look.
- [Rust borrowing](../../../src/studio/scripts/rust-borrow.yaml) is a longer
  lesson with slides, typing and fixtures.

## Guide the learner's attention

Before writing actions, trace what the learner needs to notice. Start with a
question they can answer from the screen. For each shift, name the thing
they are looking at now, the detail they need next, and **why those two
things belong together**. Keep this plan out of the spoken lesson.

1. **Give the learner a reason to look.** “One more guest walks in. Which
   number changes?” Show the two numbers before answering. Give the learner
   a moment to commit to a prediction.
2. **Lead the eye to one detail.** Mark the phrase that names it. For example,
   “[[mark:four]] Four people have checked in.” Reach the four, hold while
   the learner reads, then move to capacity only when the comparison begins.
   Say enough for a listener who looks away to find the subject again.
3. **Carry the idea across views.** After a cut, find the familiar number,
   name or shape first. In the app, show four, point to Check in, click
   once, then return to the same spot to show five. Revisit twelve to show
   what stayed fixed. Connect the change to the line that adds one.
4. **Give them the next move.** Leave the relevant clue in view. Invite a
   prediction or one small change, and leave room to try it. Watch for a
   derived click that starts moving before they have time to answer.
5. **Let them point first.** On the next example, show the picture without
   a cue. Ask “Where would you point? What does that tell you?” Allow time
   to choose. Point to the evidence, explain the tempting alternative,
   then change one fact and see if they can find the new clue unaided.

Use these gestures only when they help the learner find or compare something.
If typing, drawing or a visible change already leads the eye, let it work.
Hold still when the learner needs to interpret or predict.

For Burmese, read the sentence once without its timing marks. In maths,
write `မ ကိန်း` or `မ ဂဏန်း` for an odd number. Separate the pronoun in
`သူ မပါရင်`. Read the complete phrase before changing spacing. A substring
inside another word such as `ဒဿမ` has a different meaning. When naming
binary digits individually, separate the spoken digits while pointing at
the compact value on screen. Keep the spoken units intact when moving a
mark. A silent pass can check the landing. Listen to the voiced pass to
check the word.

**Follow a phrase while reading it aloud.** Let a short highlight grow across
the words, pause at the end, then start fresh on the next clause. As you
explain what it means, park the pointer on the deciding detail. Leave one
premise highlighted only when it helps the learner compare it with another
detail. Do this selectively. A sweep on every sentence competes with reading.

```yaml
narration: >
  [[mark:line]] Count plus equals one. [[mark:one]] That one stands for Jo.
actions:
  - {
      id: read-code,
      type: editor.point,
      at: { mark: line },
      readUntil: one,
      target: { file: main.js, text: "count += 1" },
    }
  - { id: increment, type: editor.point, at: { mark: one }, target: { file: main.js, text: "1;" } }
```

Use a bare start mark. Give `readUntil` the name of the next mark after the
phrase, in the same scene. Use a single visible left-to-right line. The
sweep uses approximate word timing and holds through gaps. Check it in replay.
It works on a slide region, Preview label, control, editor match, console line
or whiteboard text label. On a PDF, use `surface.point` with `id: pdf-sheet`
and the line’s `region` inside `target`. Clear any PDF ring first. See the
[worked examples and video observations](../../../docs/teaching-with-pointers.md).

**Choose the smallest target that carries the idea.**

- On a fixed-layout slide, use `slide.point` with `target: { x, y }` for
  a spot just below a label. Add `width` and `height` to frame a number,
  phrase or diagram feature. Use fractions of the full slide from its top
  left. Inspect the actual slide and check it at a smaller size.
- In the running app, use `preview.point` with `target: { by: testId, value: count }`.
  It frames the element's visible words or contents. Open and scroll first.
  Use `expect.preview` to verify the state before and after an interaction.
  Check that you can still read the label on a phone. If the recorded page
  has large empty margins, resize the Studio window before recording. For a
  compact app like Follow the count, try a 1240 × 562 viewport. Check every
  target still fits. Use the same window size for the narrated take.
- When teaching the workspace itself, use `surface.point` on a visible control,
  e.g. `target: { id: preview-browser-tab }`. Use a registered
  `data-cursor-replay-target` ID. For a detail inside a fixed layout, add
  `region: { x, y, width, height }` in fractions of that surface. Prefer
  the specific content actions for text or anything that scrolls or reflows.
- Use `whiteboard.point` with `target: { assetId }` to return to a shape
  drawn earlier. Point at the result with `console.point` while the line
  is still visible. For every view, keep both sides of a comparison readable.
- `editor.point` aims at a token without clicking, selecting, changing
  the caret or stealing focus. Its temporary emphasis follows the pointer.
  `editor.select` drag-highlights a range to
  keep visible. Both use `target: { file, text, occurrence }`, matched byte-for-byte
  against the open file **at that moment**. Count repeats from 1.
  Pointing leaves the runner open for a comparison. Selecting folds it.
- For a handout, close slides and the board. Pin the document as described
  in **PDF handouts**. Inspect the actual page. Use `pdf.show` to frame it,
  `pdf.point` for a label or diagram detail and `pdf.highlight` for a phrase
  or region to keep. Use `target: { x, y }` for the point and add `width`
  and `height` for the rectangle. Measure from the full page's top left,
  divide percentages by 100, and check the whole target is visible.
  Reframe before pointing at a cropped target. Highlighting lifts the ring.
  Marks survive page turns and stay on the PDF. To keep the counterpart
  highlighted in code, select it there, then use `editor.point` on the next token.
  `pdf.clear` clears this page, or set `what: point` to lift only the ring.
  Use `pdf.close` before returning to code.

A point with `at: { mark: result }` aims to land by the first word after
`[[mark:result]]`. Studio can use the preceding silence for travel. Allow
up to 800 ms and make the target visible first. With too little room, the
point starts at the mark. An explicit nonzero `offsetMs`, a scene anchor or
`afterAction` sets the start time. For exact terms, use a separate still point.

## Write and verify

- Use conversational narration and include sources in every scene. Check the
  linked edition and section against the point being taught. When an example
  changes, update the learner's reading notes and remove unrelated sources.
- An action has one anchor, either `scene`, `mark` or `afterAction`. Only the
  first two accept `offsetMs`. The Director derives control clicks.
- Open the file before typing. `editor.type` inserts after exact text. Use
  double-quoted YAML for tabs and newlines. Check the resulting files and
  fixture output, including trailing newlines. Use the runtime matrix in the guide.
  If Preview reloads on an unfinished edit, try `cadence: block` for the
  smallest complete change. Check both the file and its visible effect before
  pointing at the new result.
- For a hand-drawn board allow at least 300 ms per asset, align labels in
  their shapes and leave `maximized` out of `whiteboard.apply`.
- Include `checks: [{ type: timing.p95Ms, max: 300 }]` (500 for Google decks).
  Studio adds two quiet seconds before the first dialog and after the final dialog/action.
- Follow **Workflow** in the contract. In this checkout write
  `src/studio/scripts/<slug>.yaml`. Run `bun scripts/studio-director.ts <path>`
  and `bun scripts/studio-compile-check.ts <path>`. For Vite preview lessons
  also run `bun scripts/studio-verify-lesson.ts <path>`. Keep the YAML and
  generated critique together. Never hand-edit emitted plan JSON.
- For standalone YAML, use **Import…** in Studio. Resolve validation errors,
  missing sources, banned phrases and read-aloud notes. Use a Studio version
  that supports the actions. Check consent and cost before sending a reference
  voice or text to an external provider.
- Rehearse with **Test without audio** in Studio. For a checked-in script,
  run `bun scripts/studio-render.ts <slug> --no-audio --runs=1` against
  the dev server. Add `--viewport=1240x562` to reproduce the compact framing.
  Leave narration and marks in the script. Studio estimates
  speech timing and performs the actions with captions, without synthesizing
  speech or recording the microphone, camera or screen. Keep fixture mode
  when possible. Live actions can still contact their services.
- In the repository, keep the dev server running and pass the timestamped
  render folder to `bun scripts/studio-check-points.ts <render-directory>`.
  The local player seeks into each hold, reading sweep and PDF highlight
  at phone and desktop sizes. Inspect any screenshots in
  `studio-out/point-checks/`. A visible pointer can still teach the wrong
  thing. Check that it singles out the detail that changes the answer.
- Watch once muted. Pause before revealing the result. Can you name what
  you expect to happen, which detail tells you why and what to change to
  test that idea? Check `pointing.arrival` for late cues or incomplete sweeps.
  Jump straight from a slide into the first Preview example or PDF phrase.
  Check again after it loads. Pause on the named word, seek backwards
  and resize. On a phone-sized
  player, follow the entire trip between surfaces. Verify that the subject
  stays visible under captions and retains the right value on pause. Try the learner's edit
  in the paused player. The teaching cue should give way as you take over.
  Check the result in the live workspace. If a tab, route or expanded panel
  resets on takeover, name the control that brings the example back. In
  Six tickets, reopen **Try it** and press **Check prediction**. Changing
  the last 5 to 4 should preserve the order and fail the ticket count test.
  For a visual test alone, stop here and report that speech timing is estimated.
- For the narrated lesson, watch **Start render** in Chrome. Check each
  landing against the actual speech. Report the slug, changes, checks, and
  any review still pending. A human reviews the replay before creating a
  draft. Publish only on explicit request.
