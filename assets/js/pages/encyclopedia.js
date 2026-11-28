import { loadHeritageData } from "../shared/heritage.js";
import { routeUrl } from "../shared/routes.js";
import { renderNavigation } from "../shared/navigation.js";

const directory = document.querySelector("#directory");
const detail = document.querySelector("#project-detail");
const detailTitle = document.querySelector("#detail-title");
const detailContent = document.querySelector("#detail-content");
const search = document.querySelector("#project-search");
const category = document.querySelector("#project-category");
const status = document.querySelector("#directory-status");
const list = document.querySelector("#project-list");
let projects = [];

function element(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

function region(project) {
  return [...new Set([project.province, project.city].filter(Boolean))].join(" · ");
}

function projectUrl(id) {
  const url = new URL(routeUrl("encyclopedia"));
  url.searchParams.set("id", id);
  return url.href;
}

function renderDirectory() {
  const query = search.value.trim().toLowerCase();
  const selected = category.value;
  const filtered = projects.filter(project =>
    (!selected || project.category === selected) &&
    [project.name, project.city, project.province].some(value => (value ?? "").toLowerCase().includes(query))
  );

  status.textContent = filtered.length ? `共 ${filtered.length} 个项目` : "没有找到匹配的项目。";
  list.replaceChildren(...filtered.map(project => {
    const entry = element("li");
    const link = element("a");
    link.href = projectUrl(project.id);
    link.dataset.projectLink = "";
    const arrow = element("span", "↗");
    arrow.className = "directory-arrow";
    arrow.setAttribute("aria-hidden", "true");
    link.append(element("h3", project.name || "暂无资料"),
      element("p", [project.category, region(project)].filter(Boolean).join(" / ") || "暂无资料"), arrow);
    entry.append(link);
    return entry;
  }));
}

function renderDetail(id) {
  const project = projects.find(item => String(item.id) === id);
  detailTitle.textContent = project?.name || "未找到项目";
  document.querySelector("#detail-category").textContent = project?.category || "";
  detailContent.hidden = !project;
  if (!project) return;

  document.querySelector("#detail-description").textContent = project.description || "暂无资料";

  const facts = [
    ["类别", project.category],
    ["地区", region(project)],
    ["项目编号", project.projectCode],
    ["入选批次", project.batch]
  ];
  document.querySelector("#detail-facts").replaceChildren(...facts.map(([label, value]) => {
    const row = element("div");
    row.append(element("dt", label), element("dd", value || "暂无资料"));
    return row;
  }));

  const source = document.querySelector("#detail-source");
  source.textContent = "官方来源：";
  if (typeof project.source === "string" && /^https?:\/\//i.test(project.source)) {
    const link = element("a", "查看官方来源 ↗");
    link.className = "text-link";
    link.href = project.source;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    source.append(link);
  } else {
    source.append("暂无资料");
  }
}

function renderView(focus = false) {
  const id = new URLSearchParams(location.search).get("id");
  directory.hidden = id !== null;
  detail.hidden = id === null;
  if (id === null) {
    if (focus) document.querySelector("#directory-title").focus();
    return;
  }

  renderDetail(id);
  if (focus) detailTitle.focus();
}

for (const link of document.querySelectorAll("[data-route]")) {
  link.href = routeUrl(link.dataset.route);
}
renderNavigation(document.querySelector("[data-navigation]"), "encyclopedia");

try {
  projects = await loadHeritageData();
  renderDirectory();
  search.addEventListener("input", renderDirectory);
  category.addEventListener("change", renderDirectory);
  document.querySelector("#main").addEventListener("click", event => {
    const link = event.target.closest("a[data-project-link], a[data-directory]");
    if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.pushState(null, "", link.href);
    renderView(true);
  });
  addEventListener("popstate", () => renderView());
  renderView();
} catch (error) {
  status.textContent = "暂时无法加载非遗项目，请刷新后重试。";
  console.error("非遗百科加载失败：", error);
}
