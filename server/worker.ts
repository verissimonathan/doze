import { marker, waitForSignal } from "./wake.ts";
import { deliver } from "./automation.ts";
import nodemailer from "nodemailer";
import { setTimeout as sleep } from "node:timers/promises";
import { z } from "zod";
import { pool, init, edit, open } from "./db.ts";
import { publish } from "./composio.ts";
import { find, clock } from "./domain.ts";
import { permitted } from "./agentContext.ts";
import { nextCheck, schedule, notify } from "./scheduler.ts";
const mail = process.env.SMTP_URL
  ? nodemailer.createTransport(process.env.SMTP_URL)
  : null;
const runtime = process.env.RUNTIME_URL || "http://runtime:8000";
const output = z.object({
  text: z.string(),
  status: z.enum(["approved", "rejected", "waiting"]),
  usage: z.unknown(),
});
async function processAccount(owner: string, email: string) {
  await deliver(owner, email);
  if (process.env.COMPOSIO_API_KEY) {
    const job = await edit(owner, async (s) => {
      const now = clock(s.timezone);
      for (const p of s.plans)
        for (const r of p.runs) {
          const pub = r.publication;
          if (
            !pub ||
            pub.status !== "scheduled" ||
            pub.at > now.date + "T" + now.time ||
            r.status !== "approved" ||
            find(p.agents, r.agentId).paused
          )
            continue;
          pub.status = "sending";
          return {
            plan: p.id,
            id: r.id,
            image: pub.image,
            account: pub.account,
            instagramId: pub.instagramId,
            caption: r.text,
            userId: owner,
          };
        }
    });
    if (job) {
      let externalId: string | undefined;
      try {
        externalId = await publish(job);
      } catch {}
      await edit(owner, async (s) => {
        const p = find(s.plans, job.plan),
          pub = find(p.runs, job.id).publication!;
        pub.externalId = externalId;
        pub.status = externalId ? "published" : "uncertain";
        const task = p.tasks.find((t) => t.id === pub.taskId);
        if (task && externalId) {
          task.done = true;
          task.evidence = externalId;
        }
        notify(
          s,
          externalId
            ? "Publicado no Instagram"
            : "Envio incerto. Confira o Instagram.",
        );
      });
    }
  }
  const { messages, work } = await edit(owner, async (s, c) => {
    const messages = schedule(s);
    for (const p of s.plans) {
      const r = p.runs.find(
        (r) => r.status === "queued" && !find(p.agents, r.agentId).paused,
      );
      if (!r) continue;
      const a = find(p.agents, r.agentId);
      let data;
      try {
        if (!r.decision) data = permitted(p, a, r, s.timezone);
      } catch {
        r.status = "failed";
        r.text = "Repasse revogado";
        continue;
      }
      const draft = {
        id: r.id,
        kind: a.kind,
        provider: a.provider,
        instructions: a.instructions,
        context: data,
        model: a.model,
        maxTokens: a.maxTokens,
        budget: a.budget,
        rate: a.rate,
      };
      const body = r.decision
        ? { decision: r.decision }
        : (
            await c.query(
              "INSERT INTO requests(id,owner,body) VALUES($1,$2,$3) ON CONFLICT(id) DO UPDATE SET id=excluded.id RETURNING body",
              [r.id, owner, draft],
            )
          ).rows[0].body;
      return {
        messages,
        work: {
          plan: p.id,
          id: r.id,
          key: r.decision ? undefined : a.key,
          path: r.decision ? "/runs/" + r.id + "/decision" : "/runs",
          body,
        },
      };
    }
    return { messages, work: null };
  });
  if (mail && email && messages.length && !email.endsWith("@example.invalid")) {
    try {
      await mail.sendMail({
        to: email,
        from: process.env.SMTP_FROM,
        subject: "Doze • Próximos compromissos",
        text: messages.join("\n"),
      });
    } catch {
      console.error("Entrega SMTP falhou");
    }
  }
  if (!work) return;
  let result;
  try {
    const response = await fetch(runtime + work.path, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + process.env.RUNTIME_TOKEN,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ...work.body,
        apiKey: work.key ? open(work.key) : undefined,
      }),
      signal: AbortSignal.timeout(60000),
    });
    if (!response.ok)
      throw Error(response.status === 402 ? "budget" : "runtime");
    result = output.parse(await response.json());
  } catch (err) {
    result = {
      status: "failed",
      text:
        err instanceof Error && err.message === "budget"
          ? "Limite estimado de custo excedido."
          : "Falha na execução. Confira o provedor e a conexão com o runtime.",
    };
  }
  await edit(owner, async (s, c) => {
    const p = find(s.plans, work.plan),
      r = find(p.runs, work.id);
    await c.query("DELETE FROM requests WHERE id=$1", [r.id]);
    if (r.status !== "queued") return;
    if (result.status === "failed" && r.decision) r.status = "failed";
    else {
      Object.assign(r, result);
      delete r.decision;
    }
    notify(
      s,
      find(p.agents, r.agentId).name +
        " · " +
        ({
          queued: "Na fila",
          waiting: "Aguardando revisão",
          failed: "Falha na execução",
          approved: "Aprovado",
          rejected: "Rejeitado",
        }[r.status] ?? "Atualizado"),
    );
  });
}
let initialized = false;
const wakeFile = process.env.WAKE_FILE;
const interval = Math.max(500, Number(process.env.WORKER_INTERVAL_MS) || 3000);
while (true) {
  const previous = wakeFile ? await marker(wakeFile) : 0;
  let delay = interval;
  try {
    if (!initialized) {
      await init();
      await pool.query(
        "CREATE TABLE IF NOT EXISTS requests(id uuid PRIMARY KEY,owner uuid REFERENCES accounts ON DELETE CASCADE,body jsonb NOT NULL)",
      );
      initialized = true;
    }
    const lock = await pool.connect();
    try {
      if (
        (await lock.query("SELECT pg_try_advisory_lock(27122) AS ok")).rows[0]
          .ok
      ) {
        await pool.query(
          "DELETE FROM accounts WHERE expires<now(); DELETE FROM credentials WHERE expires<now()",
        );
        const { rows } = await pool.query(
          "SELECT id,email,verified FROM accounts",
        );
        let failed = false;
        for (const row of rows)
          try {
            await processAccount(row.id, row.verified ? row.email : "");
          } catch {
            failed = true;
            console.error("Erro de processamento de conta");
          }
        if (wakeFile && !failed) {
          const spaces = await pool.query("SELECT space FROM accounts");
          const now = new Date();
          delay = spaces.rows.reduce(
            (n, { space }) => Math.min(n, nextCheck(space, now)),
            3600000,
          );
        }
      }
    } finally {
      try {
        await lock.query("SELECT pg_advisory_unlock_all()");
        lock.release();
      } catch {
        lock.release(true);
      }
    }
  } catch {
    console.error("Conexão do worker indisponível");
  }
  if (wakeFile)
    await waitForSignal(wakeFile, previous, Math.max(interval, delay));
  else await sleep(interval);
}
