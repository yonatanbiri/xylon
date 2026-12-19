// Tracks panel: the 29 tracks with start times; click one to jump there.

import { $, h, time } from "./dom.js";
import { trackLabel, trackNumber } from "../core/tracks.js";

export function createPlaylist(app, chrome, transport) {
  const panel = $("#tracksPanel");
  const list = $(".list", panel);

  function render() {
    $(".panel-meta", panel).textContent = `${app.tracks.list.length} tracks`;
    list.replaceChildren(
      ...app.tracks.list.map((track, index) =>
        h(
          "li",
          {},
          h(
            "button",
            {
              type: "button",
              onclick: () => {
                transport.seekToTrack(index);
                chrome.close();
              },
            },
            h("span", { class: "num" }, trackNumber(track)),
            h("span", { class: "name" }, trackLabel(track)),
            h("span", { class: "num" }, time(track.start))
          )
        )
      )
    );
    mark(app.tracks.current);
  }

  function mark(index) {
    [...list.children].forEach((item, i) => item.classList.toggle("current", i === index));
    const item = list.children[index];
    if (item && !panel.hidden) item.scrollIntoView({ block: "nearest" });
  }

  chrome.panel("tracks", panel, $("#tracksBtn"), () => mark(app.tracks.current));
  app.tracks.loaded.then(render);
  app.on("track", mark);
}
