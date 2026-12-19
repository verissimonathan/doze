import test from "node:test";
import assert from "node:assert/strict";
import { action, createSpace, portable, view } from "../server/domain.ts";
import { refresh } from "../server/cloud.ts";
import { permitted } from "../server/agentContext.ts";
test("Repasse exige aprovação da versão vigente e preserva memória privada", () => {
  const s = createSpace("Ana", "UTC"),
    p = s.plans[0];
  const send = (actionName: string, data: object) =>
    action(s, { action: actionName, ...data }, () => "cipher");
  for (const kind of ["architect", "research"])
    send("createAgent", {
      kind,
      provider: "local",
      name: kind,
      memory: kind + " privado",
      tools: ["memory", "handoff"],
    });
  const [a, b] = p.agents;
  send("runAgent", { id: a.id });
  refresh(s);
  const r = p.runs[0],
    id = r.id;
  assert.throws(() => send("handoff", { id, agentId: b.id }));
  send("decide", { id, decision: "approve" });
  refresh(s);
  send("rateRun", { id, rating: 5 });
  send("handoff", { id, agentId: b.id });
  const c = permitted(p, b, p.runs[0], "UTC");
  assert.equal(c.handoff, r.text);
  assert.equal(c.memory, b.memory);
  assert.equal(c.cycle, undefined);
  assert.deepEqual(c.goals, []);
  assert.ok(!JSON.stringify(portable(s)).includes("privado"));
  send("editRun", { id, text: "nova revisão" });
  assert.equal(r.rating, undefined);
  assert.throws(() => send("decide", { id, decision: "approve" }));
  send("decide", { id, revision: 1, decision: "approve" });
  refresh(s);
  assert.equal(p.runs[0].status, "failed");
  assert.equal(r.versions?.[0].status, "approved");
  send("runAgent", { id: a.id });
  const other = p.runs[0].id;
  send("cancelRun", { id: other });
  refresh(s);
  assert.equal(p.runs[0].status, "cancelled");
  send("retryRun", { id: other });
  refresh(s);
  assert.equal(p.runs[0].status, "waiting");
  assert.notEqual(p.runs[0].id, other);
  send("createAgent", {
    kind: "review",
    name: "API",
    provider: "openai",
    apiKey: "sensitive-example",
  });
  assert.ok(!JSON.stringify(view(s, "")).includes("cipher"));
});
test("delegação direta limita a leitura e revalida as permissões", () => {
  const s = createSpace("Bia", "UTC", true),
    p = s.plans[0],
    a = p.agents[0],
    taskId = p.tasks[0].id;
  action(s, { action: "runAgent", id: a.id, taskId }, String);
  const c = permitted(p, a, p.runs[0], s.timezone);
  assert.deepEqual(
    c.tasks.map((t) => t.id),
    [taskId],
  );
  assert.equal(c.score, null);
  a.tools = ["goals"];
  assert.throws(() => permitted(p, a, p.runs[0], s.timezone));
  assert.throws(() =>
    action(s, { action: "runAgent", id: a.id, taskId }, String),
  );
});
