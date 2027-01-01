// The learner sees the same picture as the teacher, with the answer hidden.
// A small target also has a named button, so shaky taps never count as errors.
function distanceFromChoice(bounds, frame, x, y) {
  const width = bounds.width * frame.width;
  const height = bounds.height * frame.height;
  const dx = x - bounds.x * frame.width;
  const dy = y - bounds.y * frame.height;
  if (bounds.diagonal) {
    // Work in screen pixels so a tap along a slanted road lands on its
    // nearest point, even on a very wide page or in the zoom dialog.
    const t = (dx * width + (height - dy) * height) / (width ** 2 + height ** 2);
    const position = Math.max(0, Math.min(1, t));
    return Math.hypot(dx - position * width, dy - (1 - position) * height);
  }
  return Math.hypot(Math.max(0, -dx, dx - width), Math.max(0, -dy, dy - height));
}

export function pointFirst({ practice, steps, move, picture, magnify, zoom, pan, get }) {
  const { choices, question, answer, crop } = practice;
  const root = get("visual");
  const reason = get("reason");
  const buttons = choices.map(({ label }, i) => {
    const button = document.createElement("button");
    button.textContent = label;
    button.addEventListener("click", () => choose(i));
    get("options").append(button);
    return button;
  });
  get("question").textContent = question;
  get("large").onclick = magnify;
  get("restart").onclick = () => move(0);
  get("explain").onclick = () => move(choices[answer].index);

  let active = false;
  function choose(i) {
    if (zoom.open) zoom.close();
    buttons.forEach((b, n) => b.setAttribute("aria-pressed", String(n === i)));
    const match = i === answer;
    get("practice").dataset.result = match ? "match" : "retry";
    const option = choices[i];
    const step = steps[option.index];
    // Draw the teacher's own box or spot, without extra clues from earlier steps.
    picture({ ...step, target: crop ? option.bounds : step.target, highlight: undefined }, step);
    reason.textContent = (match ? "ဟုတ်တယ်။ " : "ပြန်ကြည့်ပါဦး။ ") + option.feedback;
    // On a short landscape screen keep the diagram beside the explanation
    // and let the learner continue without hunting below the fold.
    const actions = get("practice-actions");
    const { bottom } = actions.getBoundingClientRect();
    if (bottom > innerHeight) {
      const target = bottom - reason.getBoundingClientRect().top > innerHeight ? reason : actions;
      target.scrollIntoView({ block: "nearest" });
    }
  }
  function pick(event) {
    if (!active) return;
    const frame = event.target.closest(".figure");
    if (!frame) return;
    const r = frame.getBoundingClientRect();
    const x = event.clientX - r.left,
      y = event.clientY - r.top;
    // Give small cells room for a fingertip without expanding a hit into
    // the neighbouring answer. An ambiguous tap leaves both choices open.
    const distance = choices.map(({ bounds }) => distanceFromChoice(bounds, r, x, y));
    const best = Math.min(...distance);
    if (best <= 14 && distance[0] !== distance[1]) choose(distance.indexOf(best));
    else if (!zoom.open) magnify();
  }

  pan.addEventListener("click", pick);

  return (open) => {
    active = open;
    get("practice").hidden = get("practice-head").hidden = !open;
    get("narrate").hidden = open;
    document.body.classList.toggle("point-first", open);
    if (!open) return;
    const step = steps[choices[0].index];
    picture({ image: step.image, label: question, kind: step.kind });
    const figure = root.firstElementChild;
    figure.onclick = pick;
    const img = figure.querySelector("img");
    img.alt = question;
    if (crop) {
      const [top, bottom] = crop;
      const fraction = bottom - top;
      const ratio = Number(figure.style.getPropertyValue("--ratio"));
      figure.style.setProperty("--ratio", ratio / fraction);
      figure.style.overflow = "hidden";
      img.style.position = "absolute";
      img.style.height = 100 / fraction + "%";
      img.style.top = (-top * 100) / fraction + "%";
    }
    delete get("practice").dataset.result;
    reason.textContent = "";
    for (const button of buttons) button.setAttribute("aria-pressed", "false");
    window.scrollTo(0, 0);
  };
}
