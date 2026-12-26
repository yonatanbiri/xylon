// XYLON: entry point. Builds the app, mounts the UI and resumes where a reload left off.

import { watchPage, log } from "./core/log.js";
import { createApp } from "./core/app.js";
import { installClips } from "./core/clips.js";
import { installGpuGuard } from "./gfx/gpu-guard.js";
import { DEFAULT_LOOK, lookById, prefetchLooks } from "./looks/index.js";
import { hydrateIcons } from "./ui/icons.js";
import { $, bodyState } from "./ui/dom.js";
import { createChrome } from "./ui/chrome.js";
import { createTransport } from "./ui/transport.js";
import { createTimeline } from "./ui/timeline.js";
import { createVolume } from "./ui/volume.js";
import { createPlaylist } from "./ui/playlist.js";
import { createIdent } from "./ui/ident.js";
import { createVisuals } from "./ui/visuals.js";
import { createOverlay } from "./ui/overlay.js";
import { createKeys } from "./ui/keys.js";
import { createSession } from "./ui/session.js";
import { createPull } from "./ui/pull.js";
import { createLogView } from "./ui/logview.js";
import { createLoading } from "./ui/loading.js";

const RESUME_KEY = "zenon:resume";
const LOOK_KEY = "xylon:look"; // set only by xylon.reload(): the look to reopen on that one reload

watchPage();
hydrateIcons();
const audioEl = $("#audio");
const app = createApp({ stage: $("#stage"), audioEl });
installClips(app);
const chrome = createChrome(app);
const transport = createTransport(app);
createTimeline(app);
const volume = createVolume(app);
createPlaylist(app, chrome, transport);
createIdent(app);
createVisuals(app, chrome);
createOverlay(app);
createKeys(app, { chrome, transport, volume });
createSession(app, transport);
createPull();
createLogView();
createLoading(app);
// for the console: xylon.app.audio, xylon.app.look... and xylon.reload(), a reload that keeps the look,
// the time and the play state (time and play state are kept on every reload, the look only on this one)
const state = () => ({ look: app.look && app.look.id, t: Math.round(app.audio.position()), playing: app.audio.wanted });
const reload = () => {
  const now = state();
  try {
    sessionStorage.setItem(LOOK_KEY, now.look);
  } catch (error) {
    // storage unavailable: it reopens on the default look
  }
  setTimeout(() => location.reload(), 30);
  return now;
};
window.xylon = Object.assign(window.xylon || {}, { app, state, reload });
installGpuGuard(app);

// the page always opens on Prism; a ?look= link opens that look once, then the address is cleaned so
// a reload is back on Prism
const params = new URLSearchParams(location.search);
const wanted = params.get("look") || params.get("build");
if (wanted) history.replaceState(null, "", location.pathname);
let kept = null;
try {
  kept = sessionStorage.getItem(LOOK_KEY);
  sessionStorage.removeItem(LOOK_KEY);
} catch (error) {
  // storage unavailable
}
app.start(lookById(wanted) ? wanted : kept && lookById(kept) ? kept : DEFAULT_LOOK);
setTimeout(prefetchLooks, 8000); // the other looks, quietly, once the first is up

// keep the mix going across reloads in this tab: position and play state
window.addEventListener("pagehide", () => {
  try {
    sessionStorage.setItem(RESUME_KEY, JSON.stringify({ t: app.audio.position(), playing: app.audio.wanted }));
  } catch (error) {
    // storage unavailable: nothing to resume
  }
});
try {
  const resume = JSON.parse(sessionStorage.getItem(RESUME_KEY) || "null");
  sessionStorage.removeItem(RESUME_KEY);
  if (resume && resume.t > 0) {
    // already started in this tab: a reload never brings the start screen back. Paused stays paused,
    // with its controls on hover (their play button is the click the browser needs for sound)
    app.intro = 0;
    bodyState("live", true);
    const apply = () => {
      if (app.audio.position() < 0.5) audioEl.currentTime = resume.t; // (unless a track was picked meanwhile)
      log("resume", { pos: Math.round(resume.t), playing: resume.playing });
      if (resume.playing) app.play().catch(() => {});
    };
    if (audioEl.readyState >= 1) apply();
    else audioEl.addEventListener("loadedmetadata", apply, { once: true });
  }
} catch (error) {
  // ignore malformed resume state
}
