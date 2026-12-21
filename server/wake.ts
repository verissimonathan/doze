import { createHmac, timingSafeEqual } from "node:crypto";
import { writeFile, stat } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";

export function signature(stamp: string, key: string) {
  return createHmac("sha256", key)
    .update("doze-wake-v1:" + stamp)
    .digest("hex");
}
export async function signal() {
  const { WAKE_URL: url, WAKE_SECRET: key } = process.env;
  if (!key || !url) return;
  try {
    const stamp = String(Date.now());
    if (new URL(url).protocol !== "https:") throw Error();
    const res = await fetch(url, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(3000),
      headers: {
        "x-doze-time": stamp,
        "x-doze-signature": signature(stamp, key),
      },
    });
    if (res.status !== 204) throw Error();
  } catch {
    console.error(
      "Aviso ao worker falhou. A próxima verificação recuperará a fila.",
    );
  }
}

export function listener(file: string, key: string) {
  if (key.length < 32) throw Error("WAKE_SECRET inválido");
  let latest = 0;
  return createServer(async (req, res) => {
    const stamp = req.headers["x-doze-time"],
      mac = req.headers["x-doze-signature"];
    if (
      req.method !== "POST" ||
      req.url !== "/wake" ||
      typeof stamp !== "string" ||
      typeof mac !== "string" ||
      !/^\d{13}$/.test(stamp) ||
      Math.abs(Date.now() - Number(stamp)) > 60000 ||
      !/[0-9a-f]{64}/.test(mac) ||
      mac.length !== 64 ||
      !timingSafeEqual(Buffer.from(mac), Buffer.from(signature(stamp, key)))
    ) {
      res.writeHead(403).end();
      return;
    }
    try {
      if (Number(stamp) > latest) {
        await writeFile(file, stamp);
        latest = Math.max(latest, Number(stamp));
      }
      res.writeHead(204).end();
    } catch {
      res.writeHead(503).end();
    }
  });
}
export async function marker(file: string) {
  try {
    return (await stat(file)).mtimeMs;
  } catch {
    return 0;
  }
}
export async function waitForSignal(file: string, initial: number, ms: number) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if ((await marker(file)) !== initial) return;
    await sleep(Math.min(1000, Math.max(0, end - Date.now())));
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  listener(
    process.env.WAKE_FILE || "/signals/wake",
    process.env.WAKE_SECRET_FILE
      ? readFileSync(process.env.WAKE_SECRET_FILE, "utf8").trim()
      : process.env.WAKE_SECRET || "",
  ).listen(8080);
}
