import { mountSceneDetails, mountSceneLights, mountSnowfall } from "./scene-lights.js";

const clamp = (value) => Math.max(0, Math.min(1, value));
const ease = (value) => value * value * (3 - 2 * value);
const phase = (value, start, end) => ease(clamp((value - start) / (end - start)));
const panoramaWidth = 941;
const mobileViewWidth = 885;
const portraitViewWidth = 760;
const portraitViewCenter = 453;
const compositionTop = 124;
const foregroundBottom = 554;
const broadcastStop = .22;
const pinEnd = .78;
const mobilePinEnd = .65;
const closeViewWidth = 124;
const giftCenter = 468.5;
const giftFloor = 441;
const deliveryDuration = 1550;
const chatFlapEnd = 440;
const chatRiseStart = chatFlapEnd + 210;
const chatRiseEnd = chatRiseStart + 760;
const chatSettleEnd = chatRiseEnd + 230;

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

function giftParts(element, index) {
  return {
    element,
    body: element.querySelector(".gift-body"),
    lid: element.querySelector(".gift-lid"),
    prize: element.querySelector(".gift-prize"),
    tinsel: element.querySelector(".gift-tinsel"),
    inside: element.querySelector(".gift-inside"),
    restingOffset: [2.4, 2.5, 3.7][index],
  };
}

function paintGift({ lid, prize, tinsel, inside, restingOffset }, open, rise, scale = 1) {
  lid.style.transform = `translateY(${-2.8 * open * scale}px) rotate(${-12 * open}deg)`;
  prize.style.transform = `translateY(${(20 * (1 - rise) + restingOffset) * scale}px)`;
  prize.style.opacity = phase(rise, .02, .35);
  tinsel.style.transform = `translateY(${5 * (1 - open) * scale}px)`;
  tinsel.style.opacity = phase(open, .28, 1);
  inside.style.transform = `scaleY(${open})`;
}

export function mountStory() {
  const section = document.querySelector(".experience");
  const stage = section.querySelector(".hero-stage");
  const scene = section.querySelector(".scene");
  const panoramaView = scene.querySelector(".panorama-view");
  const panorama = panoramaView.querySelector(".world");
  const tree = panorama.querySelector(".tree-focus");
  const heading = panorama.querySelector(".scene-title");
  const giftStack = document.querySelector(".participation-cards");
  const stackGifts = [...giftStack.querySelectorAll(".static-gift")];
  const masthead = document.querySelector(".masthead");
  const player = document.querySelector("#player");
  mountSceneDetails(tree, panorama.querySelector(".panorama"));
  const blendLights = mountSceneLights(tree);
  const snowfall = mountSnowfall(panoramaView);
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
  const gifts = [...scene.querySelectorAll(".animated-gift")].map(giftParts);
  const stackArt = stackGifts.map((card, index) => {
    const art = gifts[index].element.cloneNode(true);
    art.classList.add("stack-gift-art");
    art.setAttribute("aria-hidden", "true");
    card.prepend(art);
    return giftParts(art, index);
  });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const short = matchMedia("(max-height: 360px), (orientation: portrait) and (max-height: 540px)");
  const narrow = matchMedia("(max-width: 900px)");
  const portraitPhone = matchMedia("(max-width: 600px) and (orientation: portrait)");
  let scheduled = 0;
  let enabled = false;
  let mobileStack = false;
  let deliveryStarted = null;
  let deliveryLanded = null;
  let focusChat = false;

  const stickyTop = () => parseFloat(getComputedStyle(stage).top) || 0;
  const travel = () => section.offsetHeight - stage.offsetHeight;
  const contentBottom = () => player.getBoundingClientRect().top;
  const stageDeparture = () => stickyTop() - section.getBoundingClientRect().bottom + stage.offsetHeight;
  const storyEnd = () => mobileStack ? mobilePinEnd : pinEnd;

  function drawArchive() {
    if (reduced.matches) return;
    const height = contentBottom();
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

  function paintChat(flap, rise, settle) {
    chat.style.setProperty("--chat-flap-open", flap);
    chat.style.setProperty("--chat-rise", rise);
    chat.style.setProperty("--chat-settle", settle);
    chat.style.setProperty("--chat-unmask", phase(rise, .64, .99));
    chatPanel.style.setProperty("--chat-opacity", Number(rise > 0));
    chatSlot.classList.toggle("is-sliding", settle < 1);
    chatPanel.inert = settle < 1;
    if (settle === 1 && focusChat) {
      focusChat = false;
      chatTitle.focus({ preventScroll: true });
    }
  }

  function drawDelivery(progress, departure) {
    const stackBottom = mobileStack ? giftStack.getBoundingClientRect().bottom : 0;
    const distance = mobileStack ? contentBottom() - stackBottom - 44 : departure;
    if (progress < 1 || distance <= 0) {
      deliveryStarted = null;
      deliveryLanded = null;
      focusChat = false;
      delivery.style.opacity = 0;
      delivery.classList.remove("is-flying");
      paintChat(0, 0, 0);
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
    const visibleBottom = contentBottom();
    if (flight === 1) {
      delivery.style.transform = "";
      const envelopeHeight = delivery.offsetHeight;
      // The pocket image exposes a V-shaped opening between its hinge and bottom folds.
      const mouth = delivery.offsetTop + envelopeHeight * .13;
      chat.style.setProperty("--chat-mouth", `${mouth}px`);
      chat.style.setProperty("--chat-pocket-depth", `${envelopeHeight * .46}px`);
      if (chatBox.bottom <= 0) deliveryLanded = now - chatSettleEnd;
      if (deliveryLanded === null && chatBox.top + delivery.offsetTop >= visibleBottom) return;
      deliveryLanded ??= now;
      const opening = now - deliveryLanded;
      paintChat(
        phase(opening, 0, chatFlapEnd),
        phase(opening, chatRiseStart, chatRiseEnd),
        phase(opening, chatRiseEnd, chatSettleEnd),
      );
      if (opening < chatSettleEnd) requestDraw();
      return;
    }

    paintChat(0, 0, 0);
    const greenGift = mobileStack ? stackArt[2] : gifts[2];
    const box = greenGift.body.getBoundingClientRect();
    const start = { x: box.left + box.width * .6, y: box.top - Math.min(20, box.height * .22) };
    const end = {
      x: chatBox.left + delivery.offsetLeft + delivery.offsetWidth / 2,
      y: chatBox.top + delivery.offsetTop + delivery.offsetHeight / 2,
    };
    const flightClearance = Math.min(delivery.offsetWidth * .13, 112);
    const crestY = Math.max(flightClearance + 24, Math.min(start.y - 36, visibleBottom * .47));
    const pose = deliveryPath(start, end, crestY, flight);
    const scale = .09 + .91 * phase(flight, .02, 1);
    const envelopeAspect = envelopeArt.naturalHeight / envelopeArt.naturalWidth;
    const flightStretch = (delivery.offsetWidth * envelopeAspect) / delivery.offsetHeight || 1;
    const stretch = flightStretch + (1 - flightStretch) * phase(flight, .62, 1);
    delivery.style.transform = `translate(${pose.x - end.x}px, ${pose.y - end.y}px) rotate(${pose.angle}deg) scale(${scale}, ${scale * stretch})`;
    requestDraw();
  }

  function drawScene(giftsProgress) {
    const width = scene.clientWidth;
    const initialHeight = scene.clientHeight;
    if (!width || !initialHeight) return;
    const zoom = phase(giftsProgress, 0, .58);
    scene.style.setProperty("--frame-approach", zoom);
    const height = parseFloat(getComputedStyle(panoramaView).height);
    const viewWidth = portraitPhone.matches ? portraitViewWidth : mobileViewWidth;
    const initialScale = width / (narrow.matches ? viewWidth : panoramaWidth);
    const available = initialHeight - Math.min(masthead.offsetHeight, initialHeight / 2);
    const desktopScaleY = foregroundBottom * initialScale > initialHeight
      ? Math.min(initialScale, available / (foregroundBottom - compositionTop))
      : initialScale;
    const mobileScaleY = initialScale * (portraitPhone.matches ? 1.15 : 1.12);
    const initialScaleY = narrow.matches ? mobileScaleY : desktopScaleY;
    const initialY = Math.max(0, foregroundBottom * initialScaleY - initialHeight);
    const closeScale = width / closeViewWidth;
    const scale = initialScale * (closeScale / initialScale) ** zoom;
    const position = (1 / initialScale - 1 / scale) / (1 / initialScale - 1 / closeScale);
    const scaleY = Math.min(scale, height / 71) + (initialScaleY - initialScale) * (1 - position);
    const portraitOffset = portraitPhone.matches ? portraitViewCenter - panoramaWidth / 2 : 0;
    const x = (panoramaWidth * scale - width) / 2 + portraitOffset * scale * (1 - position);
    const y = initialY * (1 - position) + Math.max(0, 410.8 * scaleY - height / 2) * position;
    panorama.style.transform = `translate(${-x}px, ${-y}px) scale(${scale}, ${scaleY})`;

    const closeUp = phase(zoom, .78, 1);
    tree.style.opacity = closeUp;
    blendLights(closeUp);
    heading.style.opacity = phase(giftsProgress, .41, .58);
    const openingOpacity = 1 - phase(giftsProgress, .045, .36);
    scene.style.setProperty("--opening-scene-opacity", openingOpacity);
    snowfall.hidden = openingOpacity === 0;
    const panoramaBottom = 632 * scaleY - y;
    const treeBottom = (356 + 114) * scaleY - y;
    const artworkBottom = closeUp && treeBottom > height ? Math.min(panoramaBottom, treeBottom) : panoramaBottom;
    const fadeHeight = Math.max(0, Math.min(width * .15, 155, artworkBottom - height));
    panoramaView.style.setProperty("--scene-fade-height", `${fadeHeight}px`);

    // The approach is complete before the lids open.
    const giftSize = 1 - .2 * zoom;
    const giftHeight = 19 + 1.8 * zoom;
    const giftLift = -2 * zoom;
    panorama.style.setProperty("--gift-size", giftSize);
    panorama.style.setProperty("--gift-height", `${giftHeight}px`);
    panorama.style.setProperty("--gift-lift", `${giftLift}px`);
    const rowLeft = giftCenter + (410 - giftCenter) * giftSize;
    const rowHeight = giftHeight * giftSize;
    captions.style.setProperty("--row-left", `${rowLeft * scale - x}px`);
    captions.style.setProperty("--row-top", `${(giftFloor + giftLift - rowHeight) * scaleY - y}px`);
    captions.style.setProperty("--row-width", `${117 * giftSize * scale}px`);
    captions.style.setProperty("--row-height", `${rowHeight * scaleY}px`);
    captions.style.setProperty("--row-gap", `${3 * giftSize * scale}px`);
  }

  function drawMobileGifts(departure) {
    const stack = giftStack.getBoundingClientRect();
    const viewportBottom = contentBottom();
    const flightDistance = Math.min(180, viewportBottom * .34);
    const openingDistance = viewportBottom * .12;
    const flightScroll = departure + 36;
    const stagger = 20;
    stackGifts.forEach((card, index) => {
      const { element, body } = gifts[index];
      const art = stackArt[index];
      const delay = index * stagger;
      const landing = delay + flightDistance;
      const move = phase(flightScroll, delay, landing);
      const reveal = phase(flightScroll, delay, delay + 28);
      const spread = phase(flightScroll, 12, flightDistance) * reveal;
      const targetTop = stack.top + card.offsetTop;
      const rim = targetTop + art.element.offsetTop;
      const sinceLanding = (flightScroll - landing) / 54;
      const inView = (viewportBottom * .87 - rim) / openingDistance;
      const opening = Math.min(sinceLanding, inView);
      const open = phase(opening, 0, 1);
      const rise = phase(opening, .18, .95);
      const copy = phase(opening, .4, 1);
      element.style.setProperty("--gift-departed", reveal);
      card.style.setProperty("--gift-reveal", reveal);
      card.style.setProperty("--gift-copy-reveal", copy);
      card.inert = copy < .95;
      paintGift(art, open, rise, art.body.offsetHeight / 20.8);
      if (move === 1 || reveal === 0) {
        card.style.transform = "";
        return;
      }

      const source = body.getBoundingClientRect();
      const sourceScaleX = source.width / art.body.offsetWidth;
      const sourceScaleY = source.height / art.body.offsetHeight;
      const startX = source.left - (stack.left + card.offsetLeft);
      const startY = source.top - sourceScaleY * art.element.offsetTop - targetTop;
      const lift = Math.sin(Math.PI * move) * 28;
      card.style.transform = `translate(${startX * (1 - move)}px, ${startY * (1 - spread) - lift}px)
        scale(${sourceScaleX + (1 - sourceScaleX) * move}, ${sourceScaleY + (1 - sourceScaleY) * move})`;
    });
  }

  function draw() {
    scheduled = 0;
    drawArchive();
    const pinnedProgress = enabled ? clamp((stickyTop() - section.getBoundingClientRect().top) / travel()) : 0;
    const progress = pinnedProgress * storyEnd();
    const giftsProgress = clamp((progress - .345) / .42);
    drawScene(giftsProgress);

    gifts.forEach((gift, index) => {
      const progress = mobileStack ? 0 : giftsProgress;
      const start = .585 + .036 * index;
      paintGift(gift, phase(progress, start, start + .15), phase(progress, start + .045, start + .185));
    });

    const reveal = phase(giftsProgress, .79, .92);
    captions.hidden = mobileStack || !reveal;
    captions.inert = mobileStack || reveal < .95;
    captions.style.opacity = reveal;
    if (enabled) {
      const departure = stageDeparture();
      drawBroadcast(progress);
      if (mobileStack) drawMobileGifts(departure);
      drawDelivery(pinnedProgress, departure);
    }
  }

  function requestDraw() {
    if (!scheduled) scheduled = requestAnimationFrame(draw);
  }

  function applyPreference() {
    enabled = !reduced.matches && !short.matches;
    mobileStack = enabled && narrow.matches;
    section.classList.toggle("story-motion", enabled);
    document.documentElement.classList.toggle("has-story", enabled);
    document.documentElement.classList.toggle("mobile-gift-story", mobileStack);
    if (!mobileStack) for (const card of stackGifts) {
      card.inert = false;
      card.style.transform = "";
    }
    const destination = enabled ? broadcastLayer : broadcastHome;
    if (broadcast.parentElement !== destination) {
      if (destination.moveBefore) destination.moveBefore(broadcast, null);
      else destination.append(broadcast);
    }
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
      for (const name of ["--chat-flap-open", "--chat-rise", "--chat-settle", "--chat-unmask", "--chat-mouth", "--chat-pocket-depth"]) chat.style.removeProperty(name);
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
      window.scrollTo({ top: window.scrollY + section.getBoundingClientRect().top - stickyTop() + broadcastStop / storyEnd() * travel(), behavior: "instant" });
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
    const hash = link.hash;
    link.addEventListener("click", event => {
      if (link.getAttribute("href") !== hash) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      navigate(hash.slice(1));
    });
  }
  scene.classList.add("is-sized");
  reduced.addEventListener("change", applyPreference);
  short.addEventListener("change", applyPreference);
  narrow.addEventListener("change", applyPreference);
  portraitPhone.addEventListener("change", requestDraw);
  const sizes = new ResizeObserver(requestDraw);
  for (const element of [stage, scene, giftStack, chat, archive]) sizes.observe(element);
  const playerSize = new ResizeObserver(([entry]) => {
    document.documentElement.style.setProperty("--player-rendered-height", `${entry.borderBoxSize[0].blockSize}px`);
    requestDraw();
  });
  playerSize.observe(player);
  addEventListener("scroll", requestDraw, { passive: true });
  addEventListener("hashchange", goToHash);
  applyPreference();
  if (location.hash) addEventListener("load", goToHash, { once: true });
  return navigate;
}
