import { pointFirst } from "./point-first.js";

const get = (id) => document.getElementById(id);
const { steps, pictures, id, topic, practice } = JSON.parse(get("steps").textContent);
const root = get("visual");
const editor = "../index.html#" + id;
const part = get("part"),
  seek = get("seek");
get("edit").href = editor;
get("title").textContent = id + "  /  " + topic;
document.title = id + " · " + topic + " · Algorithms";
seek.max = steps.length;
let cursor = -1;

for (const [i, step] of steps.entries()) {
  if (steps[i - 1]?.chapter === step.chapter) continue;
  part.add(new Option(part.length + 1 + "   ·   " + step.chapter, String(i)));
}
function node(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}
function code(step) {
  const panel = node("div", step.read ? "code sweep" : "code");
  panel.append(node("strong", "", step.file));
  for (const [i, [prefix, chosen, after]] of step.rows.entries()) {
    const row = node("div", chosen ? "selected" : "");
    const near = step.rows.some((r, n) => r[1] && Math.abs(n - i) <= 1);
    if (!near && step.rows.some((r) => r[1])) row.classList.add("context");
    const line = node("code");
    line.append(prefix);
    if (chosen) line.append(node("mark", "", chosen));
    line.append(after);
    row.append(node("small", "", step.first + i + 1), line);
    panel.append(row);
  }
  root.replaceChildren(panel);
}
function board(step) {
  const panel = node("div", step.read ? "board sweep" : "board");
  panel.append(node("h2", "", step.title));
  for (const pair of step.pairs) {
    const row = node("div", pair.focus >= 0 ? "selected" : "");
    pair.text.forEach((text, i) => row.append(node("span", pair.focus === i ? "focus" : "", text)));
    panel.append(row);
  }
  root.replaceChildren(panel);
}
function place(el, bounds) {
  for (const [name, value] of Object.entries({
    left: bounds.x,
    top: bounds.y,
    width: bounds.width,
    height: bounds.height,
  })) {
    if (value !== undefined) el.style[name] = value * 100 + "%";
  }
}
const zoom = get("zoom"),
  pan = get("pan");
function magnify() {
  const frame = root.querySelector(".figure");
  if (!frame) return;
  const enlarged = frame.cloneNode(true);
  enlarged.removeAttribute("tabindex");
  enlarged.removeAttribute("role");
  pan.replaceChildren(enlarged);
  zoom.showModal();
  // A paper can keep a premise highlighted while pointing at a different row.
  const focus = enlarged.querySelector(".target,.spot") || enlarged.querySelector(".highlight");
  const bounds = (focus || enlarged).getBoundingClientRect();
  const viewport = pan.getBoundingClientRect();
  const left = bounds.left - viewport.left + pan.scrollLeft;
  const top = bounds.top - viewport.top + pan.scrollTop;
  // A long reading starts at the left edge, even when the line won't fit.
  const offset = (bounds.width - pan.clientWidth) / 2;
  pan.scrollLeft = left + (focus ? Math.min(-10, offset) : offset);
  pan.scrollTop = top + (bounds.height - pan.clientHeight) / 2;
}
get("close").onclick = () => zoom.close();
zoom.onclose = () => pan.replaceChildren();
zoom.onclick = (event) => {
  if (event.target === zoom) zoom.close();
};
function picture(step, last) {
  const { src, width, height } = pictures[step.image];
  let frame = root.firstElementChild;
  const stays = frame && last?.image === step.image;
  if (!stays) {
    frame = node("div", "figure " + step.kind);
    frame.setAttribute("role", "button");
    frame.setAttribute("aria-label", "ပုံကြီး ကြည့်မယ်");
    frame.tabIndex = 0;
    frame.onclick = magnify;
    frame.onkeydown = (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        magnify();
      }
    };
    const img = node("img");
    img.src = src;
    img.alt = step.label || step.chapter;
    frame.style.setProperty("--ratio", width / height);
    frame.append(img);
    root.replaceChildren(frame);
  }
  const cue = step.target ? "target" : step.spot ? "spot" : undefined;
  for (const child of frame.querySelectorAll(":scope > div")) {
    if (!cue || !child.classList.contains(cue)) child.remove();
  }
  if (step.highlight) {
    const mark = node("div", "highlight");
    place(mark, step.highlight);
    frame.append(mark);
  }
  if (!cue) return;
  let el = frame.querySelector("." + cue);
  if (!el) {
    el = node("div", cue);
    frame.append(el);
  }
  el.classList.toggle("read", !!step.read);
  el.classList.toggle("click", !!step.click);
  if (step.read) el.replaceChildren(node("i"));
  else el.replaceChildren();
  place(el, step.target || step.spot);
}
const setPractice = pointFirst({ practice, steps, picture, magnify, move, zoom, pan, get });
function show(i) {
  if (cursor === -1) setPractice(false);
  const last = steps[cursor],
    step = steps[i];
  cursor = i;
  seek.value = String(i + 1);
  get("count").textContent = i + 1 + " / " + steps.length;
  part.selectedIndex = [...part.options].findLastIndex((option) => Number(option.value) <= i);
  get("back").disabled = i === 0;
  get("next").textContent = i === steps.length - 1 ? "ကိုယ်တိုင် စမ်းမယ် →" : "နောက်တစ်ဆင့် →";
  get("label").textContent =
    step.kind === "board" ? "Whiteboard" : step.kind === "paper" ? "Book fair  /  PDF" : step.kind;
  get("line").textContent = step.text;
  document.body.classList.toggle("figure-step", step.image !== undefined);
  if (step.kind === "code") code(step);
  else if (step.kind === "board") board(step);
  else picture(step, last);
}
function move(index) {
  if (index === steps.length) {
    location.href = editor;
    return;
  }
  if (!steps[index] || cursor === index) return;
  show(index);
  // The fragment makes a specific teaching moment shareable without adding
  // every click to Back history. Local files can restrict replaceState.
  try {
    history.replaceState(null, "", "#" + steps[index].name);
  } catch {
    location.replace("#" + steps[index].name);
  }
  window.scrollTo(0, 0);
}
function openStep() {
  if (location.hash === "#point-first") {
    cursor = -1;
    document.body.classList.remove("figure-step");
    setPractice(true);
    return;
  }
  const index = steps.findIndex((s) => s.name === location.hash.slice(1));
  show(Math.max(0, index));
}
part.onchange = () => move(Number(part.value));
seek.oninput = () => move(Number(seek.value) - 1);
get("back").onclick = () => move(cursor - 1);
get("next").onclick = () => move(cursor + 1);
document.addEventListener("keydown", (event) => {
  if (
    zoom.open ||
    cursor === -1 ||
    event.target.matches("input,select") ||
    event.altKey ||
    event.metaKey ||
    event.ctrlKey
  )
    return;
  if (event.key === "ArrowLeft") move(cursor - 1);
  if (event.key === "ArrowRight") move(cursor + 1);
});
window.addEventListener("hashchange", openStep);
openStep();
