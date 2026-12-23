import {
  listPublicCarouselImages,
  publicImageUrl,
} from "./supabase.js?v=20261224-1";

const hero = document.querySelector("[data-home-hero]");
const slideContainer = hero?.querySelector("[data-home-hero-slides]");
const controls = hero?.querySelector("[data-home-hero-controls]");
const previousButton = controls?.querySelector("[data-home-hero-previous]");
const nextButton = controls?.querySelector("[data-home-hero-next]");
const counter = controls?.querySelector("[data-home-hero-counter]");
const status = hero?.querySelector("[data-home-hero-status]");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let imageUrls = [];
let currentIndex = -1;
let rotationTimer;
let navigationRequest = 0;
const failedImages = new Set();

function updateControls() {
  const hasMultipleImages = imageUrls.length > 1;
  controls.hidden = !hasMultipleImages;
  if (counter && currentIndex >= 0) {
    counter.textContent = `${currentIndex + 1} / ${imageUrls.length}`;
  }
}

function scheduleRotation() {
  clearTimeout(rotationTimer);
  if (reducedMotion.matches || document.hidden || imageUrls.length < 2) return;
  rotationTimer = setTimeout(() => {
    showNextImage(1);
  }, 7000);
}

async function loadImage(index) {
  const image = new Image();
  image.decoding = "async";
  image.alt = "";
  image.src = imageUrls[index];
  await image.decode();
  return image;
}

async function showNextImage(direction) {
  if (!imageUrls.length) return;
  const requestId = ++navigationRequest;
  clearTimeout(rotationTimer);
  for (let step = 1; step <= imageUrls.length; step += 1) {
    const index =
      currentIndex < 0
        ? step - 1
        : (currentIndex + direction * step + imageUrls.length) % imageUrls.length;
    if (failedImages.has(index)) continue;
    try {
      const image = await loadImage(index);
      if (requestId !== navigationRequest) return;
      image.className = "home-hero-slide is-active";
      image.setAttribute("aria-hidden", "true");
      const oldSlides = [
        ...slideContainer.querySelectorAll(".home-hero-slide.is-active"),
      ];
      for (const oldSlide of oldSlides) oldSlide.classList.remove("is-active");
      slideContainer.append(image);
      for (const oldSlide of oldSlides) {
        setTimeout(() => oldSlide.remove(), 1000);
      }
      currentIndex = index;
      if (status) status.textContent = "";
      updateControls();
      scheduleRotation();
      return;
    } catch (error) {
      failedImages.add(index);
      console.error(`Homepage carousel image failed to load: ${imageUrls[index]}`, error);
    }
  }

  if (status) status.textContent = "轮播图片暂时无法加载";
  controls.hidden = true;
}

async function loadCarousel() {
  if (!hero || !slideContainer || !controls) return;

  let images;
  try {
    images = await listPublicCarouselImages();
  } catch (error) {
    console.error("Could not load directly managed homepage carousel images:", error);
    if (status) status.textContent = "轮播图片暂时无法加载，请检查 Supabase 轮播配置";
    return;
  }

  imageUrls = images.map((image) => publicImageUrl(image.path));
  if (!imageUrls.length) {
    return;
  }

  await showNextImage(1);
}

previousButton?.addEventListener("click", () => showNextImage(-1));
nextButton?.addEventListener("click", () => showNextImage(1));

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    clearTimeout(rotationTimer);
  } else {
    scheduleRotation();
  }
});

reducedMotion.addEventListener("change", scheduleRotation);
loadCarousel();
