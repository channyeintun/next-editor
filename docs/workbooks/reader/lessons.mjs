import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { experiment } from "./experiment.ts";
import { parseLessonScriptYaml } from "../../../src/studio/script/parseYaml.ts";
import { markdown } from "./markdown.mjs";
import { addRecording } from "./recordings.mjs";

// Carry the completed program and the last pointing gesture into the exercise.
function exercise(script) {
  const files = script.lesson.workspace.files;
  const notes = files["study-notes.md"];
  const [intro, prompt, worked] = notes.split(/\n(?=## (?:ကိုယ်တိုင် စမ်းကြည့်ပါ|နမူနာကို ပြန်တွက်ကြည့်မယ်)\n)/);
  const title = intro.split("\n\n")[1];
  const ask = prompt.split("\n\n")[1];
  const edit = prompt.match(/^3\. (.+)$/m)?.[1];
  if (!title || !ask || !edit || !worked)
    throw new Error("Missing teaching step in " + script.lesson.slug);
  return {
    title,
    ask,
    edit,
    ...experiment(script),
    notes: markdown(worked),
  };
}

export function readCourse(scripts, review, renders, out) {
  const json = review.match(
    /<script type="application\/json" id="course">([\s\S]*?)<\/script>/,
  )?.[1];
  if (!json) throw new Error("Missing course data");
  const { modules, cards } = JSON.parse(json);
  const names = readdirSync(scripts).filter(
    (name) => name.startsWith("algo-") && name.endsWith(".yaml"),
  );
  const recordings = [],
    entries = [];
  const lessons = cards.map(({ id, group, topic, links }) => {
    const name = names.find((file) => file.startsWith(`algo-${id}-`));
    if (!name) throw new Error("Missing script " + id);
    const yaml = readFileSync(join(scripts, name), "utf8");
    const script = parseLessonScriptYaml(yaml);
    const { slug, pdf } = script.lesson;
    const result = { id, group, topic, links, ...exercise(script) };
    if (pdf) result.page = pdf.pages[0];
    if (renders) {
      const record = addRecording(renders, out, slug, yaml);
      recordings.push(record);
      result.recording = record.file;
      result.seconds = Math.round(record.durationMs / 1000);
    }
    entries.push({ script, lesson: result });
    return result;
  });
  return { lessons, modules, recordings, entries };
}
