import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 960 },
      locale: "pt-BR",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(7000);
    await page.goto(process.env.DOZE_URL || "http://127.0.0.1:3000");
    await page.getByText("Explorar demonstração").click();
    await page.getByText("Corrida leve no parque").first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(450);
    await page.screenshot({
      path: "/tmp/doze-" + width + ".png",
      fullPage: true,
    });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page
      .getByRole("button", { name: "Novo compromisso" })
      .first()
      .click();
    await page.locator("input[name=title]").fill("Verificar integração");
    await page.getByText("Salvar compromisso").click();
    await page.getByText("Verificar integração").first().waitFor();
    const session = page.context().request;
    const state = await (
      await session.get(new URL("/api/state", page.url()).href)
    ).json();
    const id = state.tasks.find((t) => t.title === "Verificar integração").id;
    const { token } = await (
      await session.post(new URL("/api/tokens", page.url()).href, {
        data: { name: "Browser", scope: "write" },
      })
    ).json();
    const reply = await fetch(
      process.env.MCP_URL || "http://127.0.0.1:3100/mcp",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: {
            name: "complete_commitment",
            arguments: { id, done: true },
          },
        }),
      },
    );
    assert.equal(reply.status, 200);
    await page.reload();
    await page
      .getByRole("button", { name: "Reabrir Verificar integração" })
      .waitFor();
    if (width > 600)
      for (const label of [
        "Semana",
        "Objetivos",
        "Ciclo",
        "Revisão",
        "Agentes",
        "Configurações",
      ]) {
        await page
          .getByRole("button", { name: label, exact: true })
          .first()
          .click();
        await page.waitForTimeout(150);
      }
    assert.deepEqual(errors, []);
    await page.close();
    console.log("Layout OK", width);
  }
} finally {
  await browser.close();
}
