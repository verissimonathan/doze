import { PGlite } from "@electric-sql/pglite";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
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
  process.env.DOZE_OAUTH_KEY = "ab".repeat(32);
  const db = new PGlite();
  t.after(() => db.close());
  const service = app(db).listen(0, "127.0.0.1");
  await once(service, "listening");
  t.after(() => {
    service.close();
  });
  let base = "http://localhost:" + (service.address() as AddressInfo).port;
  const metadata = await (
    await fetch(base + "/.well-known/oauth-authorization-server")
  ).json();
  assert.equal(metadata.authorization_response_iss_parameter_supported, true);
  const discovery = await (
    await fetch(base + "/.well-known/oauth-protected-resource/mcp")
  ).json();
  assert.deepEqual(discovery.authorization_servers, [metadata.issuer]);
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
  const invalid = await fetch(
    base +
      "/authorize?" +
      new URLSearchParams({
        client_id,
        redirect_uri,
        response_type: "code",
        code_challenge,
        code_challenge_method: "S256",
        scope: "unknown",
      }),
    { redirect: "manual" },
  );
  const failure = new URL(invalid.headers.get("location")!);
  assert.ok(failure.searchParams.get("error"));
  assert.equal(failure.searchParams.get("iss"), metadata.issuer);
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
          scope: "read draft execute",
        }),
    )
  ).text();
  const nonce = html.match(/name=nonce value="(\w+)"/)?.[1];
  assert.ok(nonce, html);
  const consent = await fetch(base + "/consent", {
    method: "POST",
    redirect: "manual",
    headers: { Origin: process.env.DOZE_ISSUER },
    body: new URLSearchParams({ nonce, token: "personal", allow: "draft" }),
  });
  assert.equal(
    new URL(consent.headers.get("location")!).searchParams.get("iss"),
    metadata.issuer,
  );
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
  assert.equal(result.scope, "read draft");
  assert.ok(result.access_token, JSON.stringify(result));
  assert.equal((await exchange(code_verifier)).status, 400);
  const second = app(db).listen(0, "127.0.0.1");
  await once(second, "listening");
  t.after(() => {
    second.close();
  });
  base = "http://localhost:" + (second.address() as AddressInfo).port;
  const client = new Client({ name: "test", version: "1" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(base + "/mcp"), {
      requestInit: {
        headers: { Authorization: "Bearer " + result.access_token },
      },
    }),
  );
  assert.equal((await client.listResources()).resources.length, 2);
  assert.equal((await client.listPrompts()).prompts.length, 3);
  assert.equal(
    (await client.readResource({ uri: "doze://plan/week" })).contents.length,
    1,
  );
  assert.ok(
    !(await client.callTool({ name: "get_week", arguments: {} })).isError,
  );
  assert.ok(
    (await client.callTool({ name: "run_agent", arguments: { id: "1" } }))
      .isError,
  );
  await client.close();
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
  assert.match(response, /create_draft/);
  assert.doesNotMatch(response, /pause_agent|run_agent/);
  assert.doesNotMatch(response, /complete_commitment|personal/);
  assert.equal((await call("personal", "get_week", {})).timezone, "UTC");
  await assert.rejects(call("personal", "get_week", { userId: 1 }));
  revoked = true;
  assert.equal((await list()).status, 401);
  revoked = false;
  const refresh = () =>
    fetch(base + "/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id,
        grant_type: "refresh_token",
        refresh_token: result.refresh_token,
      }),
    });
  const rotated = await (await refresh()).json();
  assert.ok(rotated.refresh_token);
  assert.equal((await refresh()).status, 400);
  assert.equal(
    (
      await fetch(base + "/revoke", {
        method: "POST",
        body: new URLSearchParams({ client_id, token: rotated.refresh_token }),
      })
    ).status,
    200,
  );

  assert.equal((await list()).status, 401);
});
