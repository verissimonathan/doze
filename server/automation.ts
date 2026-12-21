import { z } from "zod";
import { createHmac, randomUUID } from "node:crypto";
import { edit } from "./db.ts";
import {
  canDelegate,
  clock,
  find,
  enqueue,
  Problem,
  type Space,
} from "./domain.ts";
import { notify } from "./scheduler.ts";
const toolkit = z.enum(["instagram", "googlecalendar", "gmail"]);
const schema = z.object({
  taskId: z.uuid(),
  trigger: z.enum(["now", "completed", "before"]),
  channel: z.enum(["gmail", "googlecalendar", "webhook", "agent"]),
  account: z.string().max(140).default(""),
  minutes: z.number().int().min(0).max(10080).default(0),
});
export type Rule = z.infer<typeof schema> & {
  id: string;
  plan: string;
  status: "pending" | "sending" | "sent" | "cancelled" | "uncertain";
  receipt?: string;
  reserved?: number;
  snapshot: string;
};
const config = (slug: string) =>
  process.env["COMPOSIO_" + slug.toUpperCase() + "_CONFIG"];
async function api(path: string, body?: object) {
  const key = process.env.COMPOSIO_API_KEY;
  if (!key) throw new Problem("Configure a chave do Composio.", 503);
  const res = await fetch("https://backend.composio.dev/api/" + path, {
    method: body ? "POST" : "GET",
    headers: { "x-api-key": key, "Content-Type": "application/json" },
    redirect: "error",
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok)
    throw new Problem("Composio indisponível. Confira a conexão.", 502);
  return res.json();
}
export async function connect(owner: string, input: unknown) {
  const slug = toolkit.parse(input);
  if (!config(slug)) throw new Problem("Conexão não configurada.");
  const link = await api("v3.1/connected_accounts/link", {
    auth_config_id: config(slug),
    user_id: owner,
    callback_url: process.env.PUBLIC_URL,
  });
  const uri = z.url({ protocol: /^https$/ }).parse(link.redirect_url);
  return { url: uri };
}
export async function connections(owner: string) {
  const enabled = toolkit.options.filter(
    (t) => config(t) && process.env.COMPOSIO_API_KEY,
  );
  const data = process.env.COMPOSIO_API_KEY
    ? await api(
        "v3/connected_accounts?" +
          new URLSearchParams({ user_ids: owner, statuses: "ACTIVE" }),
      )
    : { items: [] };
  const accounts: { id: string; slug: string }[] = [];
  for (const c of data.items)
    if (
      c.user_id === owner &&
      c.status === "ACTIVE" &&
      !c.is_disabled &&
      toolkit.safeParse(c.toolkit?.slug).success
    )
      accounts.push({ id: c.id, slug: c.toolkit.slug });
  return {
    enabled,
    accounts,
    webhook: Boolean(process.env.WEBHOOK_URL && process.env.WEBHOOK_SECRET),
  };
}
function snapshot(t: Space["plans"][0]["tasks"][0], tz: string) {
  return JSON.stringify([t.title, t.date, t.time, t.duration, tz]);
}
export function configure(s: Space, b: Record<string, unknown>) {
  if (b.cancel) {
    const r = find(s.rules ?? [], b.cancel);
    if (r.status !== "pending") throw new Problem("Envio já reservado.", 409);
    r.status = "cancelled";
    return;
  }
  if (b.window) {
    const times = z
      .object({
        start: z.iso.time({ precision: -1 }),
        end: z.iso.time({ precision: -1 }),
        email: z.boolean(),
      })
      .parse(b.window);
    if (times.start >= times.end)
      throw new Problem("O fim deve ser depois do início.");
    s.window = times;
    return;
  }
  const input = schema.parse(b);
  const plan = find(s.plans, s.selected),
    task = find(plan.tasks, input.taskId);
  if (
    (input.trigger === "before" || input.channel === "googlecalendar") &&
    !task.time
  )
    throw new Problem("Defina uma hora no compromisso.");
  if (
    input.channel === "agent" &&
    !canDelegate(find(plan.agents, input.account), task)
  )
    throw new Problem("Conceda acesso do agente ao compromisso.");
  if (input.channel !== "webhook" && !input.account)
    throw new Problem("Escolha uma conexão.");
  if (
    input.channel === "webhook" &&
    !(process.env.WEBHOOK_URL && process.env.WEBHOOK_SECRET)
  )
    throw new Problem("Webhook indisponível.");
  const rules = (s.rules ??= []);
  if (
    rules.some(
      (r) =>
        r.taskId === input.taskId &&
        r.channel === input.channel &&
        r.account === input.account &&
        r.trigger === input.trigger &&
        r.status !== "cancelled",
    )
  )
    throw new Problem("Esta automação já foi autorizada.", 409);
  rules.push({
    ...input,
    id: randomUUID(),
    plan: plan.id,
    status: "pending",
    snapshot: snapshot(task, s.timezone),
  });
}
export function reserve(s: Space, now = new Date()) {
  const at = clock(s.timezone, now);
  for (const r of s.rules ?? []) {
    if (r.status === "sending" && +now - (r.reserved ?? 0) > 120000)
      r.status = "uncertain";
    if (r.status !== "pending") continue;
    const plan = find(s.plans, r.plan),
      task = plan.tasks.find((t) => t.id === r.taskId);
    if (!task || snapshot(task, s.timezone) !== r.snapshot) {
      r.status = "cancelled";
      continue;
    }
    if (r.trigger === "completed" && !task.done) continue;
    if (r.trigger === "before") {
      const left =
        (Date.parse(task.date + "T" + task.time + "Z") -
          Date.parse(at.date + "T" + at.time + "Z")) /
        60000;
      if (task.done || left < 0) {
        r.status = "cancelled";
        continue;
      }
      if (left > r.minutes) continue;
    }
    if (
      r.trigger !== "now" &&
      r.channel === "gmail" &&
      (at.time < (s.window?.start ?? "08:00") ||
        at.time >= (s.window?.end ?? "21:00"))
    )
      continue;
    if (r.channel === "agent") {
      const agent = find(plan.agents, r.account);
      if (
        agent.paused ||
        plan.runs.some(
          (run) => run.agentId === agent.id && run.status === "queued",
        )
      )
        continue;
      if (!canDelegate(agent, task)) {
        r.status = "cancelled";
        continue;
      }
      enqueue(plan, agent, task.id);
      r.status = "sent";
      r.receipt = plan.runs[0].id;
      continue;
    }
    r.status = "sending";
    r.reserved = +now;
    return {
      id: r.id,
      account: r.account,
      channel: r.channel,
      title: task.title,
      date: task.date,
      time: task.time,
      duration: task.duration || 30,
      timezone: s.timezone,
      done: task.done,
    };
  }
}
export async function transmit(
  owner: string,
  email: string,
  job: NonNullable<ReturnType<typeof reserve>>,
) {
  if (job.channel === "webhook") {
    const url = z.url({ protocol: /^https$/ }).parse(process.env.WEBHOOK_URL);
    const body = JSON.stringify({ owner, ...job });
    const signature = createHmac(
      "sha256",
      z.string().min(32).parse(process.env.WEBHOOK_SECRET),
    )
      .update(body)
      .digest("hex");
    const res = await fetch(url, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: {
        "Content-Type": "application/json",
        "X-Doze-Signature": signature,
        "Idempotency-Key": job.id,
      },
      body,
    });
    if (!res.ok) throw new Error("Webhook");
    return job.id;
  }
  if (
    !(await connections(owner)).accounts.some(
      (a) => a.id === job.account && a.slug === job.channel,
    )
  )
    throw new Error("Conexão inválida");
  const calendar = job.channel === "googlecalendar";
  const tool = calendar ? "GOOGLECALENDAR_CREATE_EVENT" : "GMAIL_SEND_EMAIL";
  const args = calendar
    ? {
        summary: job.title,
        start_datetime: job.date + "T" + job.time + ":00",
        timezone: job.timezone,
        event_duration_hour: Math.floor(job.duration / 60),
        event_duration_minutes: job.duration % 60,
        calendar_id: "primary",
      }
    : {
        recipient_email: email,
        subject: "Doze • " + job.title,
        body: [
          job.title,
          job.date,
          job.time,
          job.done ? "Concluído" : "Em aberto",
        ].join(" · "),
      };
  const result = await api("v3/tools/execute/" + tool, {
    connected_account_id: job.account,
    user_id: owner,
    version:
      process.env["COMPOSIO_" + job.channel.toUpperCase() + "_VERSION"] ||
      "20261211_00",
    arguments: args,
  });
  if (!result.successful) throw new Error("Entrega incerta");
  return z
    .string()
    .min(1)
    .parse(
      result.data?.id ??
        result.data?.response_data?.id ??
        result.data?.messageId,
    );
}
export async function deliver(owner: string, email: string) {
  const job = await edit(owner, async (s) => reserve(s));
  if (!job) return;
  let receipt: string | undefined;
  try {
    receipt = await transmit(owner, email, job);
  } catch {}
  await edit(owner, async (s) => {
    const r = find(s.rules!, job.id);
    r.receipt = receipt;
    r.status = receipt ? "sent" : "uncertain";
    notify(
      s,
      receipt
        ? "Automação concluída · " + job.title
        : "Confira a entrega · " + job.title,
    );
  });
}
