import { mountSceneLights } from "./scene-lights.js";

const clamp = (value) => Math.max(0, Math.min(1, value));
const ease = (value) => value * value * (3 - 2 * value);
const phase = (value, start, end) => ease(clamp((value - start) / (end - start)));
const panoramaWidth = 941;
const compositionTop = 124;
const foregroundBottom = 554;
const broadcastStop = .22;
const pinEnd = .78;
const closedViewWidth = 124;
const giftCenter = 468.5;
const giftFloor = 441;
const deliveryDuration = 1550;
const chatSlideDuration = 780;

function deliveryPath(from, to, crestY, progress) {
  const controlX = to.x - (from.x - to.x) / 2;
  const remaining = 1 - progress;
  const rise = phase(progress, 0, .5);
  const fall = phase(progress, .5, 1);
  return {
    x: remaining ** 2 * from.x + 2 * remaining * progress * controlX + progress ** 2 * to.x,
    y: from.y + (crestY - from.y) * rise + (to.y - crestY) * fall,
    angle: 2 - 15 * Math.cos(2 * Math.PI * progress) * remaining,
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
  const postcard = announcement.querySelector(".postcard");
  const heroContent = announcement.parentElement;
  const broadcastLayer = stage.querySelector(".story-broadcast");
  const broadcast = document.querySelector("#broadcast");
  const chat = document.querySelector("#chat");
  const archive = document.querySelector("#archive");
  const archiveGifts = [...archive.querySelectorAll(".record")];
  const broadcastHome = broadcast.parentElement;
  const delivery = chat.querySelector(".chat-delivery");
  const envelopeArt = delivery.querySelector(".chat-envelope-art");
  const chatSlot = chat.querySelector(".chat-card-slot");
  const chatPanel = chat.querySelector(".chat-panel");
  const chatTitle = chatPanel.querySelector("h2");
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
  let deliveryStarted = null;
  let deliveryLanded = null;
  let focusChat = false;

  const stickyTop = () => parseFloat(getComputedStyle(stage).top) || 0;
  const travel = () => section.offsetHeight - stage.offsetHeight;

  function drawArchive() {
    if (reduced.matches) return;
    const height = window.innerHeight;
    const range = Math.min(210, height * .28);
    const tops = archiveGifts.map(gift => gift.getBoundingClientRect().top);
    archiveGifts.forEach((gift, index) => {
      const progress = (height * .88 - tops[index]) / range;
      gift.style.setProperty("--record-scroll-open", phase(progress, 0, .8));
      gift.style.setProperty("--record-scroll-rise", phase(progress, .17, 1));
    });
  }

  function drawBroadcast(progress) {
    const flight = phase(progress, .008, .178);
    const videoFade = phase(progress, .092, .127) * (1 - phase(progress, .28, .355));
    const videoContent = phase(progress, .125, .168);
    const origin = {
      x: heroContent.offsetLeft + announcement.offsetLeft + postcard.offsetLeft + postcard.offsetWidth / 2,
      y: heroContent.offsetTop + announcement.offsetTop + postcard.offsetTop + postcard.offsetHeight / 2,
    };
    const videoCenter = panelCenter(broadcastLayer, broadcast);
    const dx = videoCenter.x - origin.x;
    const dy = videoCenter.y - origin.y;
    const videoScale = postcard.offsetWidth / broadcast.offsetWidth;
    const grow = 1 + (1 / videoScale - 1) * flight;
    postcard.style.transform = flight
      ? `translate(${dx * flight}px, ${dy * flight}px) scale(${grow}) rotate(-3.5deg)`
      : "";
    section.style.setProperty("--announcement-opacity", 1 - phase(progress, .119, .151));
    announcement.style.setProperty("--envelope-opacity", 1 - phase(progress, .008, .052));
    announcement.style.setProperty("--announcement-copy", 1 - phase(progress, .071, .105));
    paintPanel(broadcastLayer, broadcast, videoFade, videoFade > .97,
      `translate(${-dx * (1 - flight)}px, ${-dy * (1 - flight)}px) scale(${videoScale + (1 - videoScale) * flight})`);
    broadcast.style.setProperty("--video-content", videoContent);
  }

  function paintChat(flap, rise) {
    chat.style.setProperty("--chat-flap-open", flap);
    chat.style.setProperty("--chat-rise", rise);
    chat.style.setProperty("--chat-unmask", phase(rise, .31, .94));
    chatPanel.style.setProperty("--chat-opacity", phase(rise, 0, .13));
    chatSlot.classList.toggle("is-sliding", rise < 1);
    chatPanel.inert = rise < 1;
    if (rise === 1 && focusChat) {
      focusChat = false;
      chatTitle.focus({ preventScroll: true });
    }
  }

  function drawDelivery(progress, camera) {
    const releaseTop = section.getBoundingClientRect().bottom - stage.offsetHeight;
    const distance = stickyTop() - releaseTop;
    if (progress < 1 || distance <= 0) {
      deliveryStarted = null;
      deliveryLanded = null;
      focusChat = false;
      delivery.style.opacity = 0;
      delivery.classList.remove("is-flying");
      paintChat(0, 0);
      return;
    }

    const now = performance.now();
    deliveryStarted ??= now;
    const scrollProgress = 1.08 * distance / Math.min(240, window.innerHeight * .28);
    const elapsed = (now - deliveryStarted) / deliveryDuration;
    // Keep the takeoff visible during a wheel flick and let the letter land when scrolling pauses.
    const deliveryProgress = distance >= window.innerHeight * .7
      ? 1
      : clamp(Math.max(elapsed, Math.min(scrollProgress, elapsed * 1.18)));
    const flight = phase(deliveryProgress, 0, .86);
    delivery.style.opacity = phase(deliveryProgress, 0, .075);
    delivery.classList.toggle("is-flying", flight < 1);
    const chatBox = chat.getBoundingClientRect();
    const playerBottom = player.getBoundingClientRect().bottom;
    if (flight === 1) {
      delivery.style.transform = "";
      const mouth = delivery.offsetTop + delivery.offsetHeight * .13;
      chat.style.setProperty("--chat-mouth", `${mouth}px`);
      if (chatBox.bottom <= playerBottom) deliveryLanded = now - chatSlideDuration;
      if (deliveryLanded === null && chatBox.top + mouth >= window.innerHeight - 22) return;
      deliveryLanded ??= now;
      const opening = clamp((now - deliveryLanded) / chatSlideDuration);
      paintChat(phase(opening, 0, .4), phase(opening, .27, 1));
      if (opening < 1) requestDraw();
      return;
    }

    paintChat(0, 0);
    const giftX = giftCenter + (512 - giftCenter) * camera.giftSize;
    const giftOpening = camera.giftBottom - camera.giftHeight * camera.giftSize;
    const start = { x: giftX * camera.scale - camera.x, y: releaseTop + (giftOpening - 5) * camera.scaleY - camera.y };
    const end = {
      x: chatBox.left + delivery.offsetLeft + delivery.offsetWidth / 2,
      y: chatBox.top + delivery.offsetTop + delivery.offsetHeight / 2,
    };
    const flightClearance = Math.min(delivery.offsetWidth * .13, 112);
    const crestY = Math.max(playerBottom + flightClearance, Math.min(start.y - 36, window.innerHeight * .47));
    const pose = deliveryPath(start, end, crestY, flight);
    const scale = .09 + .91 * phase(flight, .02, 1);
    const envelopeAspect = envelopeArt.naturalHeight / envelopeArt.naturalWidth;
    const flightStretch = (delivery.offsetWidth * envelopeAspect) / delivery.offsetHeight || 1;
    const stretch = flightStretch + (1 - flightStretch) * phase(flight, .62, 1);
    delivery.style.transform = `translate(${pose.x - end.x}px, ${pose.y - end.y}px) rotate(${pose.angle}deg) scale(${scale}, ${scale * stretch})`;
    requestDraw();
  }

  function draw() {
    scheduled = 0;
    drawArchive();
    const width = scene.clientWidth;
    const height = scene.clientHeight;
    if (!width || !height) return;
    const pinnedProgress = enabled ? clamp((stickyTop() - section.getBoundingClientRect().top) / travel()) : 0;
    const progress = pinnedProgress * pinEnd;
    const giftsProgress = clamp((progress - .345) / .42);
    const zoom = phase(giftsProgress, 0, .58);
    const giftSize = 1 - .2 * zoom;
    const giftHeight = 19 + 1.8 * zoom;
    const giftLift = -2 * zoom;
    const giftBottom = giftFloor + giftLift;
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
    world.style.setProperty("--gift-size", giftSize);
    world.style.setProperty("--gift-height", `${giftHeight}px`);
    world.style.setProperty("--gift-lift", `${giftLift}px`);
    const closeUp = phase(giftsProgress, .065, .215);
    background.style.opacity = closeUp;
    blendLights(closeUp);
    heading.style.opacity = phase(giftsProgress, .41, .58);
    section.style.setProperty("--hero-visibility", 1 - phase(giftsProgress, .045, .36));
    const snowBelowGifts = height - ((giftBottom + .4) * scaleY - y) - 4;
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
    const rowLeft = giftCenter + (410 - giftCenter) * giftSize;
    const rowHeight = giftHeight * giftSize;
    captions.style.setProperty("--row-left", `${rowLeft * scale - x}px`);
    captions.style.setProperty("--row-top", `${(giftBottom - rowHeight) * scaleY - y}px`);
    captions.style.setProperty("--row-width", `${117 * giftSize * scale}px`);
    captions.style.setProperty("--row-height", `${rowHeight * scaleY}px`);
    captions.style.setProperty("--row-gap", `${3 * giftSize * scale}px`);
    if (enabled) {
      drawBroadcast(progress);
      drawDelivery(pinnedProgress, { scale, scaleY, x, y, giftSize, giftHeight, giftBottom });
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
      postcard.style.transform = "";
      announcement.style.removeProperty("--announcement-copy");
      announcement.style.removeProperty("--envelope-opacity");
      broadcast.style.transform = "";
      broadcast.style.removeProperty("--video-content");
      section.style.removeProperty("--announcement-opacity");
      chatPanel.style.removeProperty("--chat-opacity");
      chatPanel.inert = false;
      chatSlot.classList.remove("is-sliding");
      for (const name of ["--chat-flap-open", "--chat-rise", "--chat-unmask", "--chat-mouth"]) chat.style.removeProperty(name);
      delivery.style.opacity = "";
      delivery.style.transform = "";
      delivery.classList.remove("is-flying");
      deliveryStarted = null;
      deliveryLanded = null;
      focusChat = false;
    }
    draw();
  }

  function goTo(id, focus = true) {
    const panel = document.getElementById(id);
    if (enabled && id === "broadcast") {
      window.scrollTo({ top: window.scrollY + section.getBoundingClientRect().top - stickyTop() + broadcastStop / pinEnd * travel(), behavior: "instant" });
    } else {
      panel.scrollIntoView();
      if (enabled && id === "chat") {
        deliveryStarted = performance.now() - deliveryDuration;
        focusChat = focus;
        draw();
        return;
      }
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
  const sizes = new ResizeObserver(requestDraw);
  for (const element of [stage, chat, archive]) sizes.observe(element);
  addEventListener("scroll", requestDraw, { passive: true });
  addEventListener("hashchange", goToHash);
  applyPreference();
  if (location.hash) addEventListener("load", goToHash, { once: true });
  return navigate;
}
