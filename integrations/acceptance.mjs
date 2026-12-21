// Run against the disposable API and PostgreSQL instance in tests/acceptance.sh.
import assert from "node:assert/strict";
import { once } from "node:events";
import { createHash, randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { app } from "./main.ts";
const api = process.env.DOZE_URL;
assert.equal(new URL(api).hostname, "127.0.0.1");
assert.equal(new URL(process.env.DATABASE_URL).hostname, "127.0.0.1");
const post = (url, body, cookie = "") =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify(body),
  });
const demo = await post(api + "/api/demo", {});
const cookie = demo.headers.get("set-cookie").split(";")[0];
const { token } = await (
  await post(api + "/api/tokens", { name: "SDK", scope: "write" }, cookie)
).json();
const local = new Client({ name: "test-plugin", version: "1" });
await local.connect(
  new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL("main.ts", import.meta.url)), "stdio"],
    env: { DOZE_URL: api, DOZE_TOKEN: token },
  }),
);
try {
  const result = await local.callTool({ name: "get_week", arguments: {} });
  assert.ok(!result.isError);
  assert.match(result.content[0].text, /Corrida leve no parque/);
} finally {
  await local.close();
}
const redirect_uri = "https://example.org/callback";
process.env.DOZE_REDIRECT_URIS = redirect_uri;
process.env.DOZE_ISSUER = "http://localhost:3100";
process.env.DOZE_OAUTH_KEY = randomBytes(32).toString("hex");
async function listen() {
  const server = app().listen(0, "127.0.0.1");
  await once(server, "listening");
  return { server, url: "http://127.0.0.1:" + server.address().port };
}
let service = await listen();
const close = () => {
  service.server.close();
  service.server.closeAllConnections();
};
try {
  const { client_id } = await (
    await post(service.url + "/register", {
      redirect_uris: [redirect_uri],
      token_endpoint_auth_method: "none",
    })
  ).json();
  assert.ok(client_id);
  const code_verifier = randomBytes(48).toString("base64url");
  const query = new URLSearchParams({
    client_id,
    redirect_uri,
    response_type: "code",
    scope: "read plan",
    code_challenge_method: "S256",
    code_challenge: createHash("sha256")
      .update(code_verifier)
      .digest("base64url"),
  });
  const html = await (await fetch(service.url + "/authorize?" + query)).text();
  const nonce = html.match(/name=nonce value="(\w+)"/)?.[1];
  assert.ok(nonce);
  const consent = await fetch(service.url + "/consent", {
    method: "POST",
    redirect: "manual",
    headers: { Origin: process.env.DOZE_ISSUER },
    body: new URLSearchParams({ nonce, token, allow: "plan" }),
  });
  const code = new URL(consent.headers.get("location")).searchParams.get(
    "code",
  );
  close();
  service = await listen();
  const exchange = await fetch(service.url + "/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id,
      code,
      code_verifier,
      redirect_uri,
      grant_type: "authorization_code",
    }),
  });
  assert.equal(exchange.status, 200);
  const { access_token } = await exchange.json();
  const client = new Client({ name: "test-oauth", version: "1" });
  const headers = { Authorization: "Bearer " + access_token };
  await client.connect(
    new StreamableHTTPClientTransport(new URL(service.url + "/mcp"), {
      requestInit: { headers },
    }),
  );
  try {
    const tools = (await client.listTools()).tools.map((tool) => tool.name);
    assert.ok(
      tools.includes("complete_commitment") && !tools.includes("run_agent"),
    );
    const state = async () =>
      await (await fetch(api + "/api/state", { headers: { cookie } })).json();
    const before = await state();
    const task = before.tasks.find((t) => !t.done);
    const result = await client.callTool({
      name: "complete_commitment",
      arguments: { id: task.id, done: true },
    });
    assert.ok(!result.isError);
    assert.ok((await state()).tasks.find((t) => t.id === task.id).done);
    await post(
      api + "/api/actions",
      { action: "revokeToken", id: before.tokens[0].id },
      cookie,
    );
    const denied = await fetch(service.url + "/mcp", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: "{}",
    });
    assert.equal(denied.status, 401);
  } finally {
    await client.close();
  }
} finally {
  close();
}
console.log(
  "OK • plugin stdio e OAuth HTTP com PostgreSQL, reinício, escrita e revogação",
);
