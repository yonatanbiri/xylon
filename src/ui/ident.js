// The names: the XYLON mark and Now playing, both made of floating dust (dust.js). The mark gathers
// once the page is up and stays, breathing. Now playing gathers on each track change (and on play),
// holds 10 s and dissolves; a new track arriving while it shows dissolves the old name as the new one
// gathers. Bandcamp / Spotify links open in a new tab.

import { $, bodyState } from "./dom.js";
import { createDust } from "./dust.js";
import { trackNumber } from "../core/tracks.js";

export function createIdent(app) {
  const root = $("#ident");
  const link = $(".ident-link", root);
  let timer = 0;
  const kick = () => (app.levels && app.levels.kick) || 0;
  const mark = createDust($(".corner-left"), { pad: 40, spread: 0.6, wander: 0.1, energy: kick });
  const dust = createDust(root, { pad: 110, spread: 1, wander: 0.08, energy: kick });
  if (!mark) document.documentElement.classList.remove("dust-on"); // no dust: the plain mark shows
  if (mark) (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(() => mark.show()));
  // the ident shows while its moment lasts, or while the track list is open
  const sync = () => {
    if (!dust) return;
    const on = document.body.classList.contains("ident-on") || document.body.classList.contains("tracks-open");
    if (on) dust.show();
    else dust.hide();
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
