import { mountSceneLights } from "./scene-lights.js";

const clamp = (value) => Math.max(0, Math.min(1, value));
const ease = (value) => value * value * (3 - 2 * value);
const phase = (value, start, end) => ease(clamp((value - start) / (end - start)));
const panoramaWidth = 941;
const compositionTop = 124;
const foregroundBottom = 554;
const broadcastStop = .22;
const closedViewWidth = 124;

function windPath(from, to, progress) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.max(1, Math.hypot(dx, dy));
  const arc = Math.sin(Math.PI * progress);
  const turn = arc * Math.sin(2 * Math.PI * progress);
  const sway = Math.min(64, distance * .25) * turn;
  return {
    x: from.x + dx * progress - dy * sway / distance,
    y: from.y + dy * progress + dx * sway / distance - Math.min(34, distance * .15) * arc ** 2,
    angle: 14 * turn,
  };
}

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
  const blendLights = mountSceneLights(background);
  const heading = scene.querySelector(".scene-title");
  const captions = stage.querySelector(".gift-caption-row");
  const announcement = stage.querySelector(".announcement");
  const heroContent = announcement.parentElement;
  const broadcastLayer = stage.querySelector(".story-broadcast");
  const broadcast = document.querySelector("#broadcast");
  const chat = document.querySelector("#chat");
  const broadcastHome = broadcast.parentElement;
  const main = section.parentElement;
  const delivery = main.querySelector(".chat-delivery");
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

  function drawBroadcast(progress) {
    const flight = phase(progress, .008, .178);
    const videoFade = phase(progress, .092, .127) * (1 - phase(progress, .28, .355));
    const videoContent = phase(progress, .125, .168);
    const origin = {
      x: heroContent.offsetLeft + announcement.offsetLeft + announcement.offsetWidth / 2,
      y: heroContent.offsetTop + announcement.offsetTop + announcement.offsetHeight / 2,
    };
    const videoCenter = panelCenter(broadcastLayer, broadcast);
    const pose = windPath(origin, videoCenter, flight);
    const videoScale = announcement.offsetWidth / broadcast.offsetWidth;
    const grow = 1 + (1 / videoScale - 1) * flight;
    announcement.style.transform = flight
      ? `translate(${pose.x - origin.x}px, ${pose.y - origin.y}px) rotate(${pose.angle}deg) scale(${grow})`
      : "";
    section.style.setProperty("--announcement-opacity", 1 - phase(progress, .119, .151));
    announcement.style.setProperty("--announcement-copy", 1 - phase(progress, .071, .105));
    paintPanel(broadcastLayer, broadcast, videoFade, videoFade > .97,
      `translate(${pose.x - videoCenter.x}px, ${pose.y - videoCenter.y}px) rotate(${pose.angle}deg) scale(${videoScale + (1 - videoScale) * flight})`);
    broadcast.style.setProperty("--video-content", videoContent);
  }

  function drawDelivery(progress, camera) {
    const releaseTop = section.getBoundingClientRect().bottom - stage.offsetHeight;
    const chatBox = chat.getBoundingClientRect();
    const available = chatBox.top - releaseTop;
    const landing = available - player.offsetHeight - 28;
    const flight = progress < 1 ? 0 : phase(stickyTop() - releaseTop, 0, landing);
    const reveal = phase(flight, .69, .97);
    chat.inert = reveal < .97;
    chat.style.setProperty("--chat-opacity", reveal);
    delivery.hidden = !flight || flight >= 1;
    if (delivery.hidden) return;

    const mainBox = main.getBoundingClientRect();
    const floor = Math.max(441 * camera.scaleY - camera.y, captions.offsetTop + captions.offsetHeight);
    const start = { x: 512 * camera.scale - camera.x, y: releaseTop - mainBox.top + floor + 28 };
    const end = { x: chatBox.left - mainBox.left + chatBox.width / 2, y: chatBox.top - mainBox.top + chatBox.height * .18 };
    const pose = windPath(start, end, flight);
    const scale = .24 + .76 * flight;
    delivery.style.opacity = phase(flight, 0, .13) * (1 - phase(flight, .69, .94));
    delivery.style.transform = `translate(${pose.x}px, ${Math.max(start.y, pose.y)}px) translateX(-50%) rotate(${pose.angle}deg) scale(${scale})`;
  }

  function draw() {
    scheduled = 0;
    const width = scene.clientWidth;
    const height = scene.clientHeight;
    if (!width || !height) return;
    const progress = enabled ? clamp((stickyTop() - section.getBoundingClientRect().top) / travel()) : 0;
    const giftsProgress = clamp((progress - .345) / .42);
    const zoom = phase(giftsProgress, 0, .58);
    const closeWidth = closedViewWidth;
    const cropWidth = panoramaWidth * (closeWidth / panoramaWidth) ** zoom;
    const position = (panoramaWidth - cropWidth) / (panoramaWidth - closeWidth);
    const scale = width / cropWidth;
    const x = (panoramaWidth / 2) * scale - width / 2;
    const initialScale = width / panoramaWidth;
    const headerHeight = masthead.offsetHeight + player.offsetHeight;
    const available = height - Math.min(headerHeight, height / 2);
    // Keep the entire snowy foreground visible while leaving the artwork's title below the player.
    const initialScaleY = !narrow.matches && foregroundBottom * initialScale > height
      ? Math.min(initialScale, available / (foregroundBottom - compositionTop))
      : initialScale;
    const initialY = Math.max(0, foregroundBottom * initialScaleY - height);
    const scaleY = Math.min(scale, height / 71) + (initialScaleY - initialScale) * (1 - position);
    const y = initialY * (1 - position) + position * Math.max(0, 410.8 * scaleY - height / 2);
    world.style.transform = `translate(${-x}px, ${-y}px) scale(${scale}, ${scaleY})`;
    const closeUp = phase(giftsProgress, .065, .215);
    background.style.opacity = closeUp;
    blendLights(closeUp);
    heading.style.opacity = phase(giftsProgress, .41, .58);
    section.style.setProperty("--hero-visibility", 1 - phase(giftsProgress, .045, .36));
    const snowBelowGifts = height - (441.4 * scaleY - y) - 4;
    const blend = phase(giftsProgress, .35, .58) * Math.max(0, Math.min(height * .14, 100, snowBelowGifts));
    section.style.setProperty("--snow-blend", `${blend}px`);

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

    const reveal = phase(giftsProgress, .79, .92);
    captions.hidden = !reveal;
    captions.inert = reveal < .95;
    captions.style.opacity = reveal;
    captions.style.setProperty("--row-left", `${410 * scale - x}px`);
    captions.style.setProperty("--row-top", `${422 * scaleY - y}px`);
    captions.style.setProperty("--row-width", `${117 * scale}px`);
    captions.style.setProperty("--row-height", `${19 * scaleY}px`);
    captions.style.setProperty("--row-gap", `${3 * scale}px`);
    if (enabled) {
      drawBroadcast(progress);
      drawDelivery(progress, { scale, scaleY, x, y });
    }
  }

  function requestDraw() {
    if (!scheduled) scheduled = requestAnimationFrame(draw);
  }

  function applyPreference() {
    enabled = !reduced.matches && !short.matches;
    section.classList.toggle("story-motion", enabled);
    document.documentElement.classList.toggle("has-story", enabled);
    const destination = enabled ? broadcastLayer : broadcastHome;
    if (broadcast.parentElement !== destination) destination.append(broadcast);
    broadcastLayer.hidden = !enabled;
    if (!enabled) {
      announcement.style.transform = "";
      announcement.style.removeProperty("--announcement-copy");
      broadcast.style.transform = "";
      broadcast.style.removeProperty("--video-content");
      section.style.removeProperty("--announcement-opacity");
      chat.style.removeProperty("--chat-opacity");
      chat.inert = false;
      delivery.hidden = true;
    }
    draw();
  }

  function goTo(id, focus = true) {
    const panel = document.getElementById(id);
    if (enabled && id === "broadcast") {
      window.scrollTo({ top: window.scrollY + section.getBoundingClientRect().top - stickyTop() + broadcastStop * travel(), behavior: "instant" });
    } else {
      panel.scrollIntoView();
    }
    draw();
    if (focus) panel.querySelector("h2").focus({ preventScroll: true });
  }

  function goToHash() {
    const id = location.hash.slice(1);
    if (id === "chat" || id === "broadcast") goTo(id, false);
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
