import pg from "pg";
import {
  createHash,
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { Problem, type Space } from "./domain.ts";
if (process.env.VERCEL && !process.env.DATABASE_URL)
  throw new Error("DATABASE_URL ausente");
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: process.env.VERCEL ? 3 : 10,
  connectionTimeoutMillis: 8000,
  idleTimeoutMillis: 10000,
});
pool.on("error", () => console.error("Conexão ociosa interrompida"));
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
function secret() {
  const key = process.env.DATA_KEY;
  if (!key || key.length < 32)
    throw new Problem("Configure DATA_KEY antes de usar chave própria.");
  return Buffer.from(digest(key), "hex");
}
export function seal(s: string) {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", secret(), iv);
  return Buffer.concat([iv, c.update(s), c.final(), c.getAuthTag()]).toString(
    "base64",
  );
}
export function open(s: string) {
  const data = Buffer.from(s, "base64"),
    c = createDecipheriv("aes-256-gcm", secret(), data.subarray(0, 12));
  c.setAuthTag(data.subarray(-16));
  return Buffer.concat([
    c.update(data.subarray(12, -16)),
    c.final(),
  ]).toString();
}
export async function init() {
  await transaction(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(27121)");
    await c.query(`CREATE TABLE IF NOT EXISTS accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),email text UNIQUE NOT NULL,
 password text NOT NULL,space jsonb NOT NULL,expires timestamptz);
 ALTER TABLE accounts ADD COLUMN IF NOT EXISTS verified timestamptz;
 CREATE TABLE IF NOT EXISTS access_links(owner uuid REFERENCES accounts ON DELETE CASCADE,kind text NOT NULL,hash text PRIMARY KEY,expires timestamptz NOT NULL DEFAULT now()+interval '30 minutes');
 DELETE FROM access_links WHERE expires<now();
 CREATE TABLE IF NOT EXISTS artifacts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,run uuid NOT NULL,language text NOT NULL,status text NOT NULL DEFAULT 'queued',source text,output text,created timestamptz DEFAULT now(),started timestamptz,UNIQUE(owner,run));
 CREATE TABLE IF NOT EXISTS credentials (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner uuid REFERENCES accounts ON DELETE CASCADE,
 name text NOT NULL,hash text UNIQUE NOT NULL,scope text NOT NULL,expires timestamptz);
 CREATE INDEX IF NOT EXISTS by_owner ON credentials(owner);
 CREATE TABLE IF NOT EXISTS events (owner uuid REFERENCES accounts ON DELETE CASCADE,actor uuid,action text NOT NULL,created timestamptz DEFAULT now());`);
  });
}
export async function transaction<T>(fn: (c: pg.PoolClient) => Promise<T>) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const result = await fn(c);
    await c.query("COMMIT");
    return result;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
export async function edit<T>(
  owner: string,
  fn: (s: Space, c: pg.PoolClient) => Promise<T>,
) {
  return transaction(async (c) => {
    const row = (
      await c.query("SELECT space FROM accounts WHERE id=$1 FOR UPDATE", [
        owner,
      ])
    ).rows[0];
    if (!row) throw new Problem("Conta ausente", 401);
    const before = JSON.stringify(row.space);
    const result = await fn(row.space, c);
    if (before !== JSON.stringify(row.space))
      await c.query("UPDATE accounts SET space=$2 WHERE id=$1", [
        owner,
        row.space,
      ]);
    return result;
  });
}
