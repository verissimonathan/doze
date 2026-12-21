import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      locale: "pt-BR",
      colorScheme: width < 500 ? "dark" : "light",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(12000);
    const click = async (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const fits = async () => {
      await page.waitForTimeout(350);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        (await page.title()) + " " + width,
      );
    };
    await page.goto(process.env.DOZE_URL || "http://127.0.0.1:3000");
    await click("Explorar demonstração");
    await click("Agentes");
    await page.getByText("Editor de conteúdo", { exact: true }).click();
    await fits();
    const form = page.locator(".studio form").first();
    await form.locator("input[name=name]").fill("Meu editor");
    await form.locator("textarea[name=memory]").fill("Usar frases breves.");
    await form.locator("button").last().click();
    const agent = page
      .locator("article")
      .filter({ has: page.getByRole("heading", { name: "Meu editor" }) });
    await agent.getByText("Executar", { exact: true }).click();
    await page
      .getByText("Aguardando revisão", { exact: false })
      .first()
      .waitFor();
    await click("Aprovar");
    await page
      .getByText("Avaliar resultado", { exact: false })
      .first()
      .waitFor();
    await fits();
    await page.screenshot({
      path: "/tmp/doze-studio-" + width + ".png",
      fullPage: true,
    });
    await click("Semana");
    await page
      .locator("summary")
      .filter({ hasText: "Blocos de tempo" })
      .click();
    await fits();
    const block = page.locator(".dz-panel[open] form").first();
    await block.locator("input[name=title]").fill("Bloco de escrita");
    await block.locator("input[name=requireEvidence]").check();
    await click("Reservar tempo");
    await page.getByText("Bloco de escrita", { exact: true }).first().waitFor();
    if (width < 500) await click("Mais");
    await click("Configurações");
    await page
      .locator("summary")
      .filter({ hasText: "Conexões e automações" })
      .click();
    await page.getByText("Salvar horários", { exact: true }).waitFor();
    await fits();
    assert.deepEqual(errors, []);
    await page.close();
    console.log(
      "OK • modelo, revisão humana, bloco de tempo e conexões",
      width,
    );
  }
} finally {
  await browser.close();
}
