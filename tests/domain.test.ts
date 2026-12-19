import test from "node:test";
import assert from "node:assert/strict";
import { createSpace, action, score, add } from "../server/domain.ts";
import { schedule } from "../server/scheduler.ts";
import { open, seal } from "../server/db.ts";
test("12 semanas, congelamento da revisão e tarefas extras", () => {
  const s = createSpace("Ana", "UTC"),
    p = s.plans[0];
  const apply = (actionName: string, data: object) =>
    action(s, { action: actionName, ...data }, seal);
  assert.equal(score(p, 1), null);
  const task = { date: p.start, title: "Nadar", repeat: true };
  apply("createTask", task);
  assert.equal(p.tasks.length, 12);
  assert.equal(score(p, 1), 0);
  apply("complete", { id: p.tasks[0].id, done: true });
  apply("review", { week: 1, text: "Voltei" });
  apply("createTask", { ...task, repeat: false });
  assert.equal(p.tasks.at(-1)?.extra, true);
  assert.equal(p.reviews[0].score, 100);
  assert.throws(() => apply("createTask", { ...task, date: add(p.start, 84) }));
  assert.throws(() => apply("deleteTask", { id: p.tasks[0].id }));
});
test("fuso, pausa, lembretes e deduplicação", () => {
  const s = createSpace("Bia", "America/Sao_Paulo"),
    p = s.plans[0];
  p.start = "2027-01-04";
  action(
    s,
    {
      action: "createTask",
      title: "Ler",
      date: p.start,
      time: "10:00",
      reminder: 60,
    },
    seal,
  );
  action(
    s,
    {
      action: "createAgent",
      name: "Coach",
      kind: "review",
      provider: "local",
      day: 1,
      time: "09:00",
    },
    seal,
  );
  const at = new Date("2027-01-04T12:00:00Z");
  assert.equal(schedule(s, new Date(+at - 60000)).length, 0);
  p.agents[0].paused = true;
  assert.equal(schedule(s, at).length, 1);
  assert.equal(p.runs.length, 0);
  p.agents[0].paused = false;
  assert.equal(schedule(s, at).length, 0);
  schedule(s, at);
  assert.equal(p.runs.length, 1);
  assert.equal(s.notifications.length, 1);
});
test("credencial protegida em repouso", () => {
  process.env.DATA_KEY = "x".repeat(32);
  const c = seal("private_key");
  assert.equal(open(c), "private_key");
  process.env.DATA_KEY = "y".repeat(32);
  assert.throws(() => open(c));
});
test("publicação exige aprovação editorial e só pode ser reservada uma vez", () => {
  process.env.ENABLE_PUBLISHING = "true";
  const s = createSpace("Ana", "UTC", true),
    p = s.plans[0];
  const a = p.agents[0];
  a.kind = "editorial";
  action(s, { action: "runAgent", id: a.id }, seal);
  const r = p.runs[0];
  const body = {
    action: "publish",
    id: r.id,
    account: "a",
    instagramId: "123",
    image: "https://example.org/card.jpg",
    at: "2027-01-01T15:00",
  };
  assert.throws(() => action(s, body, seal));
  r.status = "approved";
  action(s, body, seal);
  assert.equal(r.publication?.status, "scheduled");
  assert.throws(() => action(s, body, seal));
});
test("proposta exige aceite e preserva a base de cálculo", () => {
  const s = createSpace("Lia", "UTC"),
    p = s.plans[0];
  const items = [{ title: "Ler", date: p.start }];
  action(s, { action: "proposeWeek", week: 1, items }, seal);
  assert.equal(p.tasks.length, 0);
  action(
    s,
    { action: "resolveWeek", id: p.proposals![0].id, accept: true },
    seal,
  );
  action(s, { action: "confirmWeek", week: 1 }, seal);
  action(s, { action: "createTask", title: "Extra", date: p.start }, seal);
  assert.equal(p.tasks[1].extra, true);
  assert.throws(() =>
    action(s, { action: "deleteTask", id: p.tasks[0].id }, seal),
  );
});
