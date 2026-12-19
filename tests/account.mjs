import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const base = process.env.DOZE_URL || "http://127.0.0.1:3000";
const credentials = {
  email: randomUUID() + "@example.invalid",
  password: randomUUID(),
};
async function post(path, data, cookie = "") {
  const res = await fetch(base + "/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify(data),
  });
  const body = await res.json();
  assert.equal(res.status, 200, body.error);
  return { body, cookie: res.headers.get("set-cookie")?.split(";")[0] };
}
const first = await post("register", {
  ...credentials,
  name: "Teste",
  timezone: "America/Sao_Paulo",
});
const goal = await post(
  "actions",
  {
    action: "createGoal",
    title: "Ler",
    area: "Estudos",
    current: 0,
    target: 4,
    unit: "livros",
  },
  first.cookie,
);
const goalId = goal.body.goals[0].id;
const task = {
  title: "Ler um capítulo",
  date: first.body.cycle.start,
  goalId,
  time: "12:00",
};
let s = await post(
  "actions",
  { action: "proposeWeek", week: 1, items: [task] },
  first.cookie,
);
assert.equal(s.body.tasks.length, 0);
await post(
  "actions",
  { action: "resolveWeek", id: s.body.proposals[0].id, accept: true },
  first.cookie,
);
await post("actions", { action: "confirmWeek", week: 1 }, first.cookie);
await post("logout", {}, first.cookie);
const login = await post("login", credentials);
assert.equal(login.body.tasks[0].goalId, goalId);
assert.deepEqual(login.body.confirmed, [1]);
s = await post(
  "actions",
  {
    action: "createAgent",
    name: "Editor",
    kind: "editorial",
    goalId,
    provider: "local",
  },
  login.cookie,
);
s = await post(
  "actions",
  {
    action: "createDraft",
    agentId: s.body.agents[0].id,
    text: "Nota de leitura",
  },
  login.cookie,
);
s = await post(
  "actions",
  { action: "decide", id: s.body.runs[0].id, decision: "reject" },
  login.cookie,
);
assert.equal(s.body.runs[0].status, "rejected");
console.log(
  "OK • cadastro, ciclo, objetivo, proposta, aceite, login, rascunho e rejeição",
);
