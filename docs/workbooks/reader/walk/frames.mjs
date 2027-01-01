import { extractScriptNarration } from "../../../../src/studio/script/markers.ts";
import { resolveEditorPoint } from "../../../../src/studio/editorPoint.ts";
import { insertEdit } from "../experiment.ts";
import { openExamples } from "./preview.mjs";

// Pause anywhere, including before an edit. Always show the version of the
// code that was on screen when the teacher referred to it.
function snippet(file, text, offset, length) {
  const start = text.slice(0, offset).split("\n").length - 1;
  const first = Math.max(0, start - 3);
  const lines = text.split("\n");
  const end = offset + length;
  let pos = lines.slice(0, first).reduce((n, s) => n + s.length + 1, 0);
  const rows = lines.slice(first, text.slice(0, end).split("\n").length + 3).map((line) => {
    const a = Math.min(line.length, Math.max(0, offset - pos));
    const b = Math.min(line.length, Math.max(0, end - pos));
    pos += line.length + 1;
    return [line.slice(0, a), line.slice(a, b), line.slice(b)];
  });
  return { kind: "code", file, first, rows };
}

function board(items, active) {
  const labels = items.filter((item) => item.kind === "text");
  const title = labels[0].text;
  const rows = Map.groupBy(labels.slice(1), (item) => item.y);
  const pairs = Array.from(rows.values(), (row) => {
    const words = row.toSorted((a, b) => a.x - b.x);
    return { text: words.map((t) => t.text), focus: words.findIndex((t) => t.id === active) };
  });
  return { kind: "board", title, pairs };
}

function markerSteps(script) {
  const { scenes } = extractScriptNarration(script);
  return scenes.flatMap(({ markers, tokens, firstTokenIndex }, i) => {
    const { chapter, actions } = script.scenes[i];
    const stops = markers.map(({ name, beforeTokenIndex }, n) => ({
      name,
      chapter,
      text: tokens
        .slice(
          beforeTokenIndex - firstTokenIndex,
          markers[n + 1] ? markers[n + 1].beforeTokenIndex - firstTokenIndex : undefined,
        )
        .join(" "),
      actions: [],
    }));
    const byAnchor = new Map(stops.map((stop) => [stop.name, stop]));
    const after = new Map();
    for (const action of actions) {
      const stop = byAnchor.get(action.at.mark) ?? after.get(action.at.afterAction);
      if (!stop) throw new Error("The reader needs a spoken anchor for " + action.id);
      stop.actions.push(action);
      after.set(action.id, stop);
    }
    return stops;
  });
}

// Each step is independent of time. A learner can return to an earlier
// question without keeping marks, results or typed code from a later step.
export async function frames(browser, script, paper) {
  const { lesson } = script;
  const files = { ...lesson.workspace.files };
  const preview = await openExamples(browser, files);
  const slides = new Map(lesson.slides.map((item) => [item.id, item]));
  const assets = new Map(lesson.whiteboardAssets.map((item) => [item.id, item]));
  const steps = [],
    pictures = [],
    pictureIndex = new Map();
  function picture(kind, shot, fields = {}) {
    if (!pictureIndex.has(shot.src)) {
      pictureIndex.set(shot.src, pictures.length);
      pictures.push(shot);
    }
    return { kind, image: pictureIndex.get(shot.src), ...fields };
  }
  const capture = async (action) => {
    const { shot, target } = await preview.capture(action);
    return picture("preview", shot, {
      target,
      label: action?.target.value,
      click: action?.type === "preview.click",
      read: !!action?.readUntil,
    });
  };
  let current,
    items = [],
    highlight;
  try {
    await preview.load();
    for (const { name, text, chapter, actions } of markerSteps(script)) {
      for (const action of actions) {
        const { target } = action;
        switch (action.type) {
          case "slide.show": {
            const slide = slides.get(action.slideId);
            current = picture(
              "slide",
              {
                width: 1600,
                height: 900,
                src: "data:image/svg+xml;base64," + Buffer.from(slide.content).toString("base64"),
              },
              { label: slide.name },
            );
            break;
          }
          case "slide.point":
            current = {
              kind: "slide",
              image: current.image,
              label: current.label,
              target,
              read: !!action.readUntil,
            };
            break;
          case "whiteboard.apply": {
            if (!action.open && !action.upsertIds?.length) break;
            if (action.clear) items = [];
            const added = action.upsertIds.map((id) => assets.get(id));
            items.push(...added);
            current = board(items, added[0].id);
            break;
          }
          case "whiteboard.point":
            current = board(items, target.assetId);
            break;
          case "preview.open":
          case "slide.close":
            current = await capture();
            break;
          case "preview.point":
          case "preview.click":
            current = await capture(action);
            break;
          case "expect.preview":
            await preview.check(action);
            break;
          case "workspace.openFile":
            current = snippet(action.path, files[action.path], 0, 0);
            break;
          case "editor.point": {
            const code = files[target.file];
            const { offset, error } = resolveEditorPoint(code, target);
            if (error) throw new Error(error);
            current = snippet(target.file, code, offset, target.text.trim().length);
            break;
          }
          case "editor.type": {
            const { at, program } = insertEdit(files[target.file], action);
            files[target.file] = program;
            current = snippet(target.file, program, at, action.text.trimEnd().length);
            await preview.load();
            break;
          }
          case "pdf.show":
            highlight = undefined;
            current = picture("paper", paper);
            break;
          case "pdf.highlight":
            highlight = target;
            current = picture("paper", paper, { highlight });
            break;
          case "pdf.point":
            current = picture("paper", paper, { highlight, spot: target });
            break;
          case "surface.point":
            current = picture("paper", paper, { target: target.region, read: !!action.readUntil });
            break;
        }
      }
      if (!current || !text) throw new Error("Empty step " + name);
      steps.push({
        name,
        text,
        chapter,
        ...current,
        read: actions.some((item) => !!item.readUntil),
      });
    }
    return { steps, pictures };
  } finally {
    await preview.close();
  }
}
