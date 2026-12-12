import { byId, categories, defaults, findCards, groups, ratios, tools, uses } from "./catalog.js";
import { updateNumbers } from "./dictionary.js";
import { preview, graphPoints, staticFrame } from "./preview.js";
import { composeScenes, durationOf, makePrompt } from "./prompts.js";

const $ = (id) => document.getElementById(id);
const storageKey = "astra-motion-v1";
const preferences = window.matchMedia("(prefers-reduced-motion: reduce)");
const heroCanvas = $("hero-canvas");
const heroItem = byId.get("line");
const editor = $("editor");
const settingsDialog = $("settings");
const queueDialog = $("queue");
const editorCanvas = $("editor-canvas");
const sceneFields = $("editor-fields");
const cardList = $("cards");
const queueList = $("queue-list");
const toast = $("toast");
const pageSize = 9;
let { settings, drafts, queue } = loadState();
let selected;
let editingQueueKey = null;
let values = {};
let detailed = false;
let shouldAnimate = !preferences.matches;
let featuredPlaying = !preferences.matches;
let featuredPosition = preferences.matches ? staticFrame : 0.32;
let lastFrame = 0;
let editorStartedAt = null;
let currentPhoto = null;
let lastPhotoName = "";
let pendingPhoto = 0;
let toastTimer;
let nextCardRender = 0;
const visibleCards = new Set();

function validDraft(id, entry) {
  if (!byId.has(id) || !entry?.values || typeof entry.values !== "object" || Array.isArray(entry.values)) return false;
  if (typeof entry.detailed !== "boolean") return false;
  if (!Object.values(entry.values).every(value => typeof value === "string")) return false;
  const seconds = Number(entry.values.seconds);
  return !entry.values.seconds || (seconds >= 0.5 && seconds <= 120 && Number.isInteger(seconds * 10));
}

function loadState() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
  } catch {
    $("storage-notice").hidden = false;
  }
  const config = saved?.settings || {};
  const seen = new Set();
  const entries = Array.isArray(saved?.queue) ? saved.queue : [];
  return {
    settings: {
      tool: Object.hasOwn(tools, config.tool) ? config.tool : defaults.tool,
      ratio: Object.hasOwn(ratios, config.ratio) ? config.ratio : defaults.ratio,
      mood: typeof config.mood === "string" ? config.mood : "",
      video: typeof config.video === "string" ? config.video : "",
    },
    drafts: Object.fromEntries(Object.entries(saved?.drafts || {}).filter(([id, draft]) => validDraft(id, draft))),
    queue: entries.filter(entry => {
      if (!validDraft(entry?.id, entry) || typeof entry.key !== "string" || !entry.key || seen.has(entry.key)) return false;
      seen.add(entry.key);
      return true;
    }),
  };
}

function saveState() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ settings, drafts, queue }));
    $("storage-notice").hidden = true;
  } catch {
    $("storage-notice").hidden = false;
  }
}

function element(tag, className, content) {
  const node = document.createElement(tag);
  node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

function status(message) {
  clearTimeout(toastTimer);
  const destination = document.querySelector("dialog[open] .dialog-inner") || document.body;
  destination.append(toast);
  toast.textContent = message;
  toastTimer = setTimeout(() => { toast.textContent = ""; }, 2400);
}

async function copyText(text, source) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    status("복사했어요.");
  } catch {
    if (!source) {
      source = $("manual-output");
      source.value = text;
      $("manual-copy").showModal();
    } else {
      status("선택한 문장을 길게 누르거나 Ctrl+C로 복사하세요.");
    }
    source.focus();
    source.select();
  }
}

const observer = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting && target.isConnected) visibleCards.add(target);
    else visibleCards.delete(target);
    target.classList.toggle("visible", isIntersecting);
  }
});

function drawCard(card, elapsed) {
  const canvas = card.querySelector("canvas");
  if (canvas) {
    const item = byId.get(canvas.dataset.lesson);
    const cycle = Math.max(2.2, item.seconds) * 1000;
    preview(canvas, item, (elapsed % cycle) / cycle);
  } else if (card.querySelector("[data-odo],[data-gauge],[data-cd],[data-step],[data-fps],[data-ascii]")) {
    updateNumbers(card, elapsed);
  }
}

function makeCard({ card, selected: initial }) {
  const { original, lessons, group } = card;
  const article = element("article", "card panel");
  article.dataset.key = card.key;
  const body = element("div", "card-body");
  const view = element("div", "view");
  view.setAttribute("aria-hidden", "true");
  const info = element("div", "info");
  const meta = element("div", "meta");
  meta.append(element("span", "category", groups[group]));
  if (original?.recommended) meta.append(element("span", "star", "★ 추천"));
  const title = element("h3", "card-title");
  const english = element("span", "term");
  const description = element("p", "description");
  info.append(meta, title, english, description);
  body.append(view, info);
  const actions = element("div", "card-actions");
  let active = initial;

  function display(item) {
    active = item;
    title.textContent = item.name;
    english.textContent = item.english;
    description.textContent = item.description;
    view.replaceChildren();
    if (item === original) {
      const stage = element("div", "stage");
      // 사전의 고정 템플릿에만 HTML을 사용한다.
      stage.innerHTML = item.demo();
      updateNumbers(stage, 2000);
      view.append(stage);
    } else {
      const canvas = element("canvas", "lesson-demo");
      canvas.width = 440;
      canvas.height = 250;
      canvas.dataset.lesson = item.id;
      preview(canvas, item);
      view.append(canvas);
    }
  }

  if (original && lessons.length) {
    const chooser = element("select", "variant");
    chooser.setAttribute("aria-label", original.name + " 미리보기 선택");
    const formats = [original, ...lessons];
    for (const item of formats) {
      const label = item === original ? "원문 · " + item.name : "실습 · " + item.name;
      chooser.add(new Option(label, item === original ? card.key : "lab:" + item.id));
    }
    chooser.selectedIndex = formats.indexOf(initial);
    chooser.addEventListener("change", () => display(formats[chooser.selectedIndex]));
    article.append(chooser);
  } else if (original) {
    article.append(element("p", "request", original.request));
  }
  if (original) {
    const copy = element("button", "button", "원문 복사");
    copy.type = "button";
    copy.title = original.name + " 사전 프롬프트 복사";
    copy.addEventListener("click", () => copyText(original.prompt));
    actions.append(copy);
  }
  if (lessons.length) {
    const edit = element("button", "button yellow", "장면 편집");
    edit.type = "button";
    edit.addEventListener("click", () => openEditor(active === original ? lessons[0] : active));
    actions.append(edit);
  }
  display(initial);
  article.prepend(body);
  article.append(actions);
  observer.observe(article);
  return article;
}

function pressed(id) {
  return $(id).getAttribute("aria-pressed") === "true";
}

function refreshLibrary(append = false) {
  const filters = {
    query: $("search").value,
    group: $("category").value,
    picks: pressed("picks"),
    editable: pressed("editable"),
    use: $("use-filter").value,
    only3d: $("only-3d").checked,
  };
  const results = findCards(filters);
  if (!append) {
    observer.disconnect();
    visibleCards.clear();
    cardList.replaceChildren();
  }
  const start = cardList.childElementCount;
  const page = results.slice(start, start + pageSize);
  cardList.append(...page.map(makeCard));
  const count = cardList.childElementCount;
  $("result-count").textContent = "효과 " + results.length + "개 중 " + count + "개 표시";
  $("empty-results").hidden = results.length > 0;
  $("load-more").hidden = results.length <= count;
  $("reset-filters").hidden = !Object.values(filters).some(Boolean);
  $("all").setAttribute("aria-pressed", $("reset-filters").hidden);
  if (append) cardList.children[start]?.querySelector("select,button")?.focus();
}

function resetLibrary() {
  $("search").value = "";
  $("category").value = "";
  $("use-filter").value = "";
  $("only-3d").checked = false;
  $("picks").setAttribute("aria-pressed", "false");
  $("editable").setAttribute("aria-pressed", "false");
  refreshLibrary();
  $("search").focus({ preventScroll: true });
}

for (const [key, label] of Object.entries(groups)) $("category").add(new Option(label, key));
for (const [key, label] of Object.entries(uses)) $("use-filter").add(new Option(label, key));
$("n-all").textContent = findCards().length;
for (const id of ["picks", "editable"]) {
  $("n-" + id).textContent = findCards({ [id]: true }).length;
  $(id).addEventListener("click", () => {
    $(id).setAttribute("aria-pressed", !pressed(id));
    refreshLibrary();
  });
}
$("search").addEventListener("input", () => refreshLibrary());
for (const id of ["category", "use-filter", "only-3d"]) {
  $(id).addEventListener("change", () => refreshLibrary());
}
$("all").addEventListener("click", resetLibrary);
$("reset-filters").addEventListener("click", resetLibrary);
$("load-more").addEventListener("click", () => refreshLibrary(true));
$("hero-edit").addEventListener("click", () => openEditor(heroItem));

function makeInput(field) {
  const label = element("label", field.key === "data" || field.key === "title" ? "field-wide" : "");
  label.append(document.createTextNode(field.label));
  if (field.optional) label.append(document.createTextNode(" "), element("small", "", "선택"));
  const input = element("input");
  input.name = field.key;
  input.placeholder = field.example;
  input.type = field.key === "seconds" ? "number" : "text";
  if (field.key === "seconds") {
    input.min = ".5";
    input.max = "120";
    input.step = ".1";
  } else {
    input.maxLength = 230;
  }
  input.value = values[field.key] ?? "";
  label.append(input);
  return label;
}

function editorNotice() {
  const notes = [];
  const examples = selected.fields.filter(field => !field.optional && !values[field.key]?.trim());
  if (examples.length) notes.push("예시값 사용 · " + examples.map(field => field.label).join(", "));
  if ((selected.id === "line" || selected.id === "bars") && values.data?.trim()) {
    const count = graphPoints(values.data).length;
    if (count < 2) notes.push("미리보기에 예시 그래프를 표시해요. 값 두 개 이상을 쉼표로 구분해 주세요.");
    if (count > 7) notes.push("미리보기에서 " + (count - 7) + "개 생략 · 프롬프트에는 모두 포함돼요.");
  }
  $("editor-notice").textContent = notes.join("\n");
  $("editor-notice").hidden = !notes.length;
}

function updateEditor({ redraw = true } = {}) {
  if (!selected) return;
  $("prompt-output").value = makePrompt(selected, values, settings, detailed);
  $("editor-duration").textContent = ratios[settings.ratio] + " · " + durationOf(selected, values) + "초";
  for (const button of editor.querySelectorAll("[data-mode]")) {
    button.setAttribute("aria-pressed", String((button.dataset.mode === "detailed") === detailed));
  }
  editorNotice();
  if (redraw) preview(editorCanvas, selected, staticFrame, values, currentPhoto);
}

function persistDraft() {
  if (!selected || editingQueueKey) return;
  if (!sceneFields.checkValidity()) return;
  drafts[selected.id] = { values, detailed };
  saveState();
}

function clearPhoto() {
  pendingPhoto++;
  currentPhoto = null;
  lastPhotoName = "";
  $("photo-input").value = "";
  $("photo-remove").hidden = true;
}

function openEditor(item, savedScene = null) {
  selected = item;
  editingQueueKey = savedScene?.key ?? null;
  values = { ...(savedScene?.values || drafts[item.id]?.values) };
  detailed = Boolean(savedScene ? savedScene.detailed : drafts[item.id]?.detailed);
  clearPhoto();
  const ratio = settings.ratio.split(":").map(Number);
  editorCanvas.width = ratio[0] >= ratio[1] ? 640 : Math.round(540 * ratio[0] / ratio[1]);
  editorCanvas.height = Math.round(editorCanvas.width * ratio[1] / ratio[0]);
  $("editor-frame").style.aspectRatio = ratio.join(" / ");
  $("editor-category").textContent = categories[item.category] + (item.only3d ? " · 3D" : "");
  $("editor-title").textContent = item.name;
  $("editor-english").textContent = item.english;
  $("editor-desc").textContent = item.description;
  $("photo-control").hidden = !item.fields.some((field) => field.key === "file");
  $("add-scene").textContent = savedScene ? "장면 변경 저장" : "내 장면에 담기";
  sceneFields.replaceChildren(...[
    ...item.fields,
    { key: "start", label: "시작 시점", example: "예: 0:07", optional: true },
    { key: "seconds", label: "재생 길이 (초)", example: String(item.seconds) }
  ].map(makeInput));
  updateEditor();
  editor.showModal();
  editor.scrollTop = 0;
  if (!preferences.matches) startEditor();
  else editorStartedAt = null;
}

function startEditor() {
  editorStartedAt = performance.now();
  preview(editorCanvas, selected, 0, values, currentPhoto);
}

function renderQueue() {
  $("queue-count").textContent = queue.length;
  $("queue-content").hidden = !queue.length;
  $("queue-empty").hidden = Boolean(queue.length);
  const { text, warnings } = composeScenes(queue, settings);
  $("queue-output").value = text;
  $("queue-warnings").hidden = !warnings.length;
  $("queue-warnings").textContent = warnings.join("\n");
  if (!queueDialog.open) return;
  queueList.replaceChildren();
  for (const [index, item] of queue.entries()) {
    const entry = byId.get(item.id);
    const listItem = element("li");
    const row = element("div", "queue-line");
    const name = item.values?.title?.trim() || entry.name;
    const heading = element("strong", "", name);
    if (name !== entry.name) heading.title = entry.name;
    const buttons = element("span", "queue-controls");
    function control(label, action, disabled = false) {
      const button = element("button", "", label);
      button.type = "button";
      button.disabled = disabled;
      button.dataset.action = action;
      button.setAttribute("aria-label", name + " " + label);
      button.addEventListener("click", () => changeQueue(index, action));
      buttons.append(button);
    }
    control("위로", "up", index === 0);
    control("아래로", "down", index === queue.length - 1);
    control("편집", "edit");
    control("삭제", "remove");
    row.append(heading, buttons);
    listItem.append(row);
    queueList.append(listItem);
  }
}

function changeQueue(index, action) {
  const item = queue[index];
  if (action === "edit") {
    queueDialog.close();
    openEditor(byId.get(item.id), item);
    return;
  }
  let target = index;
  if (action === "remove") {
    queue.splice(index, 1);
    target = Math.min(index, queue.length - 1);
  } else {
    target = index + (action === "up" ? -1 : 1);
    [queue[index], queue[target]] = [queue[target], queue[index]];
  }
  saveState();
  renderQueue();
  const row = queueList.children[target];
  (row?.querySelector('[data-action="' + action + '"]:enabled') || row?.querySelector('[data-action="edit"]') || queueDialog.querySelector("[data-close]")).focus();
  status(action === "remove" ? "장면을 뺐어요." : "장면 순서를 바꿨어요.");
}

function setFeaturedButton() {
  const button = $("hero-play");
  button.setAttribute("aria-label", featuredPlaying ? "예제 일시정지" : "예제 재생");
  button.firstElementChild.textContent = featuredPlaying ? "Ⅱ" : "▶";
}

function updateFeatured() {
  preview(heroCanvas, heroItem, featuredPosition, { title: "월별 신청 건수" });
  const scrub = $("hero-scrub");
  scrub.value = Math.round(featuredPosition * 1000);
  const seconds = Math.floor(featuredPosition * heroItem.seconds);
  scrub.setAttribute("aria-valuetext", seconds + "초 / " + heroItem.seconds + "초");
  $("hero-time").textContent = "0:0" + seconds + " / 0:06";
}

function updateMotionButton() {
  $("motion-toggle").setAttribute("aria-pressed", !shouldAnimate);
  $("motion-toggle").textContent = shouldAnimate ? "Ⅱ  목록 미리보기 멈춤" : "▶  목록 미리보기 재생";
  cardList.classList.toggle("paused", !shouldAnimate);
}

function tick(now) {
  const delta = Math.min(50, now - (lastFrame || now));
  lastFrame = now;
  if (editor.open && editorStartedAt !== null) {
    const progress = Math.min(1, Math.max(0, now - editorStartedAt) / (durationOf(selected, values) * 1000));
    preview(editorCanvas, selected, progress, values, currentPhoto);
    if (progress === 1) editorStartedAt = null;
  } else if (!document.querySelector("dialog[open]")) {
    if (featuredPlaying && heroCanvas.getBoundingClientRect().bottom > 0) {
      featuredPosition = (featuredPosition + delta / (1000 * heroItem.seconds)) % 1;
      updateFeatured();
    }
    if (shouldAnimate && now >= nextCardRender) {
      nextCardRender = now + 55;
      for (const card of visibleCards) drawCard(card, now);
    }
  }
  requestAnimationFrame(tick);
}

$("motion-toggle").addEventListener("click", () => {
  shouldAnimate = !shouldAnimate;
  updateMotionButton();
});
preferences.addEventListener("change", (event) => {
  if (!event.matches) return;
  shouldAnimate = false;
  updateMotionButton();
  featuredPlaying = false;
  setFeaturedButton();
  editorStartedAt = null;
  if (editor.open) updateEditor();
});
$("hero-play").addEventListener("click", () => { featuredPlaying = !featuredPlaying; setFeaturedButton(); });
$("hero-scrub").addEventListener("input", (event) => {
  featuredPlaying = false;
  setFeaturedButton();
  featuredPosition = Number(event.target.value) / 1000;
  updateFeatured();
});

for (const button of document.querySelectorAll("[data-close]")) button.addEventListener("click", () => button.closest("dialog").close());
for (const dialog of [editor, settingsDialog, queueDialog]) dialog.addEventListener("close", () => {
  if (toast.parentNode !== document.body && dialog.contains(toast)) {
    toast.textContent = "";
    document.body.append(toast);
  }
});
$("settings-open").addEventListener("click", () => {
  for (const [key, value] of Object.entries(settings)) $(key).value = value;
  settingsDialog.showModal();
});
$("settings-form").addEventListener("submit", (event) => {
  event.preventDefault();
  settings = Object.fromEntries(new FormData(event.target));
  saveState();
  renderQueue();
  settingsDialog.close();
  status("공통 설정을 저장했어요.");
});
function showQueue() {
  queueDialog.showModal();
  renderQueue();
  queueDialog.querySelector("[data-close]").focus();
}
$("queue-open").addEventListener("click", showQueue);
$("copy-queue").addEventListener("click", () => copyText($("queue-output").value, $("queue-output")));
$("download-queue").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob(["\ufeff", $("queue-output").value], { type: "text/plain;charset=utf-8" }));
  const link = element("a");
  link.href = url;
  link.download = "모션랩-프롬프트.txt";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
});
$("copy-install").addEventListener("click", () => copyText($("install-command").textContent));

sceneFields.addEventListener("submit", (event) => event.preventDefault());
sceneFields.addEventListener("input", (event) => {
  values = { ...values, [event.target.name]: event.target.value };
  persistDraft();
  updateEditor({ redraw: editorStartedAt === null });
});
for (const button of editor.querySelectorAll("[data-mode]")) {
  button.addEventListener("click", () => {
    detailed = button.dataset.mode === "detailed";
    persistDraft();
    updateEditor({ redraw: false });
  });
}
$("copy-scene").addEventListener("click", () => {
  if (sceneFields.reportValidity()) copyText($("prompt-output").value, $("prompt-output"));
});
$("add-scene").addEventListener("click", () => {
  if (!sceneFields.reportValidity()) return;
  const previousKey = editingQueueKey;
  const index = queue.findIndex((item) => item.key === previousKey);
  const key = previousKey || crypto.randomUUID?.() || String(Date.now()) + "-" + String(Math.random());
  const saved = { id: selected.id, key, values: { ...values }, detailed };
  if (index >= 0) queue[index] = saved;
  else queue.push(saved);
  saveState();
  renderQueue();
  editor.close();
  if (previousKey) showQueue();
  status(previousKey ? "장면 변경을 저장했어요." : selected.name + " 장면을 담았어요.");
});
$("editor-play").addEventListener("click", startEditor);
editor.addEventListener("close", () => {
  if (editor.open) return;
  editorStartedAt = null;
  clearPhoto();
  if (editingQueueKey && !queueDialog.open) showQueue();
});

$("photo-input").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    event.target.value = "";
    status("이미지 파일을 선택해 주세요.");
    return;
  }
  const request = ++pendingPhoto;
  const url = URL.createObjectURL(file);
  const img = new Image();
  try {
    img.src = url;
    await img.decode();
    if (request !== pendingPhoto || !editor.open) return;
    currentPhoto = img;
    if (!values.file?.trim() || values.file === lastPhotoName) {
      values = { ...values, file: file.name };
      sceneFields.elements.file.value = file.name;
      persistDraft();
    }
    lastPhotoName = file.name;
    $("photo-remove").hidden = false;
    updateEditor({ redraw: editorStartedAt === null });
  } catch {
    if (request === pendingPhoto) status("이 사진을 열 수 없어요. JPG 또는 PNG 파일을 선택해 주세요.");
  } finally {
    URL.revokeObjectURL(url);
  }
});
$("photo-remove").addEventListener("click", () => {
  if (values.file === lastPhotoName) {
    values = { ...values, file: "" };
    sceneFields.elements.file.value = "";
    persistDraft();
  }
  clearPhoto();
  updateEditor({ redraw: editorStartedAt === null });
});

refreshLibrary();
renderQueue();
updateMotionButton();
setFeaturedButton();
updateFeatured();
requestAnimationFrame(tick);
