# How to guide attention in a Next Editor lesson

“One more guest walks in. Which number should change?” A teacher looking
at a slide knows which of the two numbers to watch. A learner needs time
to find each number, see where it appears in the running app, and predict
what a click will do. Plan the pointer's path around that sequence. The
next question determines where to look next.

## What the research supports

| Question                                 | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                     | Decision for Studio                                                                                                                                            |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Can a cue improve learning?              | A synthesis of 103 studies with 12,201 participants measured average benefits for retention (Hedges’ g = 0.53) and transfer (g = 0.33). It covers many kinds of signaling. [Schneider et al., 2018](https://doi.org/10.1016/j.edurev.2017.11.001)                                                                                                                                                                            | Use a cue where finding the relevant detail costs effort. Test understanding separately.                                                                       |
| Does it matter where a teacher points?   | In a four-condition study with 120 viewers, pointing to the relevant region helped viewers find it and improved performance with or without a gaze shift. The instructor was on video. [Pi et al., 2019](https://doi.org/10.1016/j.compedu.2018.10.006)                                                                                                                                                                      | Aim at a particular operand, label or row. Name the object so the cue is understandable without following a moving cursor.                                     |
| How specific should the gesture be?      | In a video experiment with 138 college students, those who saw the instructor point to individual details attended more to key material and scored higher on retention and transfer than those who saw general gestures or none. [Wang et al., 2026](https://doi.org/10.1016/j.compedu.2026.105692)                                                                                                                          | Give the changing number its own target. Avoid framing an entire card when only one digit matters.                                                             |
| Does highlighting each spoken word help? | Synchronized highlighting attracted children’s gaze to the words they were hearing. The researchers found no benefit for learning their spellings or meanings. [Gerbier, Bailly and Bosse, 2018](https://doi.org/10.1016/j.csl.2017.07.003)                                                                                                                                                                                  | Follow a short phrase when its exact wording matters. Give the learner time to interpret it. This study did not test our sweep.                                |
| When should the cue appear?              | In narrated diagrams, changing an item's color as it was mentioned improved alignment between looking and listening. Recall improved, with no corresponding benefit for deep comprehension. [Jamet, 2014](https://doi.org/10.1016/j.chb.2013.11.013)                                                                                                                                                                         | Anchor the movement to the spoken reference. Check the actual landing after synthesis. Explain the relationship in words.                                      |
| What should the movement communicate?    | In a study with 84 undergraduates learning how a piano mechanism works, cues that connected events led to better scores on written comprehension and a nonverbal manipulation test than cues on individual parts. Following the first cue did not guarantee following the next. [Boucheix et al., 2013](https://lead.ube.fr/publications/cueing-animations-dynamic-signaling-aids-information-extraction-and-comprehension/) | Carry a named value across views, then connect it to its consequence. This is a design inference for code lessons.                                             |
| Does displaying a cursor suffice?        | A study of 124 novices watching a process-modeling lesson found no significant learning or mental effort benefit from showing a mouse cursor or a gaze cursor. The gaze cue helped viewers feel they could follow the teacher. [Emhardt et al., 2022](https://doi.org/10.1080/20445911.2022.2080831)                                                                                                                         | Avoid decorative circling, continuous wandering and competing pointers. A still interval lets the learner read or predict.                                     |
| What does a laser pointer tell us?       | In an exploratory study, the distance between learners' gaze and the digital pointer predicted quiz performance. This is an association. Attentive learners may also be better at following the pointer. [Sauter et al., 2022](https://doi.org/10.1145/3517031.3529620)                                                                                                                                                      | Make the destination clear, use a hollow ring on the PDF and keep the underlying label legible.                                                                |
| How do programmers demonstrate a task?   | Experts solving and then teaching debugging tasks changed how they read code and moved between code and output. The study describes expert behavior and did not test these Studio actions. [Emhardt et al., 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7540081/)                                                                                                                                                         | Make the important transitions explicit. For example, follow a value from its definition to its use, then to the result. Skip the incidental search movements. |
| When is a lasting mark useful?           | A meta-analysis of 36 articles reported average effects of 0.44 for both memory and comprehension with instructor-provided text highlights. Learner-generated highlights had different outcomes. [Ponce et al., 2022](https://doi.org/10.1007/s10648-021-09654-1)                                                                                                                                                            | Highlight the short phrase the learner must remember while looking elsewhere. Clear it when the comparison is over.                                            |

These findings support selective, synchronized guidance. They leave open the
best pointer appearance, speed and hold time for an interactive editor. The
800 ms travel budget comes from Next Editor's pointer motion model. The
eight-second review warning is an authoring heuristic. Neither is a learning
threshold. A cue records the teacher's chosen focus. No eye tracking is involved.

## Watching a teacher read

I stepped through ThePrimeagen’s screen recording with captions visible.
These are observations about what the pointer and selection do on screen.
The times are approximate. They tell us neither the speaker’s eye position
nor how individual viewers responded.

| Moment in the video                                             | Visible behavior                                                                                 | Application in a lesson                                                   |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| [0:20–0:29](https://www.youtube.com/watch?v=IFrjQgiWcG4&t=20s)  | The selection grows over a few words, resets and grows again. It pauses at the end of the group. | Follow one clause with `readUntil`. Start a new cue for the next line.    |
| [1:36–1:43](https://www.youtube.com/watch?v=IFrjQgiWcG4&t=96s)  | The pointer leaves a number and moves toward its chart.                                          | Introduce a value first. Carry that value into its visual representation. |
| [4:38–4:44](https://www.youtube.com/watch?v=IFrjQgiWcG4&t=278s) | The pointer stays beside the paragraph through an explanation.                                   | Give the learner a still reference while discussing what the words mean.  |
| [7:37–7:46](https://www.youtube.com/watch?v=IFrjQgiWcG4&t=457s) | The passage remains selected as the cursor moves to another detail below.                        | Leave a short premise highlighted and point to the evidence it explains.  |

Use the distinction between **reading** and **explaining**. While reading
a specific expression, let its underline grow. As the explanation turns
to one term, rest on that term. When asking for a prediction, keep the
evidence still. A learner who is already searching for an answer needs
space to decide where to look.

## Following a phrase

Bracket just the spoken words you want to follow. In the check-in example,
the teacher reads the expression and then explains the role of the one.

```yaml
narration: >
  [[mark:line]] Count plus equals one. [[mark:one]] That one stands for Jo.
actions:
  - id: read-code
    type: editor.point
    at: { mark: line }
    readUntil: one
    target: { file: main.js, text: "count += 1" }
  - id: increment
    type: editor.point
    at: { mark: one }
    target: { file: main.js, text: "1;" }
```

The first cue reveals the phrase from left to right. The second rests
under the digit. The cursor never selects or edits the code. The teacher
could also have kept the expression visible while explaining it by
omitting the second gesture.

For the sweep, Studio estimates how far to move using each spoken token’s
length and its aligned interval. A gap in speech holds the edge still.
The phrase can be a paraphrase. Mathematical symbols, abbreviations,
proportional fonts and translated speech make the position approximate.
For a precise reference to a symbol, point directly at it. Keep each
sweep on a single visible left-to-right line. Split a wrapped passage into
separate targets or use one still mark. Watch the result at playback size.

## What was missing

At revision `4280507b`, counting each authored action in the 919 YAML files in
`src/studio/scripts` gave 4,192 slide points, 1,001 console points, 231 board
points and 108 preview points. Code had 3,774 selections across 705 lessons.
The 369 PDF lessons contained 1,600 page views. Neither code nor PDFs had
an independent pointing action. A selection may be entirely appropriate, and
a zoomed view may already isolate a passage. Those counts identify gaps in
the available tools. They do not tell us which lessons need new cues.

For a second pass, we compiled those lessons at 55, 70 and 95 ms per character.
The schedule durations matched the original compiler at all three rates.
At the middle rate the new review rule flagged an extended view of an open
file in 125 lessons and a PDF page in all 369 PDF lessons. It reports the
longest qualifying view of each kind per lesson. This is a starting place
for listening to the narration. A page turn, an invitation to read silently
or a deliberate pause can all justify keeping the view still.

## Teaching by hand

During a recording, choose **Teaching pointer**. Move once to the part you
want the learner to find. This works across the workspace, including a
slide, a whiteboard, a file name, an output row or the running preview. Name it and hold there while you explain its role.
Press Esc to lift the ring without moving it. Typing or clicking also ends
the gesture. If the next step is an edit, give the learner a moment to
predict its effect before typing.

On a PDF, use **Highlight** (H) to keep a phrase in view, or Alt-drag a
rectangle around a diagram detail. Switch to **Point** (P) and guide the
learner to the other half of the comparison. Arrow keys move the ring and
Shift gives finer control. Esc lifts it. Clear page marks when the comparison
is over.

## Worked comparison across a slide, Preview and code

Open the follow-the-count example in Studio. The browser runs a small Vite
app with four guests in a room that holds twelve. Try watching once with
captions off. Pause before the click and see whether you can locate both
numbers and say which one should change.

1. Follow the short headline as the teacher reads it. Frame **4** during “Four people have checked in”. Move
   to **12** as the teacher explains capacity. A frame identifies which
   number to inspect without obscuring its digits.
2. Open the app and identify the **Preview** tab. Find **4** again in the
   running UI. The same labels carry the question into the new view.
3. Follow **Check in** across the label. Pause before clicking. Revisit the same
   location to find **5**, then **12**. The example verifies all three
   states using the app's test IDs. A passing check confirms the app
   displayed the expected value.
4. Read `count += 1`, then rest at **1**. Keep the preview visible.
   Return to the button and ask what five would become on another click.
   Give the learner time to answer without demonstrating that click.

Pause on the five. The recorded app state should still show five. Interacting
hands the controls back to the learner's live workspace, which can have
its own app state. On a narrow screen, follow the entire movement from the
code back to the button. A correct landing can hide a distracting jump
halfway through the movement.

We tried two capture sizes for the silent example. At 1440 × 900, Preview
recorded a tall page with empty space above and below the small app.
On an 844 × 417 player, the “Check in” reading cue was only 6 CSS pixels
high. Recording at 1240 × 562 raised that to 12 pixels. On a 390 × 822
player the same cue grew from 9 to 16 pixels. Both numbers and the line
of code stayed visible. These measurements apply to this example.
Choose the framing by checking the smallest thing the learner must read.

## Worked comparison across a PDF, code and output

Open the point-and-highlight example in Studio. The input list is Oak, Pine,
Elm. Ask which index retrieves the second stop.

1. Read the question across the top of the worksheet. Highlight **Pine**.
   It stays visible while the narration
   moves to the index row.
2. Point just below **0** under Oak. Move across to **1** as the explanation
   reaches Pine. Hold there for the relationship, then lift the pointer.
3. Close the page and pick up **Pine** in the code. Moving from the same
   familiar name to the **1** in `stops[1]` connects the list to the operation.
4. Hold at **1** through the prediction. Let the learner form an answer before
   the pointer leaves for Run. When the program prints **Pine**, let the mark
   settle beside it as the name is spoken.
5. Keep the output visible and return to **1**. Invite the learner to change it
   to two. Leave the answer for them to find.

The movement has done its job when the learner can trace that relationship
without help. A first check is to mute the sound, hide the captions and
ask someone to point out the next edit. Then turn the captions on and make
sure the words still explain the relationship on their own.

For a graph, use the same sequence with a legend entry and its curve. For an
equation, keep one term highlighted while pointing to its value in a table.
When a diagram has a single obvious label, leave it alone.

## Worked comparison across the whiteboard and console

In the which-quotes example, show two possible outputs for
`print("One more guest")`. Place a ring beneath the line with quotation
marks. Follow the plain words on the second line, then stop. Point at the
opening quote in the code and ask which version the learner expects to see.
Let the learner choose before moving toward Run.

The console prints the second version. Follow those words at the pace of
the narration. Point back to the closing quote in the code and invite the
learner to insert an exclamation mark just inside it. Can they predict
which punctuation will appear? This tests whether the learner recognized
the difference between delimiters and the text they enclose.

## Review in playback

- Listen without watching. Replace vague references such as “over here”
  with a distinctive name. Captions should identify the subject too.
- Watch at normal speed. Pause on the noun. The intended detail should be
  legible. A bare point mark can start the movement in the previous pause.
  The `pointing.arrival` advisory compares the recorded rest and release
  with the first word at the mark. For a reading it also checks that the
  sweep reaches the end and lasts through the phrase. Judge the time
  needed to understand the idea yourself.
- Seek into the middle of the explanation, then backwards past the mark.
  Check that only the intended marks remain. Resize the player, zoom and pan
  the PDF, and check the text underneath the cue again.
- On a whiteboard, check the destination **and** its context. A ring at
  the edge of a cropped diagram can be accurate while hiding the very
  comparison that matters. Test a direct seek on a narrow screen, then
  pause and resize again. The learner should retain control after a pan.
- Try the learner's edit in the paused player. In the example, click the
  marked `1`, replace it with `2`, predict the result and choose **Run**.
  The cue should disappear as you take over. A correct prediction for a
  changed input is more informative than recognizing the original answer.

For a product evaluation, give comparable groups the same narration and
workspace, with and without authored cues. Counterbalance the examples, keep
the controls identical, and record prior experience. Compare time to locate
the named item, wrong-target edits, and correct explanations on a new input.
Collect perceived ease separately. These are proposed measures. The studies
above do not establish an effect size for Next Editor.
