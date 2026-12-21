import pg from "pg";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

export interface Database {
  query(sql: string, params?: string[]): Promise<{ rows: any[] }>;
}
export function storage(url: string, db?: Database) {
  const secret = process.env.DOZE_OAUTH_KEY || "";
  if (!/^[a-f0-9]{64}$/i.test(secret) || (!db && !process.env.DATABASE_URL))
    throw Error("Configure DOZE_OAUTH_KEY e DATABASE_URL");
  const key = Buffer.from(secret, "hex");
  const pool: Database =
    db ??
    new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      max: 3,
      allowExitOnIdle: true,
    });
  let init: Promise<unknown> | undefined;
  async function query(sql: string, args: string[]) {
    await (init ??= pool
      .query(
        "CREATE TABLE IF NOT EXISTS doze_oauth (id text PRIMARY KEY, value text NOT NULL, expires timestamptz NOT NULL)",
      )
      .catch((e) => {
        init = undefined;
        throw e;
      }));
    return (await pool.query(sql, args)).rows[0];
  }
  return function cache<T>(kind: string, ttl: number) {
    const digest = (id: string) =>
      createHash("sha256")
        .update(JSON.stringify([url, kind, id]))
        .digest("hex");
    return {
      async put(value: T) {
        const id = randomBytes(32).toString("hex");
        const hash = digest(id);
        const iv = randomBytes(12);
        const c = createCipheriv("aes-256-gcm", key, iv);
        c.setAAD(Buffer.from(hash));
        const bytes = Buffer.concat([
          iv,
          c.update(JSON.stringify(value)),
          c.final(),
          c.getAuthTag(),
        ]);
        await query("DELETE FROM doze_oauth WHERE expires <= now()", []);
        await query("INSERT INTO doze_oauth VALUES ($1,$2,$3)", [
          hash,
          bytes.toString("base64"),
          new Date(Date.now() + ttl * 1000).toISOString(),
        ]);
        return id;
      },
      async get(id: string, consume = false): Promise<T | undefined> {
        if (typeof id !== "string") return;
        const hash = digest(id);
        const row = await query(
          consume
            ? "DELETE FROM doze_oauth WHERE id=$1 AND expires>now() RETURNING value"
            : "SELECT value FROM doze_oauth WHERE id=$1 AND expires>now()",
          [hash],
        );
        if (!row) return;
        const bytes = Buffer.from(row.value, "base64");
        const d = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
        d.setAuthTag(bytes.subarray(-16));
        d.setAAD(Buffer.from(hash));
        return JSON.parse(
          Buffer.concat([
            d.update(bytes.subarray(12, -16)),
            d.final(),
          ]).toString(),
        );
      },
    };
  };
}
