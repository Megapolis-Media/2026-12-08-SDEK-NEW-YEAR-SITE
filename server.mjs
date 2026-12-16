import { createServer } from "node:http";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { createReadStream, mkdirSync, readFileSync, statSync } from "node:fs";
import { isIP } from "node:net";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { initialEvent, validateEvent, validateMessage } from "./event.mjs";

const project = dirname(fileURLToPath(import.meta.url));
const publicRoot = resolve(project, "public");
const dbPath = resolve(process.env.CDEK_DB_PATH || resolve(project, "data", "cdek-fm.sqlite"));
mkdirSync(dirname(dbPath), { recursive: true });
const database = new DatabaseSync(dbPath);
database.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS event (id INTEGER PRIMARY KEY CHECK(id = 1), value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, message TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('pending', 'published')), created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (key TEXT PRIMARY KEY, expires INTEGER NOT NULL);
`);
database.prepare("INSERT OR IGNORE INTO event VALUES (1, ?)").run(JSON.stringify(initialEvent));

// Fill the previously empty archive entries once, including on existing installations.
if (database.prepare("PRAGMA user_version").get().user_version < 1) {
  database.exec("BEGIN IMMEDIATE");
  try {
    if (database.prepare("PRAGMA user_version").get().user_version < 1) {
      const addArchiveLink = database.prepare(`
        UPDATE event SET value = json_set(value, ?, ?)
        WHERE id = 1 AND coalesce(json_extract(value, ?), '') = ''
      `);
      for (const index of [1, 2]) {
        const path = `$.episodes[${index}].url`;
        addArchiveLink.run(path, initialEvent.episodes[index].url, path);
      }
      database.exec("PRAGMA user_version = 1");
    }
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

const readEvent = database.prepare("SELECT value FROM event WHERE id = 1");
const saveEvent = database.prepare("UPDATE event SET value = ? WHERE id = 1");
const insertMessage = database.prepare("INSERT INTO messages (name, message, status, created_at) VALUES (?, ?, ?, ?)");
const publicMessages = database.prepare("SELECT id, name, message, created_at FROM messages WHERE status = 'published' ORDER BY id DESC LIMIT 50");
const allMessages = database.prepare("SELECT id, name, message, created_at, status FROM messages ORDER BY (status = 'pending') DESC, id DESC LIMIT 200");
const publishMessage = database.prepare("UPDATE messages SET status = 'published' WHERE id = ?");
const deleteMessage = database.prepare("DELETE FROM messages WHERE id = ?");
const saveSession = database.prepare("INSERT INTO sessions VALUES (?, ?)");
const readSession = database.prepare("SELECT expires FROM sessions WHERE key = ?");
const deleteSession = database.prepare("DELETE FROM sessions WHERE key = ?");
const clearSessions = database.prepare("DELETE FROM sessions WHERE expires <= ?");

const config = () => ({ ...initialEvent, ...JSON.parse(readEvent.get().value) });
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "127.0.0.1";
const passwordFile = process.env.CDEK_ADMIN_PASSWORD_FILE;
const password = passwordFile ? readFileSync(passwordFile, "utf8").trimEnd() : process.env.CDEK_ADMIN_PASSWORD;
if (passwordFile && !password) throw new Error("The admin password file is empty.");
// Enable only when the listener is reachable exclusively through a proxy that
// replaces X-Real-IP with the address of the connection it accepted.
const trustProxy = process.env.CDEK_TRUST_PROXY === "1";
const sessionAge = 8 * 60 * 60;
const secureCookie = process.env.CDEK_SECURE_COOKIE === "1";
const TYPES = new Map([
  [".html","text/html; charset=utf-8"],[".css","text/css; charset=utf-8"],[".js","text/javascript; charset=utf-8"],
  [".svg","image/svg+xml"],[".webp","image/webp"],[".png","image/png"],[".woff2","font/woff2"],[".ttf","font/ttf"],[".otf","font/otf"],
]);
const limits = new Map();
const digest = value => createHash("sha256").update(value).digest();
const sessionKey = token => createHash("sha256").update(password || "").update("\0").update(token).digest("hex");
const tokenFrom = request => /(?:^|;\s*)cdek_admin=([a-f0-9]{64})(?:;|$)/.exec(request.headers.cookie || "")?.[1];
const cookie = (token, maxAge) => `cdek_admin=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secureCookie ? "; Secure" : ""}`;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function limited(request, lane, max, windowMs) {
  const now = Date.now();
  for (const [key, state] of limits) if (state.until <= now) limits.delete(key);
  const forwarded = request.headers["x-real-ip"];
  const address = trustProxy && typeof forwarded === "string" && isIP(forwarded)
    ? forwarded : request.socket.remoteAddress;
  const key = `${lane}:${address}`;
  const state = limits.get(key) || { until: now + windowMs, count: 0 };
  if (++state.count > max) throw new HttpError(429, "Слишком много попыток. Попробуйте чуть позже.");
  limits.set(key, state);
}

function session(request) {
  const token = tokenFrom(request);
  return Boolean(password && token && readSession.get(sessionKey(token))?.expires > Date.now());
}

function json(response, status, body, headers = {}) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers });
  response.end(JSON.stringify(body));
}

async function body(request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers["content-type"] || "")) {
    throw new HttpError(415, "Ожидаются данные в формате JSON.");
  }
  const parts = [];
  let bytes = 0;
  for await (const part of request.iterator({ destroyOnReturn: false })) {
    bytes += part.length;
    if (bytes > 20_000) {
      request.resume();
      throw new HttpError(413, "Слишком большой запрос.");
    }
    parts.push(part);
  }
  try { return JSON.parse(Buffer.concat(parts).toString()); }
  catch { throw new HttpError(400, "Не удалось прочитать данные."); }
}

function checked(validator, value) {
  try { return validator(value); }
  catch (error) { throw new HttpError(400, error.message); }
}

async function api(request, response, pathname) {
  const method = request.method;
  if (!["GET", "HEAD"].includes(method)) {
    const origin = request.headers.origin;
    const validOrigins = new Set([`http://${request.headers.host}`, `https://${request.headers.host}`, process.env.CDEK_PUBLIC_ORIGIN]);
    if (request.headers["sec-fetch-site"] === "cross-site" || (origin && !validOrigins.has(origin))) {
      throw new HttpError(403, "Этот запрос разрешён только с сайта.");
    }
  }
  if (method === "GET" && pathname === "/api/event") return json(response, 200, config());
  if (method === "GET" && pathname === "/api/chat") return json(response, 200, { messages: publicMessages.all().reverse() });
  if (method === "POST" && pathname === "/api/chat") {
    limited(request, "chat", 20, 60_000);
    const entry = checked(validateMessage, await body(request));
    const current = config();
    if (!current.chatOpen) throw new HttpError(403, "Чат сейчас закрыт.");
    const status = current.moderation ? "pending" : "published";
    insertMessage.run(entry.name, entry.message, status, new Date().toISOString());
    return json(response, 201, { status });
  }
  if (method === "GET" && pathname === "/api/admin/session") {
    return json(response, 200, { enabled: Boolean(password), authenticated: session(request) });
  }
  if (method === "POST" && pathname === "/api/admin/login") {
    if (!password) throw new HttpError(503, "Доступ к админке ещё не настроен.");
    limited(request, "login", 10, 300_000);
    const input = (await body(request))?.password;
    if (typeof input !== "string" || !timingSafeEqual(digest(input), digest(password))) {
      throw new HttpError(401, "Неверный пароль.");
    }
    clearSessions.run(Date.now());
    const previous = tokenFrom(request);
    if (previous) deleteSession.run(sessionKey(previous));
    const token = randomBytes(32).toString("hex");
    saveSession.run(sessionKey(token), Date.now() + sessionAge * 1000);
    return json(response, 200, { authenticated: true }, { "Set-Cookie": cookie(token, sessionAge) });
  }
  if (pathname.startsWith("/api/admin/")) {
    if (!session(request)) throw new HttpError(401, "Войдите в админку.");
    if (method === "POST" && pathname === "/api/admin/logout") {
      deleteSession.run(sessionKey(tokenFrom(request)));
      return json(response, 200, { authenticated: false }, { "Set-Cookie": cookie("", 0) });
    }
    if (method === "PUT" && pathname === "/api/admin/event") {
      const event = checked(validateEvent, await body(request));
      saveEvent.run(JSON.stringify(event));
      return json(response, 200, event);
    }
    if (method === "GET" && pathname === "/api/admin/messages") return json(response, 200, { messages: allMessages.all() });
    const match = /^\/api\/admin\/messages\/(\d+)$/.exec(pathname);
    if (match && (method === "PATCH" || method === "DELETE")) {
      const id = Number(match[1]);
      if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(404, "Сообщение не найдено.");
      const result = method === "PATCH" ? publishMessage.run(id) : deleteMessage.run(id);
      if (!result.changes) throw new HttpError(404, "Сообщение не найдено.");
      return json(response, 200, { ok: true });
    }
  }
  throw new HttpError(404, "Раздел не найден.");
}

const supportWidgetUrl = "https://help.megapolis.media/websites/widget/v1.js";
let widgetScript;
let widgetRefresh;

async function serveSupportWidget(request, response) {
  if (request.method !== "GET" && request.method !== "HEAD") throw new HttpError(405, "Метод не поддерживается.");
  if (!widgetScript || widgetScript.expires <= Date.now()) {
    widgetRefresh ??= fetch(supportWidgetUrl, { redirect: "error", signal: AbortSignal.timeout(6000) })
      .then(async upstream => {
        if (!upstream.ok || !upstream.headers.get("content-type")?.includes("javascript")) {
          throw new Error("Unexpected support widget response");
        }
        const body = Buffer.from(await upstream.arrayBuffer());
        if (!body.length || body.length > 1024 * 1024) throw new Error("Unexpected support widget size");
        widgetScript = { body, expires: Date.now() + 300_000 };
      })
      .catch(() => {
        if (!widgetScript) throw new HttpError(503, "Чат поддержки временно недоступен.");
        widgetScript.expires = Date.now() + 30_000;
      })
      .finally(() => { widgetRefresh = undefined; });
    await widgetRefresh;
  }
  response.writeHead(200, {
    "Content-Type": "application/javascript; charset=utf-8",
    "Content-Length": widgetScript.body.length,
    "Cache-Control": "public, max-age=60",
  });
  response.end(request.method === "HEAD" ? undefined : widgetScript.body);
}

function serve(request, response, pathname) {
  if (request.method !== "GET" && request.method !== "HEAD") throw new HttpError(405, "Метод не поддерживается.");
  const route = pathname === "/" ? "/index.html" : ["/admin","/admin/"].includes(pathname) ? "/admin.html" : pathname;
  const path = resolve(publicRoot, `.${route}`);
  const type = TYPES.get(extname(path));
  if (!path.startsWith(publicRoot + sep) || !type) throw new HttpError(404, "Страница не найдена.");
  let stats;
  try { stats = statSync(path); } catch { throw new HttpError(404, "Страница не найдена."); }
  if (!stats.isFile()) throw new HttpError(404, "Страница не найдена.");
  response.writeHead(200, {
    "Content-Type": type,
    "Content-Length": stats.size,
    "Cache-Control": route.startsWith("/assets/") ? "public, max-age=3600" : "no-cache",
  });
  if (request.method === "HEAD") return response.end();
  const stream = createReadStream(path);
  stream.on("error", () => response.destroy());
  stream.pipe(response);
}

const server = createServer(async (request, response) => {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  response.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' https:; frame-src https://facecast.net https://kinescope.io https://*.kinescope.io; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  try {
    const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    if (pathname === "/support-widget/v1.js") await serveSupportWidget(request, response);
    else if (pathname.startsWith("/api/")) await api(request, response, pathname);
    else serve(request, response, pathname);
  } catch (error) {
    if (response.headersSent || response.destroyed) return response.destroy();
    if (error instanceof HttpError) return json(response, error.status, { error: error.message });
    if (error instanceof URIError) return json(response, 400, { error: "Некорректный адрес." });
    console.error(error);
    json(response, 500, { error: "Временная ошибка. Попробуйте позже." });
  }
});
server.listen(port, host, () => console.log(`СДЭК FM доступен на http://${host}:${server.address().port}`));
