import { loadHeritageData } from "../shared/heritage.js";
import { galleryRoutes, routes, routeUrl } from "../shared/routes.js";
import { renderNavigation } from "../shared/navigation.js";

const featuredIds = [1, 4, 9];

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function renderGalleries(container) {
  const directory = element("ul", "", "gallery-list");

  for (const id of galleryRoutes) {
    const { label, description } = routes[id];
    const url = routeUrl(id);
    if (id === "map" && url) {
      const entry = element("a", "", "panel gallery-main");
      entry.href = url;
      entry.dataset.gallery = id;
      const copy = element("div");
      copy.append(element("span", "已开放", "status-label"), element("h3", label), element("p", description));
      entry.append(copy, element("span", "进入地图", "gallery-action"));
      container.append(entry);
      continue;
    }

    const entry = element("li", "", "gallery-row");
    entry.dataset.gallery = id;
    const copy = element("div");
    const title = element("h3");
    if (url) {
      const link = element("a", label, "text-link");
      link.href = url;
      title.append(link);
    } else {
      title.textContent = label;
    }
    copy.append(title, element("p", description));
    entry.append(copy, element("span", url ? "已开放" : "即将开放", "status-label"));
    directory.append(entry);
  }

  container.append(directory);
}

async function renderFeatured(container) {
  try {
    const heritage = await loadHeritageData();
    const projects = featuredIds.map(id => heritage.find(project => project.id === id)).filter(Boolean);
    if (!projects.length) {
      container.replaceChildren(element("p", "暂无精选项目。", "loading-message"));
      return;
    }

    const list = element("div", "", "project-list");
    for (const project of projects) {
      const entry = element("article", "", "project-entry");
      const location = [...new Set([project.province, project.city])].join(" · ");
      entry.append(
        element("p", [project.category, location].filter(Boolean).join(" / "), "project-meta"),
        element("h3", project.name),
        element("p", project.description, "project-description")
      );
      list.append(entry);
    }
    container.replaceChildren(list);
  } catch (error) {
    const message = element("p", "暂时无法加载非遗精选，请刷新页面重试。", "loading-message");
    message.setAttribute("role", "status");
    container.replaceChildren(message);
    console.error("非遗精选加载失败：", error);
  } finally {
    container.setAttribute("aria-busy", "false");
  }
}

for (const link of document.querySelectorAll("[data-route]")) {
  link.href = routeUrl(link.dataset.route);
}
renderNavigation(document.querySelector("[data-navigation]"), "home");
renderGalleries(document.querySelector("#gallery-entries"));
renderFeatured(document.querySelector("#featured-projects"));
