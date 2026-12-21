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
  const mark = createDust($(".corner-left"), { pad: 90, levels });
  const dust = createDust(root, { pad: 140, levels });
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
      setTimeout(arrive, 1500); // the new flock comes in while the old one is still flying off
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
  // the ident shows while its moment lasts, or while the track list is open
  const sync = () => {
    if (!dust) return;
    const on = document.body.classList.contains("ident-on") || document.body.classList.contains("tracks-open");
    if (on) dust.show(choreography(current));
    else dust.hide({ toBeat: toBeat(), energy: energy() });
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
