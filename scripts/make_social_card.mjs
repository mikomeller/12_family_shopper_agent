// Author:    rhaveen-sa
// Version:   0.1.1
// Filename:  make_social_card.mjs
// Pathname:  scripts/make_social_card.mjs
// Purpose:   Makes the link-preview card in HD. Plays the guided story in headless Chrome at 2x pixel density, takes the
//            app screenshot (pitch/site/img/card_app.png), then renders pitch/site/social_card.html at 2x to
//            pitch/site/img/social_card_v2.png (2400x1254, LinkedIn ratio 1.91:1).
// Usage:     node scripts/make_social_card.mjs https://34-16-36-63.sslip.io/   (needs Google Chrome; the demo reset must be
//            allowed for the page origin, as for scripts/story_replay.mjs)
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const url = process.argv[2] || "http://localhost:6274/";
const site = resolve("pitch/site");
const profile = mkdtempSync(join(tmpdir(), "card-"));
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--remote-debugging-port=9378", `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pending = new Map();
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
const clickText = (t) => evalJs(`(() => { const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim().includes(${JSON.stringify(t)}) && !x.disabled); if(!b) return false; b.click(); return true; })()`);
const text = () => evalJs("document.body.innerText");
const view = (width, height) => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile: false });
const shot = async (file) => { const r = await send("Page.captureScreenshot", { format: "png" }); writeFileSync(file, Buffer.from(r.result.data, "base64")); };

let code = 1;
try {
  let target; for (let i = 0; i < 40 && !target; i++) { await sleep(250); try { target = (await (await fetch("http://127.0.0.1:9378/json")).json()).find((t) => t.type === "page"); } catch {} }
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
  await send("Page.enable"); await send("Runtime.enable");

  // 1. The app after the guided story, at 2x.
  await view(1280, 860);
  await send("Page.navigate", { url }); await sleep(3500);
  console.log("click Play the story:", await clickText("Play the story"));
  for (let i = 0; i < 40; i++) { await sleep(250); if (/Reset the demo wallet and play again\?/.test(await text())) { console.log("click Reset and play:", await clickText("Reset and play")); break; } }
  let done = false;
  for (let i = 0; i < 180 && !done; i++) { await sleep(1000); const t = await text(); done = /Story finished/.test(t); if (/Story stopped/.test(t)) break; }
  console.log("story finished:", done);
  if (!done) throw new Error("the story did not finish");
  await evalJs("window.scrollTo(0, 0)"); await sleep(800);
  await shot(join(site, "img/card_app.png"));

  // 2. The card at 2x.
  await view(1200, 627);
  await send("Page.navigate", { url: pathToFileURL(join(site, "social_card.html")).href }); await sleep(1500);
  await shot(join(site, "img/social_card_v2.png"));
  console.log("written: pitch/site/img/social_card_v2.png");
  code = 0;
} catch (e) { console.log("error:", e.message); }
chrome.kill(); process.exit(code);
