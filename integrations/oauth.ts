import { consentPage } from "./consent.ts";
import express from "express";
import { storage, type Database } from "./store.ts";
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
  createOAuthMetadata,
  mcpAuthRouter,
  getOAuthProtectedResourceMetadataUrl,
} from "@modelcontextprotocol/sdk/server/auth/router.js";
import { request } from "./tools.ts";

export function oauth(app: express.Express, url: string, db?: Database) {
  const cache = storage(url, db);
  const issuerUrl = new URL(url);
  if (issuerUrl.protocol !== "https:" && issuerUrl.hostname !== "localhost")
    throw Error("Use HTTPS");
  const resource = new URL("/mcp", issuerUrl);
  const allowed = (process.env.DOZE_REDIRECT_URIS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (
    url !== issuerUrl.origin ||
    !allowed.length ||
    allowed.some((s) => new URL(s).protocol !== "https:" || new URL(s).hash)
  )
    throw Error("Confira DOZE_ISSUER e DOZE_REDIRECT_URIS");
  type Flow = { client: string; p: AuthorizationParams; scope: string };
  type Grant = Flow & { token: string; family: string };
  const clients = cache<Omit<OAuthClientInformationFull, "client_id">>(
    "clients",
    86400 * 30,
  );
  const pending = cache<Flow>("pending", 300),
    codes = cache<Grant>("codes", 60),
    access = cache<Grant>("access", 3600),
    refresh = cache<Grant>("refresh", 86400 * 7),
    families = cache<boolean>("families", 86400 * 7);
  async function issue(g: Grant) {
    return {
      token_type: "Bearer",
      access_token: "dz_o_" + (await access.put(g)),
      refresh_token: await refresh.put(g),
      expires_in: 3600,
      scope: g.scope,
    };
  }
  async function lookup(token: string) {
    const g = token.startsWith("dz_o_")
      ? await access.get(token.slice(5))
      : undefined;
    return g && (await families.get(g.family)) ? g : undefined;
  }
  const provider: OAuthServerProvider = {
    clientsStore: {
      async getClient(client_id) {
        const c = await clients.get(client_id);
        return c ? { ...c, client_id } : undefined;
      },
      async registerClient(c) {
        if (!c.redirect_uris.every((uri) => allowed.includes(uri)))
          throw new InvalidRequestError("Autorização inválida");
        return { ...c, client_id: await clients.put(c) };
      },
    },
    async authorize(c, p, res) {
      if (
        !allowed.includes(p.redirectUri) ||
        (p.resource && p.resource.href !== resource.href)
      )
        throw new InvalidRequestError("Autorização inválida");
      const scope = p.scopes?.length
        ? [...new Set(["read", ...p.scopes])].join(" ")
        : "read";
      if (
        !scope
          .split(" ")
          .every((x) => ["read", "plan", "draft", "execute"].includes(x))
      )
        throw new InvalidRequestError("Autorização inválida");
      const nonce = await pending.put({ client: c.client_id, p, scope });
      res.set({
        "Content-Security-Policy": `default-src 'none'; style-src 'nonce-${nonce}'; frame-ancestors 'none'; base-uri 'none'`,
        // Chromium sends Origin: null on POST with no-referrer. Keep the
        // origin on same-site form submission, without exposing query data.
        "Referrer-Policy": "strict-origin",
        "Cache-Control": "no-store",
      });
      res.send(consentPage(p.redirectUri, nonce, scope.split(" ")));
    },
    async challengeForAuthorizationCode(c, id) {
      const g = await codes.get(id);
      if (!g || g.client !== c.client_id)
        throw new InvalidGrantError("Autorização inválida");
      return g.p.codeChallenge;
    },
    async exchangeAuthorizationCode(c, id, _, redirect, r) {
      const g = await codes.get(id, true);
      if (
        !g ||
        g.client !== c.client_id ||
        !(await families.get(g.family)) ||
        redirect !== g.p.redirectUri ||
        (r && r.href !== resource.href)
      )
        throw new InvalidGrantError("Autorização inválida");
      return issue(g);
    },
    async exchangeRefreshToken(c, id, scopes, r) {
      const g = await refresh.get(id, true);
      if (
        !g ||
        g.client !== c.client_id ||
        !(await families.get(g.family)) ||
        (scopes?.length && scopes.join(" ") !== g.scope) ||
        (r && r.href !== resource.href)
      )
        throw new InvalidGrantError("Autorização inválida");
      return issue(g);
    },
    async revokeToken(c, { token }) {
      const g = token.startsWith("dz_o_")
        ? await lookup(token)
        : await refresh.get(token);
      if (g?.client === c.client_id) await families.get(g.family, true);
    },
    async verifyAccessToken(token) {
      const g = await lookup(token);
      if (!g) throw new InvalidTokenError("Autorização inválida");
      return {
        token,
        clientId: g.client,
        scopes: g.scope.split(" "),
        resource,
      };
    },
  };
  const options = {
    provider,
    issuerUrl,
    resourceServerUrl: resource,
    scopesSupported: ["read", "plan", "draft", "execute"],
  };
  // RFC 9207 requires an exact match with the SDK's issuer, including "/".
  const metadata = createOAuthMetadata(options);
  app.get("/.well-known/oauth-authorization-server", (_req, res) => {
    res
      .set("Access-Control-Allow-Origin", "*")
      .json({
        ...metadata,
        authorization_response_iss_parameter_supported: true,
      });
  });
  // The SDK also redirects validation errors from /authorize.
  app.use(["/authorize", "/consent"], (_req, res, next) => {
    const location = res.location.bind(res);
    res.location = (url: string) => {
      const target = new URL(url);
      target.searchParams.set("iss", metadata.issuer);
      return location(target.href);
    };
    next();
  });
  app.use(mcpAuthRouter(options));
  app.post(
    "/consent",
    express.urlencoded({ extended: false, limit: "4kb" }),
    async (req, res) => {
      if (req.headers.origin !== issuerUrl.origin) return res.sendStatus(403);
      const flow = await pending.get(req.body?.nonce, true);
      if (!flow) return res.sendStatus(403);
      const next = new URL(flow.p.redirectUri);
      if (flow.p.state) next.searchParams.set("state", flow.p.state);
      res.set({
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      });
      if (req.body.decision === "deny") {
        next.searchParams.set("error", "access_denied");
        return res.redirect(303, next.href);
      }
      const token = req.body?.token;
      if (typeof token !== "string") return res.sendStatus(403);
      try {
        await request(token);
      } catch {
        return res.status(401).send("Token inválido. Reinicie a conexão.");
      }
      const selected = [req.body.allow].flat();
      flow.scope = flow.scope
        .split(" ")
        .filter((k) => k === "read" || selected.includes(k))
        .join(" ");
      next.searchParams.set(
        "code",
        await codes.put({ ...flow, token, family: await families.put(true) }),
      );
      res.redirect(303, next.href);
    },
  );
  return { lookup, metadata: getOAuthProtectedResourceMetadataUrl(resource) };
}
