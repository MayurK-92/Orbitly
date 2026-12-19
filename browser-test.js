import { chromium } from "playwright-core";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import mongoose from "./backend/node_modules/mongoose/index.js";
import { createServer } from "./frontend/node_modules/vite/dist/node/index.js";
import { mkdir } from "node:fs/promises";
const url = "http://localhost:5179",
  host = "http://localhost:5019";
Object.assign(process.env, {
  CLIENT_URL: url,
  JWT_SECRET: randomUUID(),
  NODE_ENV: "development",
  CLOUDINARY_CLOUD_NAME: "",
  VITE_API_URL: host + "/api",
  VITE_SOCKET_URL: host,
});
const { server } = await import("./backend/src/app.js");
const { Post, User } = await import("./backend/src/models.js");
await mongoose.connect(
  "mongodb://127.0.0.1:27017/orbitly_browser_" + randomUUID(),
);
server.listen(5019);
const vite = await createServer({ root: "frontend", server: { port: 5179 } });
await vite.listen();
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
  });
  const errors = [];
  async function login(name, fullName) {
    const p = await browser.newPage({
      viewport: { width: 1440, height: 960 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    p.setDefaultTimeout(15000);
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    p.on("console", (e) => {
      if (e.type() === "error") {
        console.log(e.text());
        errors.push(e.text());
      }
    });
    await p.goto(url + "/register");
    const password = randomUUID();
    for (const [key, value] of Object.entries({
      fullName,
      username: name,
      email: name + "@example.org",
      password,
      confirmPassword: password,
    }))
      await p.locator("[name=" + key + "]").fill(value);
    await p.locator("form .primary").click();
    await p.waitForURL(url + "/login");
    await p.locator("[name=email]").fill(name + "@example.org");
    await p.locator("[name=password]").fill(password);
    await p.locator("form .primary").click();
    await p.waitForURL(url + "/");
    await p.reload();
    await p.locator("#compose").waitFor();
    return p;
  }
  const a = await login("maya_ch", "Maya Chen"),
    b = await login("arjun_k", "Arjun Kapoor");
  const author = await User.findOne({ username: "arjun_k" });
  await Post.create(
    Array.from({ length: 11 }, (_, i) => ({
      author: author._id,
      content: "Browser check " + i,
    })),
  );
  await b.fill(
    "#compose",
    "What’s one small habit that made you a better developer?\n\nFor me, it’s writing down the bug before trying to fix it.",
  );
  await b.locator(".tools .primary").click();
  await a.locator("article").first().waitFor();
  await a.fill(
    "#compose",
    "Just shipped my first real-time feed! Open two tabs, leave a comment in one, and watch it appear in the other.",
  );
  await a.locator(".tools .primary").click();
  const card = (p) => p.locator("article").filter({ hasText: "Just shipped" });
  await card(b).waitFor();
  await card(b).getByLabel("Like", { exact: true }).click();
  await card(a)
    .locator('[aria-label="View likes"]')
    .filter({ hasText: "1" })
    .waitFor();
  await card(a).getByLabel("Comments", { exact: true }).click();
  await card(b).getByLabel("Comments", { exact: true }).click();
  await card(b)
    .getByLabel("Comment", { exact: true })
    .fill("Just tried it. That was fast!");
  await card(b).getByLabel("Send comment").click();
  await card(a)
    .getByText("Just tried it. That was fast!", { exact: true })
    .waitFor();
  await card(a).getByText("Share", { exact: true }).click();
  const link = await a.evaluate(() => navigator.clipboard.readText());
  await b.goto(link);
  await card(b).waitFor();
  await mkdir("docs", { recursive: true });
  await a.mouse.move(1, 1);
  await a.getByText("Link copied").waitFor({ state: "hidden" });
  for (const width of [1440, 1024, 768, 425, 375, 320]) {
    await a.setViewportSize({ width, height: 960 });
    assert.equal(await a.locator(".brand").innerText(), "Orbitly");
    assert.match(await a.title(), /^Orbitly/);
    assert(
      await a.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow " + width,
    );
    if ([1440, 375].includes(width))
      await a.screenshot({ path: "docs/feed-" + width + ".png" });
  }
  await a.locator("article").last().scrollIntoViewIfNeeded();
  await a.locator("article").nth(12).waitFor();
  assert.equal(await a.locator("article").count(), 13);
  const searched = a.waitForResponse((r) => r.url().includes("search=Just"));
  await a.fill("#search", "Just shipped");
  await searched;
  await card(a).waitFor();
  await a.getByText("You’re all caught up").waitFor();
  assert.equal(await a.locator("article").count(), 1);
  await a.locator("nav").getByText("Profile").click();
  await a.getByText("Edit profile").click();
  await a.locator("[name=bio]").fill("Developer");
  await a.getByText("Save changes").click();
  await a.getByText("Developer", { exact: true }).waitFor();
  await a.locator("nav").getByText("Home").click();
  await a
    .locator(".composer input[type=file]")
    .setInputFiles("docs/feed-375.png");
  await a.locator(".preview img").waitFor();
  await a.locator(".tools .primary").click();
  await a.locator("article .photo").first().click();
  await a.locator("dialog img").evaluate((img) => img.decode());
  await a.keyboard.press("Escape");
  await a.locator("article").first().getByLabel("Post options").click();
  await a.getByText("Delete post", { exact: true }).click();
  await a.getByText("Delete permanently").click();
  await a.locator("article .photo").waitFor({ state: "detached" });
  await a.getByLabel("Account menu").click();
  await a.getByText("Log out").click();
  await a.getByText("Log in").first().waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Two sessions, live likes/comments, shared URL, pagination, search, profile, logout and six viewport checks passed",
  );
} finally {
  await browser?.close();
  await vite.close();
  server.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  server.closeAllConnections();
}
