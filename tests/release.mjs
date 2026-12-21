import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { execute, consume } from "../server/sandbox.ts";
import { pool } from "../server/db.ts";
const base = process.env.DOZE_URL;
if (!base || !["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("Use instalação de testes local");
const mail = process.env.MAILPIT_URL || "http://127.0.0.1:8617";
const email = randomUUID() + "@example.invalid",
  password = randomUUID();
let cookie = "";
async function api(path, body, expected = 200, credentials = cookie) {
  const res = await fetch(base + "/api/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: { cookie: credentials, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const reply = res.headers.get("content-type")?.includes("json")
    ? await res.json()
    : await res.text();
  assert.equal(res.status, expected, path + " " + (reply.error || res.status));
  if (res.headers.has("set-cookie"))
    cookie = res.headers.get("set-cookie").split(";")[0];
  return reply;
}
const act = (action, fields = {}, code) =>
  api("actions", { action, ...fields }, code);
const spec = await api("openapi.json");
assert.ok(spec.paths["/actions"]);
const one = await api("register", { email, password, name: "Conta de teste" });
const first = cookie;
assert.equal(one.canMail, true);
for (const kind of ["verify", "reset"]) {
  await api("access", { kind, email });
  const messages = await (await fetch(mail + "/api/v1/messages")).json();
  const message = messages.messages.find((m) =>
    m.To.some((x) => x.Address === email),
  );
  assert.ok(message);
  const text = (
    await (await fetch(mail + "/api/v1/message/" + message.ID)).json()
  ).Text;
  const token = text
    .split("#" + kind + "=")[1]
    .trim()
    .split(/\s/)[0];
  const fields = { kind, token, password: password + "!" };
  await api("redeem", fields);
  await api("redeem", fields, 400);
  if (kind === "verify") assert.equal((await api("state")).verified, true);
}
await api("state", null, 401, first);
await api("login", { email, password }, 401);
await api("login", { email, password: password + "!" });
console.log(
  "OK • SMTP, verificação, troca de senha, sessão revogada, links de uso único",
);
const start = one.cycle.start;
await act("cycleSettings", { vision: "Teste", capacity: 180 });
await act("annual", { year: start.slice(0, 4), vision: "Estudar" });
const plan = await act("createTask", {
  title: "Escrever",
  date: start,
  time: "09:00",
  days: [1, 4],
  duration: 45,
  interval: 2,
  requireEvidence: true,
});
assert.equal(plan.tasks.length, 12);
const taskId = plan.tasks[0].id;
await act("complete", { id: taskId, done: true }, 400);
const builder = await act("createAgent", {
  kind: "editorial",
  name: "Editor",
  provider: "local",
  memory: "Só minha",
  tools: ["goals", "tasks", "memory"],
});
const editor = builder.agents[0].id;
const coach = (
  await act("createAgent", {
    kind: "coach",
    name: "Coach",
    provider: "local",
    tools: ["handoff"],
  })
).agents[1].id;
const token = (await api("tokens", { name: "MCP", scope: "write" })).token;
const agentView = await (
  await fetch(base + "/api/v1/state", {
    headers: { Authorization: "Bearer " + token },
  })
).json();
assert.equal(agentView.agents[0].memory, undefined);
await api("automate", {
  taskId,
  channel: "agent",
  account: editor,
  trigger: "completed",
});
await act("complete", { id: taskId, done: true, evidence: "Nota" });
async function waitFor(agentId, status) {
  for (let n = 0; n < 40; n++) {
    const r = (await api("state")).runs.find((r) => r.agentId === agentId);
    if (r?.status === status) return r;
    await sleep(500);
  }
  throw Error("Tempo esgotado " + status);
}
const run = await waitFor(editor, "waiting");
await act("decide", { id: run.id, decision: "approve" });
await waitFor(editor, "approved");
await act("handoff", { id: run.id, agentId: coach });
const received = await waitFor(coach, "waiting");
assert.ok(received.text.includes(run.text));
await act("cancelRun", { id: received.id });
const source = 'print("Olá, Doze!")';
await act("editRun", { id: run.id, text: source });
await act("decide", { id: run.id, decision: "approve" }, 409);
await act("decide", { id: run.id, revision: 1, decision: "approve" });
console.log(
  "OK • agenda, evidência, gatilho, memória, repasse, cancelamento e versão",
);
const params = { run: run.id, language: "python", source };
await api("sandbox", { ...params, source: "print(42)" }, 409);
const { id } = await api("sandbox", params);
await api("sandbox", params, 409);
assert.equal(await consume(), true);
assert.equal(await api("artifact?id=" + id), "Olá, Doze!\n");
await api("demo", {});
await api("artifact?id=" + id, null, 404);
assert.equal(await execute("node", "console.log(6*7)"), "42\n");
await assert.rejects(execute("python", 'print("a"*66000)'));
await assert.rejects(
  execute("node", 'require("fs").writeFileSync("/forbidden","x")'),
);
await assert.rejects(
  execute(
    "python",
    'import socket;socket.create_connection(("192.0.2.1",80),1)',
  ),
);
await assert.rejects(execute("node", "while(true){}"));
await pool.end();
console.log(
  "OK • Python, Node, isolamento entre contas e limites de saída, escrita, rede e CPU",
);
