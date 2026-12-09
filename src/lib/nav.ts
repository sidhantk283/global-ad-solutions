/** Whether a public nav link is the current page. `view` is the `?view=` query value. */
export function isNavActive(href: string, pathname: string, view: string | null) {
  if (href.includes("#")) return false;
  const url = new URL(href, "http://localhost");
  if (url.pathname === "/") return pathname === "/";
  const onPath = pathname === url.pathname || pathname.startsWith(`${url.pathname}/`);
  if (!onPath) return false;
  const hrefView = url.searchParams.get("view");
  return hrefView ? view === hrefView : view !== "map";
}
