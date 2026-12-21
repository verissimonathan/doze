import test from "node:test";
import assert from "node:assert/strict";
import {
  action,
  createSpace,
  portable,
  importPlans,
} from "../server/domain.ts";
import { configure, reserve, transmit, connect } from "../server/automation.ts";
import { schedule } from "../server/scheduler.ts";
const setup = () => {
  const s = createSpace("A", "UTC"),
    p = s.plans[0];
  p.start = "2027-01-04";
  const apply = (actionName: string, body: object) =>
    action(s, { action: actionName, ...body }, String);
  apply("createTask", {
    date: p.start,
    title: "Ler",
    time: "09:00",
    duration: 45,
    days: [1, 5],
    requireEvidence: true,
    interval: 2,
    reminder: 60,
  });
  return { s, p, apply, taskId: p.tasks[0].id };
};
test("plano anual, séries quinzenais, comprovação, WAM e retrospectiva portáteis", () => {
  const { s, p, apply, taskId } = setup();
  assert.equal(p.tasks.length, 12);
  assert.equal(p.tasks[2].date, "2027-01-18");
  apply("annual", { year: "2027", vision: "Saúde" });
  apply("meeting", { week: 1, partner: "Ana", next: "Retomar" });
  apply("retrospective", { lessons: "Pausa" });
  apply("confirmWeek", { week: 1 });
  apply("stopSeries", { id: taskId });
  assert.equal(p.tasks.length, 2);
  assert.throws(() => apply("complete", { id: taskId, done: true }));
  apply("complete", { id: taskId, done: true, evidence: "Registro" });
  apply("complete", { id: taskId, done: true });
  const copy = createSpace("B", "UTC");
  importPlans(copy, portable(s));
  assert.equal(copy.annual?.["2027"], "Saúde");
  const plan = copy.plans[1];
  assert.equal(plan.retro?.lessons, "Pausa");
  assert.equal(plan.meetings?.[0].partner, "Ana");
  assert.equal(plan.tasks[0].evidence, "Registro");
  assert.notEqual(plan.tasks[0].id, taskId);
  assert.deepEqual(plan.confirmed, [1]);
});
test("revalida alterações e janela de entrega, reserva uma única vez", () => {
  const { s, p, taskId } = setup();
  configure(s, { window: { start: "08:30", end: "20:00", email: true } });
  const rule = {
    taskId,
    channel: "gmail",
    account: "ca_test",
    trigger: "before",
    minutes: 60,
  };
  configure(s, rule);
  assert.throws(() => configure(s, rule));
  const at = new Date("2027-01-04T08:10:00Z");
  assert.equal(schedule(s, at).length, 0);
  assert.equal(reserve(s, at), undefined);
  at.setUTCMinutes(32);
  assert.equal(reserve(s, at)?.title, "Ler");
  assert.equal(reserve(s, at), undefined);
  configure(s, { ...rule, channel: "googlecalendar" });
  p.tasks[0].title = "Outro";
  assert.equal(reserve(s, at), undefined);
  assert.equal(s.rules?.[1].status, "cancelled");
});
test("Composio exige conta e ferramenta do mesmo titular antes de entregar", async (t) => {
  process.env.COMPOSIO_API_KEY = "mock";
  process.env.COMPOSIO_GMAIL_CONFIG = "ac_123";
  const { s, taskId } = setup();
  const writes: any[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const body = init.body && JSON.parse(String(init.body));
    if (url.endsWith("/link")) {
      assert.equal(body.user_id, "a");
      return Response.json({ redirect_url: "https://example.org/" });
    }
    if (!body)
      return Response.json({
        items: ["gmail", "googlecalendar"].map((slug) => ({
          id: slug,
          user_id: "a",
          status: "ACTIVE",
          toolkit: { slug },
        })),
      });
    writes.push(body);
    return Response.json({ successful: true, data: { id: "123" } });
  });
  assert.equal((await connect("a", "gmail")).url, "https://example.org/");
  for (const channel of ["gmail", "googlecalendar"]) {
    configure(s, { taskId, channel, account: channel, trigger: "now" });
    const job = reserve(s)!;
    await assert.rejects(transmit("b", "b@example.org", job));
    assert.equal(await transmit("a", "a@example.org", job), "123");
  }
  assert.equal(writes.length, 2);
  assert.equal(writes[0].arguments.recipient_email, "a@example.org");
  assert.equal(writes[1].arguments.event_duration_minutes, 45);
});
test("webhook assina o corpo enviado e mantém a chave de idempotência", async (t) => {
  const { createHmac } = await import("node:crypto");
  process.env.WEBHOOK_URL = "https://example.org/updates";
  const secret = (process.env.WEBHOOK_SECRET = "a".repeat(32));
  const { s, taskId } = setup();
  configure(s, { taskId, channel: "webhook", trigger: "now" });
  const job = reserve(s)!;
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(url, process.env.WEBHOOK_URL);
    const h = new Headers(init.headers);
    assert.equal(h.get("Idempotency-Key"), job.id);
    assert.equal(
      h.get("X-Doze-Signature"),
      createHmac("sha256", secret).update(String(init.body)).digest("hex"),
    );
    return Response.json({});
  });
  assert.equal(await transmit("a", "", job), job.id);
  assert.equal(reserve(s), undefined);
});
