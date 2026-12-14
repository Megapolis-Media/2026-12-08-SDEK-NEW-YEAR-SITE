import { mountStory } from "./story.js";

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const dialog = $("#site-dialog");
const content = $("#dialog-content");
const maxContacts = $$("[data-max]");
const telegramContacts = $$("[data-telegram]");
const copyPhoneButtons = $$("[data-copy-phone]");
const maxHome = maxContacts[0].href;
const audio = $("#radio");
const player = $("#player");
const play = $("#play");
const playText = play.querySelector("span");
const mute = $("#mute");
const volume = $("#volume");
const broadcastScreen = $(".broadcast-screen");
const broadcastPlaceholder = broadcastScreen.firstElementChild;
const giftPlayLinks = $$(".gift-play");
const facecastOrigin = "https://facecast.net";
const shortWords = new Set("а без в во для до за и из к ко на над не ни но о об от по под при с со у через".split(" "));
let event;
let broadcastUrl = "";
let activeFacecast;
let resumeRadioAfterVideo = false;
let focused;
let volumeBeforeMute = 65;
let lastMessageIds = "";
let loadingMessages = false;
let sending = false;

const dateFormat = new Intl.DateTimeFormat("ru", { day: "numeric", month: "long", timeZone: "UTC" });
const displayDate = value => dateFormat.format(new Date(value + "T00:00:00Z"));
const displayPhone = (number, tollFree = false) => {
  const m = /^(\+7)(\d{3})(\d{3})(\d{2})(\d{2})$/.exec(number);
  return m ? `${tollFree ? "8" : m[1]} ${m[2]} ${m[3]} ${m[4]} ${m[5]}` : number;
};

async function request(path, options) {
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Временная ошибка. Попробуй позже.");
  return data;
}

function node(tag, label, options = {}) {
  const element = document.createElement(tag);
  if (label) element.textContent = label;
  for (const [key, value] of Object.entries(options)) element.setAttribute(key, value);
  return element;
}

function openDialog(title, children) {
  focused = document.activeElement;
  $("#dialog-title").textContent = title;
  const outgoingFrame = content.querySelector("[data-facecast]");
  content.replaceChildren(...children);
  finishFacecast(outgoingFrame);
  if (!dialog.open) dialog.showModal();
}

function schedule() {
  if (!event) return "22 декабря · 09:00–12:00 МСК";
  return `${displayDate(event.date)} · ${event.start}–${event.end} МСК`;
}

function external(label, href) {
  return node("a", label, { href, target: "_blank", rel: "noopener" });
}

function videoFrame(title, url) {
  const link = new URL(url);
  const code = /^\/(?:embed\/)?([\w-]+)\/?$/.exec(link.pathname)?.[1];
  const facecastCode = link.origin === facecastOrigin && /^\/w\/([\w-]+)\/?$/.exec(link.pathname)?.[1];
  let src;
  if (link.hostname === "kinescope.io" && code) {
    const videoId = code === "dyr4rVxPYBjjfebnQUkbiH" ? "65b4e871-89b7-4e4f-bbc8-43c84109bae3" : code;
    src = `https://kinescope.io/embed/${videoId}`;
  } else if (facecastCode) {
    link.searchParams.set("autorun", "false");
    link.searchParams.set("enable_iframe_events", "1");
    src = link.href;
  }
  if (!src) return null;
  const frame = node("iframe", "", {
    src, title,
    allow: "autoplay; fullscreen; picture-in-picture; encrypted-media",
    allowfullscreen: "",
  });
  if (facecastCode) {
    frame.dataset.facecast = facecastCode;
    frame.addEventListener("load", () => finishFacecast(frame));
  }
  return frame;
}

function pauseFacecast(frame) {
  frame?.contentWindow?.postMessage(JSON.stringify({ frame: frame.dataset.facecast, exec: "pause" }), facecastOrigin);
}

function finishFacecast(frame) {
  if (!frame || frame !== activeFacecast) return;
  activeFacecast = undefined;
  const shouldResume = resumeRadioAfterVideo;
  resumeRadioAfterVideo = false;
  if (shouldResume && event?.radioUrl) void startRadio();
}

window.addEventListener("message", message => {
  if (message.origin !== facecastOrigin || typeof message.data !== "string") return;
  const frame = $$("iframe[data-facecast]").find(frame => frame.contentWindow === message.source);
  if (!frame) return;
  let state;
  try { state = JSON.parse(message.data); }
  catch { return; }
  if (state?.origin !== "Facecast_player" || state.source_frame !== frame.dataset.facecast) return;

  if (state.event === "play" && frame !== activeFacecast) {
    pauseFacecast(activeFacecast);
    activeFacecast = frame;
    resumeRadioAfterVideo ||= !audio.paused;
    audio.pause();
  } else if (state.event === "pause" || state.event === "stop" || (
    state.type === "iframe_event" && state.event?.event === "facecast_video" && state.event.video_status === "complete"
  )) {
    finishFacecast(frame);
  }
});

function showVideo(title, url) {
  if (!url) {
    openDialog(title, [node("p", "Ссылка на запись пока не добавлена.")]);
    return;
  }
  const frame = videoFrame(title, url);
  openDialog(title, frame
    ? [frame, external("Открыть видеоплеер отдельно", url)]
    : [external("Открыть трансляцию или запись", url)]);
}

function renderBroadcast(url) {
  $("#broadcast-schedule").textContent = schedule();
  if (broadcastUrl === url) return;
  broadcastUrl = url;
  for (const link of giftPlayLinks) link.href = url || "#broadcast";
  const frame = url && videoFrame("Прямой эфир СДЭК FM", url);
  if (frame) frame.loading = "lazy";
  const outgoingFrame = broadcastScreen.querySelector("[data-facecast]");
  broadcastScreen.replaceChildren(frame || (url ? external("Открыть прямой эфир", url) : broadcastPlaceholder));
  finishFacecast(outgoingFrame);
}

function showContacts(support = false) {
  const phone = event?.phone ?? "+78003006308";
  const messagePhone = event?.messagePhone ?? "+79691009939";
  const telegram = event ? event.telegramUrl : "https://t.me/+79691009939";
  const links = [];
  if (support && event?.supportUrl) links.push(external("Написать в поддержку", event.supportUrl));
  if (support) links.push(node("a", displayPhone(phone, true), { href: `tel:${phone}` }));
  if (telegram) links.push(external("Написать в Telegram", telegram));
  if (event?.maxUrl) links.push(external("Написать в MAX", event.maxUrl));
  if (links.length < 2 || !event?.maxUrl) links.push(node("p", `Номер в мессенджерах ${displayPhone(messagePhone)}`));
  openDialog(support ? "Поддержка" : "Передать привет", links);
}

for (const link of maxContacts) {
  link.addEventListener("click", click => {
    if (event?.maxUrl || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
    click.preventDefault();
    const messagePhone = event?.messagePhone ?? "+79691009939";
    openDialog("MAX", [
      node("p", `Найди контакт в MAX по номеру ${displayPhone(messagePhone)}.`),
      external("Открыть MAX", maxHome),
    ]);
  });
}

for (const button of copyPhoneButtons) {
  const number = button.querySelector(".phone-number");
  const feedback = button.nextElementSibling;
  let clearFeedback;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(number.textContent);
      feedback.textContent = "Номер скопирован";
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(number);
      selection.removeAllRanges();
      selection.addRange(range);
      feedback.textContent = "Номер выделен для копирования";
    }
    clearTimeout(clearFeedback);
    clearFeedback = setTimeout(() => { feedback.textContent = ""; }, 2200);
  });
}

dialog.addEventListener("close", () => {
  const outgoingFrame = content.querySelector("[data-facecast]");
  content.replaceChildren();
  finishFacecast(outgoingFrame);
  focused?.focus({ preventScroll: true });
});
dialog.addEventListener("click", event => {
  if (event.target === dialog) dialog.close();
});

for (const control of $$("[data-dialog]")) {
  control.addEventListener("click", click => {
    click.preventDefault();
    switch (control.dataset.dialog) {
      case "support": showContacts(true); break;
      case "messages": showContacts(); break;
      case "live": goToStory("broadcast"); break;
    }
  });
}

for (const record of $$("[data-episode]")) {
  const action = record.querySelector(".record-action");
  action.addEventListener("click", click => {
    if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
    click.preventDefault();
    const episode = event?.episodes[Number(record.dataset.episode)];
    showVideo(episode?.title || record.querySelector("h3").textContent, episode?.url || action.href || "");
  });
}

function setRadioState(text, playing = false) {
  $("#radio-state").textContent = text;
  player.classList.toggle("is-playing", playing);
  playText.textContent = playing ? "Пауза" : "Play";
  play.setAttribute("aria-pressed", String(playing));
}

async function startRadio() {
  if (!audio.src) audio.src = event.radioUrl;
  setRadioState("Подключаемся…");
  try { await audio.play(); }
  catch (error) {
    if (!audio.paused || error.name === "AbortError") return;
    setRadioState(error.name === "NotAllowedError" ? "Нажми Play" : "Эфир недоступен");
  }
}

play.addEventListener("click", () => {
  if (!event?.radioUrl) {
    openDialog("Слушать эфир", [node("p", schedule()), node("p", "Аудиопоток пока не подключён.")]);
    return;
  }
  if (!audio.paused) { audio.pause(); return; }
  pauseFacecast(activeFacecast);
  activeFacecast = undefined;
  resumeRadioAfterVideo = false;
  void startRadio();
});
audio.addEventListener("playing", () => setRadioState("В эфире", true));
audio.addEventListener("waiting", () => setRadioState("Подключаемся…", !audio.paused));
audio.addEventListener("pause", () => setRadioState("На паузе"));
audio.addEventListener("ended", () => setRadioState("В ожидании"));
audio.addEventListener("error", () => setRadioState("Эфир недоступен"));

function setVolume(value) {
  volume.value = value;
  volume.style.setProperty("--volume-fill", `${value}%`);
  audio.volume = Number(value) / 100;
  audio.muted = Number(value) === 0;
  $("#volume-value").textContent = `${value}%`;
  mute.setAttribute("aria-pressed", String(audio.muted));
  mute.setAttribute("aria-label", audio.muted ? "Включить звук" : "Выключить звук");
}
volume.addEventListener("input", () => {
  if (+volume.value) volumeBeforeMute = +volume.value;
  setVolume(volume.value);
});
mute.addEventListener("click", () => setVolume(audio.muted ? volumeBeforeMute : 0));
setVolume(volume.value);

function renderSettings(settings) {
  if (event && event.radioUrl !== settings.radioUrl && audio.src) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    setRadioState("В ожидании");
  }
  event = settings;
  renderBroadcast(settings.videoUrl);
  document.title = `${settings.title} · СДЭК FM`;
  $("#event-title").textContent = settings.title;
  const description = $("#event-description");
  if (description.innerText.replace(/\s+/gu, " ") !== settings.description) {
    description.textContent = settings.description;
  }
  $("#event-date").textContent = displayDate(settings.date);
  $("#event-date").dateTime = settings.date;
  $("#chat-intro-text").textContent = settings.chatText.replace(/(\S+)[ \t]+(?=\S)/gu, (segment, word) =>
    shortWords.has(word.replace(/^[«(]+/u, "").toLowerCase()) ? `${word}\u00a0` : segment
  );
  for (const el of $$("[data-hours]")) el.textContent = `${settings.start}–${settings.end}`;
  for (const el of $$("[data-hours-long]")) el.textContent = `${settings.start} до ${settings.end}`;
  for (const link of $$("[data-phone]")) link.href = `tel:${settings.phone}`;
  for (const link of maxContacts) link.href = settings.maxUrl || maxHome;
  for (const link of telegramContacts) link.href = settings.telegramUrl || `https://t.me/${settings.messagePhone}`;
  for (const button of copyPhoneButtons) {
    const field = button.dataset.copyPhone;
    button.querySelector(".phone-number").textContent = displayPhone(settings[field], field === "phone");
  }
  for (const record of $$("[data-episode]")) {
    const entry = settings.episodes[Number(record.dataset.episode)];
    const title = record.querySelector("h3");
    const time = record.querySelector("time");
    if (title.textContent.replace(/\s+/gu, " ") !== entry.title && title.innerText.replace(/\s+/gu, " ") !== entry.title) {
      title.textContent = entry.title;
    }
    time.dateTime = entry.date;
    time.textContent = `${displayDate(entry.date)} ${entry.date.slice(0, 4)}`;
    const action = record.querySelector("a.record-action");
    if (action) {
      if (entry.url) action.href = entry.url;
      else action.removeAttribute("href");
    }
  }
  if (!settings.chatOpen) {
    for (const control of $("#chat-form").elements) control.disabled = true;
    $("#chat-notice").textContent = "Чат сейчас закрыт.";
  } else {
    for (const control of $("#chat-form").elements) control.disabled = sending && control.type === "submit";
    if ($("#chat-notice").textContent === "Чат сейчас закрыт.") $("#chat-notice").textContent = "";
  }
}

async function readMessages() {
  if (loadingMessages) return;
  loadingMessages = true;
  try {
    const { messages } = await request("/api/chat");
    const list = $("#messages-list");
    const signature = messages.map(entry => entry.id).join(",");
    if (signature !== lastMessageIds) {
      list.replaceChildren(...messages.map(entry => {
        const row = node("li");
        row.append(node("strong", entry.name), node("p", entry.message));
        return row;
      }));
      lastMessageIds = signature;
      list.scrollTop = list.scrollHeight;
    }
    list.hidden = messages.length === 0;
    $("#empty-chat").hidden = messages.length > 0;
    $("#empty-chat").lastChild.textContent = "Здесь появятся сообщения участников";
  } catch {
    if (!lastMessageIds) $("#empty-chat").lastChild.textContent = "Сообщения пока недоступны.";
  } finally { loadingMessages = false; }
}

$("#chat-form").addEventListener("submit", async submit => {
  submit.preventDefault();
  if (sending) return;
  sending = true;
  const form = submit.currentTarget;
  const button = form.querySelector("button");
  const notice = $("#chat-notice");
  button.disabled = true;
  try {
    const fields = Object.fromEntries(new FormData(form));
    const { status } = await request("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fields),
    });
    form.elements.message.value = "";
    notice.textContent = status === "pending" ? "Поздравление отправлено на модерацию." : "Поздравление опубликовано.";
    await readMessages();
  } catch (error) {
    notice.textContent = error.message || "Не удалось отправить поздравление. Попробуй ещё раз.";
  } finally {
    sending = false;
    button.disabled = event?.chatOpen === false;
  }
});

const goToStory = mountStory();
const readSettings = () => request("/api/event").then(renderSettings).catch(() => {});
readSettings();
readMessages();
setInterval(() => { if (!document.hidden) readMessages(); }, 5000);
setInterval(() => { if (!document.hidden) readSettings(); }, 30000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) readMessages(); });
