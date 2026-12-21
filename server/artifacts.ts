import { z } from "zod";
import { pool, edit } from "./db.ts";
import { find, Problem } from "./domain.ts";
import type { Express, Response } from "express";
export function artifacts(app: Express, personal: (res: Response) => void) {
  app.get("/api/sandbox", async (_req, res) => {
    personal(res);
    const { rows } = await pool.query(
      "SELECT id,run,language,status,created FROM artifacts WHERE owner=$1 ORDER BY created DESC LIMIT 50",
      [res.locals.auth.owner],
    );
    res.json({ enabled: process.env.ENABLE_SANDBOX === "true", items: rows });
  });
  app.get("/api/artifact", async (req, res) => {
    personal(res);
    const item = (
      await pool.query(
        "SELECT output FROM artifacts WHERE owner=$1 AND id=$2 AND status='ready'",
        [res.locals.auth.owner, z.uuid().parse(req.query.id)],
      )
    ).rows[0];
    if (!item) throw new Problem("Artefato indisponível", 404);
    res
      .set("Content-Security-Policy", "default-src 'none'; sandbox")
      .attachment("doze-" + req.query.id + ".txt")
      .type("text/plain")
      .send(item.output);
  });
  app.post("/api/sandbox", async (req, res) => {
    personal(res);
    if (process.env.ENABLE_SANDBOX !== "true")
      throw new Problem("Executor desabilitado", 403);
    const { run, language, source } = z
      .object({
        run: z.uuid(),
        language: z.enum(["node", "python"]),
        source: z.string().trim().min(1).max(16000),
      })
      .parse(req.body);
    const id = await edit(res.locals.auth.owner, async (s, c) => {
      const p = find(s.plans, s.selected),
        r = find(p.runs, run);
      if (
        r.status !== "approved" ||
        find(p.agents, r.agentId).paused ||
        r.text.trim() !== source
      )
        throw new Problem("Confirme o código aprovado antes de executar.", 409);
      const result = await c.query(
        "INSERT INTO artifacts(owner,run,language,source) SELECT $1,$2,$3,$4 WHERE (SELECT count(*) FROM artifacts WHERE owner=$1 AND created>now()-interval '1 hour')<12 ON CONFLICT DO NOTHING RETURNING id",
        [res.locals.auth.owner, run, language, source],
      );
      if (!result.rowCount)
        throw new Problem(
          "Código já enviado ou limite por hora atingido.",
          409,
        );
      return result.rows[0].id;
    });
    res.json({ id });
  });
}
