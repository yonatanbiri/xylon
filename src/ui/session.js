// Lock screen, notification and media keys (Media Session): the track playing, and play / pause /
// previous / next track / scrub, so the mix runs without looking at the screen. Previous and next
// jump between the mix's tracks; no ±10 s buttons, which would replace them on the lock screen.

export function createSession(app, transport) {
  const session = navigator.mediaSession;
  if (!session) return;
  const el = app.audio.el;

  function position() {
    if (!session.setPositionState || !Number.isFinite(el.duration) || el.duration <= 0) return;
    try {
      session.setPositionState({
        duration: el.duration,
        playbackRate: el.playbackRate || 1,
        position: Math.max(0, Math.min(el.duration, app.audio.position())),
      });
    } catch (error) {
      // position out of range while a seek settles: the next event sets it
    }
  }

  function describe(index) {
    const track = app.tracks.list[index];
    if (!track || typeof window.MediaMetadata !== "function") return;
    session.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist || "XYLON",
      album: `XYLON · ${String(track.number).padStart(2, "0")}`,
    });
  }

  const actions = {
    play: () => app.play().catch(() => {}),
    pause: () => app.pause(),
    stop: () => app.pause(),
    previoustrack: () => transport.step(-1),
    nexttrack: () => transport.step(1),
    seekto: (details) => {
      if (Number.isFinite(details.seekTime)) el.currentTime = details.seekTime;
      position();
    },
  };
  for (const [action, handler] of Object.entries(actions)) {
    try {
      session.setActionHandler(action, handler);
    } catch (error) {
      // this browser has no such action
    }
  }

  const state = () => {
    session.playbackState = app.audio.wanted ? "playing" : "paused";
    position();
  };
  app.on("track", (index) => {
    describe(index);
    position();
  });
  app.on("intent", state);
  el.addEventListener("play", state);
  el.addEventListener("pause", state);
  el.addEventListener("seeked", position);
  el.addEventListener("loadedmetadata", position);
}
