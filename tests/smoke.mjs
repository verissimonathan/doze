import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
const base = process.env.DOZE_URL || "http://127.0.0.1:3000";
const mcp = process.env.MCP_URL || "http://127.0.0.1:3100/mcp";
async function api(path, auth, body, status = 200) {
  const res = await fetch(base + "/api/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      connection: "close",
      "content-type": "application/json",
      ...(auth?.startsWith("dz_")
        ? { authorization: "Bearer " + auth }
        : auth
          ? { cookie: auth }
          : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  assert.equal(res.status, status, path + ": " + (data.error || res.status));
  return { ...data, cookie: res.headers.get("set-cookie")?.split(";")[0] };
}
const one = await api("demo", null, {}),
  two = await api("demo", null, {});
const cookie = one.cookie;
const send = (action, data = {}, status = 200, auth = cookie) =>
  api("actions", auth, { action, ...data }, status);
const state = await send("createTask", {
  title: "Teste de integração",
  date: one.tasks.at(-1).date,
  time: "12:00",
});
const id = state.tasks.at(-1).id;
await send("complete", { id, done: true }, 404, two.cookie);
const ro = await api("tokens", cookie, { name: "Teste", scope: "read" });
await send("complete", { id, done: true }, 403, ro.token);
const rw = await api("tokens", cookie, { name: "Escrita", scope: "write" });
const res = await fetch(mcp, {
  method: "POST",
  headers: {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    authorization: "Bearer " + rw.token,
  },
  body: JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name: "complete_commitment", arguments: { id, done: true } },
  }),
});
assert.equal(res.status, 200);
const reply = await res.json();
assert.equal(!!reply.result?.isError, false);
assert.equal((await api("state", cookie)).tasks.at(-1).done, true);
const authId = (await api("state", cookie)).tokens.find(
  (t) => t.name === "Escrita",
).id;
await send("revokeToken", { id: authId });
await api("state", rw.token, undefined, 401);
const run = (await send("runAgent", { id: one.agents[0].id })).runs[0];
async function waitFor(status) {
  for (let i = 0; i < 35; i++) {
    const r = (await api("state", cookie)).runs.find((r) => r.id === run.id);
    if (r?.status === status) return r;
    assert.notEqual(r?.status, "failed");
    await sleep(500);
  }
  throw Error("Sem transição para " + status);
}
assert.match((await waitFor("waiting")).text, /Semana 4/);
if (process.env.TEST_RESTART === "1") {
  execFileSync("docker", ["compose", "restart", "runtime", "worker"]);
  execFileSync("docker", ["compose", "up", "-d", "--wait", "--no-build"]);
  assert.equal((await waitFor("waiting")).id, run.id);
  console.log("OK • reinício durante a revisão");
}
const writer = await api("tokens", cookie, {
  name: "Teste agente",
  scope: "write",
});
await send("decide", { id: run.id, decision: "approve" }, 403, writer.token);
await send("decide", { id: run.id, decision: "approve" });
await waitFor("approved");
await send("decide", { id: run.id, decision: "reject" }, 409);
await api("logout", cookie, {});
await api("state", cookie, undefined, 401);
console.log(
  "OK • contas, tarefas, MCP, tokens, revogação, LangGraph, aprovação, logout",
);
const saved = await api("export", two.cookie);
assert.equal(saved.plans[0].agents, undefined);
await api("import", two.cookie, saved);
assert.equal((await api("state", two.cookie)).cycles.length, 2);
console.log("OK • exportação e importação de planejamento");
