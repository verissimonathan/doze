import { app } from "../main.ts";
if (!process.env.DOZE_URL || !process.env.DOZE_ISSUER?.startsWith("https://"))
  throw Error("Configure DOZE_URL e DOZE_ISSUER para o MCP remoto");
export default app();
