import { loadHeritageData } from "../shared/heritage.js";
import { renderNavigation } from "../shared/navigation.js";
import { routeUrl } from "../shared/routes.js";

const projectRoot = new URL("../../../", import.meta.url);
const directoryUrl = new URL(location.href);
directoryUrl.search = "";
directoryUrl.hash = "";

const categories = new Map([
  ["", "全部故事"],
  ["craft", "手工技艺"],
  ["performance", "表演艺术"]
]);
const query = new URLSearchParams(location.search);
const requestedCategory = query.get("category");
const selectedCategory = categories.has(requestedCategory) ? requestedCategory : "";
const status = document.querySelector("#stories-status");
const directory = document.querySelector("#story-directory");
const categoryNav = document.querySelector("#story-categories");
const storyCount = document.querySelector("#story-count");
const list = document.querySelector("#story-list");
const detail = document.querySelector("#story-detail");

function element(tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function link(text, url, className = "text-link") {
  const anchor = element("a", text, className);
  anchor.href = url;
  return anchor;
}

async function loadStories() {
  const response = await fetch(new URL("data/stories.json", projectRoot));
  if (!response.ok) throw new Error(`故事资料加载失败（HTTP ${response.status}）`);
  const stories = await response.json();
  if (!Array.isArray(stories)) throw new Error("故事资料应为数组");
  return stories;
}

function storyUrl(category, id) {
  const url = new URL(directoryUrl);
  if (id) url.searchParams.set("id", id);
  if (category) url.searchParams.set("category", category);
  return url;
}

function relatedProjects(story, projectsById) {
  return story.projectIds.map(id => projectsById.get(id)).filter(Boolean);
}

function coverImage(cover, alt = cover.alt) {
  const image = element("img");
  image.src = new URL(cover.image, projectRoot);
  image.alt = alt;
  image.width = 800;
  image.height = 800;
  return image;
}

function renderDirectory(stories, projectsById) {
  for (const [category, label] of categories) {
    const option = link(label, storyUrl(category), "story-category");
    if (category === selectedCategory) option.setAttribute("aria-current", "true");
    categoryNav.append(option);
  }

  const visibleStories = selectedCategory ? stories.filter(story => story.category === selectedCategory) : stories;
  storyCount.textContent = visibleStories.length ? `共 ${visibleStories.length} 篇故事` : "这个分类暂时没有故事。";
  for (const story of visibleStories) {
    const entry = link("", storyUrl(selectedCategory, story.id), "story-entry");
    const copy = element("div");
    copy.append(
      element("p", categories.get(story.category) ?? "", "story-kicker"),
      element("h3", story.title),
      element("p", story.summary, "story-summary"),
      element("p", relatedProjects(story, projectsById).map(project => project.name).join(" · "), "story-projects"),
      element("span", "阅读故事 ↗", "story-card-action")
    );
    entry.append(copy, coverImage(story.cover, ""));
    const item = element("li");
    item.append(entry);
    list.append(item);
  }
  directory.hidden = false;
}

function renderRelatedProjects(story, projectsById) {
  const projects = relatedProjects(story, projectsById);
  const related = element("section", "", "story-related");
  related.append(element("h3", "相关非遗项目"));
  const items = element("ul");
  for (const project of projects) {
    const encyclopediaUrl = new URL(routeUrl("encyclopedia"));
    encyclopediaUrl.searchParams.set("id", project.id);
    const mapUrl = new URL(routeUrl("map"));
    mapUrl.searchParams.set("id", project.id);
    const region = [...new Set([project.province, project.city])].join(" · ");
    const item = element("li");
    const encyclopediaLink = link("查看百科 ↗", encyclopediaUrl);
    encyclopediaLink.setAttribute("aria-label", `查看${project.name}百科`);
    const mapLink = link("在地图中查看 ↗", mapUrl);
    mapLink.setAttribute("aria-label", `在地图中查看${project.name}`);
    const projectInfo = element("div");
    projectInfo.append(
      element("strong", project.name),
      element("p", `${project.category} ｜ ${region}`)
    );
    const actions = element("div");
    actions.append(encyclopediaLink, element("br"), mapLink);
    item.append(projectInfo, actions);
    items.append(item);
  }
  related.append(items);
  return related;
}

function renderDetail(story, projectsById) {
  const title = element("h2", story.title);
  title.id = "story-title";
  const lead = element("div", "", "story-lead");
  const about = element("div");
  about.append(
    element("p", categories.get(story.category) ?? "", "story-kicker"),
    element("p", story.summary, "story-summary")
  );
  const figure = element("figure", "", "story-figure");
  const imageSource = story.sources.find(source => source.id === story.cover.sourceId);
  const caption = element("figcaption");
  caption.append(link(story.cover.caption, imageSource.url));
  if (story.cover.credit) {
    const credit = element("span", `${story.cover.credit} · `, "story-cover-credit");
    credit.append(link(story.cover.license, story.cover.licenseUrl));
    caption.append(credit);
  }
  figure.append(coverImage(story.cover), caption);
  lead.append(about, figure);

  const prose = element("div", "", "story-prose");
  for (const section of story.sections) {
    const chapter = element("section");
    chapter.append(element("h3", section.heading), ...section.paragraphs.map(text => element("p", text)));
    prose.append(chapter);
  }
  const references = element("section", "", "story-references");
  const sources = element("ul");
  for (const source of story.sources) {
    const item = element("li");
    item.append(link(source.title, source.url), ` · ${source.publisher}`);
    sources.append(item);
  }
  references.append(element("h3", "资料来源"), sources);
  prose.append(renderRelatedProjects(story, projectsById), references);

  detail.append(link("← 返回故事目录", storyUrl(selectedCategory)), title, lead, prose);
  document.title = `${story.title}｜非遗故事｜遗脉地图 ICH MAP`;
  detail.hidden = false;
}

document.querySelector("[data-route='home']").href = routeUrl("home");
renderNavigation(document.querySelector("[data-navigation]"), "stories");

try {
  const [stories, projects] = await Promise.all([loadStories(), loadHeritageData()]);
  const projectsById = new Map(projects.map(project => [project.id, project]));
  const id = query.get("id");
  if (id === null) {
    renderDirectory(stories, projectsById);
    status.hidden = true;
  } else {
    const story = stories.find(entry => entry.id === id);
    if (story) {
      renderDetail(story, projectsById);
      status.hidden = true;
    } else {
      status.replaceChildren("未找到该故事。", link("返回故事目录", storyUrl(selectedCategory)));
    }
  }
} catch (error) {
  status.textContent = "暂时无法加载故事和关联项目，请刷新后重试。";
  console.error("非遗故事加载失败：", error);
}
