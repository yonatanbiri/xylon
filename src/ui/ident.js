// Now playing: fades in on each track change (and on play), holds 10 s, fades out.
// Bandcamp / Spotify links open in a new tab.

import { $, bodyState } from "./dom.js";
import { trackNumber } from "../core/tracks.js";

export function createIdent(app) {
  const root = $("#ident");
  const link = $(".ident-link", root);
  let timer = 0;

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
  }

  app.on("track", (index) => {
    fill(index);
    flash();
  });
  app.on("started", flash);
}
