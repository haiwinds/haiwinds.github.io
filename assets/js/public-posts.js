import {
  listPublicPosts,
  publicImageUrl,
  searchPublicPosts,
} from "./supabase.js?v=20261202-1";

const feed = document.querySelector("[data-live-feed]");
const status = document.querySelector("[data-live-feed-status]");
const searchForm = document.querySelector("[data-site-search]");
const searchInput = searchForm?.querySelector("input");
let postsLoaded = false;
let defaultPosts = [];
let searchRequest = 0;
let searchTimeout;

function renderFeed(posts) {
  feed.replaceChildren(...posts.map(renderPost));
}

async function searchFeed() {
  if (!postsLoaded || !searchInput || !feed || !status) return;
  const searchTerm = searchInput.value.trim().toLocaleLowerCase("zh-CN");
  const requestId = ++searchRequest;
  if (!searchTerm) {
    renderFeed(defaultPosts);
    status.textContent = defaultPosts.length ? "" : "还没有发布动态。";
    return;
  }

  status.textContent = "正在搜索已发布动态…";
  try {
    const posts = await searchPublicPosts(searchTerm);
    if (requestId !== searchRequest) return;
    renderFeed(posts);
    status.textContent = posts.length ? "" : "没有找到匹配的动态。";
  } catch (error) {
    if (requestId !== searchRequest) return;
    status.textContent = `搜索动态失败：${error.message}`;
  }
}

function renderPost(post) {
  const card = document.createElement("a");
  card.className = "live-post";
  const videoMarker = post.content.match(/\{\{video:([^}]+)\}\}/);
  if (post.images.length || videoMarker) card.classList.add("has-image");
  card.href = `/post/view/?id=${encodeURIComponent(post.id)}`;
  card.setAttribute("aria-label", `查看动态：${post.title || "动态"}`);

  const heading = document.createElement("h3");
  heading.textContent = post.title || "动态";

  if (post.images.length) {
    const gallery = document.createElement("div");
    gallery.className = "live-post-images";
    gallery.dataset.count = String(Math.min(post.images.length, 4));
    let more = null;
    const updateGallery = () => {
      const remaining = gallery.querySelectorAll("img").length;
      gallery.dataset.count = String(Math.min(remaining, 4));
      if (more) {
        const hiddenImages = remaining - 4;
        more.textContent = `+${hiddenImages}`;
        more.hidden = hiddenImages <= 0;
      }
      if (remaining === 0) {
        const fallback = document.createElement("span");
        fallback.className = "live-post-image-error";
        fallback.textContent = "图片暂时无法加载";
        gallery.replaceChildren(fallback);
      }
    };
    for (const [index, path] of post.images.entries()) {
      const image = document.createElement("img");
      image.src = publicImageUrl(path);
      image.alt = `${post.title || "动态"} 配图 ${index + 1}`;
      image.loading = "lazy";
      image.addEventListener("error", () => {
        image.remove();
        updateGallery();
      }, { once: true });
      gallery.append(image);
    }
    if (post.images.length > 4) {
      more = document.createElement("span");
      more.className = "live-post-image-more";
      more.textContent = `+${post.images.length - 4}`;
      gallery.append(more);
    }
    card.append(gallery);
  }

  if (videoMarker) {
    const preview = document.createElement("div");
    preview.className = "live-post-video-preview";
    preview.setAttribute("aria-label", "包含视频，打开动态播放");
    const label = document.createElement("span");
    label.textContent = "视频动态";
    preview.append(label);
    card.append(preview);
  }

  const date = document.createElement("time");
  date.className = "live-post-date";
  date.dateTime = post.created_at;
  date.textContent = new Date(post.created_at).toLocaleString("zh-CN", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const meta = document.createElement("div");
  meta.className = "live-post-meta";
  meta.append(heading, date);
  card.append(meta);

  return card;
}

async function loadFeed() {
  if (!feed || !status) return;
  if (searchInput) {
    searchInput.value = new URLSearchParams(location.search).get("q") || "";
  }
  status.textContent = "正在加载动态…";
  try {
    const requestedLimit = Number(feed.dataset.postLimit);
    const posts = await listPublicPosts(
      Number.isInteger(requestedLimit) && requestedLimit > 0 ? requestedLimit : 6,
    );
    defaultPosts = posts;
    renderFeed(posts);
    postsLoaded = true;
    if (searchInput?.value.trim()) {
      searchFeed();
    } else if (posts.length) {
      status.textContent = "";
    } else {
      status.textContent = "还没有发布动态。";
    }
  } catch (error) {
    status.textContent = `暂时无法加载动态：${error.message}`;
  }
}

searchForm?.addEventListener("submit", (event) => {
  if (!feed) return;
  event.preventDefault();
  clearTimeout(searchTimeout);
  searchFeed();
  document.querySelector("#latest-updates")?.scrollIntoView({ behavior: "smooth" });
});

searchInput?.addEventListener("input", () => {
  searchRequest += 1;
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(searchFeed, 250);
});

loadFeed();
