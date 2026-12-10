const clamp = (value) => Math.max(0, Math.min(1, value));
const ease = (value) => value * value * (3 - 2 * value);
const phase = (value, start, end) => ease(clamp((value - start) / (end - start)));
const panoramaWidth = 941;
const compositionTop = 124;
const foregroundBottom = 554;
const stops = { broadcast: .22, chat: .98 };

function panelCenter(layer, panel) {
  return {
    x: layer.offsetLeft + panel.offsetLeft + panel.offsetWidth / 2,
    y: layer.offsetTop + panel.offsetTop + panel.offsetHeight / 2,
  };
}

function paintPanel(layer, panel, opacity, interactive, transform) {
  layer.inert = !interactive;
  layer.style.visibility = opacity ? "visible" : "hidden";
  layer.style.opacity = opacity;
  panel.style.transform = transform;
}

export function mountStory() {
  const section = document.querySelector(".experience");
  const stage = section.querySelector(".hero-stage");
  const scene = section.querySelector(".scene");
  const world = scene.querySelector(".world");
  const masthead = document.querySelector(".masthead");
  const player = document.querySelector("#player");
  const background = scene.querySelector(".tree-focus");
  const heading = scene.querySelector(".scene-title");
  const captions = stage.querySelector(".gift-caption-row");
  const announcement = stage.querySelector(".announcement");
  const heroContent = announcement.parentElement;
  const broadcastLayer = stage.querySelector(".story-broadcast");
  const chatLayer = stage.querySelector(".story-chat");
  const broadcast = document.querySelector("#broadcast");
  const chat = document.querySelector("#chat");
  const panels = [
    { panel: broadcast, layer: broadcastLayer, home: broadcast.parentElement },
    { panel: chat, layer: chatLayer, home: chat.parentElement },
  ];
  const gifts = [...scene.querySelectorAll(".animated-gift")].map((gift, index) => ({
    lid: gift.querySelector(".gift-lid"),
    prize: gift.querySelector(".gift-prize"),
    tinsel: gift.querySelector(".gift-tinsel"),
    inside: gift.querySelector(".gift-inside"),
    restingOffset: [2.4, 2.5, 3.7][index],
  }));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const short = matchMedia("(max-height: 540px)");
  const narrow = matchMedia("(max-width: 900px)");
  let scheduled = 0;
  let enabled = false;

  const stickyTop = () => parseFloat(getComputedStyle(stage).top) || 0;
  const travel = () => section.offsetHeight - stage.offsetHeight;

  function drawPanels(progress, camera) {
    const flight = phase(progress, .008, .16);
    const videoFade = phase(progress, .092, .127) * (1 - phase(progress, .28, .355));
    const videoContent = phase(progress, .125, .168);
    const origin = {
      x: heroContent.offsetLeft + announcement.offsetLeft + announcement.offsetWidth / 2,
      y: heroContent.offsetTop + announcement.offsetTop + announcement.offsetHeight / 2,
    };
    const videoCenter = panelCenter(broadcastLayer, broadcast);
    const videoScale = announcement.offsetWidth / broadcast.offsetWidth;
    const grow = 1 + (1 / videoScale - 1) * flight;
    announcement.style.transform = flight
      ? `translate(${(videoCenter.x - origin.x) * flight}px, ${(videoCenter.y - origin.y) * flight}px) scale(${grow})`
      : "";
    section.style.setProperty("--announcement-opacity", 1 - phase(progress, .099, .132));
    announcement.style.setProperty("--announcement-copy", 1 - phase(progress, .071, .105));
    paintPanel(broadcastLayer, broadcast, videoFade, videoFade > .97,
      `translate(${(origin.x - videoCenter.x) * (1 - flight)}px, ${(origin.y - videoCenter.y) * (1 - flight)}px) scale(${videoScale + (1 - videoScale) * flight})`);
    broadcast.style.setProperty("--video-content", videoContent);

    const launch = phase(progress, .805, .958);
    const chatFade = phase(progress, .81, .858);
    const chatCenter = panelCenter(chatLayer, chat);
    const letterX = 512 * camera.scale - camera.x;
    const letterY = 414 * camera.scaleY - camera.y;
    const letterScale = Math.min(.25, 16 * camera.scale / chat.offsetWidth);
    const lift = 42 * Math.sin(Math.PI * launch);
    const tilt = -13 * (1 - launch);
    paintPanel(chatLayer, chat, chatFade, progress >= .965,
      `translate(${(letterX - chatCenter.x) * (1 - launch)}px, ${(letterY - chatCenter.y) * (1 - launch) - lift}px) rotate(${tilt}deg) scale(${letterScale + (1 - letterScale) * launch})`);
    chat.style.setProperty("--letter-content", phase(progress, .897, .958));
  }

  function draw() {
    scheduled = 0;
    const width = scene.clientWidth;
    const height = scene.clientHeight;
    if (!width || !height) return;
    const progress = enabled ? clamp((stickyTop() - section.getBoundingClientRect().top) / travel()) : 0;
    const giftsProgress = clamp((progress - .345) / .42);
    const zoom = phase(giftsProgress, 0, .58);
    const closeWidth = Math.max(121, 71 * width / height);
    const cropWidth = panoramaWidth * (closeWidth / panoramaWidth) ** zoom;
    const position = (panoramaWidth - cropWidth) / (panoramaWidth - closeWidth);
    const scale = width / cropWidth;
    const x = (panoramaWidth / 2 - 2 * position) * scale - width / 2;
    const initialScale = width / panoramaWidth;
    const headerHeight = masthead.offsetHeight + player.offsetHeight;
    const available = height - Math.min(headerHeight, height / 2);
    // Keep the entire snowy foreground visible while leaving the artwork's title below the player.
    const initialScaleY = !narrow.matches && foregroundBottom * initialScale > height
      ? Math.min(initialScale, available / (foregroundBottom - compositionTop))
      : initialScale;
    const initialY = Math.max(0, foregroundBottom * initialScaleY - height);
    const scaleY = scale + (initialScaleY - initialScale) * (1 - position);
    const y = initialY * (1 - position) + position * Math.max(0, 410.8 * scale - height / 2);
    world.style.transform = `translate(${-x}px, ${-y}px) scale(${scale}, ${scaleY})`;
    background.style.opacity = phase(giftsProgress, .065, .215);
    heading.style.opacity = phase(giftsProgress, .41, .58) * (1 - phase(progress, .84, .94));
    section.style.setProperty("--hero-visibility", 1 - phase(giftsProgress, .045, .36));

    gifts.forEach(({ lid, prize, tinsel, inside, restingOffset }, index) => {
      const start = .585 + .036 * index;
      const open = phase(giftsProgress, start, start + .15);
      const rise = phase(giftsProgress, start + .045, start + .185);
      lid.style.transform = `translateY(${-2.8 * open}px) rotate(${-12 * open}deg)`;
      prize.style.transform = `translateY(${20 * (1 - rise) + restingOffset}px)`;
      prize.style.opacity = phase(rise, .02, .35);
      tinsel.style.transform = `translateY(${5 * (1 - open)}px)`;
      tinsel.style.opacity = phase(open, .28, 1);
      inside.style.transform = `scaleY(${open})`;
    });

    const reveal = phase(giftsProgress, .79, .92) * (1 - phase(progress, .823, .896));
    captions.hidden = !reveal;
    captions.inert = reveal < .95;
    captions.style.opacity = reveal;
    captions.style.setProperty("--row-left", `${410 * scale - x}px`);
    captions.style.setProperty("--row-top", `${422 * scale - y}px`);
    captions.style.setProperty("--row-width", `${117 * scale}px`);
    captions.style.setProperty("--row-height", `${19 * scale}px`);
    captions.style.setProperty("--row-gap", `${3 * scale}px`);
    if (enabled) drawPanels(progress, { scale, scaleY, x, y });
  }

  function requestDraw() {
    if (!scheduled) scheduled = requestAnimationFrame(draw);
  }

  function applyPreference() {
    enabled = !reduced.matches && !short.matches;
    section.classList.toggle("story-motion", enabled);
    document.documentElement.classList.toggle("has-story", enabled);
    for (const { panel, layer, home } of panels) {
      const destination = enabled ? layer : home;
      if (panel.parentElement !== destination) destination.append(panel);
      layer.hidden = !enabled;
      if (!enabled) panel.style.transform = "";
    }
    if (!enabled) {
      announcement.style.transform = "";
      announcement.style.removeProperty("--announcement-copy");
      broadcast.style.removeProperty("--video-content");
      section.style.removeProperty("--announcement-opacity");
      chat.style.removeProperty("--letter-content");
    }
    draw();
  }

  function goTo(id, focus = true) {
    const panel = document.getElementById(id);
    if (enabled) {
      window.scrollTo({ top: window.scrollY + section.getBoundingClientRect().top - stickyTop() + stops[id] * travel(), behavior: "instant" });
      draw();
    } else {
      panel.scrollIntoView();
    }
    if (focus) panel.querySelector("h2").focus({ preventScroll: true });
  }

  function goToHash() {
    const id = location.hash.slice(1);
    if (Object.hasOwn(stops, id)) goTo(id, false);
  }

  function navigate(id) {
    const hash = `#${id}`;
    if (location.hash !== hash) history.pushState(null, "", hash);
    goTo(id);
  }

  for (const link of document.querySelectorAll('a[href="#chat"], a[href="#broadcast"]')) {
    link.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      navigate(link.hash.slice(1));
    });
  }
  scene.classList.add("is-sized");
  reduced.addEventListener("change", applyPreference);
  short.addEventListener("change", applyPreference);
  narrow.addEventListener("change", requestDraw);
  new ResizeObserver(requestDraw).observe(stage);
  addEventListener("scroll", requestDraw, { passive: true });
  addEventListener("hashchange", goToHash);
  applyPreference();
  if (location.hash) addEventListener("load", goToHash, { once: true });
  return navigate;
}
