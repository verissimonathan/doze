import { spawn, execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { pool, init } from "./db.ts";

// Dedicated host process. The Docker socket never enters the app or the guest.
export function execute(language: "python" | "node", source: string) {
  const name = "doze-job-" + randomUUID();
  const cmd =
    language === "python"
      ? [
          "--entrypoint=python",
          process.env.PYTHON_IMAGE || "doze-runtime",
          "-I",
          "-B",
          "-",
        ]
      : [
          "--entrypoint=node",
          process.env.NODE_IMAGE || "node:24-alpine",
          "--max-old-space-size=64",
          "-",
        ];
  return new Promise<string>((resolve, reject) => {
    const child = spawn(
      "docker",
      [
        "run",
        "-i",
        "--rm",
        "--pull=never",
        "--name",
        name,
        "--network=none",
        "--read-only",
        "--cap-drop=ALL",
        "--security-opt=no-new-privileges",
        "--memory=160m",
        "--memory-swap=160m",
        "--cpus=0.5",
        "--pids-limit=24",
        "--user=10001:10001",
        "--workdir=/tmp",
        "--tmpfs=/tmp:rw,noexec,nosuid,size=8m",
        "--ulimit",
        "cpu=4:5",
        "--log-driver=none",
        ...cmd,
      ],
      { stdio: ["pipe", "pipe", "ignore"] },
    );
    const chunks: Buffer[] = [];
    let size = 0,
      stopped = false;
    function stop() {
      if (stopped) return;
      stopped = true;
      execFile("docker", ["rm", "-f", name], { timeout: 5000 }, () =>
        child.kill("SIGKILL"),
      );
    }
    const timeout = setTimeout(stop, 10000);
    child.stdout.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > 65536) stop();
      else chunks.push(chunk);
    });
    child.on("error", () => {
      clearTimeout(timeout);
      reject(Error("Executor indisponível"));
    });
    child.on("close", (code) => {
      clearTimeout(timeout);
      const result = Buffer.concat(chunks).toString("utf8");
      if (stopped || code !== 0 || !size || result.includes("\0"))
        reject(Error("Falha ou limite de execução"));
      else resolve(result);
    });
    child.stdin.on("error", () => {});
    child.stdin.end(
      source.replace(
        /^```(?:python|js|javascript|node)?\s*\n([\s\S]*)\n```$/,
        "$1",
      ),
    );
  });
}
export async function consume() {
  await pool.query(
    "UPDATE artifacts SET status='failed',source=NULL WHERE status='running' AND started<now()-interval '2 minutes'",
  );
  const job = (
    await pool.query(
      `UPDATE artifacts SET status='running',started=now() WHERE id=(SELECT id FROM artifacts WHERE status='queued' ORDER BY created LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *`,
    )
  ).rows[0];
  if (!job) return false;
  const output = await execute(job.language, job.source).catch(() => null);
  await pool.query(
    "UPDATE artifacts SET status=$2,output=$3,source=NULL WHERE id=$1 AND status='running'",
    [job.id, output ? "ready" : "failed", output],
  );
  return true;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await init();
  while (true) {
    try {
      if (!(await consume())) await sleep(5000);
    } catch {
      console.error("Executor sem acesso à fila");
      await sleep(10000);
    }
  }
}
