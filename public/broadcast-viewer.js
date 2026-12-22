// Keep the live iframe outside the animated story from its first load onward.
// Moving a loaded iframe (including its ancestors) can restart it in Safari.
export function mountBroadcastViewer(screen, { returnToBroadcast, collapse }) {
  const anchor = document.createElement("div");
  anchor.className = "broadcast-screen broadcast-anchor";
  anchor.setAttribute("aria-hidden", "true");
  screen.replaceWith(anchor);

  const viewer = document.createElement("section");
  viewer.className = "broadcast-viewer";
  viewer.setAttribute("aria-label", "Прямой эфир СДЭК FM");
  const controls = document.createElement("div");
  controls.className = "broadcast-viewer-controls";
  const back = document.createElement("button");
  back.type = "button";
  back.textContent = "Развернуть";
  back.setAttribute("aria-label", "Вернуться к большому плееру эфира");
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "Свернуть";
  close.setAttribute("aria-label", "Свернуть закреплённый плеер и приостановить эфир");
  controls.append(back, close);
  viewer.append(screen, controls);
  const footer = document.querySelector(".footer");
  // Share the footer stacking context: above its background, below its support panel.
  footer.append(viewer);

  const radioDock = document.querySelector(".player-dock");
  const masthead = document.querySelector(".masthead");
  const card = anchor.closest(".broadcast");
  let watching = false;
  let scheduled = 0;

  function draw() {
    scheduled = 0;
    const rect = anchor.getBoundingClientRect();
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft || 0;
    const top = viewport?.offsetTop || 0;
    const width = viewport?.width || window.innerWidth;
    const height = viewport?.height || window.innerHeight;
    const bottom = Math.min(top + height, radioDock.getBoundingClientRect().top) - 12;
    let opacity = Number(getComputedStyle(card).getPropertyValue("--video-content") || 1);
    let interactive = true;
    for (let parent = anchor.parentElement; parent; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      opacity *= Number(style.opacity);
      if (style.visibility === "hidden" || style.display === "none" || parent.hidden) opacity = 0;
      if (parent.inert) interactive = false;
    }
    const inPlace = interactive && opacity > .99 && rect.width > 0 &&
      rect.top >= top + 8 && rect.bottom <= bottom &&
      rect.left >= left && rect.right <= left + width;
    const pinned = watching && !inPlace;
    if (!pinned && controls.contains(document.activeElement)) {
      card.querySelector("h2").focus({ preventScroll: true });
    }
    viewer.classList.toggle("is-pinned", pinned);
    controls.hidden = !pinned;
    document.documentElement.classList.toggle("has-broadcast-dock", pinned);

    if (pinned) {
      const footerRect = footer.getBoundingClientRect();
      const footerControls = footer.querySelector(".footer-content").getBoundingClientRect();
      const radioRect = radioDock.getBoundingClientRect();
      // At the page end, the existing footer covers the radio dock. Its empty
      // lower padding can hold the video without covering the footer controls.
      let availableBottom = footerRect.top <= radioRect.top && footerRect.bottom >= radioRect.bottom
        ? top + height - 12 : bottom;
      let y = Math.max(top + 12, masthead.getBoundingClientRect().bottom + 8);
      const preferredHeight = Math.min(560, width - 24, height * .42 * 16 / 9) * 9 / 16 + 48;
      if (footerControls.top < y + preferredHeight && footerControls.bottom > y) {
        const above = footerControls.top - 4 - y;
        const below = availableBottom - footerControls.bottom - 4;
        if (below > above && below >= 88) y = footerControls.bottom + 4;
        else availableBottom = footerControls.top - 4;
      }
      const compact = availableBottom - y < 240;
      viewer.classList.toggle("is-compact", compact);
      const toolbarHeight = compact ? 0 : controls.getBoundingClientRect().height || 48;
      const toolbarWidth = compact ? 96 : 0;
      const videoHeight = Math.max(1, Math.min(height * .42, availableBottom - y - toolbarHeight));
      const videoWidth = Math.max(1, Math.min(560, width - 24 - toolbarWidth, videoHeight * 16 / 9));
      const viewerWidth = videoWidth + toolbarWidth;
      const x = left + width - viewerWidth - 12;
      Object.assign(viewer.style, {
        left: `${x}px`, top: `${y}px`, width: `${viewerWidth}px`,
        opacity: "1", visibility: "visible", pointerEvents: "auto",
      });
      viewer.inert = false;
      document.documentElement.style.setProperty("--broadcast-clearance", `${y + videoWidth * 9 / 16 + toolbarHeight + 12}px`);
    } else {
      viewer.classList.remove("is-compact");
      Object.assign(viewer.style, {
        left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`,
        opacity: String(opacity), visibility: opacity && rect.width ? "visible" : "hidden",
        pointerEvents: interactive && opacity ? "auto" : "none",
      });
      viewer.inert = !interactive || !opacity;
      document.documentElement.style.removeProperty("--broadcast-clearance");
    }
  }

  function requestDraw() {
    if (!scheduled) scheduled = requestAnimationFrame(draw);
  }

  back.addEventListener("click", () => {
    returnToBroadcast();
    requestDraw();
  });
  close.addEventListener("click", () => {
    watching = false;
    collapse();
    draw();
    document.querySelector('[data-dialog="live"]').focus({ preventScroll: true });
  });
  window.addEventListener("scroll", requestDraw, { passive: true });
  window.addEventListener("resize", requestDraw);
  window.visualViewport?.addEventListener("resize", requestDraw);
  window.visualViewport?.addEventListener("scroll", requestDraw, { passive: true });
  const sizes = new ResizeObserver(requestDraw);
  for (const element of [anchor, radioDock, masthead, controls]) sizes.observe(element);
  const motion = new MutationObserver(requestDraw);
  for (const element of [card, document.querySelector(".story-broadcast")]) {
    if (element) motion.observe(element, { attributes: true, attributeFilter: ["style", "inert", "hidden"] });
  }
  draw();
  return {
    watch() { watching = true; requestDraw(); },
    reset() { watching = false; requestDraw(); },
  };
}
