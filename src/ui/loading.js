// Loading: the opening visual starts as a small seed at the centre and grows with the download, a tiny
// "loading" under it, until the visuals are ready and about 10 s of the mix is in hand; then it blooms
// to its full size with the play button. An iPhone fetches no sound before a tap (only the stream's
// header): there the seed blooms once the stream has answered and the browser has stopped loading. After a play, a stream that isn't ready yet (or has dropped and
// is coming back) says so at the top of the screen.

import { $, bodyState } from "./dom.js";
import { log } from "../core/log.js";

const BUFFER = 10; // seconds of the mix in hand before the play button shows
const MIN = 2600; // the seed always takes this long to grow, so the visual grows in rather than pops
const LONGEST = 15000; // the play button comes by now whatever is still on its way (an iPhone may hold the stream until a tap)
const SHOW_AFTER = 400; // a wait after a play shorter than this says nothing

export function createLoading(app) {
  const el = app.audio.el;
  const body = document.body;
  const label = $(".stream-status span");
  const opened = performance.now();
  let done = false;
  let shown = 0;
  let idleSince = 0; // since when the browser has stopped loading short of the buffer (an iPhone before a tap)

  // seconds buffered from the play position on
  function ahead() {
    const b = el.buffered;
    const t = el.currentTime || 0;
    for (let i = 0; i < b.length; i += 1) if (b.start(i) <= t + 0.5 && b.end(i) > t) return b.end(i) - t;
    return 0;
  }
  function progress() {
    const left = el.duration - (el.currentTime || 0);
    const now = performance.now();
    const held = el.readyState >= 1 && el.networkState === el.NETWORK_IDLE && ahead() < BUFFER;
    idleSince = held ? idleSince || now : 0;
    const asFarAsItGoes = idleSince && now - idleSince > 900;
    const buffered = asFarAsItGoes || (Number.isFinite(left) && left < BUFFER) ? 1 : Math.min(1, ahead() / BUFFER);
    return (app.music.ready ? 0.15 : 0) + (el.readyState >= 1 ? 0.1 : 0) + 0.75 * buffered;
  }
  function resolve(why) {
    if (done) return;
    done = true;
    body.style.setProperty("--load", "1");
    bodyState("loading", false);
    log("loading-done", { why: why === "buffered" && idleSince ? "stream-held" : why, ms: Math.round(performance.now() - opened), ahead: Math.round(ahead() * 10) / 10 });
  }
  function check() {
    if (done) return;
    const t = performance.now() - opened;
    shown = Math.max(shown, Math.min(progress(), t / MIN));
    body.style.setProperty("--load", shown.toFixed(3));
    if (shown >= 0.999) resolve("buffered");
    else if (t > LONGEST) resolve("timeout");
    else setTimeout(check, 120);
  }
  el.addEventListener("error", () => resolve("stream-error"));
  el.addEventListener("playing", () => resolve("playing"));
  check();

  // after a play: the sound is on its way
  let timer = 0;
  let waiting = "";
  function show(text) {
    if (waiting === text) return;
    waiting = text;
    clearTimeout(timer);
    timer = setTimeout(() => {
      label.textContent = text;
      bodyState("buffering", true);
    }, SHOW_AFTER);
  }
  function hide() {
    if (!waiting && !body.classList.contains("buffering")) return;
    waiting = "";
    clearTimeout(timer);
    bodyState("buffering", false);
  }
  function update() {
    if (!app.audio.wanted) return hide();
    if (el.error) return show("Reconnecting");
    if (el.paused || el.readyState < 3) show("Loading");
    else hide();
  }
  for (const type of ["waiting", "playing", "pause", "emptied", "loadstart", "canplay", "error", "timeupdate"]) el.addEventListener(type, update);
  app.on("intent", update);
}
