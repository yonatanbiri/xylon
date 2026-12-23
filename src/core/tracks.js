// Track list (cue times, artists, links) and the current track. update() runs once per frame and
// fires onChange(index, first) when the playhead crosses into another track.

import { fetchData } from "./util.js";

export function createTracks() {
  const state = {
    list: [],
    current: -1,
    loaded: fetchData("data/tracks.json?v=13")
      .then((data) => {
        state.list = data.tracks || [];
      })
      .catch(() => {
        state.list = [];
      }),
    indexAt(time) {
      const list = state.list;
      if (!list.length) return -1;
      let index = 0;
      for (let i = 0; i < list.length; i += 1) {
        if (time + 0.05 >= list[i].start) index = i;
        else break;
      }
      return index;
    },
    update(time, onChange) {
      const index = state.indexAt(time);
      if (index < 0 || index === state.current) return;
      const first = state.current < 0;
      state.current = index;
      onChange(index, first);
    },
  };
  return state;
}

export const trackLabel = (track) => (track.artist ? `${track.artist} — ${track.title}` : track.title);
export const trackNumber = (track) => String(track.number).padStart(2, "0");
