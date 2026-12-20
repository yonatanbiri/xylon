// Loading: until the page's visuals and the stream are ready, a line breathes at the centre of the
// screen; then it resolves into the opening visual, which grows in with the play button. After a play,
// a stream that isn't ready yet (or has dropped and is coming back) says so at the top of the screen.

import { $, bodyState } from "./dom.js";
import { log } from "../core/log.js";

const GRACE = 4000; // how long the stream gets to answer before the visual comes anyway (an iPhone may hold it until a tap)
const LONGEST = 12000; // the visual comes by now whatever else is still on its way
const SHOW_AFTER = 400; // a wait shorter than this says nothing

export function createLoading(app) {
  const el = app.audio.el;
  const status = $(".stream-status");
  const label = $(".stream-status span");
  const opened = performance.now();
  let done = false;

  function resolve(why) {
    if (done) return;
    done = true;
    bodyState("loading", false);
    log("loading-done", { why, ms: Math.round(performance.now() - opened) });
  }
  function check() {
    if (done) return;
    const t = performance.now() - opened;
    if (app.music.ready && (el.readyState >= 1 || t > GRACE)) resolve(el.readyState >= 1 ? "stream" : "grace");
    else if (t > LONGEST) resolve("timeout");
    else setTimeout(check, 150);
  }
  el.addEventListener("loadedmetadata", check);
  el.addEventListener("error", () => resolve("stream-error"));
  el.addEventListener("playing", () => resolve("playing"));
  check();

  // after a play: the sound is on its way
  let timer = 0;
  let shown = "";
  function show(text) {
    if (shown === text) return;
    shown = text;
    clearTimeout(timer);
    timer = setTimeout(() => {
      label.textContent = text;
      bodyState("buffering", true);
    }, SHOW_AFTER);
  }
  function hide() {
    if (!shown && !status.matches("body.buffering *")) return;
    shown = "";
    clearTimeout(timer);
    bodyState("buffering", false);
  }
  function update() {
    if (!app.audio.wanted) return hide();
    if (el.error) return show("Reconnecting");
    if (el.paused || el.readyState < 3) show("Loading the mix");
    else hide();
  }
  for (const type of ["waiting", "playing", "pause", "emptied", "loadstart", "canplay", "error", "timeupdate"]) el.addEventListener(type, update);
  app.on("intent", update);
}
