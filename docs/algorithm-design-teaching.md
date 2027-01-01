# Teaching Algorithm Analysis & Design in Burmese

[Start a lesson](./algorithm-design-course.md) · [Practice](./algorithm-design-review.html#01) · [12 weeks of problems](./workbooks/README.md) · [Reading map](./algorithm-design-reference.md)

**What should the learner be looking at when you stop talking?** Find the smallest detail they need to make the next decision. Point to it, name it, and leave time for them to disagree. The next time the same decision comes up, let them point first.

## First meeting · six tickets

Bring six scraps of paper marked 1 to 6. Ask a learner to sort them by picking up one at a time and inserting it into the sorted pile. A partner makes one tally for each comparison of **two ticket values** and another each time an earlier ticket slides right. Putting down the ticket in hand costs no shift in this model. Let people predict both tallies before the first run.

| Pause                                    | Say                                          | What to listen for                                                                                                                                                |
| ---------------------------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Two rows on the opening slide            | နှစ်တန်းလုံးမှာ ခြောက်ပြားစီပဲ။ ဘယ်တန်းမှာ ပိုရွှေ့ရမလဲ။       | The last 1 in the reversed row has to cross five tickets. Let a learner point to all five.                                                                        |
| 2 and 5 on the table, 4 in hand          | ၄ ကို လက်ထဲ ကိုင်ထားတယ်။ ၅ ကို ရွှေ့လိုက်ရင် ဘယ်မှာ ကွက်လပ် ပေါ်မလဲ။ | Move only 5. Before putting 4 down, ask where all three tickets are. One of them is outside the row.                                                              |
| Preview, after running the sorted row    | တစ်ပြားမှ မရွှေ့ရဘူး။ ဒါဆို မနှိုင်းရတော့ဘူးလား။           | Five comparisons, zero shifts. Have the partner show where each comparison occurred.                                                                              |
| Preview, before running the reversed row | နောက်ဆုံးတစ်လှည့်မှာ ငါးခါ။ အဲဒီမတိုင်ခင်ရော။              | Each pass adds one more shift. The full row needs 1 + 2 + 3 + 4 + 5 = 15 shifts and 15 value comparisons.                                                         |
| Board, two copies of the sum             | အပေါ်က ၁ ကို အောက်က ဘယ်ကိန်းနဲ့ တွဲထားလဲ။                | Show one pair that gives six, then let someone count the five pairs. Ask why we divide by two. For a reversed row of n distinct tickets the answer is n(n − 1)/2. |
| Editor, the comparison `arr[i] > key`    | နံပါတ်ချင်း တူနေရင်ရော ရွှေ့ပေးမလား။                 | Equal values stay in their original order. Mark two equal tickets with different colours and trace them.                                                          |

At the end of [lesson 01](../src/studio/scripts/algo-01-algorithms-loop-invariants.yaml), open `try.js` and **Try it**. The counter received `[5, 2, 4]`. It gives back `[2, 4, 5]`. Ask for **two** answers before pressing **Check prediction**. Then change the last 5 to 4.

> အစဉ်လိုက်တော့ ဟုတ်တယ်။ အပ်ထားတဲ့ နံပါတ်ပြားတွေ အကုန် ပြန်ရရဲ့လား။

Pause with the pointer on the last 5. When a learner clicks the digit, the cue clears and the live app takes over. If Preview goes back to the lab, have them open **Try it** at the top. Read the new row together before choosing **Check prediction**. The recorded result and their live result can differ.

The result changes from `Sorted / PASS` to `Sorted / FAIL`. A learner who says “five disappeared” has identified the missing condition. Ask for an example that makes just the first test fail. Returning the original `[5, 2, 4]` does it. Have the learner describe the invariant at the end of a pass, including **how many of each number** are present in the prefix.

Close the example. Give them [a fresh insertion with equal cards](./algorithm-design-review.html#01). If the counting gets in the way, build the staircase in [00d](./algorithm-design-review.html#00d) and come back. This is a good first class even if nobody has studied asymptotic notation yet.

## Same losses, two different answers

Give pairs `[-5, -2, -8]`. In [lesson 02](../src/studio/scripts/algo-02-asymptotic-analysis.yaml), the seller can stay home all three days. Cover the zero in `Math.max(0, endingHere + value)` and ask what it buys. Now tell them they have paid for a stall and must open at least one day. Point to `-2`. Ask them to name the precise promise the zero would break. Return to [module 1, problem 3](./workbooks/module-01.md) and have someone change both the initial value and the update. Finish with [the review question](./algorithm-design-review.html#02), which keeps the one-day minimum.

## The same map, three different questions

Give pairs the [four-page book fair handout](../src/studio/scripts/algorithm-design-festival.pdf). One person chooses, the other has to find a cheaper or better feasible plan. Switch roles when the rule changes. Keep both sketches for the [final presentation](./workbooks/festival.md).

| Lesson and sheet                                               | Hold the pointer here                                                  | Give the learner this decision                                                                                                                 |
| -------------------------------------------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| [13 · Hall](./algorithm-design-review.html#fair/13) · p. 1     | The boundary at 10:00                                                  | Can B start the instant A ends? A, B, C fit. Insert 15 minutes of cleaning between sessions. Which two still fit?                              |
| [16 · Fees](./algorithm-design-review.html#fair/16) · p. 1     | Keep the same times. Point to D's 11.                                  | Three talks earn 9. One earns 11. If E earns 9 from 10:00 to noon, which earlier talk raises the total to 12?                                  |
| [18 · Cart](./algorithm-design-review.html#fair/18) · p. 2     | Highlight P's six points. Compare both other weights.                  | Ask a partner to pack seven kilos. P with R earns 16. Q with R earns 18. Which box must come out to make that possible?                        |
| [21 · Lights](./algorithm-design-review.html#fair/21) · p. 3   | Hold on the cost unit, then follow G–A–B–C.                            | Three roads of cost 2 connect everyone. Why must every solution use at least three roads?                                                      |
| [22 · Delivery](./algorithm-design-review.html#fair/22) · p. 3 | Point to the 5 on G–C that we skipped last time.                       | All roads are now open. Would you walk for six minutes or take the direct five-minute road? Which costs did we add in each problem?            |
| [24 · Desks](./algorithm-design-review.html#fair/24) · p. 4    | Keep Lin visible. Follow the currently occupied desks to the free one. | Move Wai to Info, Moe to Sales, Lin to Gate. Can the learner trace the two assignments that had to be undone?                                  |
| [28 · Guards](./algorithm-design-review.html#fair/28) · p. 3   | Start with two roads that have no endpoint in common.                  | GA and BC need at least two people. A and C cover all five roads. If A cannot be staffed, which roads force a guard at each of its neighbours? |

Ask **“မြေပုံက အတူတူပဲ။ အခု ဘာကို ရေတွက်နေတာလဲ။”** before naming an algorithm. Use the interactive diagram to check feasibility. Have the pair give a separate argument that no better answer is possible. The [instructor key](./workbooks/festival-solutions.md) has both versions of each problem. Keep it closed until they can explain one failed attempt.

## Handing over the pointer

- **Reading.** Follow one short expression or line with `readUntil`. Stop under the operand that controls the decision. If the spoken sentence rearranges the symbols, use separate stops in spoken order. A moving underline would suggest the wrong correspondence.
- **Explaining.** Keep one premise visible. On a PDF, highlight it and point to the boundary or number it affects. On a slide or board, keep the two objects in the same view. Lift the mark when the comparison ends.
- **Predicting.** Settle on the evidence. Leave the answer and the Run button alone until the learner has made a choice. In a live session, give them the pointer and ask them to trace their reasoning.
- **Checking.** Find the same object in Preview and in the code. Point to the first line where the two predictions diverge. Let the learner change one value and run the check again. Finish with a different input and no cue.

Watch [the short reading gesture at 0:20](https://www.youtube.com/watch?v=IFrjQgiWcG4&t=20s), then [the still pointer at 4:38](https://www.youtube.com/watch?v=IFrjQgiWcG4&t=278s). What changes in what the speaker is doing? The [pointer guide](./teaching-with-pointers.md) records these observations alongside the studies on visual cues and instructions for each Studio surface.

## Running a week

1. Start with a question from an earlier lesson. Collect an answer **and a reason** before showing a note. On paper, fold back the answer section of the [practice book](./algorithm-design-practice.pdf) starting on page 24.
2. Trace one case together. When the learner loses the thread, ask them to mark the last step they can explain. Use the matching short maths lesson if that step is the obstacle.
3. Give each pair the last `try.js` edit. Ask for the initial result, changed result and the first decision that differs. Use `study-notes.md` to check the explanation. For a second example, let one learner choose the input and the other try to break their rule.
4. Pick one [long problem](./workbooks/README.md) and have someone present a trace, a correctness argument, and the cost with its unit. A passing program still leaves two questions. Why does the method work on other inputs? Where does the bound come from?
5. At the next meeting, choose the last completed module and a mixed round in [practice](./algorithm-design-review.html). Save an example of a wrong first prediction and the evidence that changed it. Use the [pocket guide](./algorithm-design-pocket.pdf) after recall.

A correct first response without help can move a card from a one-day interval to three, seven and fourteen days across due reviews. A retry or hint takes the next interval back to one day. The browser keeps progress locally when it permits storage. These intervals are course defaults. Adjust classroom review to what students can explain on a fresh case.

### Why these activities

The sequence of predicting, running, investigating and modifying working code draws on [Sentance and Waite’s PRIMM framework](https://kclpure.kcl.ac.uk/ws/portalfiles/portal/79583213/version_pure_primm_1.pdf). In the book fair project students write their own two programs. The [IES practice guide, recommendations 1–5 and 7](https://ies.ed.gov/ncee/wwc/PracticeGuide/1) informed the spacing, diagrams, worked cases and questions asking for reasons. The expectation that an algorithm answer includes a description, an example, a correctness argument and a cost analysis follows [MIT 6.006’s syllabus](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2008/pages/syllabus/). The ticket exercise, review intervals and book fair are local teaching choices. We have no measured learning outcomes for this course yet.

## Teaching offline

Unzip the whole folder and open `index.html` in a browser. The offline edition includes the Myanmar characters from Noto Sans Myanmar and the math fonts. Open 01 and choose **ဆရာနဲ့ အဆင့်ဆင့် လိုက်ကြည့်မယ်**. Advance with the arrows. The chapter chooser jumps to a teaching moment and the slider lets a pair retrace a disagreement. Select a picture to enlarge the point of interest. The views are still examples with captions. **စမ်းမယ်** opens the matching runnable exercise.

To let learners point first, choose **ပုံပေါ်မှာ ကိုယ်တိုင် ရွေးကြည့်မယ်** on any lesson. Ask a partner to explain the choice before touching the picture or choosing a labeled button. In 24, which line frees up Sales? Try the line Wai uses now. Ask whose place is still taken. Try the free line, then use **ရှင်းပြချက် ကြည့်မယ်** to compare the choice with the teacher's gesture in context. Close the picture and ask the learner to reconstruct all three assignments.

Run the first input before editing. The gold line marks the part to change. Myanmar and Western digits both work. After the edit the previous result stays in view and the changed words stand out. Ask the learner to explain one thing that stayed the same. On 01, why does the answer still say **Sorted**?

For a problem set, open a module's **ပုစ္ဆာရှည် ၅ ပုဒ်**. Let the class try the problem before opening either hint. Run a JavaScript example, alter one assumption, then ask which check should fail. Keep a copy of any work you want to save before switching sections. The edits live only in that view. The separate practice page can keep review history on this device.

## Updating and checking a lesson

Read the [lesson skill](../.agents/skills/lesson-script/SKILL.md), [authoring contract](./lesson-script-authoring.md) and [voice guide](./studio-persona.md). Start with the question, the common wrong answer and an example that separates it from the right one. Run the preview before placing cues. Check what the **learner** can change in the completed workspace.

- Read the Burmese as one conversation after removing the timing marks. Use the words a developer would say aloud. Keep natural phrases together. Separate a verb from its particle where joining them creates another word, as in `စ နေပါပြီ`. Keep technical labels searchable and say numbers naturally. Listen again with the actual voice.
- Keep an exact fact on the slide, board or PDF. Repeat its name in the next view. Choose `editor.point` when explaining, `editor.select` when the actual selection matters and a click when the learner should see an action happen. On a page, `pdf.highlight` keeps the premise while `pdf.point` moves. A page pin uses original page numbers. Inside the one-page lesson extract the page is 1.
- If the fair sheet changes, revisit its seven page pins, highlighted regions and points. Reconcile the two versions of each puzzle in the worksheet, answer key and practice page. Keep the independent exercise and its changed case in sync across the review page and both printable guides.

From the repository root, run the Director and verify a lesson. Keep the YAML and its Director sidecar together. The generated plan is output.

```bash
slug=algo-01-algorithms-loop-invariants
source_file="src/studio/scripts/$slug.yaml"
bun scripts/studio-director.ts "$source_file"
bun scripts/studio-compile-check.ts "$source_file"
bun scripts/studio-verify-lesson.ts "$source_file" --speed=5
bun run test run src/studio/algorithmDesignCourse.test.ts
```

For a silent rehearsal, start `bun run dev` in another terminal and pass its local URL. This example frames the first lesson.

```bash
bun scripts/studio-render.ts algo-01-algorithms-loop-invariants \
  --url=http://localhost:5173 --no-audio --runs=1 --viewport=1440x776
```

Pass the timestamped folder printed by Studio to `bun scripts/studio-check-points.ts <render-directory>`. You can pass several folders together. The check opens each recording locally in Chrome, pauses, and seeks into each gesture at two screen sizes. It checks the pointer, the reading highlight and any caption over the subject. For a PDF, it also checks the page, position and size of each retained highlight. Review flagged frames in `studio-out/point-checks/`.

Replay the `.ne` with captions off first. Pause just before a result. Can someone point to the input and the relevant test? Now show captions and seek backwards across the handoff. Try a phone-sized viewport and a desktop one. Take control, change the marked value and check both outputs. A silent render estimates speech timing. Check pronunciation, pauses and arrival at the spoken word again after recording the voice.

### Rebuilding the offline edition

The [reader builder](./workbooks/reader/build.mjs) uses the committed lesson workspaces and the practice page. It renders the maths ahead of time. The default build includes the experiments, worked notes, nine modules, printable resources and the project. Add `--walks` to use local Chrome to capture each preview state, check its assertions and include the illustrated steps. The resulting folder opens directly from disk.

```bash
bun docs/workbooks/reader/build.mjs --walks
node docs/workbooks/reader/check.mjs
```

By default the output goes to `studio-out/algorithm-design/`. Use `--out=DIR` for another folder and pass that folder as the first argument to the check. It opens the local edition with the network off, runs each experiment and checks both answers, the return to the teacher's explanation and every caption and cue at three screen sizes.

When revising a diagram, keep both candidate gestures on the same image. The [questions](./workbooks/reader/walk/questions.mjs) refer to steps by their mark names. Slides and Preview reuse the teacher's target areas. For a printed page, check the entire selectable object against the diagram, including both ends of a line.

If you have a complete set of silent Studio renders, pass `--renders=DIR` to the builder with the folder containing their timestamped subdirectories. The builder checks the script digest, action receipts and recording against Studio's manifest. It writes the recording index to `recordings.json`. The check verifies the packaged files again. Keep the files together when copying or zipping the folder.

## Lesson Thumbnails

The [thumbnail folder](./algorithm-design-thumbnails/) contains `course.png` and 42 lesson PNGs at
1280×720. Each pairs an English title with a different arcade puzzle illustration. Studio matches
each lesson by the filename after the course prefix, for example `00a-logic-if-then.png`.

Open the [gallery](./algorithm-design-thumbnail.html) and use ← and → to browse. You can download the
current thumbnail, open the course cover or select **View lesson diagram** to see the localized
title and the original example from the lesson.

Edit [titles.ts](./algorithm-design-art/titles.ts) to change the English text. A vertical bar sets a
line break. [drawCover.ts](./algorithm-design-art/drawCover.ts) controls the layout and the
[art sheets](./algorithm-design-art/sheets/) supply the illustrations in lesson order, with the cover last.

```bash
bun docs/algorithm-design-thumbnails/render.ts              # rebuild all PNGs
bun docs/algorithm-design-thumbnails/render.ts 00a 01 28       # rebuild selected lessons
bun docs/algorithm-design-thumbnails/render.ts course       # rebuild the course cover
bun docs/algorithm-design-thumbnails/render.ts --check      # verify without writing
```

Use Chrome on macOS to reproduce the PNGs. The check compares them with a fresh render, verifies
Studio's filename matching, and checks the diagrams against the lesson scripts and course guide.
The diagrams load fonts from Google Fonts.
