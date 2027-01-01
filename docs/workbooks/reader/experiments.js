import { trialProgram } from "./experiment.ts";
import { prediction } from "./predict.ts";

// One disposable worker per run. Keep learner code off the reader's
// main thread and use textContent for its output, including thrown errors.
function execute(source, output, run, onSuccess) {
  let url;
  output.hidden = false;
  output.textContent = "တွက်နေတယ်…";
  output.classList.remove("failure");
  run.disabled = true;
  let worker, timer;
  function finish(text, failed = false) {
    if (!run.disabled) return;
    worker?.terminate();
    clearTimeout(timer);
    if (url) URL.revokeObjectURL(url);
    run.disabled = false;
    if (output.hidden) return;
    output.textContent = String(text).slice(0, 5000);
    output.classList.toggle("failure", failed);
    if (!failed) onSuccess?.(output.textContent);
  }
  try {
    const bootstrap = `
    const log=[];
    let passed=0;
    const display=x=>typeof x==="string"?x:JSON.stringify(x,(_,v)=>typeof v==="bigint"?v+"n":v);
    console.log=(...args)=>{if(log.length<50)log.push(args.map(display).join(" ").slice(0,1500))};
    console.assert=(ok,...msg)=>{
      if(!ok)throw Error("Check "+(passed+1)+" failed. "+msg.join(" "));
      passed++;
    };
    try{
      (function(){\n${source}\n})();
      if(passed)log.push("✓  "+passed+" checks passed");
      postMessage({text:log.length?log.join("\\n"):"✓  Finished"});
    }catch(error){postMessage({error:String(error)})}
  `;
    url = URL.createObjectURL(new Blob([bootstrap], { type: "text/javascript" }));
    worker = new Worker(url);
    worker.onmessage = ({ data }) => finish(data?.error || data?.text, !!data?.error);
    worker.onerror = (e) => {
      e.preventDefault();
      finish(e.message || "Use a browser with local worker support.", true);
    };
    timer = setTimeout(() => finish("အချိန်ကြာနေတယ်။ loop နဲ့ input ကို ပြန်စစ်ပါ။", true), 4000);
  } catch (error) {
    finish(error, true);
  }
}

// Keep matching words still and direct the eye to the change in the result.
function compare(output, previous) {
  const parts = output.textContent.split(/(\s+)/);
  const old = previous.split(/(\s+)/);
  let i = 0;
  while (i < parts.length && parts[i] === old[i]) i++;
  let end = parts.length;
  while (end > i && old.length > i && parts[end - 1] === old.at(-1)) {
    end--;
    old.pop();
  }
  if (end <= i) return;
  const mark = document.createElement("mark");
  mark.textContent = parts.slice(i, end).join("");
  output.replaceChildren(parts.slice(0, i).join(""), mark, parts.slice(end).join(""));
}

export function trialPanel(root, lesson) {
  const value = root.querySelector("#value");
  const run = root.querySelector(".run");
  const result = root.querySelector("output");
  const previous = root.querySelector(".previous");
  let last;
  const [test, program] = root.querySelectorAll(".source code");
  const { input, variable, focus, start, trial } = lesson;
  // Wrap a long literal onto its own line before its last digits disappear.
  value.style.setProperty("--digits", input.length);
  value.style.setProperty("--focus", focus);
  root.querySelector(".literal code").textContent = variable + " =";
  root.querySelector("#edit").textContent = lesson.edit;
  program.textContent = lesson.program;
  const before = trial.slice(0, start),
    after = trial.slice(start + input.length);
  function update() {
    test.textContent = before;
    const mark = document.createElement("mark");
    mark.textContent = value.value;
    try {
      // Show the executable JavaScript literal for Burmese numeric input.
      if (/[၀-၉၊−]/u.test(value.value))
        mark.textContent = prediction(lesson.id, input, value.value);
    } catch {
      // Keep a partial edit visible while the learner types.
    }
    test.append(mark, after);
    value.classList.toggle("cue", value.value === input);
    result.hidden = true;
    previous.hidden = !last || last.input === value.value;
    if (!previous.hidden)
      previous.querySelector("code").textContent = last.input + "  →  " + last.answer;
  }
  function reset() {
    last = undefined;
    value.value = input;
    update();
  }
  value.addEventListener("input", update);
  const show = () => {
    if (run.disabled) return;
    let data;
    try {
      data = prediction(lesson.id, input, value.value);
    } catch (error) {
      result.hidden = false;
      result.classList.add("failure");
      result.textContent = error.message;
      return;
    }
    const main = trialProgram(lesson.program, before + data + after);
    execute(`console.log(${main});`, result, run, (answer) => {
      if (!answer) result.textContent = answer = "∅";
      if (last && !previous.hidden) compare(result, last.answer);
      last = { input: value.value, answer };
    });
  };
  run.onclick = show;
  value.onkeydown = (event) => {
    if (event.key === "Enter") show();
  };
  root.querySelector(".reset").onclick = reset;
  reset();
}

// Turn only fenced JavaScript examples into scratchpads. The surrounding
// worked answer stays folded until the learner chooses to open it.
export function workpads(root) {
  for (const block of root.querySelectorAll("pre > .language-js")) {
    const pre = block.parentElement;
    const original = block.textContent.trimEnd();
    const pad = document.createElement("div");
    pad.className = "pad";
    pad.innerHTML = `<div class="commands"><button class="primary run">Run <span>→</span></button><button class="reset">မူလအတိုင်း</button><span>JavaScript</span></div>
    <textarea wrap="off" aria-label="JavaScript" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea><output aria-live="polite" hidden></output>`;
    pre.before(pad);
    pre.classList.add("printed");
    const text = pad.querySelector("textarea");
    const output = pad.querySelector("output");
    const run = pad.querySelector(".run");
    text.value = original;
    text.rows = Math.min(20, original.split("\n").length + 1);
    run.onclick = () => execute(text.value, output, run);
    text.oninput = () => {
      output.hidden = true;
      block.textContent = text.value;
    };
    pad.querySelector(".reset").onclick = () => {
      output.hidden = true;
      text.value = original;
      block.textContent = original;
    };
  }
}
