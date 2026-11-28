import { routes, routeUrl } from "./routes.js";

export function renderNavigation(nav, currentPage) {
  const links = [
    { id: "home", label: routes.home.label, href: routeUrl("home") },
    { id: "map", label: routes.map.label, href: routeUrl("map") },
    { id: "puzzles", label: routes.puzzles.label, href: routeUrl("puzzles") },
    { id: "encyclopedia", label: routes.encyclopedia.label, href: routeUrl("encyclopedia") },
    { id: "stories", label: routes.stories.label, href: routeUrl("stories") },
    { id: "challenge", label: routes.challenge.label, href: routeUrl("challenge") },
    { id: "insights", label: routes.insights.label, href: routeUrl("insights") },
    { label: "六大板块", href: new URL("#galleries", routeUrl("home")).href }
  ];

  nav.replaceChildren(...links.map(({ id, label, href }) => {
    const link = document.createElement("a");
    link.href = href;
    link.textContent = label;
    if (id === currentPage) link.setAttribute("aria-current", "page");
    return link;
  }));
}
