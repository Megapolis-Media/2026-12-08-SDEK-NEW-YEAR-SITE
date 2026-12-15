export const initialEvent = {
  title: "Вместе в Новый год!",
  description: "Праздничный телерадиоэфир для команды СДЭК",
  date: "2026-12-22",
  start: "09:00",
  end: "12:00",
  phone: "+78003006308",
  messagePhone: "+79691009939",
  radioUrl: "",
  videoUrl: "",
  supportUrl: "",
  telegramUrl: "https://t.me/+79691009939",
  maxUrl: "",
  chatText: "Передавай приветы, делись праздничным настроением и поздравляй коллег с наступающим Новым годом!",
  chatOpen: true,
  moderation: true,
  episodes: [
    { title: "«На высоких скоростях»", date: "2026-11-24", url: "https://kinescope.io/dyr4rVxPYBjjfebnQUkbiH", cover: "speed" },
    { title: "«День Рождения компании»", date: "2026-02-25", url: "https://kinescope.io/oJE8Aer2vqsVnkWPGpfkjB", cover: "birthday" },
    { title: "«Новогодний бум»", date: "2025-12-25", url: "https://kinescope.io/awMBnYL4KwDNWN1xK5JFeh", cover: "newyear" },
  ],
};

const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value, limit) => {
  if (typeof value !== "string" || !value.trim() || value.trim().length > limit) throw new Error("Проверьте длину текста.");
  return value.trim();
};
const match = (value, pattern, message) => {
  if (typeof value !== "string" || !pattern.test(value)) throw new Error(message);
  return value;
};
const date = value => {
  match(value,/^\d{4}-\d{2}-\d{2}$/,"Укажите корректную дату.");
  const parsed = new Date(value + "T00:00:00Z");
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10) !== value) throw new Error("Укажите корректную дату.");
  return value;
};
const time = value => match(value,/^([01]\d|2[0-3]):[0-5]\d$/,"Укажите время в формате ЧЧ:ММ.");
const phone = value => match(value,/^\+7\d{10}$/,"Укажите номер в формате +7XXXXXXXXXX.");
const bool = value => {
  if (typeof value !== "boolean") throw new Error("Некорректное состояние переключателя.");
  return value;
};
const url = value => {
  if (value === "") return "";
  let parsed;
  try { parsed = new URL(text(value, 2048)); } catch {}
  if (parsed?.protocol !== "https:" || parsed.username || parsed.password) throw new Error("Укажите корректную ссылку HTTPS.");
  return parsed.href;
};

export function validateEvent(value) {
  if (!isRecord(value) || !Array.isArray(value.episodes) || value.episodes.length !== initialEvent.episodes.length) {
    throw new Error("Некорректные настройки эфира.");
  }
  const start = time(value.start);
  const end = time(value.end);
  if (end <= start) throw new Error("Окончание эфира должно быть позже начала.");
  return {
    title: text(value.title, 64),
    description: text(value.description, 140),
    date: date(value.date),
    start,
    end,
    phone: phone(value.phone),
    messagePhone: phone(value.messagePhone),
    radioUrl: url(value.radioUrl),
    videoUrl: url(value.videoUrl),
    supportUrl: url(value.supportUrl),
    telegramUrl: url(value.telegramUrl),
    maxUrl: url(value.maxUrl),
    chatText: text(value.chatText, 260),
    chatOpen: bool(value.chatOpen),
    moderation: bool(value.moderation),
    episodes: value.episodes.map((episode, index) => {
      if (!isRecord(episode)) throw new Error("Некорректная запись архива.");
      return { title: text(episode.title, 110), date: date(episode.date), url: url(episode.url), cover: initialEvent.episodes[index].cover };
    }),
  };
}

export function validateMessage(value) {
  if (!isRecord(value)) throw new Error("Введите имя и поздравление.");
  return { name: text(value.name, 50).replace(/\s+/gu, " "), message: text(value.message, 500) };
}
