// Event log: a running record of what happened (errors, playback and stream events, recoveries,
// track and look changes, resolution steps, long frames), kept across reloads in this browser so a
// bug can be traced after the fact.
//   Console: xylon.log() lists it, xylon.save() downloads it, xylon.clear() empties it.
//   Keys: Shift+D downloads it.  Phones: open the site with #log to read it on screen (ui/logview.js).

const KEY = "xylon:log";
const MAX = 500;
const started = Date.now();
let entries = [];
let saveTimer = 0;

try {
  entries = JSON.parse(localStorage.getItem(KEY) || "[]");
  if (!Array.isArray(entries)) entries = [];
} catch (error) {
  entries = [];
}

function persist() {
  saveTimer = 0;
  try {
    localStorage.setItem(KEY, JSON.stringify(entries));
  } catch (error) {
    // storage full or blocked: keep the log in memory only
  }
}

// one entry: what happened, when (wall clock and seconds since this page opened), and its details
export function log(type, details) {
  const entry = { at: new Date().toISOString(), s: Math.round((Date.now() - started) / 100) / 10, type };
  if (details) for (const key of Object.keys(details)) if (!(key in entry)) entry[key] = details[key];
  entries.push(entry);
  if (entries.length > MAX) entries.splice(0, entries.length - MAX);
  if (!saveTimer) saveTimer = setTimeout(persist, 800);
  const bad = /error|fail|reject|stall|crash/.test(type);
  (bad ? console.warn : console.debug)(`[xylon] ${type}`, details || "");
  return entry;
}

// errors as plain data: name, message and the first lines of the stack
export function describeError(error) {
  if (!error) return { message: "unknown" };
  if (typeof error !== "object") return { message: String(error) };
  return {
    name: error.name,
    message: error.message || String(error),
    stack: error.stack ? String(error.stack).split("\n").slice(0, 5).join(" | ") : undefined,
  };
}

export const logEntries = () => entries.slice();

export function saveLog() {
  persist();
  const blob = new Blob([JSON.stringify(entries, null, 1)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `xylon-log-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}

export function clearLog() {
  entries = [];
  persist();
}

// page-wide: uncaught errors and rejected promises, the page hiding and showing, and leaving
export function watchPage() {
  for (const early of window.__xylonEarly || []) entries.push(early);
  window.addEventListener("error", (event) => {
    // a failed resource (script, image) arrives here too, without an error object
    if (event.error || event.message) log("error", { ...describeError(event.error || event.message), source: event.filename, line: event.lineno, col: event.colno });
    else if (event.target && event.target !== window) log("resource-error", { tag: event.target.tagName, src: event.target.currentSrc || event.target.src || event.target.href });
  }, true);
  window.addEventListener("unhandledrejection", (event) => log("unhandled-rejection", describeError(event.reason)));
  document.addEventListener("visibilitychange", () => log(document.hidden ? "page-hidden" : "page-visible"));
  window.addEventListener("pagehide", () => {
    log("page-leave");
    persist();
  });
  window.addEventListener("online", () => log("network-online"));
  window.addEventListener("offline", () => log("network-offline"));
  window.xylon = Object.assign(window.xylon || {}, { log: logEntries, save: saveLog, clear: clearLog });
  log("page-open", {
    url: location.href,
    agent: navigator.userAgent,
    screen: `${screen.width}x${screen.height}@${window.devicePixelRatio || 1}`,
    view: `${window.innerWidth}x${window.innerHeight}`,
    touch: navigator.maxTouchPoints || 0,
  });
}
