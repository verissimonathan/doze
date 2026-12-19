import express from "express";
import { randomBytes } from "node:crypto";
import type {
  OAuthServerProvider,
  AuthorizationParams,
} from "@modelcontextprotocol/sdk/server/auth/provider.js";
import type { OAuthClientInformationFull } from "@modelcontextprotocol/sdk/shared/auth.js";
import {
  InvalidGrantError,
  InvalidRequestError,
  InvalidTokenError,
} from "@modelcontextprotocol/sdk/server/auth/errors.js";
import {
  mcpAuthRouter,
  getOAuthProtectedResourceMetadataUrl,
} from "@modelcontextprotocol/sdk/server/auth/router.js";
import { request } from "./tools.ts";

const key = () => randomBytes(32).toString("hex");
function cache<T>(ttl: number) {
  const entries = new Map<string, { value: T; end: number }>();
  return {
    put(value: T) {
      for (const [id, e] of entries)
        if (e.end <= Date.now()) entries.delete(id);
      if (entries.size >= 5000)
        throw new InvalidRequestError("Autorização inválida");
      const id = key();
      entries.set(id, { value, end: Date.now() + ttl * 1000 });
      return id;
    },
    get(id: string, consume = false) {
      const e = entries.get(id);
      if (consume) entries.delete(id);
      return e && e.end > Date.now() ? e.value : undefined;
    },
  };
}

export function oauth(app: express.Express, url: string) {
  const issuerUrl = new URL(url);
  if (issuerUrl.protocol !== "https:" && issuerUrl.hostname !== "localhost")
    throw Error("Use HTTPS");
  const resource = new URL("/mcp", issuerUrl);
  const allowed = process.env.DOZE_REDIRECT_URIS?.split(",") || [];
  type Flow = { client: string; p: AuthorizationParams; scope: string };
  type Grant = Flow & { token: string };
  const clients = cache<Omit<OAuthClientInformationFull, "client_id">>(
    86400 * 30,
  );
  const pending = cache<Flow>(300),
    codes = cache<Grant>(60),
    access = cache<Grant>(3600),
    refresh = cache<Grant>(86400 * 7);
  function issue(g: Grant) {
    return {
      token_type: "Bearer",
      access_token: "dz_o_" + access.put(g),
      refresh_token: refresh.put(g),
      expires_in: 3600,
      scope: g.scope,
    };
  }
  function lookup(token: string) {
    return token.startsWith("dz_o_") ? access.get(token.slice(5)) : undefined;
  }
  const provider: OAuthServerProvider = {
    clientsStore: {
      getClient(client_id) {
        const c = clients.get(client_id);
        return c ? { ...c, client_id } : undefined;
      },
      registerClient(c) {
        if (!c.redirect_uris.every((uri) => allowed.includes(uri)))
          throw new InvalidRequestError("Autorização inválida");
        return { ...c, client_id: clients.put(c) };
      },
    },
    async authorize(c, p, res) {
      if (
        !allowed.includes(p.redirectUri) ||
        (p.resource && p.resource.href !== resource.href)
      )
        throw new InvalidRequestError("Autorização inválida");
      const scope = p.scopes?.length ? p.scopes.join(" ") : "read";
      if (!scope.split(" ").every((x) => ["read", "write"].includes(x)))
        throw new InvalidRequestError("Autorização inválida");
      const nonce = pending.put({ client: c.client_id, p, scope });
      res.set({
        "Content-Security-Policy":
          "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
        "Referrer-Policy": "no-referrer",
        "Cache-Control": "no-store",
      });
      res.send(`<!doctype html><meta charset=utf-8><title>Doze</title><h1>Conectar Doze</h1>
      <p>Destino: ${new URL(p.redirectUri).hostname}</p>
      <p>Permitir ${scope.includes("write") ? "leitura e alterações, inclusive executar agentes com possível custo" : "somente leitura"} por até 7 dias por renovação. Revogue no app excluindo o token.</p>
      <form method=post action="/consent"><input type=hidden name=nonce value="${nonce}">
      <label>Token exclusivo deste cliente <input required type=password name=token autocomplete=off></label>
      <button>Autorizar</button></form>`);
    },
    async challengeForAuthorizationCode(c, id) {
      const g = codes.get(id);
      if (!g || g.client !== c.client_id)
        throw new InvalidGrantError("Autorização inválida");
      return g.p.codeChallenge;
    },
    async exchangeAuthorizationCode(c, id, _, redirect, r) {
      const g = codes.get(id, true);
      if (
        !g ||
        g.client !== c.client_id ||
        redirect !== g.p.redirectUri ||
        (r && r.href !== resource.href)
      )
        throw new InvalidGrantError("Autorização inválida");
      return issue(g);
    },
    async exchangeRefreshToken(c, id, scopes, r) {
      const g = refresh.get(id, true);
      if (
        !g ||
        g.client !== c.client_id ||
        (scopes?.length && scopes.join(" ") !== g.scope) ||
        (r && r.href !== resource.href)
      )
        throw new InvalidGrantError("Autorização inválida");
      return issue(g);
    },
    async verifyAccessToken(token) {
      const g = lookup(token);
      if (!g) throw new InvalidTokenError("Autorização inválida");
      return {
        token,
        clientId: g.client,
        scopes: g.scope.split(" "),
        resource,
      };
    },
  };
  app.use(
    mcpAuthRouter({
      provider,
      issuerUrl,
      resourceServerUrl: resource,
      scopesSupported: ["read", "write"],
    }),
  );
  app.post(
    "/consent",
    express.urlencoded({ extended: false, limit: "4kb" }),
    async (req, res) => {
      const flow = pending.get(req.body?.nonce, true);
      const token = req.body?.token;
      if (
        !flow ||
        req.headers.origin !== issuerUrl.origin ||
        typeof token !== "string"
      )
        return res.sendStatus(403);
      try {
        await request(token);
      } catch {
        return res.status(401).send("Token inválido. Reinicie a conexão.");
      }
      const next = new URL(flow.p.redirectUri);
      next.searchParams.set("code", codes.put({ ...flow, token }));
      if (flow.p.state) next.searchParams.set("state", flow.p.state);
      res.set("Referrer-Policy", "no-referrer").redirect(303, next.href);
    },
  );
  return { lookup, metadata: getOAuthProtectedResourceMetadataUrl(resource) };
}
