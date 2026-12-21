import type { Database } from "./store.ts";
import { createMcpExpressApp } from "@modelcontextprotocol/sdk/server/express.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { call, tools, server, request } from "./tools.ts";
import { oauth } from "./oauth.ts";
import { z } from "zod";

export function app(db?: Database) {
  const app = createMcpExpressApp({
    allowedHosts: (
      process.env.DOZE_ALLOWED_HOSTS || "localhost,127.0.0.1"
    ).split(","),
  });
  const auth = process.env.DOZE_ISSUER
    ? oauth(app, process.env.DOZE_ISSUER, db)
    : undefined;
  app.post("/mcp", async (req, res) => {
    if (req.headers.origin && req.headers.origin !== process.env.DOZE_ISSUER)
      return res.sendStatus(403);
    const bearer =
      req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1] || "";
    const grant = await auth?.lookup(bearer);
    const token = grant?.token ?? bearer;
    try {
      if (!token || (auth && !grant) || (!grant && bearer.startsWith("dz_o_")))
        throw Error();
      await request(token);
    } catch {
      res.set(
        "WWW-Authenticate",
        auth ? 'Bearer resource_metadata="' + auth.metadata + '"' : "Bearer",
      );
      return res.sendStatus(401);
    }
    const mcp = server(token, grant?.scope.split(" "));
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    res.on("close", () => void mcp.close());
    await mcp.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });
  app.all("/mcp", (_, res) => res.set("Allow", "POST").sendStatus(405));
  return app;
}

if (import.meta.main) {
  const [cmd = "list", args = "{}"] = process.argv.slice(2);
  const token = process.env.DOZE_TOKEN || "";
  try {
    if (cmd === "http")
      app().listen(
        Number(process.env.PORT || 3100),
        process.env.HOST || "127.0.0.1",
      );
    else if (cmd === "list")
      for (const [name, t] of tools)
        console.log(
          name,
          t.description,
          JSON.stringify(z.toJSONSchema(z.strictObject(t.input))),
        );
    else if (cmd === "stdio" && token)
      await server(token).connect(new StdioServerTransport());
    else
      console.log(
        JSON.stringify(await call(token, cmd, JSON.parse(args)), null, 2),
      );
  } catch (e) {
    console.error(String(e));
    process.exitCode = 1;
  }
}
