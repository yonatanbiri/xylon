// The names: the XYLON mark and Now playing, both made of flocking dust (dust.js) that settles into
// their regular type. The mark gathers once the page is up, and every minute it lifts off and comes
// back a new way, on the beat. Now playing gathers on each track change (and on play), holds 10 s and
// leaves; a new track arriving while it shows sends the old name off as the new one flies in. Every
// track has its own way of arriving and leaving, picked from its name so it is always the same for
// that track and differs from the one before, and the music of the moment sets the pace: calm flies
// slowly, intense quickly. Bandcamp / Spotify links open in a new tab.

import { $, bodyState } from "./dom.js";
import { createDust, GATHERS, EXITS } from "./dust.js";
import { trackNumber } from "../core/tracks.js";

const hash = (text) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};

export function createIdent(app) {
  const root = $("#ident");
  const link = $(".ident-link", root);
  let timer = 0;
  let current = -1;
  const levels = () => app.levels;
  // the flocks keep to their own corner of the screen, off the visual: the mark's close round it, the
  // ident's in the lower left
  const corner = (box, vw, vh) => ({ l: 0, t: 0, r: Math.max(box.right + 24, Math.min(box.right + 80, vw * 0.4)), b: Math.max(box.bottom + 20, Math.min(box.bottom + 60, vh * 0.3)) });
  const lowerLeft = (box, vw, vh) => ({ l: 0, b: vh, r: Math.max(box.right + 24, Math.min(box.right + 110, vw * 0.5)), t: Math.min(box.top - 24, Math.max(box.top - 90, vh * 0.5)) });
  const mark = createDust($(".corner-left"), { pad: 90, levels, zone: corner });
  const dust = createDust(root, { pad: 140, levels, zone: lowerLeft });
  if (!mark) document.documentElement.classList.remove("dust-on"); // no dust: the plain mark shows
  // time to the next beat, so an arrival or departure starts on it
  const toBeat = () => {
    const L = app.levels || {};
    return app.audio.wanted && L.beatLen ? Math.max(0, (1 - (L.beatPhase || 0)) * L.beatLen) : 0;
  };
  const energy = () => {
    const L = app.levels || {};
    return app.audio.wanted && L.intensity != null ? L.intensity : 0.35;
  };
  const pick = (list, not) => {
    const ways = list.filter((w) => w !== not);
    return ways[Math.floor(Math.random() * ways.length)];
  };
  // the mark: gathers when the page is up, then every minute lifts off and flies back in a new way
  if (mark) {
    let markIn = "";
    let markOut = "";
    const arrive = () => {
      markIn = pick(GATHERS, markIn);
      markOut = pick(EXITS, markOut);
      mark.show({ gather: markIn, exit: markOut, energy: energy(), toBeat: toBeat() });
    };
    const cycle = () => {
      mark.hide({ energy: energy(), toBeat: toBeat() });
      setTimeout(arrive, 1100); // the new flock comes in as the old one clears
    };
    const loop = () => {
      cycle();
      setTimeout(loop, 60000);
    };
    app.markCycle = cycle; // (for checking it by hand: xylon.app.markCycle())
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() =>
      requestAnimationFrame(() => {
        arrive();
        setTimeout(loop, 60000);
      }),
    );
  }
  // this track's arrival and departure, and the music's pace for them
  let chosen = null;
  function choreography(index) {
    if (!chosen || chosen.index !== index) {
      const track = app.tracks.list[index] || {};
      const h = hash(`${track.title || ""}|${track.artist || ""}|${index}`);
      let gather = GATHERS[h % GATHERS.length];
      if (chosen && gather === chosen.gather) gather = GATHERS[(h + 1) % GATHERS.length];
      chosen = { index, gather, exit: EXITS[(h >>> 5) % EXITS.length] };
    }
    return { gather: chosen.gather, exit: chosen.exit, energy: energy(), toBeat: toBeat() };
  }
  // the ident shows while its moment lasts, while the controls are up, or while the track list is open
  // (not under the Visuals panel). A new name waits a beat, so the old one clears first
  // Brought up by the controls it gathers quickly, regroups if it was still leaving, and stays a moment
  // after they hide
  let swap = false;
  let linger = 0;
  let byControls = false; // shown only because the controls are up
  const sync = () => {
    if (!dust) return;
    const cl = document.body.classList;
    const blocked = cl.contains("visuals-open");
    const moment = cl.contains("ident-on") || cl.contains("tracks-open");
    const controls = cl.contains("chrome-on") && cl.contains("live");
    if (!blocked && (moment || controls)) {
      clearTimeout(linger);
      linger = 0;
      byControls = !moment;
      const L = app.levels || {};
      dust.show({ ...choreography(current), delay: swap ? Math.min(0.5, Math.max(0.3, L.beatLen || 0.4)) : 0, quick: !moment, back: true });
    } else if (byControls && !blocked) {
      // the controls just hid: the name stays a moment longer
      if (!linger)
        linger = setTimeout(() => {
          linger = 0;
          byControls = false;
          sync();
        }, 1800);
    } else {
      clearTimeout(linger);
      linger = 0;
      byControls = false;
      dust.hide({ toBeat: toBeat(), energy: energy() });
    }
    swap = false;
  };
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ["class"] });

  function flash() {
    bodyState("ident-on", true);
    clearTimeout(timer);
    timer = setTimeout(() => bodyState("ident-on", false), 1600 + 10000); // fade-in, then hold 10 s
  }

  function fill(index) {
    const track = app.tracks.list[index];
    if (!track) return;
    current = index;
    $(".ident-num", root).textContent = trackNumber(track);
    $(".ident-title", root).textContent = track.title;
    const artist = $(".ident-artist", root);
    artist.textContent = track.artist || "";
    artist.hidden = !track.artist;
    const url = track.buyUrl || track.playUrl || "";
    link.hidden = !url;
    if (url) {
      link.href = url;
      const where = track.buyUrl ? "Open on Bandcamp" : "Open on Spotify";
      link.setAttribute("aria-label", where);
      link.title = where;
    } else link.removeAttribute("href");
    swap = true;
    sync(); // showing already: the old name clears, then this one gathers
  }

  app.on("track", (index) => {
    fill(index);
    flash();
  });
  app.on("started", flash);
}
