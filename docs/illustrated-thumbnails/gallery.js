// Keep the original lesson diagrams available behind the finished PNGs.
// A classic script works when the HTML is opened directly from disk.
(() => {
  const { course, prefix } = document.currentScript.dataset;
  const frame = document.getElementById("thumb");
  const image = document.createElement("img");
  image.width = 1280;
  image.height = 720;
  image.style.cssText = "position:absolute;inset:0;z-index:100;display:block";
  frame.append(image);

  const tools = document.createElement("div");
  tools.style.cssText =
    "display:flex;align-items:center;gap:20px;color:white;font:600 16px system-ui";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.style.cssText =
    "cursor:pointer;background:#fff;color:#141925;border:0;border-radius:6px;padding:9px 15px;font:inherit";
  toggle.textContent = "View lesson diagram";
  toggle.onclick = () => {
    const illustrated = image.style.display === "none";
    image.style.display = illustrated ? "block" : "none";
    toggle.textContent = illustrated ? "View lesson diagram" : "View thumbnail";
  };
  const download = document.createElement("a");
  const cover = document.createElement("a");
  cover.href = course + "-thumbnails/course.png";
  cover.textContent = "Course cover";
  download.textContent = "Download thumbnail";
  download.style.color = cover.style.color = "inherit";
  tools.append(toggle, download, cover);
  frame.after(tools);

  window.showIllustration = ({ slug, lines }) => {
    const file = slug.slice(prefix.length + 1) + ".png";
    image.src = download.href = course + "-thumbnails/" + file;
    image.alt = lines.join(" ");
    download.download = file;
  };
})();
