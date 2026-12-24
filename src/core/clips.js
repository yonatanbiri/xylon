// Clips: tracks that open on a scene of their own. When one comes in (played into, jumped to within its
// opening, or the page opening on it), the visual switches to the clip's look, and that look plays the
// opening timed from the track's own start, so it is the same at every play and every seek. Nothing here
// uses a sleeve picture: each scene is drawn from scratch by its look.
//   Electric Universe, One Love: the sleeve's world (a red glowing disc with a dark swirling X on a mottled
//   violet field) melting over about twenty seconds into Ember.

const CLIPS = [
  { artist: "Electric Universe", title: "One Love", look: "ember-v2", name: "sleeve", length: 22 },
];

export function clipFor(track) {
  if (!track) return null;
  return CLIPS.find((c) => c.artist === track.artist && (!c.title || c.title === track.title)) || null;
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
    if (app.clip.progress() < 1 && app.look && app.look.id !== clip.look) app.setLook(clip.look);
  });
}

// for a look: how far into its clip it is (null when no clip of its own is playing or it is over)
export function clipProgress(app, lookId, name) {
  const c = app.clip;
  if (!c || c.look !== lookId || c.name !== name) return null;
  const p = c.progress();
  return p >= 0 && p < 1 ? p : null;
}
