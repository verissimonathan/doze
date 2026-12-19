const json = (schema: object) => ({ "application/json": { schema } });
const paths: Record<string, object> = {};
const string = { type: "string" },
  number = { type: "number" },
  boolean = { type: "boolean" };
const fields: Record<string, object> = {
  revision: number,
  rate: number,
  rating: number,
  maxTokens: number,
  budget: number,
  tools: { type: "array", items: string },
  target: number,
  current: number,
  week: number,
  day: number,
  interval: number,
  days: { type: "array", items: number },
  duration: number,
  done: boolean,
  requireEvidence: boolean,
  repeat: boolean,
  reminder: number,
  accept: boolean,
  paused: boolean,
  capacity: number,
  items: { type: "array", items: { type: "object" } },
};
const actions = [
  "createCycle name start vision?",
  "selectCycle id",
  "createGoal title target area? current? unit? strategy?",
  "progress id current",
  "strategy id strategy",
  "annual year vision",
  "cycleSettings vision capacity",
  "meeting week partner obstacle? next?",
  "retrospective wins? lessons? changes?",
  "createTask title date goalId? time? reminder? repeat? duration? requireEvidence? days? interval? until?",
  "updateTask id title date goalId? time? reminder? duration? requireEvidence?",
  "deleteTask id",
  "stopSeries id",
  "complete id done evidence?",
  "review week text?",
  "proposeWeek week items",
  "resolveWeek id accept",
  "confirmWeek week",
  "createDraft agentId text",
  "runAgent id taskId?",
  "pauseAgent id paused",
  "createAgent name kind provider model? tools? memory? rate? budget? maxTokens? instructions? day? time? goalId? apiKey?",
  "updateAgent id name kind provider instructions? model? tools? memory? rate? budget? maxTokens? goalId? apiKey? time? day?",
  "editRun id text revision?",
  "cancelRun id",
  "retryRun id",
  "handoff id agentId revision?",
  "rateRun id rating revision?",
  "publish id revision? account instagramId image taskId? at?",
  "decide id decision revision?",
  "settings name timezone",
  "readNotifications",
  "revokeToken id",
].map((line) => {
  const [action, ...keys] = line.split(" ");
  return {
    type: "object",
    required: ["action", ...keys.filter((k) => !k.endsWith("?"))],
    properties: {
      action: { const: action },
      ...Object.fromEntries(
        keys.map((k) => {
          const name = k.replace("?", "");
          return [name, fields[name] ?? string];
        }),
      ),
    },
  };
});
for (const line of [
  "GET state",
  "GET export",
  "GET health",
  "POST actions",
  "POST login email password",
  "POST register email password name timezone?",
  "POST demo",
  "POST logout",
  "POST tokens name scope",
  "POST import",
  "POST access email kind",
  "POST redeem kind token password?",
  "GET connections",
  "POST connections toolkit",
  "POST automate",
  "GET sandbox",
  "POST sandbox run source language",
  "GET artifact",
]) {
  const [method, path, ...keys] = line.split(" ");
  const operation = {
    parameters:
      path === "artifact"
        ? [{ name: "id", in: "query", required: true, schema: string }]
        : undefined,
    operationId: path + method,
    security: [
      "login",
      "register",
      "demo",
      "access",
      "redeem",
      "health",
    ].includes(path)
      ? []
      : undefined,
    requestBody:
      method === "POST"
        ? {
            required: true,
            content: json(
              path === "actions"
                ? { oneOf: actions }
                : {
                    type: "object",
                    properties: Object.fromEntries(
                      keys.map((k) => [k.replace("?", ""), string]),
                    ),
                    required: keys.filter((k) => !k.endsWith("?")),
                  },
            ),
          }
        : undefined,
    responses: {
      "200": {
        description: "Sucesso",
        content:
          path === "artifact"
            ? { "text/plain": { schema: string } }
            : json({ type: "object" }),
      },
      default: {
        description: "Falha",
        content: json({ type: "object", properties: { error: string } }),
      },
    },
  };
  paths["/" + path] = {
    ...paths["/" + path],
    [method.toLowerCase()]: operation,
  };
}
export const spec = {
  openapi: "3.1.0",
  info: { title: "Doze", version: "1.0.0" },
  servers: [{ url: "/api/v1" }],
  components: {
    securitySchemes: {
      bearer: { type: "http", scheme: "bearer" },
      session: { type: "apiKey", in: "cookie", name: "doze" },
    },
  },
  security: [{ bearer: [] }, { session: [] }],
  paths,
};
