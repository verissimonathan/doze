import { randomBytes, scrypt } from "node:crypto";
import { promisify } from "node:util";
import nodemailer from "nodemailer";
import type { Express } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { pool, digest, transaction } from "./db.ts";
import { Problem } from "./domain.ts";

const smtp =
  process.env.SMTP_URL && nodemailer.createTransport(process.env.SMTP_URL);
const origin = process.env.PUBLIC_URL;
export const canMail = Boolean(smtp && origin && process.env.SMTP_FROM);
export function access(app: Express) {
  const limiter = rateLimit({ windowMs: 600000, limit: 12 });
  app.post("/api/access", limiter, async (req, res) => {
    const { email, kind } = z
      .object({
        email: z.email().toLowerCase(),
        kind: z.enum(["verify", "reset"]),
      })
      .parse(req.body);
    if (!canMail || !smtp)
      throw new Problem("Configure o serviço de e-mail nesta instalação.", 503);
    const token = randomBytes(32).toString("base64url");
    const result = await pool.query(
      `INSERT INTO access_links(owner,kind,hash)
  SELECT id,$2,$3 FROM accounts WHERE email=$1 AND expires IS NULL AND ($2='reset' OR verified IS NULL)
  AND NOT EXISTS (SELECT 1 FROM access_links WHERE owner=accounts.id AND kind=$2 AND expires>now()+interval '29 minutes')
  RETURNING owner`,
      [email, kind, digest(token)],
    );
    if (result.rowCount) {
      const link = new URL("/", origin);
      link.hash = kind + "=" + token;
      const subject =
        kind === "verify" ? "Confirmar e-mail" : "Redefinir senha";
      try {
        await smtp.sendMail({
          from: process.env.SMTP_FROM,
          to: email,
          subject: "Doze • " + subject,
          text:
            subject +
            " em até 30 minutos\n" +
            link.href +
            "\nSe você não pediu este link, ignore esta mensagem.",
        });
      } catch {
        await pool.query("DELETE FROM access_links WHERE hash=$1", [
          digest(token),
        ]);
        console.error("Falha na entrega do link de acesso");
      }
    }
    res.json({ ok: true });
  });
  app.post("/api/redeem", limiter, async (req, res) => {
    const { token, kind } = z
      .object({
        token: z.string().length(43),
        kind: z.enum(["verify", "reset"]),
      })
      .parse(req.body);
    const password =
      kind === "reset"
        ? z.string().min(8).max(256).parse(req.body.password)
        : null;
    const salt = randomBytes(32).toString("hex");
    const hash = password
      ? ((await promisify(scrypt)(password, salt, 64)) as Buffer).toString(
          "hex",
        )
      : null;
    await transaction(async (c) => {
      const owner = (
        await c.query(
          "SELECT a.id FROM accounts a JOIN access_links l ON a.id=l.owner WHERE l.hash=$1 AND l.kind=$2 AND l.expires>now() FOR UPDATE OF a",
          [digest(token), kind],
        )
      ).rows[0]?.id;
      if (
        !owner ||
        !(
          await c.query(
            "DELETE FROM access_links WHERE owner=$1 AND hash=$2 RETURNING owner",
            [owner, digest(token)],
          )
        ).rowCount
      )
        throw new Problem("Link expirado ou utilizado.");
      await c.query("DELETE FROM access_links WHERE owner=$1 AND kind=$2", [
        owner,
        kind,
      ]);
      await c.query(
        "UPDATE accounts SET verified=now(),password=coalesce($2,password) WHERE id=$1",
        [owner, hash ? salt + ":" + hash : null],
      );
      if (hash)
        await c.query("DELETE FROM credentials WHERE owner=$1", [owner]);
    });
    res.json({ ok: true });
  });
}
