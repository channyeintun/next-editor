import { trialPanel, workpads } from "./experiments.js";

const get = (id) => document.getElementById(id);
const { lessons, modules, pages } = JSON.parse(get("material").textContent);
const main = document.querySelector("main");
const article = main.querySelector("article");
const nav = document.querySelector("nav");
const mobile = matchMedia("(max-width: 820px)");
const review = "algorithm-design-review.html#";
const groups = [1, 2, 3, 4, 5, 6, 7, 8, 0];
const byId = new Map(lessons.map((item) => [item.id, item]));
const workbook = (g) => `module-0${g}`;
const resources = {
  start: "ပထမမေးခွန်း",
  plan: "၁၂ ပတ် အစီအစဉ်",
  fair: "စာအုပ်ပွဲ",
  key: "စာအုပ်ပွဲ အဖြေ",
  books: "ဖတ်စရာ",
  teach: "ဆရာလမ်းညွှန်",
  pointing: "ညွှန်ပြနည်း",
};

function link(href, title, style) {
  const a = document.createElement("a");
  a.href = href;
  a.textContent = title;
  if (style) a.className = style;
  return a;
}
function label(text) {
  const span = document.createElement("span");
  span.textContent = text;
  return span;
}
function navItem(parent, id, title, badge = "") {
  const a = link("#" + id, title);
  if (badge) a.prepend(label(badge));
  a.dataset.id = id;
  parent.append(a);
}
function shelf() {
  for (const id of ["start", "plan"]) navItem(nav, id, resources[id]);
  for (const g of groups) {
    const part = document.createElement("section");
    part.append(label(modules[g].label));
    for (const lesson of lessons.filter((l) => l.group === g))
      navItem(part, lesson.id, lesson.topic, lesson.id);
    navItem(part, workbook(g), "ပုစ္ဆာရှည် ၅ ပုဒ်", "↳");
    nav.append(part);
  }
  const end = document.createElement("section");
  end.append(label("Project & reading"));
  for (const id of ["fair", "key", "books", "teach", "pointing"]) navItem(end, id, resources[id]);
  end.append(
    link("algorithm-design-practice.pdf", "လက်တွေ့စာအုပ် · PDF"),
    link("algorithm-design-pocket.pdf", "မှတ်စု · PDF"),
  );
  nav.append(end);
  const none = label("မတွေ့သေးပါဘူး။");
  none.hidden = true;
  nav.append(none);
  get("find").oninput = () => {
    const q = get("find").value.trim().toLowerCase();
    for (const a of nav.querySelectorAll("a")) {
      const lesson = byId.get(a.dataset.id);
      a.hidden = ![
        a.textContent,
        a.parentElement.firstElementChild.textContent,
        lesson?.title,
        lesson?.ask,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    }
    for (const section of nav.querySelectorAll("section"))
      section.hidden = !section.querySelector("a:not([hidden])");
    none.hidden = !!nav.querySelector("a:not([hidden])");
  };
}
function menu(open) {
  const shown = mobile.matches && open;
  get("shelf").classList.toggle("open", shown);
  get("shade").hidden = !shown;
  get("menu").setAttribute("aria-expanded", String(shown));
  main.inert = shown;
  if (shown) get("find").focus();
}
function firstPage() {
  article.append(get("start").content.cloneNode(true));
  if (lessons[0].walk) {
    const bar = article.querySelector(".jump");
    bar.querySelector(".primary").remove();
    bar.prepend(link(lessons[0].walk, "အဆင့်ဆင့် လိုက်ကြည့်မယ် →", "primary"), link("#01", "ကိုယ်တိုင် စမ်းမယ်"));
  }
  for (const bet of article.querySelectorAll("#bets button")) {
    bet.onclick = () => {
      const pick = bet.dataset.bet,
        track = article.querySelector(".track");
      for (const choice of article.querySelectorAll("#bets button"))
        choice.setAttribute("aria-pressed", String(choice === bet));
      track.classList.toggle("move", pick === "5");
      track.setAttribute("aria-label", pick === "5" ? "1 2 3 4 5 6" : "2 3 4 5 6 · 1");
      get("hint").textContent =
        pick === "1"
          ? "၁ ကို လက်ထဲ ကိုင်ထားပါ။ ၆ ရွှေ့ပေးပြီးရင် ၅ ကရော လမ်းဖယ်ပေးရဦးမလား။"
          : pick === "6"
            ? "၁ က လက်ထဲမှာ။ စားပွဲပေါ်မှာ ကျန်တဲ့ ကတ်တွေထဲကပဲ ရေကြည့်ပါ။"
            : "ဟုတ်တယ်။ ၂ ကနေ ၆ အထိ တစ်ချပ်စီ ညာဘက် ရွှေ့ပေးရတယ်။ ကတ်ခြောက်ချပ်လုံး ပြောင်းပြန် ရောက်လာရင်ရော။";
    };
  }
  for (const g of groups) {
    const group = link("#" + workbook(g), modules[g].title);
    group.prepend(label(`0${g}   /   ${modules[g].label}`));
    article.querySelector(".modules").append(group);
  }
}
function changePage(links) {
  const bar = document.createElement("footer");
  for (const [route, title] of links) if (route) bar.append(link("#" + route, title));
  article.append(bar);
}
function lessonPage(lesson) {
  const { id, group, links, topic, title, ask, page, recording, seconds } = lesson;
  article.append(get("trial").content.cloneNode(true));
  article.querySelector(".eyebrow").textContent = id + "   /   " + topic;
  article.querySelector("h1").textContent = title;
  const prompt = article.querySelector(".ask");
  prompt.textContent = ask;
  if (id === "02") {
    const note = document.createElement("p");
    note.className = "quiet";
    note.textContent =
      "ဒီမှာ တစ်ရက်မှ မရွေးဘဲ နေလို့ရတယ်။ ပုစ္ဆာရှည် ၃ မှာတော့ အနည်းဆုံး တစ်ရက် ရွေးရမယ်။ ရက်တိုင်း အရှုံးပေါ်ရင် အဖြေ ဘယ်လို ကွာမလဲ။";
    prompt.after(note);
  }
  if (lesson.walk) {
    const paths = document.createElement("div");
    paths.className = "paths";
    paths.append(
      link(lesson.walk, "ဆရာနဲ့ အဆင့်ဆင့် လိုက်ကြည့်မယ် →", "guide"),
      link(lesson.walk + "#point-first", "ပုံပေါ်မှာ ကိုယ်တိုင် ရွေးကြည့်မယ်", "guide"),
    );
    prompt.before(paths);
  }
  const related = article.querySelector(".related");
  related.append(
    link(review + id, "မေးခွန်းသစ်"),
    link(review + "lab/" + id, "ပုံနဲ့ စမ်းမယ်"),
    ...(lesson.problems?.map(({ path, index }) => link("#" + path, "ပုစ္ဆာရှည် " + index)) ?? [
      link("#" + workbook(group), "ပုစ္ဆာရှည်"),
    ]),
  );
  if (page)
    related.append(
      link("algorithm-design-festival.pdf#page=" + page, "ပုံစာရွက် · " + page),
      link(review + "fair/" + id, "စာအုပ်ပွဲ"),
    );
  article.querySelector(".answer div").innerHTML = lesson.notes;
  trialPanel(article, lesson);
  if (recording) {
    const info = document.createElement("p");
    info.className = "quiet";
    const mm = Math.floor(seconds / 60),
      ss = String(seconds % 60).padStart(2, "0");
    const a = link(recording, `▶   ${mm}:${ss}   /   .ne`);
    a.download = "";
    info.append(a, "   အသံမပါတဲ့ စမ်းသပ်သင်ခန်းစာ။ Next Editor ထဲမှာ Import Recording (.ne) ကို သုံးပါ။");
    article.querySelector(".experiment").before(info);
  }
  if (links.length) {
    const line = document.createElement("div");
    line.className = "related";
    line.append(label(group === 0 ? "ပြန်သွားဖို့" : "သင်္ချာ လိုရင်"));
    for (const dest of links) line.append(link("#" + dest, dest + " · " + byId.get(dest).topic));
    article.append(line);
  }
  const i = lessons.indexOf(lesson);
  const before = lessons[i - 1],
    next = lessons[i + 1];
  changePage([
    before && id !== "00a" ? [before.id, "← " + before.id + " " + before.topic] : ["start", "← အစ"],
    id === "28" || !next ? ["fair", "စာအုပ်ပွဲ →"] : [next.id, next.id + " " + next.topic + " →"],
  ]);
}

function bookPage(route) {
  const [id, n] = route.split("/");
  const group = Number(id.slice(-1)),
    number = Number(n || 0);
  const pagination = document.createElement("div");
  pagination.className = "pages";
  for (let i = 0; i < 6; i++) {
    const a = link("#" + (i ? id + "/" + i : id), i ? String(i) : modules[group].label);
    if (number === i) a.setAttribute("aria-current", "page");
    pagination.append(a);
  }
  article.prepend(pagination);
  if (!number) {
    const list = document.createElement("ol");
    list.className = "problems";
    for (let i = 1; i <= 5; i++) {
      const path = id + "/" + i;
      const temp = document.createElement("template");
      temp.innerHTML = pages[path].split("</h2>")[0] + "</h2>";
      const a = link("#" + path, "");
      a.append(...temp.content.querySelector("h2").childNodes);
      const li = document.createElement("li");
      li.append(a);
      list.append(li);
    }
    article.querySelector("h1").after(list);
  }
  const next = groups[groups.indexOf(group) + 1];
  changePage([
    number
      ? [number === 1 ? id : id + "/" + (number - 1), "← " + (number === 1 ? "အကျဉ်း" : number - 1)]
      : ["plan", "← ၁၂ ပတ်"],
    number < 5
      ? [id + "/" + (number + 1), "ပုစ္ဆာ " + (number + 1) + " →"]
      : next
        ? [workbook(next), modules[next].label + " →"]
        : ["fair", "စာအုပ်ပွဲ →"],
  ]);
}
function render() {
  menu(false);
  const requested = location.hash.slice(1);
  const route = Object.hasOwn(pages, requested) || byId.has(requested) ? requested : "start";
  const id = route.split("/")[0];
  article.replaceChildren();
  article.classList.toggle("readings", route === "books");
  if (route === "start") firstPage();
  else if (byId.has(route)) lessonPage(byId.get(route));
  else {
    article.innerHTML = pages[route];
    if (route.startsWith("module-")) bookPage(route);
    if (route === "plan") changePage([["01", "01 · Insertion sort →"]]);
    workpads(article);
  }
  for (const a of nav.querySelectorAll("a")) {
    if (a.dataset.id === id) {
      a.setAttribute("aria-current", "page");
      const item = a.getBoundingClientRect(),
        side = get("shelf");
      if (item.bottom > innerHeight || item.top < 150) side.scrollTop += item.top - innerHeight / 2;
    } else a.removeAttribute("aria-current");
  }
  document.title =
    (byId.get(route)?.topic ?? resources[id] ?? "Module " + Number(id.slice(-1))) +
    " · Algorithm Analysis & Design";
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}

shelf();
get("print").onclick = () => window.print();
get("menu").onclick = () => menu(get("shade").hidden);
get("shade").onclick = () => menu(false);
nav.addEventListener("click", (e) => {
  if (e.target.closest("a")) menu(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !get("shade").hidden) {
    menu(false);
    get("menu").focus();
  }
});
mobile.addEventListener("change", () => menu(false));
window.addEventListener("hashchange", render);
render();
