import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, normalize, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "file:///C:/Users/User/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const server = createServer(async (request, response) => {
  try {
    const file = normalize(join(root, decodeURIComponent(request.url.split("?")[0]).replace(/^\/+/, "") || "index.html"));
    if (relative(root, file).startsWith("..")) throw new Error("Outside project");
    const bytes = await readFile(file);
    response.writeHead(200, { "Content-Type": file.endsWith(".js") ? "text/javascript" : file.endsWith(".css") ? "text/css" : file.endsWith(".json") ? "application/json" : "text/html" });
    response.end(bytes);
  } catch { response.writeHead(404); response.end(); }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/?view=glossary&lang=ru`);
  await page.locator("#glossary-table-body tr").first().waitFor();
  assert.equal(await page.locator("#glossary-language").inputValue(), "ru");
  assert.equal(await page.locator("#glossary-sort").inputValue(), "source");
  assert.equal(await page.locator("#glossary-search").inputValue(), "");
  assert.equal(await page.locator("#glossary-table-body tr").count() > 100, true);
  if (process.env.CHECKFORM_REDESIGN_SHOTS) await page.screenshot({ path: `${process.env.CHECKFORM_REDESIGN_SHOTS}-glossary.png` });
  await page.locator("#glossary-table-body [data-propose-mode=replace]").first().click();
  assert.equal(await page.locator(".glossary-collab").getAttribute("aria-hidden"), "false");
  assert.equal(await page.locator("#glossary-proposal-form").isVisible(), true);
  assert.equal(await page.locator("#glossary-drawer-backdrop").isVisible(), false);
  await page.locator("#glossary-drawer-close").click();
  assert.equal(await page.locator("#glossary-proposal-form").isVisible(), false);
  assert.equal(await page.locator(".glossary-collab").isVisible(), true);
  await page.locator("#gmt-tab").click();
  assert.equal(await page.locator("#qa-view").isVisible(), false);
  assert.equal(await page.locator("#gmt-table-body tr").count() > 0, true);
  await page.locator("#gmt-table-body button[data-gmt-settings]").first().click();
  assert.equal(await page.locator(".gmt-settings-form").isVisible(), true);
  await page.locator(".gmt-settings-form button[data-gmt-cancel]").click();
  if (process.env.CHECKFORM_REDESIGN_SHOTS) await page.screenshot({ path: `${process.env.CHECKFORM_REDESIGN_SHOTS}-gmt.png` });
  await page.locator("#language-rules-tab").click();
  assert.equal(await page.locator("#qa-view").isVisible(), false);
  assert.equal(await page.locator("#language-rules-body tr").count() > 0, true);
  if (process.env.CHECKFORM_REDESIGN_SHOTS) await page.screenshot({ path: `${process.env.CHECKFORM_REDESIGN_SHOTS}-rules.png` });
  await page.locator("#check-tab").click();
  assert.equal(await page.locator("#qa-view").evaluate((el) => el.classList.contains("findings-docked")), true);
  if (process.env.CHECKFORM_REDESIGN_SHOTS) await page.screenshot({ path: `${process.env.CHECKFORM_REDESIGN_SHOTS}-check.png` });
  assert.deepEqual(errors, []);
  console.log("Redesign browser test passed");
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
