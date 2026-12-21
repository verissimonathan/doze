import {
  canDelegate,
  find,
  Problem,
  type Plan,
  type Agent,
  type Run,
} from "./domain.ts";
import { context } from "./scheduler.ts";
export function permitted(p: Plan, a: Agent, r: Run, zone: string) {
  const c = context(p, a, zone),
    tools = a.tools ?? ["cycle", "tasks", "goals"];
  const task = r.taskId ? find(p.tasks, r.taskId) : undefined;
  if (task && !canDelegate(a, task)) throw new Problem("Acesso revogado");
  const source = r.sourceId ? find(p.runs, r.sourceId) : undefined;
  if (
    source &&
    (r.sourceRevision !== (source.revision ?? 0) ||
      source.status !== "approved" ||
      !tools.includes("handoff"))
  )
    throw new Problem("Repasse revogado");
  return {
    week: c.week,
    cycle: tools.includes("cycle") ? c.cycle : undefined,
    goals: tools.includes("goals") ? c.goals : [],
    tasks: task ? [task] : tools.includes("tasks") ? c.tasks : [],
    score: !task && tools.includes("tasks") ? c.score : null,
    memory: tools.includes("memory") ? a.memory : undefined,
    handoff: source?.text,
    criterion: a.criterion,
  };
}
