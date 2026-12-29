# Teaching Mathematics for Computer Science in Burmese

[Course index](mcs-course.md) · [Practice in a browser](mcs-review.html) · [Pocket guide](mcs-pocket-guide.pdf) · [Workbook](mcs-workbook.pdf) · [Chapter workshops](mcs-practice.md)

Give students a decision they can make before you explain the rule. Ask what would change their answer. A useful shortcut has three parts — a cue students can say aloud, the condition that makes it work, and a small example they can check themselves.

## A five-minute example for lesson 041

**အတွင်းကိုစစ်၊ အပြင်ကိုယူ။** Check the inside, keep the outside. Write `(2 × 3)(3 × 1)` on the board. Cover the result. Ask which numbers have to agree and what the other two numbers tell us. In the [matrix activity](mcs-review.html#matrix), two rows stand for neighbourhoods. Three columns give each vehicle’s capacity for that neighbourhood. The three rows in the second matrix list trip counts in the same vehicle order.

| Ask before revealing                                                           | What to look for                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Why do the two 3s have to match?                                               | Each vehicle needs one trip count. Each left row pairs with the entire right column. The two outside dimensions give two totals in one column.                                                                                |
| The trip counts are 3, 2, 0. How many people can travel to each neighbourhood? | Model the first row, `2·3 + 0·2 + 3·0 = 6`. Let students do the second, `5·3 + 6·2 + 8·0 = 27`. Ask why the last term vanishes.                                                                                               |
| What if the third vehicle makes one trip?                                      | Predict the increases of 3 and 8, then enter 1 in the last box and check 9 and 35. Ask which column tells us the increases without doing the whole sum again.                                                                 |
| Can we swap the matrices?                                                      | The first row now has one entry and the other matrix has two rows. The inside numbers disagree. There is no product in this order.                                                                                            |
| Where does this show up in computer science?                                   | For a two-step walk, pair each way into a middle vertex with each way out to the destination. Sum over possible middle vertices. Have students explain why a direct edge alone contributes zero to an exactly two-step count. |

The [Studio lesson](../src/studio/scripts/mcs-041-walks.yaml) uses the matrix from the photographed handbook, works through both rows on the whiteboard, then uses the same Python function to count walks. The multiplication rule follows [MIT 18.085, week 1, §1.1.1.2](https://ocw.mit.edu/courses/18-085-computational-science-and-engineering-i-summer-2020/8e58e55c81809d673d9a29ac6422fc8d_MIT18_085Summer20_lec_w1.pdf#page=1). The [course text, §9.1](../src/studio/scripts/mit6_042js15_textbook.pdf#page=333) provides the graph context.

## How the research informed the course

- **Start with a choice and give a usable hint.** Brilliant describes asking learners to make predictions, manipulate examples and try again with less help. Its description shows how a platform implements these ideas. [How Brilliant teaches math](https://brilliant.org/resources/choosing-brilliant/how-brilliant-teaches-math/). In Studio, pause when the two choices appear. Say why one answer is tempting. The narrator offers a clue before explaining the answer. In the offline activity, a wrong answer brings up a specific hint and leaves both options available.
- **Connect the picture, the words and the symbols.** The Institute of Education Sciences recommends combining visual and verbal explanations, linking concrete and abstract representations, and alternating worked examples with independent problems. [Organizing Instruction and Study to Improve Student Learning, recommendations 2–4](https://ies.ed.gov/ncee/wwc/PracticeGuide/1). Point to one row as you explain what it counts. Ask for the next result before running Python. Use the second output to explain which assumption matters. Leave the worked solution covered while students try the workbook question.
- **Ask students to choose a method again later.** In a randomized study of 54 seventh-grade classes, students who practised interleaved mathematics problems scored 61% versus 38% after a one-month delay. Both groups had received a mixed review. [Rohrer et al., A Randomized Controlled Trial of Interleaved Mathematics Practice](https://files.eric.ed.gov/fulltext/ED595322.pdf#page=2). Those scores describe that study. We have no comparable outcome data for this course. Our five-question rounds mix distinct lessons from completed chapters and hide the topic until the answer is correct.
- **Use the handbook after recall.** Spacing, retrieval and explanatory questions are part of the [IES practice guide, recommendations 1, 5 and 7](https://ies.ed.gov/ncee/wwc/PracticeGuide/1). The photographed booklet suggested the compact layout. The new guide pairs Burmese cues with notation and a small example. Ask students to reconstruct the rule from memory, then check where it applies. In [065](mcs-review.html#practice-065), setting the common ratio to one makes every term equal. A student who can explain why the usual fraction fails has learned more than its shape.

## A review routine to try

**During the lesson**, ask for a prediction and one sentence of reasoning in Burmese. Compare it with the whiteboard and Python output. Finish with the new question. Students who know the answer should explain why the other choice fails.

**A few days later**, open the downloaded HTML file in a browser, choose the last completed chapter and select **ရောပြီး ဖြေမယ်**. Each round includes the selected chapter and, where available, an earlier one. Questions answered after help return at the end. Progress lasts for that round in the open page. The file runs offline and sends no results.

**Several weeks later**, give a fresh problem without its topic or formula. For example, ask whether a `(4 × 2)` timetable can multiply a `(2 × 3)` table of fares, how many totals there are, and what one total means. Expect a `4 × 3` result and two products per entry. Ask students to invent a case that fails. For a longer task use the [chapter workshops](mcs-practice.md).

Keep a simple tally of first attempts, answers after a hint and explanations that correctly identify a condition. Compare independent explanations on the new problem with those in the lesson. If students can calculate but cannot describe the condition, return to the labelled example and change one input at a time.

## Updating a lesson

Keep the spoken question, choices, hint, explanation and closing cue in the lesson YAML aligned with the numbered entry in `mcs-review.html`. The practice screen and printable notes share that entry. Open **မှတ်စုတို** and use **၁၆ မျက်နှာ ပုံနှိပ်မယ်** to refresh the pocket guide with Chrome’s Save as PDF, A4 at 100%, background graphics on and browser headers off. Check page 6 for the illustrated matrix. Run the [Studio authoring checks](lesson-script-authoring.md) for the YAML and its Director sidecar.
