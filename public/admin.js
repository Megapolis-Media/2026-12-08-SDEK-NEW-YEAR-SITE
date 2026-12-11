const $ = selector => document.querySelector(selector);
const eventForm = $("#event-form");
const loginForm = $("#login-form");
const recordingFields = $("#recording-fields");
let authenticated = false;
let messageRequest;

async function request(path, method = "GET", data, allowUnauthorized = false) {
  const response = await fetch(path, {
    method,
    ...(data === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }),
  });
  const result = await response.json();
  if (response.status === 401 && !allowUnauthorized) view(false, "Сеанс завершён. Войдите ещё раз.");
  if (!response.ok) throw new Error(result.error);
  return result;
}

function view(authorized, notice = "") {
  authenticated = authorized;
  eventForm.hidden = !authorized;
  $("#admin-nav").hidden = !authorized;
  $("#admin-login").hidden = authorized;
  $("#login-notice").textContent = notice;
}

function field(name, label, type, value) {
  const wrapper = document.createElement("label");
  const input = document.createElement("input");
  input.name = name;
  input.type = type;
  input.value = value;
  input.required = type !== "url";
  wrapper.append(label, input);
  return wrapper;
}

function fill(settings) {
  for (const input of eventForm.elements) {
    if (!input.name || !(input.name in settings)) continue;
    if (input.type === "checkbox") input.checked = settings[input.name];
    else input.value = settings[input.name];
  }
  recordingFields.replaceChildren(...settings.episodes.map((record, index) => {
    const row = document.createElement("div");
    row.className = "recording-row";
    row.append(field(`episode-${index}-title`, "Название", "text", record.title),
      field(`episode-${index}-date`, "Дата", "date", record.date),
      field(`episode-${index}-url`, "Ссылка на запись", "url", record.url));
    return row;
  }));
}

function messageRow(message) {
  const row = document.createElement("article");
  const author = document.createElement("strong");
  const copy = document.createElement("p");
  const actions = document.createElement("div");
  author.textContent = `${message.name} · ${message.status === "pending" ? "На модерации" : "Опубликовано"}`;
  copy.textContent = message.message;
  actions.className = "message-actions";
  for (const [label, method] of [["Опубликовать", "PATCH"], ["Удалить", "DELETE"]]) {
    if (method === "PATCH" && message.status !== "pending") continue;
    const button = document.createElement("button");
    button.className = method === "PATCH" ? "control green" : "control";
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", async () => {
      if (method === "DELETE" && !confirm("Удалить сообщение?")) return;
      for (const control of actions.children) control.disabled = true;
      try {
        await request(`/api/admin/messages/${message.id}`, method);
        await loadMessages(true);
      } catch (error) {
        $("#moderation-notice").textContent = error.message;
        for (const control of actions.children) control.disabled = false;
      }
    });
    actions.append(button);
  }
  row.append(author, copy, actions);
  return row;
}

async function loadMessages(force = false) {
  const list = $("#moderation-list");
  if (!force && (messageRequest || list.contains(document.activeElement))) return;
  while (messageRequest) await messageRequest;
  if (!authenticated) return;

  messageRequest = request("/api/admin/messages").then(({ messages }) => {
    list.replaceChildren(...messages.map(messageRow));
    if (!messages.length) list.textContent = "Новых сообщений пока нет";
    $("#moderation-notice").textContent = "";
  }).catch((error) => {
    $("#moderation-notice").textContent = error.message;
  }).finally(() => { messageRequest = undefined; });
  await messageRequest;
}

async function enter() {
  fill(await request("/api/event"));
  view(true);
  await loadMessages();
}

loginForm.addEventListener("submit", async (submit) => {
  submit.preventDefault();
  const button = loginForm.querySelector("button");
  button.disabled = true;
  try {
    await request("/api/admin/login", "POST", { password: loginForm.elements.password.value }, true);
    loginForm.reset();
    await enter();
  } catch (error) { $("#login-notice").textContent = error.message; }
  finally { button.disabled = false; }
});

$("#logout").addEventListener("click", async () => {
  try { await request("/api/admin/logout", "POST"); view(false); }
  catch (error) { $("#save-notice").textContent = error.message; }
});

eventForm.addEventListener("submit", async submit => {
  submit.preventDefault();
  const values = Object.fromEntries(new FormData(eventForm));
  const episodes = $$("#recording-fields .recording-row").map((_,index) => ({
    title: values[`episode-${index}-title`], date: values[`episode-${index}-date`], url: values[`episode-${index}-url`],
  }));
  const notice = $("#save-notice");
  const button = eventForm.querySelector("button[type=submit]");
  button.disabled = true;
  try {
    const settings = await request("/api/admin/event", "PUT", {
      ...values, episodes, chatOpen: eventForm.elements.chatOpen.checked, moderation: eventForm.elements.moderation.checked,
    });
    fill(settings);
    notice.textContent = "Изменения сохранены.";
  } catch (error) { notice.textContent = error.message; }
  finally { button.disabled = false; }
});

const $$ = selector => [...document.querySelectorAll(selector)];
request("/api/admin/session", "GET", undefined, true).then(({ enabled, authenticated }) => {
  if (authenticated) return enter();
  if (!enabled) {
    loginForm.hidden = true;
    view(false, "Для входа задайте CDEK_ADMIN_PASSWORD при запуске сервера.");
  }
}).catch(error => view(false, error.message));
setInterval(() => { if (!document.hidden) loadMessages(); }, 5000);
