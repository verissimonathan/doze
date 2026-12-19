import {
  action,
  createSpace,
  find,
  view,
  portable,
  importPlans,
  type Space,
} from "../server/domain.ts";
import { schedule, context } from "../server/scheduler.ts";
const key = "doze-preview-1";
function read(): Space | null {
  return JSON.parse(sessionStorage.getItem(key) || "null");
}
export async function preview(path = "state", body?: any) {
  let s = read();
  if (path === "logout") {
    sessionStorage.removeItem(key);
    return null;
  }
  if (path === "demo" || path === "start")
    s = createSpace(
      "Nathan",
      Intl.DateTimeFormat().resolvedOptions().timeZone,
      path === "demo",
    );
  if (!s) return null;
  if (path === "import") importPlans(s, body);
  if (path === "actions")
    action(s, body, () => {
      throw Error("Esta demonstração não aceita chaves.");
    });
  schedule(s);
  for (const p of s.plans)
    for (const r of p.runs) {
      if (r.status !== "queued") continue;
      const a = find(p.agents, r.agentId);
      if (a.paused) continue;
      if (r.decision) {
        r.status = r.decision === "approve" ? "approved" : "rejected";
        continue;
      }
      const ctx = context(p, a, s.timezone);
      const next = ctx.tasks.find((t) => !t.done);
      r.text =
        a.kind === "review"
          ? "Semana " +
            ctx.week +
            " · " +
            (ctx.score === null ? "Sem nota" : ctx.score + "% de execução") +
            "\n" +
            (next ? "Próximo compromisso — " + next.title : "Sem pendências.")
          : "Minha semana em uma frase — estou avançando em " +
            (ctx.goals[0]?.title || p.name) +
            ". " +
            (next ? "O próximo passo é " + next.title + "." : "");
      r.status = "waiting";
    }
  sessionStorage.setItem(key, JSON.stringify(s));
  return { ...view(s, "Demonstração local"), tokens: [] };
}
export function download() {
  const data = read();
  if (!data) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(portable(data))], { type: "application/json" }),
  );
  a.download = "doze.json";
  a.click();
  URL.revokeObjectURL(a.href);
}
