import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

test("the archive, moderated chat, and settings work with persistent storage", async () => {
  const directory = await mkdtemp(join(tmpdir(), "cdek-site-test-"));
  const password = randomBytes(16).toString("hex");
  let processHandle;

  async function start() {
    processHandle = spawn(process.execPath, ["server.mjs"], {
      env: { ...process.env, HOST: "127.0.0.1", PORT: "0", CDEK_DB_PATH: join(directory, "test.sqlite"), CDEK_ADMIN_PASSWORD: password },
      stdio: ["ignore", "pipe", "inherit"],
    });
    const handle = processHandle;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Server did not start")), 8000);
      handle.once("error", reject);
      handle.once("exit", () => reject(new Error("Server exited before start")));
      handle.stdout.on("data", chunk => {
        const address = /http:\/\/127\.0\.0\.1:\d+/.exec(chunk.toString())?.[0];
        if (address) { clearTimeout(timeout); resolve(address); }
      });
    });
  }

  async function stop() {
    if (processHandle?.exitCode !== null || processHandle?.signalCode !== null) return;
    processHandle.kill();
    await once(processHandle, "exit");
  }

  try {
    let address = await start();
    const get = path => fetch(address + path);
    const send = (path, method, data, headers = {}) => fetch(address + path, {
      method,
      headers: { ...(data === undefined ? {} : { "Content-Type": "application/json" }), ...headers },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    const homepage = await get("/");
    assert.equal(homepage.status, 200);
    assert.match(await homepage.text(), /Архив эфиров/);
    const cover = await get("/assets/archive-speed.webp");
    assert(cover.ok && Number(cover.headers.get("content-length")) > 1000);
    assert.equal((await get("/api/admin/messages")).status, 401);
    assert.equal((await send("/api/chat","POST",{ name:"Участник",message:"Привет!" },{ Origin:"https://example.com" })).status,403);

    const posted = await send("/api/chat","POST",{name:"Участник",message:"С Новым годом!"});
    assert.equal(posted.status,201);
    assert.equal((await posted.json()).status,"pending");
    assert.deepEqual((await (await get("/api/chat")).json()).messages,[]);
    const admin = await send("/api/admin/login","POST",{password});
    assert.equal(admin.status,200);
    const cookie = admin.headers.get("set-cookie").split(";")[0];
    const auth = { Cookie:cookie };
    const list = await (await fetch(address+"/api/admin/messages",{headers:auth})).json();
    assert.equal(list.messages[0].status,"pending");
    const id = list.messages[0].id;
    assert.equal((await send(`/api/admin/messages/${id}`,"PATCH",undefined,auth)).status,200);
    assert.equal((await (await get("/api/chat")).json()).messages[0].message,"С Новым годом!");

    const before = await (await get("/api/event")).json();
    assert.equal(before.episodes[0].url,"https://kinescope.io/dyr4rVxPYBjjfebnQUkbiH");
    assert.equal((await send("/api/admin/event","PUT",{...before, radioUrl:"javascript:alert(1)"},auth)).status,400);
    const changed = await send("/api/admin/event","PUT",{...before, chatOpen:false, description:"Новый текст эфира"},auth);
    assert.equal(changed.status,200);
    assert.equal((await send("/api/chat","POST",{name:"Участник",message:"Привет!"})).status,403);
    await stop();
    address = await start();
    assert.equal((await (await get("/api/event")).json()).description,"Новый текст эфира");
    assert.equal((await (await get("/api/chat")).json()).messages.length,1);
    assert.equal((await send(`/api/admin/messages/${id}`,"DELETE",undefined,auth)).status,200);
    assert.deepEqual((await (await get("/api/chat")).json()).messages,[]);
  } finally {
    await stop();
    await rm(directory,{ recursive:true,force:true });
  }
});
