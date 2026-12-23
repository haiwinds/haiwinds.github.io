import { renderPostDetail } from "./post-detail.js?v=20261202-1";

const shell = document.querySelector(".home-shell");
const initialMain = shell?.querySelector(":scope > main");
const routeModules = {
  "/": [
    "/assets/js/public-posts.js?v=20261202-1",
    "/assets/js/home-carousel.js?v=20261224-1",
  ],
  "/post/": ["/assets/js/public-posts.js?v=20261202-1"],
  "/gallery/": ["/assets/js/gallery.js?v=20261102-3"],
};
let moduleInstance = 0;

if (shell && initialMain) {
  const views = new Map();
  const getKey = (url) => `${url.pathname}${url.search}`;
  const initialUrl = new URL(location.href);
  const initialKey = getKey(initialUrl);
  let activeMain = initialMain;
  let activeKey = initialKey;
  let navigationRequest = 0;
  views.set(initialKey, {
    main: initialMain,
    title: document.title,
    initialized: true,
  });
  history.replaceState(
    { ...history.state, musicRouteKey: initialKey },
    "",
    location.href,
  );

  async function createView(url) {
    const previousTitle = document.title;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`页面请求失败：${response.status}`);
    }

    const page = new DOMParser().parseFromString(await response.text(), "text/html");
    const pageMain = page.querySelector(".home-shell > main");
    if (!pageMain) {
      throw new Error("目标页面不包含博客内容区域。");
    }

    const main = pageMain.cloneNode(true);
    const view = {
      main,
      title: page.title,
      initialized: false,
    };
    if (url.pathname === "/post/view/") {
      const postId = url.searchParams.get("id");
      if (!postId) throw new Error("动态链接无效。");
      await renderPostDetail(main, postId);
      view.title = document.title;
      document.title = previousTitle;
    }
    views.set(getKey(url), view);
    return view;
  }

  async function initializeView(url, view) {
    if (view.initialized) return;
    const scripts = routeModules[url.pathname] || [];
    for (const script of scripts) {
      const moduleUrl = new URL(script, location.origin);
      moduleUrl.searchParams.set("route", String(++moduleInstance));
      await import(moduleUrl.href);
    }
    view.initialized = true;
  }

  async function showView(url, { push = false } = {}) {
    const key = getKey(url);
    if (key === activeKey) return;
    const requestId = ++navigationRequest;
    try {
      const view = views.get(key) || await createView(url);
      if (requestId !== navigationRequest) return;
      activeMain.remove();
      shell.append(view.main);
      activeMain = view.main;
      activeKey = key;
      if (push) {
        history.pushState({ ...history.state, musicRouteKey: key }, "", url);
      }
      const postTitle = url.pathname === "/post/view/"
        ? view.main.querySelector("[data-post-title]")?.textContent.trim()
        : "";
      document.title = postTitle ? `${postTitle} | Haiwind` : view.title;
      for (const link of shell.querySelectorAll(".home-nav a")) {
        const isCurrent = new URL(link.href).pathname === url.pathname;
        link.classList.toggle("is-current", isCurrent);
        if (isCurrent) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      }
      await initializeView(url, view);
      if (requestId !== navigationRequest) return;
      view.main.querySelector(".post-detail-back")?.focus({ preventScroll: true });
    } catch {
      if (push) location.assign(url);
      else location.reload();
    }
  }

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey
      || event.shiftKey || event.altKey) return;
    const link = event.target.closest("a");
    if (!link || link.target || link.hasAttribute("download")) return;

    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin) return;
    if (!["/", "/post/", "/gallery/", "/about/", "/post/view/"].includes(url.pathname)) return;
    if (url.pathname === "/post/view/" && !url.searchParams.has("id")) return;
    if (getKey(url) === getKey(new URL(location.href)) && url.hash) return;
    event.preventDefault();
    showView(url, { push: true });
  });

  document.addEventListener("submit", (event) => {
    if (event.defaultPrevented) return;
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !shell.contains(form)
      || form.method.toLowerCase() !== "get") return;
    const url = new URL(form.action || location.href, location.href);
    if (url.origin !== location.origin
      || !["/", "/post/", "/gallery/", "/about/", "/post/view/"].includes(url.pathname)) return;
    url.search = new URLSearchParams(new FormData(form)).toString();
    event.preventDefault();
    showView(url, { push: true });
  });

  window.addEventListener("popstate", () => {
    showView(new URL(location.href));
  });
}
