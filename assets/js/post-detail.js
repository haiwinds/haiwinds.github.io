import {
  getPublicPost,
  publicImageUrl,
  publicVideoUrl,
} from "./supabase.js?v=20261202-1";

function showMessage(status, message, isError = false) {
  status.textContent = message;
  status.classList.toggle("is-error", isError);
  status.hidden = false;
}

function createImageFigure(path, index, images, inline = false) {
  const figure = document.createElement("figure");
  figure.className = "post-detail-photo";
  const imageLink = document.createElement("a");
  imageLink.href = publicImageUrl(path);
  imageLink.target = "_blank";
  imageLink.rel = "noopener noreferrer";
  imageLink.setAttribute("aria-label", `在新窗口查看图片 ${index + 1}`);
  const image = document.createElement("img");
  image.className = "post-detail-image";
  image.src = publicImageUrl(path);
  image.alt = `动态配图 ${index + 1}`;
  image.loading = "lazy";
  image.addEventListener("error", () => {
    if (inline) {
      const error = document.createElement("span");
      error.className = "post-detail-image-error";
      error.textContent = "图片暂时无法加载，请确认图片仍保存在 Supabase Storage 中。";
      figure.replaceChildren(error);
      return;
    }
    figure.remove();
    if (!images.querySelector(".post-detail-photo")) {
      images.textContent = "图片暂时无法加载，请确认图片仍保存在 Supabase Storage 中。";
      images.classList.add("post-detail-image-error");
    }
  }, { once: true });
  imageLink.append(image);
  figure.append(imageLink);
  return figure;
}

function createVideoFigure(path) {
  const figure = document.createElement("figure");
  figure.className = "post-detail-video";
  const video = document.createElement("video");
  video.className = "post-detail-video-player";
  video.src = publicVideoUrl(path);
  video.controls = true;
  video.preload = "metadata";
  video.playsInline = true;
  video.setAttribute("aria-label", "动态视频");
  video.addEventListener("error", () => {
    const error = document.createElement("span");
    error.className = "post-detail-image-error";
    error.textContent = "视频暂时无法加载，请检查 Supabase 视频存储配置。";
    figure.replaceChildren(error);
  }, { once: true });
  figure.append(video);
  return figure;
}

function renderPostBody(body, images, content, postImages) {
  const usedImageIndices = new Set();
  const markerPattern = /\{\{(image|video):([^}]+)\}\}/g;
  let cursor = 0;
  let match;
  while ((match = markerPattern.exec(content))) {
    body.append(document.createTextNode(content.slice(cursor, match.index)));
    let path;
    try {
      path = decodeURIComponent(match[2]);
    } catch {
      path = "";
    }
    if (match[1] === "video" && path) {
      body.append(createVideoFigure(path));
    } else if (match[1] === "image" && postImages.includes(path)) {
      const imageIndex = postImages.indexOf(path);
      body.append(createImageFigure(path, imageIndex, images, true));
      usedImageIndices.add(imageIndex);
    } else {
      body.append(document.createTextNode(match[0]));
    }
    cursor = markerPattern.lastIndex;
  }
  body.append(document.createTextNode(content.slice(cursor)));
  return usedImageIndices;
}

export async function renderPostDetail(container, postId) {
  const status = container.querySelector("[data-post-status]");
  const article = container.querySelector("[data-post-content]");
  const title = container.querySelector("[data-post-title]");
  const date = container.querySelector("[data-post-date]");
  const body = container.querySelector("[data-post-body]");
  const images = container.querySelector("[data-post-images]");

  if (!status || !article || !title || !date || !body || !images) {
    throw new Error("动态详情页面结构不完整。");
  }

  if (!postId || !/^(?:[0-9a-f-]{36}|static-[a-z0-9-]+)$/i.test(postId)) {
    showMessage(status, "动态链接无效。", true);
    return;
  }

  try {
    const post = await getPublicPost(postId);
    if (!post) {
      showMessage(status, "这条动态不存在，或已被作者下架。", true);
      return;
    }

    title.textContent = post.title || "动态";
    body.replaceChildren();
    images.replaceChildren();
    images.classList.remove("post-detail-image-error");
    date.dateTime = post.created_at;
    date.textContent = new Date(post.created_at).toLocaleString("zh-CN", {
      dateStyle: "long",
      timeStyle: "short",
    });
    const inlineImageIndices = renderPostBody(body, images, post.content, post.images);

    for (const [index, path] of post.images.entries()) {
      if (!inlineImageIndices.has(index)) {
        images.append(createImageFigure(path, index, images));
      }
    }

    article.hidden = false;
    status.hidden = true;
    document.title = `${post.title || "动态"} | Haiwind`;
  } catch (error) {
    showMessage(status, `加载动态失败：${error.message}`, true);
  }
}

const detailRoot = document.querySelector(".post-detail-main");
if (detailRoot) {
  renderPostDetail(detailRoot, new URLSearchParams(location.search).get("id"));
}
