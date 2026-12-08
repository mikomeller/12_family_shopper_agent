// Author:    rhaveen-sa
// Version:   0.1.2
// Filename:  record_demo_video.mjs
// Pathname:  scripts/record_demo_video.mjs
// Purpose:   Records the guided story of the live demo as a short silent MP4 for the project site
//            (pitch/site/img/demo_story.mp4, plus a poster image). Headless Chrome screencast frames, encoded by ffmpeg.
// Usage:     FFMPEG=<path to ffmpeg> node scripts/record_demo_video.mjs https://34-16-36-63.sslip.io/ [speed]
//            ffmpeg without a system install: uv run --no-project --with imageio-ffmpeg python -c
//            "import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())". speed: playback speed-up, default 2.
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const url = process.argv[2] || "http://localhost:6274/";
const speed = Number(process.argv[3]) || 2;
const ffmpeg = process.env.FFMPEG || "ffmpeg";
const out = resolve("pitch/site/img");
const work = mkdtempSync(join(tmpdir(), "demo-video-"));
const W = 1280, H = 800;
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--remote-debugging-port=9379", `--window-size=${W},${H}`, `--user-data-dir=${join(work, "profile")}`, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pending = new Map();
const frames = [];
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
const clickText = (t) => evalJs(`(() => { const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim().includes(${JSON.stringify(t)}) && !x.disabled); if(!b) return false; b.click(); return true; })()`);
const text = () => evalJs("document.body.innerText");

let code = 1;
try {
  let target; for (let i = 0; i < 40 && !target; i++) { await sleep(250); try { target = (await (await fetch("http://127.0.0.1:9379/json")).json()).find((t) => t.type === "page"); } catch {} }
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); return; }
    if (d.method === "Page.screencastFrame") {
      const n = frames.length;
      const file = join(work, `f${String(n).padStart(5, "0")}.jpg`);
      writeFileSync(file, Buffer.from(d.params.data, "base64"));
      frames.push({ file, t: d.params.metadata.timestamp });
      ws.send(JSON.stringify({ id: ++id, method: "Page.screencastFrameAck", params: { sessionId: d.params.sessionId } }));
    }
  };
  await send("Page.enable"); await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url }); await sleep(3500);
  // The reset dialog is not part of the video: start recording once the story runs on a fresh wallet.
  await clickText("Play the story");
  for (let i = 0; i < 40; i++) { await sleep(250); if (/Reset the demo wallet and play again\?/.test(await text())) { await clickText("Reset and play"); break; } }
  for (let i = 0; i < 60; i++) { await sleep(250); if (!/Reset the demo wallet and play again\?/.test(await text())) break; }
  await send("Page.startScreencast", { format: "jpeg", quality: 85, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
  let done = false;
  for (let i = 0; i < 180 && !done; i++) { await sleep(1000); const t = await text(); done = /Story finished/.test(t); if (/Story stopped/.test(t)) break; }
  await sleep(3000); // hold the finished table on screen
  await send("Page.stopScreencast");
  console.log("story finished:", done, "frames:", frames.length);
  if (!done || frames.length < 10) throw new Error("recording failed");

  // ffmpeg concat list with the real frame durations, sped up.
  const lines = [];
  for (let i = 0; i < frames.length; i++) {
    const dur = i + 1 < frames.length ? (frames[i + 1].t - frames[i].t) / speed : 2;
    lines.push(`file '${frames[i].file}'`, `duration ${Math.max(dur, 0.01).toFixed(3)}`);
  }
  lines.push(`file '${frames.at(-1).file}'`);
  writeFileSync(join(work, "list.txt"), lines.join("\n"));
  const mp4 = join(out, "demo_story.mp4");
  const r = spawnSync(ffmpeg, ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(work, "list.txt"),
    "-vf", "fps=30,scale=1280:-2:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "26",
    "-movflags", "+faststart", "-an", mp4], { stdio: "inherit" });
  if (r.status !== 0) throw new Error("ffmpeg failed");
  copyFileSync(frames.at(-1).file, join(out, "demo_story_poster.jpg"));
  console.log("written: pitch/site/img/demo_story.mp4 and demo_story_poster.jpg");
  code = 0;
} catch (e) { console.log("error:", e.message); }
chrome.kill(); process.exit(code);
