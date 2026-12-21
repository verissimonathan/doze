import assert from "node:assert/strict";
import { randomBytes, createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright-core";

const base = "http://127.0.0.1:" + process.env.WEB_PORT + "/api/v1/";
const issuer = "http://localhost:" + process.env.MCP_PORT;
const redirect_uri = "https://example.org/callback";
let cookie = "";
async function post(url, fields) {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      cookie: url.startsWith(base) ? cookie : "",
    },
    body: JSON.stringify(fields),
  });
  assert.equal(res.status, url.endsWith("/register") ? 201 : 200);
  if (res.headers.has("set-cookie"))
    cookie = res.headers.get("set-cookie").split(";")[0];
  return res.json();
}
const demo = await post(base + "demo", {});
assert.equal(demo.inline, false);
const { token } = await post(base + "tokens", {
  scope: "write",
  name: "Cliente de ensaio",
});
const metadata = await (
  await fetch(issuer + "/.well-known/oauth-protected-resource/mcp")
).json();
assert.equal(metadata.resource, issuer + "/mcp");
const { client_id } = await post(issuer + "/register", {
  redirect_uris: [redirect_uri],
  token_endpoint_auth_method: "none",
});
const code_verifier = randomBytes(48).toString("base64url");
const state = randomBytes(18).toString("hex");
const query = new URLSearchParams({
  state,
  client_id,
  redirect_uri,
  response_type: "code",
  scope: "read execute",
  code_challenge_method: "S256",
  code_challenge: createHash("sha256")
    .update(code_verifier)
    .digest("base64url"),
});
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
let code;
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(8000);
  await page.route(redirect_uri + "**", (route) =>
    route.fulfill({ body: "callback local" }),
  );
  await page.goto(issuer + "/authorize?" + query);
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.getByRole("button", { name: "Cancelar" }).click();
  await page.waitForURL(redirect_uri + "**");
  const denied = new URL(page.url()).searchParams;
  assert.equal(denied.get("state"), state);
  assert.equal(denied.get("iss"), metadata.authorization_servers[0]);
  assert.equal(denied.get("error"), "access_denied");
  assert.equal(denied.has("code"), false);
  await page.goto(issuer + "/authorize?" + query);
  await page.locator("[name=allow][value=execute]").check();
  await page.locator("[name=token]").fill(token);
  const response = page.waitForResponse((r) => r.url() === issuer + "/consent");
  await page.getByRole("button", { name: "Autorizar", exact: true }).click();
  const consent = await response;
  assert.equal(
    consent.status(),
    303,
    "Consentimento do Chromium com origem " +
      consent.request().headers().origin,
  );
  await page.waitForURL(redirect_uri + "**");
  const params = new URL(page.url()).searchParams;
  assert.equal(params.get("state"), state);
  code = params.get("code");
  assert.ok(code);
} finally {
  await browser.close();
}
const exchange = await fetch(issuer + "/token", {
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
const { access_token, scope } = await exchange.json();
assert.equal(scope, "read execute");
const agent = demo.agents[0];
async function tool(name, args) {
  const response = await fetch(issuer + "/mcp", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + access_token,
      Accept: "application/json, text/event-stream",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      method: "tools/call",
      id: 1,
      params: { name, arguments: args },
    }),
  });
  assert.equal(response.status, 200);
  const { result } = await response.json();
  assert.ok(result && !result.isError);
  return JSON.parse(result.content[0].text);
}
const { runs } = await tool("run_agent", { id: agent.id });
assert.ok(runs[0].id);
const id = runs[0].id;
async function until(status) {
  for (let i = 0; i < 30; i++) {
    const run = await tool("get_run", { id });
    if (run.status === status) return run;
    await sleep(500);
  }
  assert.fail("Estado esperado " + status);
}
const draft = await until("waiting");
assert.ok(draft.text);
await post(base + "actions", { action: "decide", id, decision: "approve" });
assert.equal((await until("approved")).text, draft.text);
// No web session is polling the app. The external worker must schedule
// and checkpoint this agent independently, once for the local calendar day.
const day = new Date(
  new Date().toLocaleDateString("sv-SE", { timeZone: demo.user.timezone }),
).getUTCDay();
const scheduled = await post(base + "actions", {
  action: "createAgent",
  name: "Agenda",
  kind: "planner",
  provider: "local",
  day,
  time: "00:00",
});
const scheduledId = scheduled.agents.at(-1).id;
async function scheduledRuns() {
  const history = await tool("list_agents", {});
  return history.runs.filter((r) => r.agentId === scheduledId);
}
for (let i = 0; i < 30; i++) {
  await sleep(500);
  if ((await scheduledRuns())[0]?.status === "waiting") break;
}
// Check more than one worker interval to catch duplicate dispatch.
await sleep(1800);
const occurrences = await scheduledRuns();
assert.equal(occurrences.length, 1);
assert.equal(occurrences[0].status, "waiting");
console.log(
  "OK • topologia cloud, consentimento no Chromium, execução pelo MCP e revisão com o worker externo",
);
