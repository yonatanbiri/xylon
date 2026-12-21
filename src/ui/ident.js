// The names: the XYLON mark and Now playing, both gathered out of floating dust (dust.js) and
// settling into their regular type. The mark gathers once the page is up. Now playing gathers on each
// track change (and on play), holds 10 s and dissolves; a new track arriving while it shows dissolves
// the old name as the new one gathers. Every track has its own way of arriving and leaving, picked
// from its name so it is always the same for that track and differs from the one before, and the
// music of the moment sets the pace: calm brings it in slowly from close by, intense quickly from
// far, and bursts and letters wait for the beat. Bandcamp / Spotify links open in a new tab.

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
  let lastGather = "";
  const levels = () => app.levels;
  const mark = createDust($(".corner-left"), { pad: 40, reach: 0.6, levels });
  const dust = createDust(root, { pad: 120, reach: 1, levels });
  if (!mark) document.documentElement.classList.remove("dust-on"); // no dust: the plain mark shows
  const MARK_WAYS = ["sweep", "vortex", "rise", "letters"];
  if (mark) (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(() => mark.show({ gather: MARK_WAYS[Math.floor(Math.random() * MARK_WAYS.length)], energy: 0.35 })));
  // time to the next beat, so a burst or the first letter lands on it
  const toBeat = () => {
    const L = app.levels || {};
    return app.audio.wanted && L.beatLen ? Math.max(0, (1 - (L.beatPhase || 0)) * L.beatLen) : 0;
  };
  // this track's arrival and departure, and the music's pace for them
  function choreography(index) {
    const track = app.tracks.list[index] || {};
    const h = hash(`${track.title || ""}|${track.artist || ""}|${index}`);
    let gather = GATHERS[h % GATHERS.length];
    if (gather === lastGather) gather = GATHERS[(h + 1) % GATHERS.length];
    lastGather = gather;
    const L = app.levels || {};
    return { gather, exit: EXITS[(h >>> 5) % EXITS.length], energy: L.intensity != null ? L.intensity : 0.5, beat: L.beatLen || 0.42, toBeat: toBeat() };
  }
  // the ident shows while its moment lasts, or while the track list is open
  const sync = () => {
    if (!dust) return;
    const on = document.body.classList.contains("ident-on") || document.body.classList.contains("tracks-open");
    if (on) dust.show(choreography(current));
    else dust.hide({ toBeat: toBeat() });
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
      link.textContent = track.buyUrl ? "Bandcamp" : "Spotify";
    } else link.removeAttribute("href");
    sync(); // showing already: the old name dissolves as this one gathers
  }

  app.on("track", (index) => {
    fill(index);
    flash();
  });
  app.on("started", flash);
}
