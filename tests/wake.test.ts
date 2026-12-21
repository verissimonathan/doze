import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listener, signature, marker } from "../server/wake.ts";
import { createSpace, action } from "../server/domain.ts";
import { nextCheck, schedule } from "../server/scheduler.ts";

test("o worker pode dormir até o próximo lembrete ou agente", () => {
  const s = createSpace("Ana", "America/Sao_Paulo"),
    p = s.plans[0];
  p.start = "2027-01-04";
  const now = new Date("2027-01-04T12:00:15Z");
  assert.equal(nextCheck(s, now), 3600000);
  action(
    s,
    {
      action: "createAgent",
      name: "Editor",
      kind: "editorial",
      provider: "local",
      day: 1,
      time: "09:30",
    },
    String,
  );
  assert.equal(nextCheck(s, now), 1785000);
  action(
    s,
    {
      action: "createTask",
      title: "Revisar",
      time: "09:35",
      date: p.start,
      reminder: 15,
    },
    String,
  );
  assert.equal(nextCheck(s, now), 1185000);
  const later = new Date("2027-01-04T12:20:00Z");
  schedule(s, later);
  assert.equal(nextCheck(s, later), 600000);
  schedule(s, new Date("2027-01-04T12:30:00Z"));
  assert.equal(nextCheck(s, later), 0);
});
test("sinal contém apenas o horário e recusa assinaturas inválidas, antigas e repetidas", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "doze-")),
    file = join(dir, "wake");
  const key = randomBytes(32).toString("hex");
  const server = listener(file, key).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    server.close();
    await rm(dir, { recursive: true });
  });
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error();
  const call = async (stamp: string, k = key) =>
    (
      await fetch("http://127.0.0.1:" + addr.port + "/wake", {
        method: "POST",
        headers: {
          "x-doze-time": stamp,
          "x-doze-signature": signature(stamp, k),
        },
      })
    ).status;
  const now = String(Date.now());
  assert.equal(await call(now, "wrong"), 403);
  assert.equal(await call(String(Date.now() - 80000)), 403);
  assert.equal(await marker(file), 0);
  assert.equal(await call(now), 204);
  const seen = await marker(file);
  assert.ok(seen);
  assert.equal(await call(now), 204);
  assert.equal(await marker(file), seen);
});
