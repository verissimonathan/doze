import { signal } from "./wake.ts";
import { artifacts } from "./artifacts.ts";
import { configure, connect, connections } from "./automation.ts";
import { access, canMail } from "./access.ts";
import { spec } from "./openapi.ts";
import { refresh } from "./cloud.ts";
import express, { type Response } from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { resolve } from "node:path";
import { z } from "zod";
import {
  portable,
  importPlans,
  action,
  createSpace,
  name,
  Problem,
  view,
  zone,
} from "./domain.ts";
import { pool, init, digest, edit, seal } from "./db.ts";
const app = express();
const cloud = process.env.VERCEL === "1";
const inline = cloud && process.env.EXTERNAL_WORKER !== "true";
if (cloud) app.set("trust proxy", 1);
const random = () => randomBytes(32).toString("base64url");
const derive = promisify(scrypt);
const login = z.object({
  email: z.email().max(254).toLowerCase(),
  password: z.string().min(8).max(256),
});
const cookie = {
  httpOnly: true,
  secure: cloud || process.env.SECURE_COOKIES === "true",
  sameSite: "lax" as const,
  path: "/",
};
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "upgrade-insecure-requests": null,
        "font-src": ["'self'", "data:", "https://fonts.gstatic.com"],
        "style-src": [
          "'self'",
          "'unsafe-inline'",
          "https://fonts.googleapis.com",
        ],
      },
    },
    strictTransportSecurity: cookie.secure ? undefined : false,
  }),
);
let ready: Promise<void> | undefined;
app.use("/api", async (req, res, next) => {
  if (cloud)
    await (ready ??= init().catch((e) => {
      ready = undefined;
      throw e;
    }));
  req.url = req.url.replace(/^\/v1\//, "/");
  next();
});
app.get("/api/openapi.json", (_req, res) => res.json(spec));
app.use("/api/import", express.json({ limit: "4mb" }));
app.use(express.json({ limit: "64kb" }));
app.get(["/health", "/api/health"], async (_req, res) => {
  await pool.query("SELECT 1");
  res.json({ ok: true });
});
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (
    req.method === "POST" &&
    (req.get("sec-fetch-site") === "cross-site" || !req.is("application/json"))
  )
    throw new Problem("Requisição inválida", 403);
  next();
});
access(app);
app.post(
  ["/api/register", "/api/demo", "/api/login"],
  rateLimit({ windowMs: 60000, limit: 25 }),
  async (req, res) => {
    if (cloud) {
      await pool.query("DELETE FROM accounts WHERE expires < now()");
      await pool.query("DELETE FROM credentials WHERE expires < now()");
    }
    const demo = req.path === "/api/demo";
    if (demo && process.env.ALLOW_DEMO === "false")
      throw new Problem("Demonstração desativada", 403);
    const { email, password } = demo
      ? { email: random() + "@example.invalid", password: random() }
      : login.parse(req.body);
    let user;
    if (req.path === "/api/login") {
      user = (
        await pool.query(
          "SELECT * FROM accounts WHERE email=$1 AND expires IS NULL",
          [email],
        )
      ).rows[0];
      const [salt, hash] = (user?.password ?? random() + ":").split(":");
      const input = (await derive(password, salt, 64)) as Buffer;
      if (!user || !timingSafeEqual(Buffer.from(hash, "hex"), input))
        throw new Problem("E-mail ou senha inválidos", 401);
    } else {
      if (!demo && process.env.ALLOW_SIGNUP === "false")
        throw new Problem("Cadastro desativado", 403);
      const space = createSpace(
        demo ? "Nathan" : name.parse(req.body.name),
        demo
          ? "America/Sao_Paulo"
          : zone.parse(req.body.timezone ?? "America/Sao_Paulo"),
        demo,
      );
      const salt = random(),
        hash = (await derive(password, salt, 64)) as Buffer;
      user = (
        await pool.query(
          "INSERT INTO accounts(email,password,space,expires) VALUES($1,$2,$3,CASE WHEN $4 THEN now()+interval '1 day' END) ON CONFLICT DO NOTHING RETURNING *",
          [email, salt + ":" + hash.toString("hex"), space, demo],
        )
      ).rows[0];
      if (!user) throw new Problem("E-mail já cadastrado", 409);
    }
    const session = random();
    await pool.query(
      "INSERT INTO credentials(owner,name,hash,scope,expires) VALUES($1,'web',$2,'session',now()+interval '30 days')",
      [user.id, digest(session)],
    );
    res.cookie("doze", session, { ...cookie, maxAge: 2592000000 });
    res.json({
      ...view(user.space, email),
      accountId: user.id,
      verified: Boolean(user.verified),
      canMail,
      inline,
      tokens: await listTokens(user.id),
    });
  },
);
async function listTokens(owner: string) {
  return (
    await pool.query(
      "SELECT id,name,scope FROM credentials WHERE owner=$1 AND scope!='session'",
      [owner],
    )
  ).rows;
}
app.use("/api", async (req, res, next) => {
  const auth = req.get("authorization");
  const token = auth
    ? auth.match(/^Bearer (\S+)$/i)?.[1]
    : req.get("cookie")?.match(/(?:^|; *)doze=([^;]+)/)?.[1];
  const cred =
    token &&
    (
      await pool.query(
        `SELECT c.id,c.owner,c.scope,a.email,a.verified FROM credentials c JOIN accounts a ON a.id=c.owner WHERE c.hash=$1 AND (c.expires IS NULL OR c.expires>now()) AND (a.expires IS NULL OR a.expires>now())`,
        [digest(token)],
      )
    ).rows[0];
  if (!cred || Boolean(auth) === (cred.scope === "session"))
    throw new Problem("Entre para continuar", 401);
  res.locals.auth = cred;
  next();
});
function personal(res: Response) {
  if (res.locals.auth.scope !== "session")
    throw new Problem("Acesso restrito à interface pessoal", 403);
}
artifacts(app, personal);
app.get("/api/connections", async (_req, res) => {
  personal(res);
  const owner = res.locals.auth.owner;
  const { space } = (
    await pool.query("SELECT space FROM accounts WHERE id=$1", [owner])
  ).rows[0];
  res.json({
    ...(await connections(owner)),
    rules: space.rules ?? [],
    window: space.window,
    inline,
  });
});
app.post("/api/connections", async (req, res) => {
  personal(res);
  res.json(await connect(res.locals.auth.owner, req.body.toolkit));
});
app.post("/api/automate", async (req, res) => {
  personal(res);
  if (inline) throw new Problem("Ative o worker para usar automações.");
  if (req.body.channel === "gmail" && !res.locals.auth.verified)
    throw new Problem("Confirme o e-mail antes de enviar.");
  await edit(res.locals.auth.owner, async (s) => configure(s, req.body));
  await signal();
  res.json({ ok: true });
});
app.post("/api/logout", async (_req, res) => {
  personal(res);
  await pool.query("DELETE FROM credentials WHERE id=$1", [res.locals.auth.id]);
  res.clearCookie("doze", cookie).json({ ok: true });
});
app.post("/api/tokens", async (req, res) => {
  personal(res);
  const token = "dz_" + random();
  await pool.query(
    "INSERT INTO credentials(owner,name,hash,scope) VALUES($1,$2,$3,$4)",
    [
      res.locals.auth.owner,
      name.parse(req.body.name),
      digest(token),
      z.enum(["read", "write"]).parse(req.body.scope),
    ],
  );
  res.json({ token });
});
function present(s: Parameters<typeof view>[0], email: string, scope: string) {
  const state = view(s, email);
  if (scope !== "session")
    for (const agent of state.agents) Reflect.deleteProperty(agent, "memory");
  return state;
}
app.get("/api/state", async (_req, res) => {
  const { owner, email, scope } = res.locals.auth;
  const s = inline
    ? await edit(owner, async (space) => {
        refresh(space);
        return space;
      })
    : (await pool.query("SELECT space FROM accounts WHERE id=$1", [owner]))
        .rows[0].space;
  res.json({
    ...present(s, email, scope),
    accountId: owner,
    verified: Boolean(res.locals.auth.verified),
    canMail,
    inline,
    tokens: scope === "session" ? await listTokens(owner) : [],
  });
});
app.get("/api/export", async (_req, res) => {
  personal(res);
  const space = (
    await pool.query("SELECT space FROM accounts WHERE id=$1", [
      res.locals.auth.owner,
    ])
  ).rows[0].space;
  res.attachment("doze.json").json(portable(space));
});
app.post("/api/import", async (req, res) => {
  personal(res);
  await edit(res.locals.auth.owner, async (s) => importPlans(s, req.body));
  res.json({ ok: true });
});
app.post("/api/actions", async (req, res) => {
  const { owner, email, scope, id } = res.locals.auth;
  const type = name.parse(req.body.action);
  if (
    scope === "read" ||
    (scope === "write" &&
      [
        "updateAgent",
        "editRun",
        "cancelRun",
        "retryRun",
        "handoff",
        "rateRun",
        "decide",
        "settings",
        "revokeToken",
        "selectCycle",
        "createAgent",
        "publish",
        "confirmWeek",
        "resolveWeek",
      ].includes(type))
  )
    throw new Problem("Permissão insuficiente", 403);
  const state = await edit(owner, async (s, c) => {
    if (type === "revokeToken")
      await c.query(
        "DELETE FROM credentials WHERE owner=$1 AND id=$2 AND scope!='session'",
        [owner, z.uuid().parse(req.body.id)],
      );
    else {
      if (
        inline &&
        ["createAgent", "updateAgent"].includes(type) &&
        req.body.provider &&
        req.body.provider !== "local"
      )
        throw new Problem("A versão hospedada aceita apenas agentes locais.");
      action(s, req.body, seal);
      if (inline) refresh(s);
    }
    await c.query("INSERT INTO events(owner,actor,action) VALUES($1,$2,$3)", [
      owner,
      id,
      type,
    ]);
    return present(s, email, scope);
  });
  if (!inline) await signal();
  res.json({
    ...state,
    accountId: owner,
    verified: Boolean(res.locals.auth.verified),
    canMail,
    inline,
    tokens: scope === "session" ? await listTokens(owner) : [],
  });
});
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Rota ausente" });
});
app.use(express.static("web/dist"));
app.get("/{*rest}", (_req, res) =>
  res.sendFile(resolve("web/dist/index.html")),
);
app.use(((e, req, res, next) => {
  if (e instanceof Problem) res.status(e.status).json({ error: e.message });
  else if (e instanceof z.ZodError || e.status === 400 || e.status === 413)
    res.status(400).json({ error: "Confira os campos informados." });
  else {
    console.error("Falha interna", e.code ?? e.name);
    res.status(500).json({ error: "Erro interno" });
  }
}) as express.ErrorRequestHandler);
export default app;
if (!process.env.VERCEL) {
  await init();
  app.listen(Number(process.env.PORT || 3000), () =>
    console.log("Doze online"),
  );
}
