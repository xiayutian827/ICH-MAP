import { loadHeritageData } from "../shared/heritage.js";
import { loadPuzzleThemes } from "../shared/puzzles.js";
import { routeUrl } from "../shared/routes.js";
import { renderNavigation } from "../shared/navigation.js";

const board = document.querySelector("#puzzle-board");
const themeList = document.querySelector("#theme-list");
const exhibit = document.querySelector("#puzzle-exhibit");
const loading = document.querySelector("#puzzle-loading");
const instructions = document.querySelector("#play-instructions");
const result = document.querySelector("#puzzle-result");
const timer = document.querySelector("#timer");
const moves = document.querySelector("#moves");
const completedImage = document.querySelector("#completed-image");
const preview = document.querySelector("#preview-dialog");
const projectRoot = new URL("../../../", import.meta.url);

const modeButtons = [...document.querySelectorAll("[data-mode]")];
const sizeButtons = [...document.querySelectorAll("[data-size]")];
const params = new URLSearchParams(location.search);
const game = {
  mode: params.get("mode") === "slide" ? "slide" : "drag",
  size: params.get("size") === "4" ? 4 : 3,
  theme: null,
  tiles: [],
  selected: null,
  pointer: null,
  moves: 0,
  startedAt: null,
  clock: null,
  finished: false
};

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function swap(tiles, a, b) {
  [tiles[a], tiles[b]] = [tiles[b], tiles[a]];
}

function isSolved(tiles) {
  return tiles.every((piece, index) => piece === index);
}

function neighbors(index, size) {
  const row = Math.floor(index / size);
  const col = index % size;
  const adjacent = [];
  if (row > 0) adjacent.push(index - size);
  if (col > 0) adjacent.push(index - 1);
  if (col < size - 1) adjacent.push(index + 1);
  if (row < size - 1) adjacent.push(index + size);
  return adjacent;
}

function shuffleTiles(size, mode) {
  const tiles = Array.from({ length: size * size }, (_, index) => index);

  if (mode === "drag") {
    for (let index = tiles.length - 1; index > 0; index--) {
      swap(tiles, index, Math.floor(Math.random() * (index + 1)));
    }
    if (isSolved(tiles)) swap(tiles, 0, 1);
    return tiles;
  }

  // 从完成态出发，只执行合法滑动。将这些滑动倒序执行即可复原。
  let empty = tiles.length - 1;
  let previous = -1;
  for (let step = 0; step < (size === 3 ? 30 : 60); step++) {
    const options = neighbors(empty, size).filter(index => index !== previous);
    const next = options[Math.floor(Math.random() * options.length)];
    swap(tiles, empty, next);
    previous = empty;
    empty = next;
  }
  if (isSolved(tiles)) swap(tiles, empty, neighbors(empty, size)[0]);
  return tiles;
}

function isLocked(index) {
  return game.mode === "drag" && game.tiles[index] === index;
}

function emptyIndex() {
  return game.tiles.indexOf(game.tiles.length - 1);
}

function setPiecePosition(node, piece) {
  const scale = 100 / (game.size - 1);
  node.style.setProperty("--tile-x", `${(piece % game.size) * scale}%`);
  node.style.setProperty("--tile-y", `${Math.floor(piece / game.size) * scale}%`);
}

function renderBoard() {
  const empty = game.mode === "slide" ? emptyIndex() : -1;
  [...board.children].forEach((tile, index) => {
    const piece = game.tiles[index];
    const locked = isLocked(index);
    const blank = index === empty;
    tile.classList.toggle("is-empty", blank);
    tile.classList.toggle("is-locked", locked);
    tile.classList.toggle("is-selected", game.selected === index);
    tile.setAttribute("aria-disabled", String(locked || blank));
    const position = `第 ${Math.floor(index / game.size) + 1} 行第 ${index % game.size + 1} 列`;
    tile.setAttribute("aria-label", blank ? `${position}，空格` : `${position}，碎片 ${piece + 1}${locked ? "，已归位" : ""}`);
    setPiecePosition(tile, piece);
  });
}

function updateTimer() {
  const seconds = game.startedAt === null ? 0 : Math.floor((performance.now() - game.startedAt) / 1000);
  const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
  timer.textContent = `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

function completePuzzle() {
  game.finished = true;
  clearInterval(game.clock);
  updateTimer();
  board.inert = true;
  completedImage.hidden = false;
  result.textContent = `拼图完成！用时 ${timer.textContent}，共 ${game.moves} 步。`;
  if (board.contains(document.activeElement)) document.querySelector("#restart").focus({ preventScroll: true });
}

function movePiece(from, to) {
  if (game.finished || from === to || to === null || isLocked(from) || isLocked(to)) return;
  if (game.mode === "slide" && (to !== emptyIndex() || !neighbors(to, game.size).includes(from))) return;
  if (game.startedAt === null) {
    game.startedAt = performance.now();
    game.clock = setInterval(updateTimer, 200);
  }
  swap(game.tiles, from, to);
  game.selected = null;
  game.moves += 1;
  moves.textContent = String(game.moves);
  renderBoard();
  if (isSolved(game.tiles)) completePuzzle();
}

function activateTile(index) {
  if (game.finished || isLocked(index)) return;
  if (game.mode === "slide") {
    movePiece(index, emptyIndex());
    return;
  }
  if (game.selected !== null && game.selected !== index) {
    movePiece(game.selected, index);
    return;
  }
  game.selected = game.selected === index ? null : index;
  renderBoard();
}

function clearPointer() {
  const interaction = game.pointer;
  game.pointer = null;
  if (!interaction) return;
  interaction.ghost?.remove();
  if (board.hasPointerCapture(interaction.id)) board.releasePointerCapture(interaction.id);
}

function syncControls() {
  for (const button of themeList.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.theme === String(game.theme.projectId)));
  }
  for (const button of modeButtons) button.setAttribute("aria-pressed", String(button.dataset.mode === game.mode));
  for (const button of sizeButtons) button.setAttribute("aria-pressed", String(Number(button.dataset.size) === game.size));

  const url = new URL(location.href);
  url.searchParams.set("id", game.theme.projectId);
  url.searchParams.set("mode", game.mode);
  url.searchParams.set("size", game.size);
  history.replaceState(null, "", url);
}

function restart() {
  clearPointer();
  clearInterval(game.clock);
  game.tiles = shuffleTiles(game.size, game.mode);
  game.moves = 0;
  game.startedAt = null;
  game.selected = null;
  game.finished = false;
  board.inert = false;
  completedImage.hidden = true;
  moves.textContent = "0";
  result.textContent = "";
  updateTimer();

  instructions.textContent = game.mode === "drag"
    ? "拖动碎片交换位置，也可以依次点按两块。已归位的碎片会锁定。"
    : "点按空格旁边的碎片，或将它滑入空格，直到图案复原。";
  board.style.setProperty("--size", game.size);
  board.style.setProperty("--tile-image", `url("${game.theme.imageUrl}")`);
  board.replaceChildren(...game.tiles.map((_, index) => {
    const tile = element("button", "", "puzzle-tile");
    tile.type = "button";
    tile.dataset.index = index;
    return tile;
  }));
  renderBoard();
  syncControls();
}

function selectTheme(theme) {
  game.theme = theme;
  const { project } = theme;
  for (const image of [completedImage, document.querySelector("#theme-art"), document.querySelector("#preview-image")]) {
    image.src = theme.imageUrl;
    image.alt = theme.alt;
  }
  document.querySelector("#image-title").textContent = theme.imageTitle;
  document.querySelector("#preview-caption").textContent = theme.imageTitle;
  document.querySelector("#current-theme").textContent = project.name;
  document.querySelector("#project-meta").textContent = [project.category, ...new Set([project.province, project.city])].filter(Boolean).join(" · ");
  document.querySelector("#project-description").textContent = project.description || "暂无资料";
  const details = new URL(routeUrl("encyclopedia"));
  details.searchParams.set("id", project.id);
  document.querySelector("#project-encyclopedia").href = details.href;

  const source = element("a", "原始图像");
  source.href = theme.source;
  const license = element("a", theme.license);
  license.href = theme.licenseUrl;
  document.querySelector("#art-credit").replaceChildren(
    `${theme.author} · `, source, " · ", license, element("p", theme.adaptation), element("p", theme.note)
  );
  restart();
}

function renderThemes(themes) {
  themeList.replaceChildren(...themes.map(theme => {
    const button = element("button", "", "theme-choice");
    button.type = "button";
    button.dataset.theme = theme.projectId;
    const image = element("img");
    image.src = theme.imageUrl;
    image.alt = "";
    image.width = 96;
    image.height = 96;
    const title = element("span");
    title.append(element("strong", theme.project.name), element("small", theme.project.category));
    button.append(image, title);
    button.addEventListener("click", () => {
      if (theme !== game.theme) selectTheme(theme);
    });
    return button;
  }));
}

board.addEventListener("pointerdown", event => {
  const tile = event.target.closest("[data-index]");
  if (!tile || game.pointer || game.finished || event.button !== 0) return;
  const index = Number(tile.dataset.index);
  if (isLocked(index) || (game.mode === "slide" && index === emptyIndex())) return;
  game.pointer = { id: event.pointerId, index, x: event.clientX, y: event.clientY, tile, ghost: null };
  board.setPointerCapture(event.pointerId);
});

board.addEventListener("pointermove", event => {
  const interaction = game.pointer;
  if (!interaction || event.pointerId !== interaction.id) return;
  if (!interaction.ghost && Math.hypot(event.clientX - interaction.x, event.clientY - interaction.y) > 6) {
    const ghost = element("div", "", "puzzle-tile tile-ghost");
    ghost.style.setProperty("--size", game.size);
    ghost.style.setProperty("--tile-image", `url("${game.theme.imageUrl}")`);
    ghost.style.width = `${interaction.tile.offsetWidth}px`;
    ghost.style.height = `${interaction.tile.offsetHeight}px`;
    ghost.setAttribute("aria-hidden", "true");
    setPiecePosition(ghost, game.tiles[interaction.index]);
    document.body.append(ghost);
    interaction.ghost = ghost;
  }
  if (interaction.ghost) {
    interaction.ghost.style.left = `${event.clientX}px`;
    interaction.ghost.style.top = `${event.clientY}px`;
  }
});

board.addEventListener("pointerup", event => {
  const interaction = game.pointer;
  if (!interaction || event.pointerId !== interaction.id) return;
  const target = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-index]");
  const destination = target && board.contains(target) ? Number(target.dataset.index) : null;
  clearPointer();
  if (!interaction.ghost && destination === interaction.index) {
    activateTile(interaction.index);
  } else {
    movePiece(interaction.index, destination);
  }
});

for (const type of ["pointercancel", "lostpointercapture"]) {
  board.addEventListener(type, event => {
    if (event.pointerId === game.pointer?.id) clearPointer();
  });
}

board.addEventListener("click", event => {
  // 键盘和辅助技术产生的点击没有 Pointer Events。
  const tile = event.target.closest("[data-index]");
  if (event.detail === 0 && tile) activateTile(Number(tile.dataset.index));
});

for (const link of document.querySelectorAll("[data-route]")) link.href = routeUrl(link.dataset.route);
renderNavigation(document.querySelector("[data-navigation]"), "puzzles");

for (const button of modeButtons) button.addEventListener("click", () => {
  if (game.mode !== button.dataset.mode) {
    game.mode = button.dataset.mode;
    restart();
  }
});
for (const button of sizeButtons) button.addEventListener("click", () => {
  const size = Number(button.dataset.size);
  if (game.size !== size) {
    game.size = size;
    restart();
  }
});
document.querySelector("#restart").addEventListener("click", restart);
document.querySelector("#preview").addEventListener("click", () => preview.showModal());

try {
  const [projects, configuredThemes] = await Promise.all([loadHeritageData(), loadPuzzleThemes()]);
  const byId = new Map(projects.map(project => [project.id, project]));
  const themes = configuredThemes.filter(theme => byId.has(theme.projectId) && theme.image).map(theme => ({
    ...theme,
    project: byId.get(theme.projectId),
    imageUrl: new URL(theme.image, projectRoot).href
  }));
  if (!themes.length) throw new Error("没有可用的拼图素材");
  renderThemes(themes);
  selectTheme(themes.find(theme => String(theme.projectId) === params.get("id")) ?? themes[0]);
  loading.hidden = true;
  exhibit.hidden = false;
} catch (error) {
  loading.textContent = "暂时无法加载拼图主题，请刷新页面重试。";
  console.error("非遗拼图馆加载失败：", error);
}
