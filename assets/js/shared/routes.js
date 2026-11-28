const projectRoot = new URL("../../../", import.meta.url);

export const routes = {
  home: { label: "首页", path: "./" },
  map: { label: "非遗地图", path: "pages/map.html", description: "在地图上寻访各地非遗，查看项目与城市的关联。" },
  puzzles: { path: "pages/puzzles.html", label: "非遗拼图馆", description: "通过拖拽和滑块拼图认识传统纹样与工艺。" },
  encyclopedia: { path: "pages/encyclopedia.html", label: "非遗百科", description: "按类别查阅非遗项目、地区与资料来源。" },
  stories: { path: "pages/stories.html", available: true, label: "非遗故事", description: "阅读技艺的来历与各地传承故事。" },
  challenge: { path: "pages/challenge.html", available: true, label: "非遗知识挑战", description: "用问答检验对非遗项目和文化知识的了解。" },
  insights: { path: "pages/insights.html", available: true, label: "非遗数据观察", description: "从类别、地区和批次观察本站收录的项目。" }
};

export const galleryRoutes = ["map", "puzzles", "encyclopedia", "stories", "challenge", "insights"];

export function routeUrl(routeId) {
  const route = routes[routeId];
  return route && route.available !== false ? new URL(route.path, projectRoot).href : null;
}
