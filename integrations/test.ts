import { once } from "node:events";
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { app } from "./main.ts";
import { call } from "./tools.ts";

test("consentimento, PKCE, escopo e revogação", async (t) => {
  let revoked = false;
  const api = createServer((req, res) => {
    if (revoked || req.headers.authorization !== "Bearer personal")
      res.writeHead(401);
    res.end(
      JSON.stringify({
        cycle: { start: "2027-01-01" },
        user: { timezone: "UTC" },
        tasks: [],
        reviews: [],
        week: 1,
      }),
    );
  }).listen(0, "127.0.0.1");
  await once(api, "listening");
  t.after(() => {
    api.close();
  });
  process.env.DOZE_URL =
    "http://localhost:" + (api.address() as AddressInfo).port;
  const redirect_uri = "https://example.org/callback";
  process.env.DOZE_REDIRECT_URIS = redirect_uri;
  process.env.DOZE_ISSUER = "http://localhost:3100";
  const service = app().listen(0, "127.0.0.1");
  await once(service, "listening");
  t.after(() => {
    service.close();
  });
  const base = "http://localhost:" + (service.address() as AddressInfo).port;
  const reg = await fetch(base + "/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      redirect_uris: [redirect_uri],
      token_endpoint_auth_method: "none",
    }),
  });
  const { client_id } = await reg.json();
  assert.ok(client_id);
  const code_verifier = "a".repeat(64);
  const code_challenge = createHash("sha256")
    .update(code_verifier)
    .digest("base64url");
  const html = await (
    await fetch(
      base +
        "/authorize?" +
        new URLSearchParams({
          client_id,
          redirect_uri,
          code_challenge,
          code_challenge_method: "S256",
          response_type: "code",
          scope: "read",
        }),
    )
  ).text();
  const nonce = html.match(/name=nonce value="(\w+)"/)?.[1];
  assert.ok(nonce, html);
  const consent = await fetch(base + "/consent", {
    method: "POST",
    redirect: "manual",
    headers: { Origin: process.env.DOZE_ISSUER },
    body: new URLSearchParams({ nonce, token: "personal" }),
  });
  const code = new URL(consent.headers.get("location")!).searchParams.get(
    "code",
  )!;
  function exchange(verifier: string) {
    return fetch(base + "/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id,
        code,
        redirect_uri,
        code_verifier: verifier,
        grant_type: "authorization_code",
      }),
    });
  }
  assert.equal((await exchange("b".repeat(64))).status, 400);
  const result = await (await exchange(code_verifier)).json();
  assert.ok(result.access_token, JSON.stringify(result));
  assert.equal((await exchange(code_verifier)).status, 400);
  function list() {
    return fetch(base + "/mcp", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + result.access_token,
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
  }
  const response = await (await list()).text();
  assert.match(response, /get_week/);
  assert.doesNotMatch(response, /complete_commitment|personal/);
  assert.equal((await call("personal", "get_week", {})).timezone, "UTC");
  await assert.rejects(call("personal", "get_week", { userId: 1 }));
  revoked = true;
  assert.equal((await list()).status, 401);
});
