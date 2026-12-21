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

// Time until the next known action, in the account's wall clock. Re-evaluate
// at least hourly for time-zone transitions and lost wake signals.
export function nextCheck(s: Space, now = new Date()) {
  const at = clock(s.timezone, now);
  const local =
    Date.parse(at.date + "T" + at.time + "Z") +
    now.getUTCSeconds() * 1000 +
    now.getUTCMilliseconds();
  const minutes = (date: string, time: string) =>
    Date.parse(date + "T" + time + "Z") - local;
  let delay = 3600000;
  function due(ms: number) {
    if (Number.isFinite(ms)) delay = Math.min(delay, Math.max(0, ms));
  }
  for (const p of s.plans) {
    const w = week(p, at.date);
    for (const t of p.tasks) {
      if (t.done || t.sent || !t.time || t.reminder < 0) continue;
      const until = minutes(t.date, t.time);
      if (until > -60000) due(until - t.reminder * 60000);
    }
    if (w >= 1 && w <= 12)
      for (const a of p.agents) {
        if (
          !a.paused &&
          a.last !== at.date &&
          a.day === new Date(at.date).getUTCDay()
        )
          due(minutes(at.date, a.time));
      }
    for (const r of p.runs) {
      if (p.agents.find((a) => a.id === r.agentId)?.paused) continue;
      if (r.status === "queued") return 0;
      if (
        r.publication?.status === "scheduled" &&
        process.env.COMPOSIO_API_KEY
      ) {
        const time = r.publication.at;
        if (!time) return 0;
        due(minutes(time.slice(0, 10), time.slice(11, 16)));
      }
    }
  }
  for (const rule of s.rules ?? []) {
    if (rule.status === "sending") {
      due((rule.reserved ?? 0) + 121000 - Number(now));
      continue;
    }
    if (rule.status !== "pending") continue;
    const p = s.plans.find((p) => p.id === rule.plan);
    const t = p?.tasks.find((t) => t.id === rule.taskId);
    if (!t || !p) return 0;
    if (
      rule.channel === "agent" &&
      p.agents.find((a) => a.id === rule.account)?.paused
    )
      continue;
    if (rule.trigger === "completed" && !t.done) continue;
    let wait =
      rule.trigger === "before"
        ? minutes(t.date, t.time) - rule.minutes * 60000
        : 0;
    if (rule.channel === "gmail" && rule.trigger !== "now") {
      const start = s.window?.start ?? "08:00",
        end = s.window?.end ?? "21:00";
      if (at.time < start) wait = Math.max(wait, minutes(at.date, start));
      if (at.time >= end)
        wait = Math.max(wait, minutes(at.date, start) + 86400000);
    }
    due(wait);
  }
  // Include tomorrow's midnight for schedules near the end of a day.
  due(minutes(at.date, "00:00") + 86400000);
  return delay;
}
