import { chromium } from "playwright";
import { resolve } from "node:path";
import { createServer } from "node:http";
import assert from "node:assert/strict";
const dir = resolve("dist");
const ctx = await chromium.launchPersistentContext("", {
  channel: "chromium",
  headless: true,
  args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
  viewport: { width: 1366, height: 860 },
});
const server = createServer((req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.end(
    req.url === "/frame"
      ? '<p style="font-family:Arial">iframe</p>'
      : `<style>body{font:16px Arial}.logo{font-family:"Font Awesome 6 Free"}code{font-family:monospace}</style><p id="sample">Hello</p><i class="logo">icon</i><code>test</code><div id="shadow"></div><iframe src="/frame"></iframe><script>document.querySelector('#shadow').attachShadow({mode:'open'}).innerHTML='<p>Shadow</p>'</script>`,
  );
});
try {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const worker =
    ctx.serviceWorkers()[0] ||
    (await ctx.waitForEvent("serviceworker", { timeout: 8000 }));
  const base = worker.url().split("/").slice(0, 3).join("/");
  const page = await ctx.newPage(),
    ui = await ctx.newPage();
  const errors = [];
  ctx.on("weberror", (e) => errors.push(e.error()));
  ui.on("pageerror", console.error);
  ui.setDefaultTimeout(4000);
  page.setDefaultTimeout(4000);
  await page.goto("http://127.0.0.1:" + server.address().port);
  await ui.goto(base + "/options.html");
  await ui.locator("h1").waitFor();
  await ui.evaluate(() => document.fonts.ready);
  await ui.screenshot({ path: "docs/options.png" });
  const family = (l) => l.evaluate((e) => getComputedStyle(e).fontFamily);
  assert.match(await family(page.locator(".logo")), /Awesome/);
  assert.match(await family(page.locator("code")), /Consolas/);
  await ui.getByLabel("无衬线").fill("Verdana");
  const waitFont = (f, name) =>
    f.waitForFunction(
      (n) =>
        getComputedStyle(document.querySelector("p")).fontFamily.includes(n),
      name,
    );
  await waitFont(page, "Verdana");
  await waitFont(page.frames()[1], "Verdana");
  assert.match(await family(page.locator("#shadow p")), /Verdana/);
  await page.evaluate(
    () =>
      (document.body.appendChild(document.createElement("p")).textContent =
        "SPA"),
  );
  await page.waitForFunction(() =>
    getComputedStyle(
      document.querySelector("body>p:last-child"),
    ).fontFamily.includes("Verdana"),
  );
  await ui.getByText("界面外观").click();
  await ui.getByText("深色").click();
  await ui.getByText("English").click();
  await ui.getByText("Rendering").click();
  await ui.waitForTimeout(500);
  await ui.screenshot({ path: "docs/dark.png" });

  const track = ui.locator(".track").first();
  const bounds = await track.boundingBox();
  assert.equal(bounds.height, 48);
  assert.equal((await track.locator(".handle").boundingBox()).height, 44);
  assert.equal((await track.locator(".filled").boundingBox()).height, 16);
  assert.equal(await ui.locator(".track").nth(1).locator(".tick").count(), 2);
  await ui.mouse.move(bounds.x + bounds.width / 2, bounds.y + 24);
  await ui.mouse.down();
  await ui.mouse.move(bounds.x + bounds.width * 0.7, bounds.y + 24);
  await ui.waitForTimeout(300);
  assert.equal((await track.locator(".handle").boundingBox()).width, 2);
  assert.equal(
    await track
      .locator(".indicator")
      .evaluate((e) => getComputedStyle(e).opacity),
    "1",
  );
  assert.equal(await track.locator("input").inputValue(), "120");
  const row = await ui.locator(".slide").first().boundingBox();
  await ui.screenshot({
    path: "docs/slider.png",
    clip: {
      x: row.x - 10,
      y: row.y - 20,
      width: row.width + 20,
      height: row.height + 30,
    },
  });
  await ui.mouse.up();
  await track.locator("input").press("End");
  assert.equal((await track.locator(".remaining").boundingBox()).width, 0);
  await track.locator("input").press("Home");
  assert.equal((await track.locator(".filled").boundingBox()).width, 0);
  await track.locator("input").click();
  await ui.waitForTimeout(450);
  const pop = await ctx.newPage();
  await page.bringToFront();
  await pop.goto(base + "/popup.html");
  await pop.locator(".popup").waitFor();
  await pop.getByRole("switch", { name: "127.0.0.1" }).waitFor();
  await pop.waitForTimeout(400);
  await pop.locator(".popup").screenshot({ path: "docs/popup.png" });
  await pop.getByRole("switch", { name: "Enable globally" }).click();
  await waitFont(page, "Arial");
  await page.waitForFunction(
    () =>
      !getComputedStyle(document.querySelector("p")).fontFamily.includes(
        "Verdana",
      ),
  );
  await pop.getByRole("switch", { name: "Enable globally" }).click();
  await waitFont(page, "Verdana");
  const site = pop.getByRole("switch", { name: "127.0.0.1" });
  await site.click();
  await page.waitForFunction(
    () =>
      !getComputedStyle(document.querySelector("p")).fontFamily.includes(
        "Verdana",
      ),
  );
  await site.click();
  await waitFont(page, "Verdana");
  await pop.getByText("Inspect", { exact: true }).click();
  await page.locator("#sample").hover();
  await page.locator("#sample").click();
  await page.waitForFunction(
    () =>
      !getComputedStyle(document.querySelector("p")).fontFamily.includes(
        "Verdana",
      ),
  );
  await ui.bringToFront();
  await ui.getByRole("slider", { name: "Scale %" }).press("ArrowRight");
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector("body>p:last-child")).fontSize ===
      "16.16px",
  );
  await ui.getByText("Backup", { exact: true }).click();
  const downloaded = ui.waitForEvent("download");
  await ui.getByText("Export settings").click();
  const backup = await (await downloaded).path();
  await ui.getByText("Reset defaults").click();
  await ui.getByText("Confirm").click();
  await waitFont(page, "Segoe UI");
  await ui.setViewportSize({ width: 390, height: 844 });
  await ui.getByText("字体设置").click();
  assert.equal(
    await ui.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  await ui.getByText("配置管理").click();
  await ui.locator("input[type=file]").setInputFiles(backup);
  await ui.getByText("确认", { exact: true }).click();
  await ui.getByText("Reset defaults").waitFor();
  await page.waitForFunction(() =>
    getComputedStyle(
      document.querySelector("body>p:last-child"),
    ).fontFamily.includes("Verdana"),
  );
  assert.deepEqual(errors, []);
  console.log("Chromium extension checks passed");
} finally {
  server.close();
  await ctx.close();
}
