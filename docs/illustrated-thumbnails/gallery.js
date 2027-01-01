// A classic script keeps each gallery usable when opened directly from disk.
(() => {
  const { course, prefix, example = "View lesson diagram" } = document.currentScript.dataset;
  const frame = document.getElementById("thumb");
  const diagram = [...frame.children];
  const editor = document.querySelectorAll("[data-diagram-only]");
  const image = document.createElement("img");
  image.width = 1280;
  image.height = 720;
  image.style.cssText = "position:absolute;inset:0;z-index:100";
  frame.append(image);

  const tools = document.createElement("div");
  tools.lang = "en";
  tools.style.cssText =
    "display:flex;align-items:center;gap:20px;color:white;font:600 16px system-ui";
  function button(label, action) {
    const element = document.createElement("button");
    element.type = "button";
    element.textContent = label;
    element.style.cssText =
      "cursor:pointer;background:#fff;color:#141925;border:0;border-radius:6px;padding:9px 15px;font:inherit";
    element.onclick = action;
    return element;
  }

  let index = 0;
  function move(delta) {
    const target = window.LESSONS[index + delta];
    if (target) window.setThumb({ lesson: target.number ?? target.code });
  }
  const previous = button("Previous", () => move(-1));
  const next = button("Next", () => move(1));
  const position = document.createElement("output");
  position.style.fontVariantNumeric = "tabular-nums";
  const toggle = button(example, () => showDiagram(!image.hidden));
  function showDiagram(visible) {
    image.hidden = visible;
    toggle.textContent = visible ? "View thumbnail" : example;
    // Keep the diagram measurable for text fitting. Only its visible controls
    // should be reachable with a keyboard or screen reader.
    for (const node of diagram) node.inert = !visible;
    for (const node of editor) node.style.display = visible ? "" : "none";
  }
  showDiagram(false);

  const download = document.createElement("a");
  const cover = document.createElement("a");
  cover.href = course + "-thumbnails/course.png";
  cover.textContent = "Course cover";
  download.textContent = "Download thumbnail";
  download.style.color = cover.style.color = "inherit";
  tools.append(previous, position, next, toggle, download, cover);
  frame.after(tools);

  window.showIllustration = ({ slug, lines }) => {
    index = window.LESSONS.findIndex((lesson) => lesson.slug === slug);
    previous.disabled = index === 0;
    next.disabled = index === window.LESSONS.length - 1;
    position.textContent = index + 1 + " of " + window.LESSONS.length;
    const file = (prefix ? slug.slice(prefix.length + 1) : slug) + ".png";
    image.src = download.href = course + "-thumbnails/" + file;
    image.alt = lines.join(" ");
    download.download = file;
  };
})();
