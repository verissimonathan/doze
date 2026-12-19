import { find, type Space } from "./domain.ts";
import { permitted } from "./agentContext.ts";
import { schedule, notify } from "./scheduler.ts";

// The Vercel pilot has no resident worker. Only touch the current account.
export function refresh(s: Space) {
  schedule(s);
  for (const p of s.plans)
    for (const r of p.runs) {
      if (r.status !== "queued") continue;
      const a = find(p.agents, r.agentId);
      if (a.paused || a.provider !== "local") continue;
      if (r.decision) {
        r.status = r.decision === "approve" ? "approved" : "rejected";
        delete r.decision;
        continue;
      }
      let c;
      try {
        c = permitted(p, a, r, s.timezone);
      } catch {
        r.status = "failed";
        r.text = "Repasse revogado";
        continue;
      }
      const { score, week, tasks, goals } = c;
      const next = tasks.find((t) => !t.done);
      const step = next
        ? "Próximo passo — " + next.title + "."
        : "Nenhuma pendência nesta semana.";
      r.text =
        a.kind === "review"
          ? "Semana " +
            week +
            " de 12 · " +
            (score === null ? "Sem nota" : score + "% de execução") +
            "\n" +
            step
          : "Na semana " +
            week +
            ", meu foco é " +
            (goals[0]?.title || c.cycle?.name || "meu plano") +
            ". " +
            step;
      const purpose = {
        architect: "Defina uma meta com indicador e prazo.",
        planner: "Reserve tempo na agenda para esta ação.",
        coach: "Que obstáculo você pode remover hoje?",
        research: "Que evidência validaria esta hipótese?",
        editorial: "",
        review: "",
      };
      r.text = [purpose[a.kind], r.text, a.instructions, c.handoff, c.criterion]
        .filter(Boolean)
        .join("\n");
      r.status = "waiting";
      r.usage = { provider: "local", tokens: 0 };
      notify(s, a.name + " · Aguardando revisão");
    }
}
