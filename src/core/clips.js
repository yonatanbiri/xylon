// Clips: tracks that open on a scene of their own. When one comes in (played into, jumped to within its
// opening, or the page opening on it), the visual switches to the clip's look, and that look plays the
// opening timed from the track's own start, so it is the same at every play and every seek. Nothing here
// uses a sleeve picture: each scene is drawn from scratch by its look.
//   Electric Universe, One Love: the sleeve's world (a red glowing disc with a dark swirling X on a mottled
//   violet field) melting over about twenty seconds into Ember.
//   Infinite Zen, Goa Generator: the whole track. The full moon stands high over Zen's night sea and
//   sinks slowly toward the water as the track goes on; it sets, and for the last twenty seconds we go down into
//   the sea after it, toward One Love's red disc.
//   Mini Spacer, Breathe: the whole track in Sunshine. Ohm Mind, both tracks: in Fold. Phushmataha, Diu: in Prism.
//   Holymen, Desert Storm: the whole track in Holy Men, the look made after their sleeve.
//   Beyond Third Spring, No Escape: the whole track in Relic. Charm, Spiritual Chaos: the whole track in Portal.
//   Future Prophecy, Vertigo: the whole track in Canopy, its sky opening in the sleeve's colours.
//   Every other track with a sleeve: the whole track in Sleeves, which draws that track's own scene (see
//   SLEEVES in looks/sleeves.js; the scene's name is given here for reference).

import { LOOKS } from "../looks/index.js";

const CLIPS = [
  { title: "Untitled", look: "sleeves", name: "vortex", length: 47 }, // (track 1 has no artist)
  { artist: "Paradise Connection", title: "Longbaceglider On Solstice", look: "sleeves", name: "glider", length: 354 },
  { artist: "Kundalini", title: "Cow Den", look: "sleeves", name: "spores", length: 402 },
  { artist: "Mystica", title: "Ever Rest (Mystica Mix)", look: "sleeves", name: "cave", length: 288 },
  { artist: "Mystica", title: "Age of Innocence (Part 1)", look: "sleeves", name: "cave", length: 222 },
  { artist: "Mini Spacer", title: "Breathe", look: "sunshine", name: "track", length: 295 },
  { artist: "Martin Cooper", title: "Polivoks", look: "sleeves", name: "chakra", length: 239 },
  { artist: "Virtuart", title: "Tetragrammaton", look: "sleeves", name: "corridor", length: 232 },
  { artist: "Zig Zag", title: "Juno Transportation", look: "sleeves", name: "gilded", length: 241 },
  { artist: "Underhead", title: "Whirlrain of Fire", look: "sleeves", name: "firewhirl", length: 245 },
  { artist: "X-Cabs", title: "Infectious (Remix)", look: "sleeves", name: "pearls", length: 112 },
  { artist: "Ohm Mind", title: "Ultimate State Of Consciousness", look: "fold-v2", name: "track", length: 296 },
  { artist: "Phushmataha", title: "Diu", look: "prism-v2", name: "track", length: 213 },
  { artist: "Space Tribe", title: "Tantra Mantra", look: "sleeves", name: "tantra", length: 208 },
  { artist: "Holymen", title: "Desert Storm", look: "holy-men", name: "storm", length: 266 },
  { artist: "Ohm Mind", title: "Doors of Imagination", look: "fold-v2", name: "track", length: 157 },
  { artist: "Bamboo Forest", title: "Sadhu", look: "sleeves", name: "splinters", length: 241 },
  { artist: "Infinite Zen", title: "Goa Generator (Live Mix)", look: "zen", name: "moon", length: 163 },
  { artist: "Electric Universe", title: "One Love", look: "ember-v2", name: "sleeve", length: 22 },
  { artist: "Mindsphere", title: "Painful Stories", look: "sleeves", name: "terrace", length: 293 },
  { artist: "Earthbound", title: "The Secret", look: "sleeves", name: "shaft", length: 241 },
  { artist: "Elixir", title: "Four Dimensional", look: "sleeves", name: "playa", length: 251 },
  { artist: "Amanite FX", title: "Alfalfa", look: "sleeves", name: "cabinet", length: 206 },
  { artist: "Beyond Third Spring", title: "No Escape", look: "relic-v2", name: "track", length: 184 },
  { artist: "Charm", title: "Spiritual Chaos", look: "portal-v2", name: "track", length: 269 },
  { artist: "Slinky Wizard", title: "Wizard", look: "sleeves", name: "membrane", length: 187 },
  { artist: "Future Prophecy", title: "Vertigo", look: "canopy-v2", name: "vertigo", length: 295 },
  { artist: "Man With No Name", title: "Seratonin Sunrise (MVO Mix)", look: "sleeves", name: "outline", length: 278 },
  { artist: "Xervana", title: "Specimen", look: "sleeves", name: "specimen", length: 316 },
];

export function clipFor(track) {
  if (!track) return null;
  // a clip whose look is not listed here (a preview on the public site) does not play
  return CLIPS.find((c) => c.artist === track.artist && (!c.title || c.title === track.title) && LOOKS.some((l) => l.id === c.look)) || null;
}

// app.clip: the clip of the track playing (or null). progress() is 0 at the track's start and 1 when the
// opening is over (beyond 1 the look is simply itself); a look plays it only if it is the clip's look
export function installClips(app) {
  app.clip = null;
  app.on("track", (index) => {
    const track = app.tracks.list[index];
    const clip = clipFor(track);
    if (!clip) {
      app.clip = null;
      return;
    }
    app.clip = { ...clip, start: track.start, progress: () => (app.audio.position() - track.start) / clip.length };
    if (app.look && app.look.id !== clip.look) app.setLook(clip.look); // (also when we land far into the track, after its clip)
  });
}

// for a look: how far into its clip it is (null when no clip of its own is playing or it is over)
export function clipProgress(app, lookId, name) {
  const c = app.clip;
  if (!c || c.look !== lookId || c.name !== name) return null;
  const p = c.progress();
  return p >= 0 && p < 1 ? p : null;
}
