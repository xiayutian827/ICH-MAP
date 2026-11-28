import { loadHeritageData } from "../shared/heritage.js";
import { renderNavigation } from "../shared/navigation.js";
import { routeUrl } from "../shared/routes.js";

const requiredFields = [
  ["name", "项目名称"],
  ["category", "非遗类别"],
  ["province", "省级地区"],
  ["city", "城市与县域"]
];

const compareNames = new Intl.Collator("zh-CN-u-co-pinyin").compare;
const leafletBase = "https://unpkg.com/leaflet@1.9.4/dist/";
const get = id => document.getElementById(`insights-${id}`);
const localityKey = (province, city) => JSON.stringify([province, city]);

function validateProjects(projects) {
  if (!Array.isArray(projects)) {
    throw new Error("非遗数据的根节点应为数组。");
  }

  const ids = new Set();
  for (const [index, project] of projects.entries()) {
    const row = `第 ${index + 1} 条记录`;
    if (!Number.isSafeInteger(project?.id) || project.id < 1) {
      throw new Error(`${row}的项目 ID 无效，应为正整数。`);
    }
    if (ids.has(project.id)) {
      throw new Error(`${row}的项目 ID ${project.id} 重复。`);
    }
    ids.add(project.id);

    for (const [field, label] of requiredFields) {
      if (typeof project[field] !== "string" || !project[field].trim()) {
        throw new Error(`${row}（项目 ID ${project.id}）的${label}应为非空文本。`);
      }
    }
    if (!Number.isFinite(project.latitude) || Math.abs(project.latitude) > 90 ||
        !Number.isFinite(project.longitude) || Math.abs(project.longitude) > 180) {
      throw new Error(`${row}（项目 ID ${project.id}）的经纬度无效。`);
    }
  }
}

function incrementCount(counts, name) {
  counts.set(name, (counts.get(name) ?? 0) + 1);
}

function summarizeProjects(projects) {
  const categories = new Map();
  const provinces = new Map();
  const citiesByProvince = new Map();

  for (const project of projects) {
    const province = project.province;
    incrementCount(categories, project.category);
    incrementCount(provinces, province);

    if (!citiesByProvince.has(province)) citiesByProvince.set(province, new Map());
    incrementCount(citiesByProvince.get(province), project.city);
  }

  return {
    // Validation guarantees a unique project ID for each row.
    projects: projects.length,
    categories,
    provinces,
    citiesByProvince
  };
}

function renderOverview(summary, total) {
  get("project-count").textContent = summary.projects;
  get("category-count").textContent = summary.categories.size;
  get("province-count").textContent = summary.provinces.size;
  get("result-count").textContent = `当前 ${summary.projects} 条 / 全部 ${total} 条`;
}

function renderBars(kind, rows, selected, formatValue, setFilter) {
  const list = get(`${kind}-bars`);
  const maximum = rows.reduce((max, [, count]) => Math.max(max, count), 0);
  const items = rows.map(([name, count]) => {
    const row = document.createElement("li");
    const button = document.createElement("button");
    const isSelected = selected === name;
    button.type = "button";
    button.className = "insights-bar-button";
    button.dataset.value = name;
    button.setAttribute("aria-pressed", String(isSelected));
    button.addEventListener("click", () => {
      setFilter({ [kind]: isSelected ? "" : name });
      const replacement = [...list.querySelectorAll("button")].find(item => item.dataset.value === name);
      (replacement ?? get(`filter-${kind}`)).focus({ preventScroll: true });
    });

    const label = document.createElement("span");
    label.className = "insights-bar-label";
    const nameText = document.createElement("span");
    nameText.className = "insights-bar-name";
    nameText.textContent = name;
    if (isSelected) {
      const badge = document.createElement("small");
      badge.textContent = "已选";
      badge.setAttribute("aria-hidden", "true");
      nameText.append(badge);
    }
    const value = document.createElement("span");
    value.className = "insights-bar-value";
    value.textContent = formatValue(count);
    label.append(nameText, value);

    const track = document.createElement("span");
    track.className = "insights-bar-track";
    track.setAttribute("aria-hidden", "true");
    const fill = document.createElement("span");
    fill.className = "insights-bar-fill";
    fill.style.width = `${count / maximum * 100}%`;
    track.append(fill);

    button.append(label, track);
    row.append(button);
    return row;
  });

  list.replaceChildren(...items);
  get(`${kind}-scale`).textContent = maximum ? `横轴范围 0–${maximum} 条` : "当前筛选没有匹配数据。";
}

function renderLocalities(citiesByProvince) {
  const rows = [];
  for (const province of [...citiesByProvince.keys()].sort(compareNames)) {
    const cities = citiesByProvince.get(province);
    for (const city of [...cities.keys()].sort(compareNames)) {
      const row = document.createElement("tr");
      for (const value of [province, city, cities.get(city)]) {
        row.insertCell().textContent = value;
      }
      rows.push(row);
    }
  }
  get("locality-rows").replaceChildren(...rows);
  get("locality-table").hidden = rows.length === 0;
  get("locality-empty").hidden = rows.length > 0;
}

function renderBreakdown(summary, filters, setFilter) {
  const formatCategory = count => `${count} 条 · ${(count / summary.projects * 100).toFixed(1)}%`;
  renderBars("category", [...summary.categories], filters.category, formatCategory, setFilter);
  const provinces = [...summary.provinces].sort(([nameA, countA], [nameB, countB]) =>
    countB - countA || compareNames(nameA, nameB)
  );
  renderBars("province", provinces, filters.province, count => `${count} 条`, setFilter);
  renderLocalities(summary.citiesByProvince);
}

function setOptions(select, placeholder, options) {
  select.replaceChildren(new Option(placeholder, ""), ...options.map(([value, label]) => new Option(label, value)));
}

function cityOptions(citiesByProvince, selectedProvince) {
  const provinces = selectedProvince ? [selectedProvince] : [...citiesByProvince.keys()].sort(compareNames);
  return provinces.flatMap(province => [...citiesByProvince.get(province).keys()].sort(compareNames).map(city => [
    localityKey(province, city),
    selectedProvince || city === province ? city : `${city}（${province}）`
  ]));
}

function projectLink(route, id, label) {
  const link = document.createElement("a");
  const url = new URL(routeUrl(route));
  url.searchParams.set("id", id);
  link.href = url.href;
  link.className = "text-link";
  link.textContent = label;
  return link;
}

function renderProjects(projects) {
  const rows = projects.map(project => {
    const row = document.createElement("li");
    const detail = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = project.name;
    const metadata = document.createElement("p");
    metadata.textContent = `类别：${project.category} · 省级地区：${project.province} · 城市与县域：${project.city}`;
    detail.append(title, metadata);
    const links = document.createElement("div");
    links.className = "insights-project-links";
    links.append(
      projectLink("encyclopedia", project.id, "查看百科"),
      projectLink("map", project.id, "在地图中查看")
    );
    row.append(detail, links);
    return row;
  });
  get("project-list").replaceChildren(...rows);
  get("projects-empty").hidden = projects.length > 0;
}

function loadLeaflet() {
  const stylesheet = document.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = `${leafletBase}leaflet.css`;
  const script = document.createElement("script");
  script.src = `${leafletBase}leaflet.js`;

  return Promise.all([stylesheet, script].map(asset => new Promise((resolve, reject) => {
    asset.addEventListener("load", resolve, { once: true });
    asset.addEventListener("error", reject, { once: true });
    document.head.append(asset);
  }))).then(() => window.L);
}

function createPointMap(leaflet) {
  const status = get("map-status");
  const map = leaflet.map(get("map"), {
    scrollWheelZoom: false,
    dragging: !leaflet.Browser.touch
  }).setView([35.86, 104.20], 4);
  const tiles = leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19
  });
  let tileFailed = false;
  tiles.on("loading", () => { tileFailed = false; });
  tiles.on("tileerror", () => {
    tileFailed = true;
    status.textContent = "在线底图瓦片加载失败。项目点位、统计和列表仍可使用。";
  });
  tiles.on("load", () => {
    if (!tileFailed) status.textContent = "";
  });
  tiles.addTo(map);

  const points = leaflet.featureGroup().addTo(map);
  const icon = leaflet.divIcon({ className: "insights-map-point", iconSize: [15, 15] });

  return projects => {
    points.clearLayers();
    for (const project of projects) {
      const coordinates = [project.latitude, project.longitude];
      const popup = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = project.name;
      const metadata = document.createElement("p");
      metadata.textContent = `${project.category} · ${project.province} / ${project.city}`;
      popup.append(title, metadata);
      leaflet.marker(coordinates, { icon, title: project.name, alt: project.name })
        .bindPopup(popup, { maxWidth: 210 })
        .addTo(points);
    }
    if (projects.length) map.fitBounds(points.getBounds(), { padding: [22, 22], maxZoom: 7, animate: false });
  };
}

function initializeFilters(projects) {
  const available = summarizeProjects(projects);
  const controls = Object.fromEntries(["category", "province", "city"].map(key => [key, get(`filter-${key}`)]));
  const filters = { category: "", province: "", city: "" };
  let filteredProjects = projects;
  let renderPoints;

  setOptions(controls.category, "全部类别", [...available.categories.keys()].map(name => [name, name]));
  setOptions(controls.province, "全部省级地区", [...available.provinces.keys()].sort(compareNames).map(name => [name, name]));

  function setFilter(changes) {
    Object.assign(filters, changes);
    const cities = cityOptions(available.citiesByProvince, filters.province);
    if (!cities.some(([key]) => key === filters.city)) filters.city = "";
    setOptions(controls.city, "全部城市与县域", cities);
    for (const [key, select] of Object.entries(controls)) {
      select.value = filters[key];
      select.toggleAttribute("data-active", Boolean(filters[key]));
    }

    filteredProjects = projects.filter(project =>
      (!filters.category || project.category === filters.category) &&
      (!filters.province || project.province === filters.province) &&
      (!filters.city || localityKey(project.province, project.city) === filters.city)
    );
    const summary = summarizeProjects(filteredProjects);
    renderOverview(summary, available.projects);
    renderBreakdown(summary, filters, setFilter);
    renderProjects(filteredProjects);
    get("map-empty").hidden = filteredProjects.length > 0;
    renderPoints?.(filteredProjects);
  }

  for (const [key, select] of Object.entries(controls)) {
    select.addEventListener("change", () => setFilter({ [key]: select.value }));
  }
  get("reset").addEventListener("click", () => setFilter({ category: "", province: "", city: "" }));
  setFilter({});
  for (const id of ["metrics", "filters", "breakdown", "projects"]) get(id).hidden = false;

  loadLeaflet().then(leaflet => {
    get("map-status").textContent = "";
    renderPoints = createPointMap(leaflet);
    renderPoints(filteredProjects);
  }).catch(() => {
    get("map").hidden = true;
    get("map-status").textContent = "点位地图暂时无法加载。统计和项目列表仍可使用。";
    renderPoints = undefined;
  });
}

async function initializeInsights() {
  const scope = get("scope");
  scope.textContent = "正在读取本站非遗项目数据…";

  try {
    const projects = await loadHeritageData();
    validateProjects(projects);
    const normalized = projects.map(project => ({
      ...project,
      category: project.category.trim(),
      province: project.province.trim(),
      city: project.city.trim()
    }));
    initializeFilters(normalized);
    scope.textContent = `统计范围为本站收录的 ${normalized.length} 条非遗项目记录。`;
  } catch (error) {
    scope.textContent = "";
    const message = get("error");
    message.hidden = false;
    message.textContent = `无法显示统计数据。${error.message}`;
  }
}

renderNavigation(document.querySelector("[data-navigation]"), "insights");
initializeInsights();
