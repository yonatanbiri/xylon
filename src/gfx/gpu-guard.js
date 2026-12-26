// The GPU guard. A browser whose GPU process crashes about three times turns graphics off for good, until the
// browser restarts: after that no page gets WebGL at all, and every look draws black. A crash comes from a
// frame the GPU cannot finish (a stall the system watchdog kills) and shows to the page as a lost context.
// So XYLON keeps itself from being the cause, and says clearly when the browser has already given up:
//   - a lost context is held (so it can come back) and counted, across reloads of the tab. One lost while the page is
//     out of sight, being left or just come back is not a crash: phones drop them whenever you change apps;
//   - each loss, and each stall (a frame over 0.6 s with the page in view and the look and the track past their first
//     seconds, so shader compiles are not counted), steps the resolution down for the rest of the session;
//   - a second loss within ten minutes goes to safe mode: the lowest resolution and Zen, the lightest look,
//     so the picture keeps going without giving the GPU the third crash;
//   - when WebGL cannot be made at all, a notice says so and how to bring it back, instead of a black screen.
// xylon.gpu() reports all of it; xylon.gpu().reset() forgets the counted losses.
import { log } from "../core/log.js";

const KEY = "xylon:gpuLoss";
const WINDOW = 10 * 60 * 1000;
const STALL_MS = 600;
const SAFE_LOOK = "zen";

let app = null;
let gl = null;
let notice = null;
let stalls = 0;
let lastStall = -1e9;
let away = -1e9; // when the page was last out of sight or being left
if (typeof document !== "undefined") {
  const gone = () => { away = performance.now(); };
  document.addEventListener("visibilitychange", gone);
  window.addEventListener("pagehide", gone);
  window.addEventListener("pageshow", gone);
}

const losses = () => {
  try {
    const now = Date.now();
    return (JSON.parse(sessionStorage.getItem(KEY) || "[]") || []).filter((t) => now - t < WINDOW);
  } catch {
    return [];
  }
};
const remember = (list) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(list));
  } catch {}
};

export const safeMode = () => losses().length >= 2;

export function installGpuGuard(theApp) {
  app = theApp;
  if (window.xylon) window.xylon.gpu = report;
  // a tab reloaded after a loss starts where it left off: lower resolution, or safe mode
  const n = losses().length;
  if (n) {
    for (let i = 0; i < n; i += 1) app.lowerScale("earlier-loss");
    log("gpu-guard", { losses: n, safe: safeMode() });
  }
}

// the shared 3D stage hands its canvas and renderer here
export function watchCanvas(canvas, renderer) {
  gl = renderer.getContext();
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault(); // so the context can be restored
    if (document.hidden || performance.now() - away < 3000) return log("gpu-context-dropped", { look: app && app.look && app.look.id });
    const list = losses();
    list.push(Date.now());
    remember(list);
    log("gpu-context-lost", { losses: list.length, look: app && app.look && app.look.id });
    if (!app) return;
    app.lowerScale("context-lost");
    if (list.length >= 2) {
      app.lowerScale("context-lost", true);
      if (app.look && app.look.id !== SAFE_LOOK) app.setLook(SAFE_LOOK);
      log("gpu-safe-mode", { look: SAFE_LOOK });
    }
  });
  canvas.addEventListener("webglcontextrestored", () => log("gpu-context-restored", {}));
}

// from the frame loop: a frame that took far too long
export function frameTime(ms, lookAge) {
  if (!app || ms < STALL_MS || document.hidden || lookAge < 4000) return;
  const now = performance.now();
  stalls = now - lastStall < 30000 ? stalls + 1 : 1;
  lastStall = now;
  log("gpu-stall", { ms: Math.round(ms), look: app.look && app.look.id, stalls });
  app.lowerScale("stall");
}

// WebGL could not be made: say so (once), plainly, in the corner of the dark screen
export function unavailable(error) {
  log("gpu-unavailable", { message: String((error && error.message) || error).slice(0, 160) });
  if (notice || !document.body) return;
  notice = document.createElement("div");
  notice.className = "gpu-notice";
  notice.setAttribute("role", "status");
  notice.innerHTML = "<strong>Graphics are off in this browser</strong><span>WebGL is unavailable, so the visuals cannot draw. Quit and reopen the browser to turn graphics back on.</span>";
  document.body.appendChild(notice);
}

export function webglWorks() {
  try {
    const c = document.createElement("canvas");
    const ctx = c.getContext("webgl2") || c.getContext("webgl");
    const ok = !!ctx;
    if (ctx && ctx.getExtension("WEBGL_lose_context")) ctx.getExtension("WEBGL_lose_context").loseContext();
    return ok;
  } catch {
    return false;
  }
}

function report() {
  const list = losses();
  let renderer = null;
  try {
    const ext = gl && gl.getExtension("WEBGL_debug_renderer_info");
    renderer = gl ? (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) : null;
  } catch {}
  return {
    webgl: webglWorks(),
    contextLost: gl ? gl.isContextLost() : null,
    renderer,
    losses: list.length,
    safeMode: list.length >= 2,
    stalls,
    scale: app ? app.view.dpr : null,
    reset() {
      remember([]);
      return "losses forgotten";
    },
  };
}
