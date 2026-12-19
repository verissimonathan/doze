import { z } from "zod";
import { randomUUID as id } from "node:crypto";
export class Problem extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
export const name = z.string().trim().min(1).max(140);
const text = z.string().trim().max(4000).default("");
const date = z.iso.date();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const zone = z
  .string()
  .max(80)
  .refine((v) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: v });
      return true;
    } catch {
      return false;
    }
  });
const gid = z.string().max(50).default("");
const amount = z.number().min(0).max(1e12);
const goal = z.object({
  strategy: text.optional(),
  history: z
    .array(z.object({ date, current: amount }))
    .max(500)
    .optional(),
  title: name,
  area: z.string().trim().max(100).default(""),
  unit: z.string().trim().max(50).default(""),
  current: amount.default(0),
  target: amount.positive(),
});
const task = z.object({
  title: name,
  goalId: gid,
  duration: z.number().int().min(1).max(1440).optional(),
  requireEvidence: z.boolean().optional(),
  evidence: text.optional(),
  series: z.uuid().optional(),
  date,
  time: z.union([time, z.literal("")]).default(""),
  reminder: z.number().int().min(-1).max(10080).default(-1),
});
const agent = z.object({
  name,
  kind: z.enum([
    "review",
    "editorial",
    "architect",
    "planner",
    "coach",
    "research",
  ]),
  memory: text.optional(),
  criterion: text.optional(),
  tools: z
    .array(z.enum(["goals", "tasks", "cycle", "memory", "handoff"]))
    .max(5)
    .optional(),
  model: z
    .string()
    .regex(/^[a-zA-Z0-9._:-]{0,100}$/)
    .optional(),
  maxTokens: z.number().int().min(64).max(4096).optional(),
  budget: z.number().positive().max(100).optional(),
  rate: z.number().positive().max(10000).optional(),
  instructions: text,
  goalId: gid,
  provider: z.enum(["local", "openai", "anthropic"]),
  time: time.default("08:00"),
  day: z.number().int().min(-1).max(6).default(-1),
});
export type Agent = z.infer<typeof agent> & {
  id: string;
  paused: boolean;
  key?: string;
  last?: string;
};
export type Publication = {
  status: "scheduled" | "sending" | "published" | "uncertain";
  account: string;
  instagramId: string;
  image: string;
  taskId: string;
  at: string;
  externalId?: string;
};
export type Run = {
  external?: boolean;
  publication?: Publication;
  id: string;
  agentId: string;
  text: string;
  status:
    "queued" | "waiting" | "approved" | "rejected" | "failed" | "cancelled";
  taskId?: string;
  sourceId?: string;
  sourceRevision?: number;
  revision?: number;
  versions?: { text: string; status: string; at: string }[];
  rating?: number;
  attempts?: number;
  createdAt: string;
  decision?: "approve" | "reject";
  usage?: unknown;
};
const retrospective = z.object({ wins: text, lessons: text, changes: text });
const annual = z.record(z.string().regex(/^\d{4}$/), text);
const reflection = z.object({
  week: z.number().int().min(1).max(12),
  partner: name,
  next: text,
  obstacle: text,
});
export type Plan = {
  retro?: z.infer<typeof retrospective>;
  meetings?: z.infer<typeof reflection>[];
  capacity?: number;
  id: string;
  name: string;
  start: string;
  vision: string;
  goals: (z.infer<typeof goal> & { id: string })[];
  tasks: (z.infer<typeof task> & {
    id: string;
    done: boolean;
    extra: boolean;
    sent?: boolean;
  })[];
  confirmed?: number[];
  proposals?: { id: string; week: number; items: z.infer<typeof task>[] }[];
  agents: Agent[];
  runs: Run[];
  reviews: { week: number; text: string; score: number | null }[];
};
export type Space = {
  rules?: import("./automation.ts").Rule[];
  window?: { start: string; end: string; email: boolean };
  annual?: z.infer<typeof annual>;
  name: string;
  timezone: string;
  selected: string;
  plans: Plan[];
  notifications: { id: string; text: string; read: boolean }[];
};
export function clock(tz: string, now = new Date()) {
  const s = now.toLocaleString("sv-SE", { timeZone: tz });
  return { date: s.slice(0, 10), time: s.slice(11, 16) };
}
export function add(d: string, n: number) {
  return new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
}
export function week(p: Plan, d: string) {
  return 1 + Math.floor((Date.parse(d) - Date.parse(p.start)) / 604800000);
}
export function score(p: Plan, w: number) {
  const list = p.tasks.filter((t) => !t.extra && week(p, t.date) === w);
  return list.length
    ? Math.round((100 * list.filter((t) => t.done).length) / list.length)
    : null;
}
export function newPlan(title: string, start: string, vision: string): Plan {
  return {
    name: title,
    id: id(),
    start,
    vision,
    goals: [],
    tasks: [],
    agents: [],
    runs: [],
    reviews: [],
  };
}
export function createSpace(
  user: string,
  timezone: string,
  demo = false,
): Space {
  const today = clock(timezone).date,
    dow = (new Date(today).getUTCDay() + 6) % 7;
  const p = newPlan(
    "Ciclo 01",
    add(today, -dow - (demo ? 21 : 0)),
    demo
      ? "Cultivar saúde, compartilhar conhecimento e ter tempo para o que importa."
      : "",
  );
  if (demo) {
    p.goals = [
      {
        id: id(),
        title: "Correr 10 km",
        area: "Saúde",
        unit: "km",
        current: 6,
        target: 10,
      },
      {
        id: id(),
        title: "Compartilhar o que aprendo",
        area: "Carreira",
        unit: "posts",
        current: 9,
        target: 24,
      },
      {
        id: id(),
        title: "Ler com mais frequência",
        area: "Pessoal",
        unit: "livros",
        current: 2,
        target: 6,
      },
    ];
    for (let i = 0; i < 28; i++) {
      const d = add(p.start, i);
      const titles = [
        "Corrida leve no parque",
        "Escrever sobre agentes de IA",
        "Ler por 30 minutos",
        "Revisar o plano da semana",
        "Alongamento e mobilidade",
      ];
      const count = d === today ? 5 : 2;
      for (let j = 0; j < count; j++) {
        const k = count === 5 ? j : (i + j) % 3;
        p.tasks.push({
          id: id(),
          title: titles[k],
          goalId: k === 3 ? "" : p.goals[k % 4].id,
          date: d,
          time: ["07:00", "10:00", "14:00", "17:30", "20:00"][k],
          done: d === today ? j === 0 : d < today && i % 6 !== 0,
          extra: false,
          reminder: -1,
        });
      }
    }
    p.agents.push({
      id: id(),
      name: "Revisor semanal",
      kind: "review",
      instructions: "Identifique o próximo passo.",
      goalId: "",
      provider: "local",
      paused: false,
      day: -1,
      time: "08:00",
    });
  }
  return {
    name: user,
    timezone,
    selected: p.id,
    plans: [p],
    notifications: [],
  };
}
export function find<T extends { id: string }>(items: T[], key: unknown) {
  const v = items.find((x) => x.id === key);
  if (!v) throw new Problem("Item não encontrado", 404);
  return v;
}
export function canDelegate(a: Agent, t: Plan["tasks"][number]) {
  return (
    (!a.goalId || a.goalId === t.goalId) &&
    (!a.tools || a.tools.includes("tasks"))
  );
}
export function enqueue(p: Plan, a: Agent, taskId?: string) {
  if (taskId && !canDelegate(a, find(p.tasks, taskId)))
    throw new Problem("Agente sem acesso ao compromisso.", 403);
  if (a.paused) throw new Problem("Agente pausado");
  if (p.runs.some((r) => r.agentId === a.id && r.status === "queued")) return;
  p.runs.unshift({
    id: id(),
    agentId: a.id,
    taskId,
    text: "",
    createdAt: new Date().toISOString(),
    status: "queued",
  });
}
export function action(
  s: Space,
  b: Record<string, unknown>,
  seal: (key: string) => string,
) {
  const p = find(s.plans, s.selected);
  const checkGoal = (g: string) => g && find(p.goals, g);
  const frozen = (d: string) =>
    p.confirmed?.includes(week(p, d)) ||
    p.reviews.some((r) => r.week === week(p, d));
  switch (b.action) {
    case "proposeWeek": {
      const w = z.number().int().min(1).max(12).parse(b.week);
      const items = z.array(task).min(1).max(25).parse(b.items);
      for (const item of items) {
        checkGoal(item.goalId);
        if (week(p, item.date) !== w) throw new Problem("Data fora da semana");
      }
      (p.proposals ??= []).push({ id: id(), week: w, items });
      break;
    }
    case "resolveWeek": {
      const proposal = find(p.proposals ?? [], b.id);
      if (z.boolean().parse(b.accept))
        for (const item of proposal.items)
          action(s, { ...item, action: "createTask" }, seal);
      p.proposals = p.proposals!.filter((item) => item.id !== proposal.id);
      break;
    }
    case "confirmWeek": {
      const w = z.number().int().min(1).max(12).parse(b.week);
      if (!p.confirmed?.includes(w)) (p.confirmed ??= []).push(w);
      break;
    }
    case "createDraft": {
      const a = find(p.agents, b.agentId);
      if (a.paused || a.kind !== "editorial")
        throw new Problem("Selecione um agente editorial ativo");
      p.runs.unshift({
        id: id(),
        agentId: a.id,
        status: "waiting",
        external: true,
        text: z.string().trim().min(1).max(4000).parse(b.text),
        createdAt: new Date().toISOString(),
      });
      break;
    }
    case "createCycle": {
      const c = newPlan(
        name.parse(b.name),
        date.parse(b.start),
        text.parse(b.vision),
      );
      s.plans.push(c);
      s.selected = c.id;
      break;
    }
    case "selectCycle":
      s.selected = find(s.plans, b.id).id;
      break;
    case "annual":
      (s.annual ??= {})[
        z
          .string()
          .regex(/^\d{4}$/)
          .parse(b.year)
      ] = text.parse(b.vision);
      break;
    case "strategy":
      find(p.goals, b.id).strategy = text.parse(b.strategy);
      break;
    case "cycleSettings":
      p.vision = text.parse(b.vision);
      p.capacity = z.number().int().min(1).max(10080).parse(b.capacity);
      break;
    case "meeting": {
      const entry = reflection.parse(b);
      p.meetings = [
        ...(p.meetings ?? []).filter((m) => m.week !== entry.week),
        entry,
      ];
      break;
    }
    case "retrospective":
      p.retro = retrospective.parse(b);
      break;
    case "createGoal":
      p.goals.push({ ...goal.parse(b), history: [], id: id() });
      break;
    case "progress":
      {
        const g = find(p.goals, b.id);
        g.current = amount.parse(b.current);
        const today = clock(s.timezone).date;
        g.history = [
          ...(g.history ?? []).filter((v) => v.date !== today),
          { date: today, current: g.current },
        ].slice(-500);
      }
      break;
    case "updateTask":
    case "createTask": {
      const t = task.parse(b);
      delete t.evidence;
      delete t.series;
      checkGoal(t.goalId);
      if (week(p, t.date) < 1 || week(p, t.date) > 12)
        throw new Problem("A data precisa estar dentro do ciclo.");
      if (b.action === "updateTask") {
        const old = find(p.tasks, b.id);
        if (!old.extra && frozen(old.date))
          throw new Problem("Semana encerrada");
        if (old.done && t.requireEvidence && !old.evidence)
          throw new Problem(
            "Registre a evidência antes de exigir comprovação.",
          );
        Object.assign(old, t, { sent: false, extra: frozen(t.date) });
      } else {
        const days = z
          .array(z.number().int().min(0).max(6))
          .min(1)
          .max(7)
          .optional()
          .parse(b.days);
        const interval = z
          .number()
          .int()
          .min(1)
          .max(12)
          .default(1)
          .parse(b.interval);
        const series = days || b.repeat === true ? id() : undefined;
        const until = b.until ? date.parse(b.until) : add(p.start, 83);
        const before = p.tasks.length;
        for (
          let d = t.date;
          week(p, d) <= 12 && d <= until;
          d = add(d, days ? 1 : 7)
        ) {
          if (days && !days.includes(new Date(d).getUTCDay())) continue;
          if ((week(p, d) - week(p, t.date)) % interval) continue;
          p.tasks.push({
            ...t,
            series,
            date: d,
            id: id(),
            done: false,
            extra: frozen(d),
          });
          if (!series) break;
        }
        if (p.tasks.length === before)
          throw new Problem("Nenhum dia selecionado nesse intervalo.");
      }
      break;
    }
    case "complete": {
      const t = find(p.tasks, b.id);
      const done = z.boolean().parse(b.done);
      if (t.done === done) break;
      const evidence = text.parse(b.evidence);
      if (done && t.requireEvidence && !evidence)
        throw new Problem("Registre a evidência da execução.");
      t.done = done;
      t.evidence = done ? evidence : "";
      break;
    }
    case "stopSeries": {
      const t = find(p.tasks, b.id);
      if (!t.series) throw new Problem("Sem recorrência");
      p.tasks = p.tasks.filter(
        (x) =>
          x.series !== t.series ||
          x.date < t.date ||
          x.done ||
          (!x.extra && frozen(x.date)),
      );
      break;
    }
    case "deleteTask": {
      const t = find(p.tasks, b.id);
      if (!t.extra && frozen(t.date)) throw new Problem("Semana encerrada");
      p.tasks = p.tasks.filter((x) => x !== t);
      break;
    }
    case "review": {
      const w = z.number().int().min(1).max(12).parse(b.week);
      const note = text.parse(b.text),
        r = p.reviews.find((x) => x.week === w);
      if (r) r.text = note;
      else p.reviews.push({ week: w, text: note, score: score(p, w) });
      break;
    }
    case "updateAgent":
    case "createAgent": {
      const prev =
        b.action === "updateAgent" ? find(p.agents, b.id) : undefined;
      if (
        prev &&
        (prev.kind !== b.kind ||
          p.runs.some((r) => r.agentId === prev.id && r.status === "queued"))
      )
        throw new Problem("Mantenha a função e aguarde a fila");
      const a = agent.parse(b);
      checkGoal(a.goalId);
      const key =
        a.provider === "local"
          ? undefined
          : prev && prev.provider === a.provider && !b.apiKey
            ? prev.key
            : seal(z.string().trim().min(8).max(1024).parse(b.apiKey));
      if (prev)
        Object.assign(prev, {
          memory: "",
          tools: undefined,
          model: "",
          rate: undefined,
          budget: undefined,
          maxTokens: undefined,
          criterion: "",
          ...a,
          key,
        });
      else p.agents.push({ ...a, id: id(), paused: false, key });
      break;
    }
    case "handoff": {
      const r = find(p.runs, b.id),
        a = find(p.agents, b.agentId);
      if (
        r.status !== "approved" ||
        (r.revision ?? 0) !== (b.revision ?? 0) ||
        r.agentId === a.id ||
        !a.tools?.includes("handoff") ||
        p.runs.some((x) => x.agentId === a.id && x.status === "queued")
      )
        throw new Problem("Repasse indisponível");
      enqueue(p, a);
      p.runs[0].sourceId = r.id;
      p.runs[0].sourceRevision = r.revision ?? 0;
      break;
    }
    case "editRun": {
      const r = find(p.runs, b.id);
      if ((r.revision ?? 0) !== (b.revision ?? 0))
        throw new Problem("Versão desatualizada", 409);
      if (
        !["approved", "waiting", "rejected"].includes(r.status) ||
        r.publication
      )
        throw new Problem("Edição indisponível");
      const next = z.string().trim().min(1).max(32000).parse(b.text);
      (r.versions ??= []).push({
        text: r.text,
        status: r.status,
        at: new Date().toISOString(),
      });
      r.text = next;
      r.external = true;
      r.status = "waiting";
      r.revision = (r.revision ?? 0) + 1;
      delete r.rating;
      delete r.decision;
      break;
    }
    case "rateRun": {
      const r = find(p.runs, b.id);
      if ((r.revision ?? 0) !== (b.revision ?? 0))
        throw new Problem("Versão desatualizada", 409);
      if (!["approved", "rejected"].includes(r.status))
        throw new Problem("Revise antes de avaliar");
      r.rating = z.number().int().min(1).max(5).parse(b.rating);
      break;
    }
    case "cancelRun": {
      const r = find(p.runs, b.id);
      if (!["queued", "waiting"].includes(r.status) || r.decision)
        throw new Problem("Cancelamento indisponível");
      r.status = "cancelled";
      break;
    }
    case "retryRun": {
      const r = find(p.runs, b.id);
      if (
        !["failed", "cancelled"].includes(r.status) ||
        find(p.agents, r.agentId).paused
      )
        throw new Problem("Retomada indisponível");
      if (r.decision) r.status = "queued";
      else {
        const a = find(p.agents, r.agentId);
        if (p.runs.some((x) => x.agentId === a.id && x.status === "queued"))
          throw new Problem("Já há uma execução na fila");
        enqueue(p, a, r.taskId);
        p.runs[0].sourceId = r.sourceId;
        p.runs[0].sourceRevision = r.sourceRevision;
        p.runs[0].attempts = (r.attempts ?? 1) + 1;
      }
      break;
    }
    case "pauseAgent":
      find(p.agents, b.id).paused = z.boolean().parse(b.paused);
      break;
    case "runAgent":
      enqueue(p, find(p.agents, b.id), z.uuid().optional().parse(b.taskId));
      break;
    case "publish": {
      if (process.env.ENABLE_PUBLISHING !== "true")
        throw new Problem("Integração desativada", 403);
      const r = find(p.runs, b.id),
        a = find(p.agents, r.agentId);
      if (
        a.kind !== "editorial" ||
        a.paused ||
        r.status !== "approved" ||
        (r.revision ?? 0) !== (b.revision ?? 0) ||
        r.publication
      )
        throw new Problem("Envio indisponível ou já registrado", 409);
      const fields = z
        .object({
          account: name,
          instagramId: z.string().regex(/^\d+$/),
          image: z.url({ protocol: /^https$/ }).max(2048),
          taskId: gid,
          at: z
            .union([z.iso.datetime({ local: true }), z.literal("")])
            .default(""),
        })
        .parse(b);
      if (fields.taskId) find(p.tasks, fields.taskId);
      r.publication = { ...fields, status: "scheduled" };
      break;
    }
    case "decide": {
      const r = find(p.runs, b.id);
      if (r.status !== "waiting" || (r.revision ?? 0) !== (b.revision ?? 0))
        throw new Problem("Execução não aguarda decisão", 409);
      r.decision = z.enum(["approve", "reject"]).parse(b.decision);
      r.status = r.external
        ? r.decision === "approve"
          ? "approved"
          : "rejected"
        : "queued";
      break;
    }
    case "readNotifications":
      s.notifications.forEach((n) => (n.read = true));
      break;
    case "settings":
      s.name = name.parse(b.name);
      s.timezone = zone.parse(b.timezone);
      break;
    default:
      throw new Problem("Ação inválida");
  }
}
export function view(s: Space, email: string) {
  const p = find(s.plans, s.selected);
  const cycles = s.plans.map(({ id, name, start, vision }) => ({
    id,
    name,
    start,
    vision,
  }));
  return {
    publishing: process.env.ENABLE_PUBLISHING === "true",
    user: { name: s.name, timezone: s.timezone, email },
    cycle: find(cycles, p.id),
    cycles,
    week: Math.min(12, Math.max(1, week(p, clock(s.timezone).date))),
    annual: s.annual ?? {},
    capacity: p.capacity ?? 600,
    retro: p.retro,
    meetings: p.meetings ?? [],
    goals: p.goals,
    tasks: p.tasks,
    confirmed: p.confirmed ?? [],
    proposals: p.proposals ?? [],
    reviews: p.reviews,
    agents: p.agents.map(({ key, last, ...a }) => a),
    runs: p.runs,
    notifications: s.notifications,
  };
}

// Only portable planning records cross installations. Fresh IDs keep imports independent.
export function portable(s: Space) {
  return {
    version: 1,
    annual: s.annual,
    plans: s.plans.map(
      ({
        name,
        start,
        vision,
        goals,
        tasks,
        reviews,
        retro,
        meetings,
        capacity,
        confirmed,
      }) => ({
        retro,
        meetings,
        capacity,
        confirmed,
        name,
        start,
        vision,
        goals,
        tasks,
        reviews,
      }),
    ),
  };
}
export function importPlans(s: Space, data: unknown) {
  const plans = z
    .object({
      version: z.literal(1),
      annual: annual.optional(),
      plans: z
        .array(
          z.object({
            name,
            retro: retrospective.optional(),
            meetings: z.array(reflection).optional(),
            confirmed: z.array(z.number().int().min(1).max(12)).optional(),
            capacity: z.number().int().min(1).max(10080).optional(),
            start: date,
            vision: text,
            goals: z.array(goal.extend({ id: z.uuid() })),
            tasks: z.array(
              task.extend({ done: z.boolean(), extra: z.boolean() }),
            ),
            reviews: z.array(
              z.object({
                week: z.number().int().min(1).max(12),
                text,
                score: z.number().min(0).max(100).nullable(),
              }),
            ),
          }),
        )
        .min(1)
        .max(100),
    })
    .parse(data);
  s.annual = { ...plans.annual, ...s.annual };
  for (const record of plans.plans) {
    const p = newPlan(record.name, record.start, record.vision);
    const ids = new Map(record.goals.map((g) => [g.id, id()]));
    p.goals = record.goals.map((g) => ({ ...g, id: ids.get(g.id)! }));
    p.tasks = record.tasks.map((t) => {
      if (
        week(p, t.date) < 1 ||
        week(p, t.date) > 12 ||
        (t.goalId && !ids.has(t.goalId))
      )
        throw new Problem("Compromisso inválido no arquivo");
      return { ...t, id: id(), goalId: ids.get(t.goalId) ?? "", reminder: -1 };
    });
    p.retro = record.retro;
    p.meetings = record.meetings;
    p.confirmed = record.confirmed;
    p.capacity = record.capacity;
    p.reviews = record.reviews;
    s.plans.push(p);
  }
}
