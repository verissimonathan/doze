import { randomUUID } from "node:crypto";
import {
  clock,
  week,
  score,
  enqueue,
  type Space,
  type Plan,
  type Agent,
} from "./domain.ts";
export function notify(s: Space, text: string) {
  s.notifications.unshift({ id: randomUUID(), text, read: false });
  s.notifications.length = Math.min(s.notifications.length, 100);
}
export function schedule(s: Space, now = new Date()) {
  const at = clock(s.timezone, now),
    messages: string[] = [];
  for (const plan of s.plans) {
    const w = week(plan, at.date);
    for (const t of plan.tasks) {
      if (t.done || t.sent || !t.time || t.reminder < 0) continue;
      const minutes =
        (Date.parse(t.date + "T" + t.time + "Z") -
          Date.parse(at.date + "T" + at.time + "Z")) /
        60000;
      if (minutes >= 0 && minutes <= t.reminder) {
        const msg = t.title + " · " + t.date + " " + t.time;
        notify(s, msg);
        t.sent = true;
        if (
          s.window?.email !== false &&
          at.time >= (s.window?.start ?? "08:00") &&
          at.time < (s.window?.end ?? "21:00")
        )
          messages.push(msg);
      }
    }
    if (w < 1 || w > 12) continue;
    for (const a of plan.agents) {
      if (
        !a.paused &&
        a.last !== at.date &&
        a.day === new Date(at.date).getUTCDay() &&
        at.time >= a.time
      ) {
        enqueue(plan, a);
        a.last = at.date;
      }
    }
  }
  return messages;
}
export function context(p: Plan, a: Agent, timezone: string) {
  const w = Math.min(12, Math.max(1, week(p, clock(timezone).date)));
  const { id, name, start, vision } = p;
  const tasks = p.tasks.filter(
    (t) => week(p, t.date) === w && (!a.goalId || a.goalId === t.goalId),
  );
  return {
    cycle: { id, name, start, vision },
    goals: p.goals.filter((g) => !a.goalId || g.id === a.goalId),
    tasks,
    week: w,
    score: score({ ...p, tasks }, w),
  };
}
