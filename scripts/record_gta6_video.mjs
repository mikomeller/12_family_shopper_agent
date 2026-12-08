// Author:    rhaveen-sa
// Version:   0.1.6
// Filename:  record_gta6_video.mjs
// Pathname:  scripts/record_gta6_video.mjs
// Purpose:   Records the GTA 6 flow of the live demo as a short silent MP4 for the project site
//            (pitch/site/img/demo_gta6.mp4, plus a poster image): Teen asks for GTA 6 (live idealo), it is above the
//            budget, Teen asks a parent, the request shows the age 18 block, the parent approves.
//            Needs the real model and live idealo on the server. Resets the demo wallet first (from the app's own page).
// Usage:     FFMPEG=<path to ffmpeg> [PHONE=1] node scripts/record_gta6_video.mjs https://34-16-36-63.sslip.io/ [speed]
//            ffmpeg: see scripts/record_demo_video.mjs. speed: playback speed-up, default 2. Waits for the model
//            are shortened: no still frame lasts longer than 0.6 s in the video. PHONE=1 records a 390x844 phone
//            (demo_gta6_phone.mp4 and demo_gta6_phone_poster.jpg).
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const url = process.argv[2] || "http://localhost:6274/";
const speed = Number(process.argv[3]) || 2;
const MAX_STILL = 0.6;
const FAST = 30; // speed-up while the model works ("Agent is comparing offers")
const fast = []; // [from, to] in seconds, same clock as the screencast timestamps
const now = () => Date.now() / 1000;
const ffmpeg = process.env.FFMPEG || "ffmpeg";
const out = resolve("pitch/site/img");
const work = mkdtempSync(join(tmpdir(), "gta6-video-"));
const PHONE = process.env.PHONE === "1";
const [W, H, DSF] = PHONE ? [390, 844, 2] : [1280, 800, 1];
const name = PHONE ? "demo_gta6_phone" : "demo_gta6";
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--remote-debugging-port=9380", `--window-size=${W},${H}`, `--user-data-dir=${join(work, "profile")}`, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pending = new Map();
const frames = [];
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
const text = () => evalJs("document.body.innerText");
const waitFor = async (re, seconds) => { for (let i = 0; i < seconds * 2; i++) { await sleep(500); if (re.test(await text())) return true; } return false; };
const clickButton = (exact) => evalJs(`(() => { const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()===${JSON.stringify(exact)} && !x.disabled); if(!b) return false; b.click(); return true; })()`);
const signIn = (name) => evalJs(`(() => { const b=[...document.querySelectorAll('[role=radiogroup] button')].find(x=>x.textContent.includes(${JSON.stringify(name)})); if(!b) return false; b.click(); return true; })()`);
const scrollToHeading = (start) => evalJs(`(() => { const h=[...document.querySelectorAll('h2,h3')].find(x=>x.textContent.trim().startsWith(${JSON.stringify(start)})); if(!h) return false; h.scrollIntoView({behavior:'smooth', block:'center'}); return true; })()`);
const scrollTop = () => evalJs("window.scrollTo({top:0, behavior:'smooth'}), true");
const agentCount = () => evalJs("(document.body.innerText.match(/SHOPPER AGENT/g) || []).length");
const say = (message) => evalJs(`(() => { const t=document.querySelector('textarea'); const set=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set; set.call(t, ${JSON.stringify(message)}); t.dispatchEvent(new Event('input',{bubbles:true})); return true; })()`);
const waitAgent = async (before, seconds) => { for (let i = 0; i < seconds * 2; i++) { await sleep(500); const n = await agentCount(); const busy = await evalJs("!!document.querySelector('[aria-busy=true]')"); if (n > before && !busy) return true; } return false; };

// ffmpeg concat list. Each frame lasts its real time, divided by the speed (FAST inside a model wait), at most MAX_STILL.
// Frames shorter than one video frame (1/30 s) are merged into the frame before, so fast parts really get shorter.
function concatList(frames, fast) {
  const lines = [];
  let file = frames[0].file, dur = 0;
  for (let i = 0; i < frames.length; i++) {
    const inFast = fast.some(([a, b]) => frames[i].t >= a && frames[i].t <= b);
    const d = i + 1 < frames.length ? Math.min((frames[i + 1].t - frames[i].t) / (inFast ? FAST : speed), MAX_STILL) : 2;
    if (dur < 1 / 30) { dur += d; continue; }
    lines.push(`file '${file}'`, `duration ${dur.toFixed(4)}`);
    file = frames[i].file; dur = d;
  }
  lines.push(`file '${file}'`, `duration ${Math.max(dur, 1 / 30).toFixed(4)}`, `file '${file}'`);
  return lines;
}

let code = 1;
try {
  let target; for (let i = 0; i < 40 && !target; i++) { await sleep(250); try { target = (await (await fetch("http://127.0.0.1:9380/json")).json()).find((t) => t.type === "page"); } catch {} }
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); return; }
    if (d.method === "Page.screencastFrame") {
      const file = join(work, `f${String(frames.length).padStart(5, "0")}.jpg`);
      writeFileSync(file, Buffer.from(d.params.data, "base64"));
      frames.push({ file, t: now() }); // arrival time: the same clock as the fast windows
      ws.send(JSON.stringify({ id: ++id, method: "Page.screencastFrameAck", params: { sessionId: d.params.sessionId } }));
    }
  };
  await send("Page.enable"); await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: DSF, mobile: PHONE });
  await send("Page.navigate", { url }); await sleep(3500);
  // Fresh family wallet, from the app's own page (same origin), as the parent.
  const reset = await evalJs(`fetch('/api/demo/reset', { method: 'POST', headers: { 'content-type': 'application/json', 'X-Family-Member': 'parent' }, body: JSON.stringify({ confirm: 'reset-demo-wallet' }) }).then(r => r.status)`);
  console.log("reset:", reset);
  if (reset !== 200) throw new Error("demo reset failed");
  await send("Page.navigate", { url }); await sleep(3500);
  console.log("teen:", await signIn("Teen")); await sleep(1200);

  await send("Page.startScreencast", { format: "jpeg", quality: 85, maxWidth: W * DSF, maxHeight: H * DSF, everyNthFrame: 1 });
  await sleep(800);
  let n = await agentCount();
  console.log("ask GTA 6:", await clickButton("GTA 6"));
  let t0 = now();
  if (!(await waitAgent(n, 90))) throw new Error("no answer for GTA 6");
  fast.push([t0 + 1, now() - 0.5]);
  await sleep(2000);
  n = await agentCount();
  await say("Yes, please ask a parent for the cheapest offer."); await sleep(700);
  console.log("send:", await clickButton("Send"));
  t0 = now();
  if (!(await waitFor(/Blocked by a parent setting/, 90))) throw new Error("no request with the age block");
  await waitAgent(n, 30);
  fast.push([t0 + 1, now() - 0.5]);
  await sleep(800);
  await scrollToHeading("Waiting for parent approval"); await sleep(1800);
  await scrollTop(); await sleep(800);
  console.log("parent:", await signIn("Parent")); await sleep(1000);
  await scrollToHeading("Waiting for parent approval"); await sleep(1400);
  const posterIndex = frames.length - 1; // Parent sees the request with the age block and the Approve button
  console.log("approve:", await clickButton("Approve"));
  if (!(await waitFor(/Grand Theft Auto 6[^\n]*\n[^\n]*(recorded|approved)/i, 30))) console.log("note: purchase line not matched, continuing");
  await sleep(1500);
  await scrollToHeading("Budgets"); await sleep(2000);
  await send("Page.stopScreencast");
  console.log("frames:", frames.length, "first:", frames[0]?.t.toFixed(1), "last:", frames.at(-1)?.t.toFixed(1));
  for (const [a, b] of fast) console.log("fast window:", a.toFixed(1), b.toFixed(1), "frames inside:", frames.filter((f) => f.t >= a && f.t <= b).length);
  writeFileSync(join(work, "timing.json"), JSON.stringify({ frames, fast }));
  if (frames.length < 10) throw new Error("recording failed");

  writeFileSync(join(work, "list.txt"), concatList(frames, fast).join("\n"));
  const mp4 = join(out, `${name}.mp4`);
  const r = spawnSync(ffmpeg, ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(work, "list.txt"),
    "-vf", `fps=30,scale=${PHONE ? 720 : 1280}:-2:flags=lanczos,format=yuv420p`, "-c:v", "libx264", "-preset", "slow", "-crf", "26",
    "-movflags", "+faststart", "-an", mp4], { stdio: "inherit" });
  if (r.status !== 0) throw new Error("ffmpeg failed");
  copyFileSync(frames[posterIndex].file, join(out, `${name}_poster.jpg`));
  console.log(`written: pitch/site/img/${name}.mp4 and ${name}_poster.jpg`);
  code = 0;
} catch (e) { console.log("error:", e.message); }
chrome.kill(); process.exit(code);
