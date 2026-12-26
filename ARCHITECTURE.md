# Architecture

XYLON is a static site: ES modules, no build step, no framework, no dependencies to install. The only library is Three.js r188, vendored in `vendor/three/`. What you edit is what is served.

It is a two-hour film drawn live in the browser, locked to one fixed mix. Because the mix never changes, most of what the visuals need to know about the music is worked out beforehand (`data/`), and the live sound only adds texture.

## The frame

```
audio.js  position of <audio>
   │
listen.js + music.js     live analyser + precomputed map  →  levels (one object, every frame)
   │
app.js    rest (1 paused, 0 playing) → look.frame(levels) → tracks.update → "tick"
   │                                        │
   │                                   "track" event → clips.js → app.setLook(id)
   └ judge(): median frame time; steps the resolution down when a device cannot keep up
```

`levels` holds: `kick` (instant attack, about 100 ms decay), `beat` (true on the frame a kick lands), `sinceKick`, `toKick`, `beatPhase`, `beatLen`, `bass`, `sub`, `pad`, `lead`, `hats`, `intensity`, `drive`, `section` (`SECTION.full/break/build/groove/fill`), `dropFlash`, and `now` (seconds into the mix; **missing while paused**).

## Files

```
index.html            the page: stage, corners, ident card, dock, Visuals and Tracks panels
server.py             local server with byte ranges (PORT=8766 python3 server.py)
styles/               tokens.css (type, spacing, inks, timings), base, components, layout
src/main.js           wires everything; window.xylon (state(), reload(), log())
src/core/             no DOM and no drawing, app.js apart
  app.js              frame loop, looks, adaptive resolution, the dissolve between two looks
  audio.js            playback from <audio>, fades, stall recovery, sync nudge; every jump goes through jump()
  music.js            the music map: kicks, bands, sections, drops
  listen.js           analyser + map → levels
  spectrum.js         24 log bands, 28 Hz to 16 kHz: the "24 channels" every scene talks about
  accents.js          each band against its own recent level
  tracks.js clips.js  the track list; which look and scene each track opens
  settings.js drive.js  sliders per look; Dynamic mode
  intro.js            what the looks hear before the first play: a slow heartbeat
  log.js util.js sigil.js
src/gfx/              shared 3D pieces: three-stage (the one renderer of the V2s), gpu-guard, flavour,
                      inks, space, deep-sky, planets, xbot (the robot body), sky-arrival (Relic → Portal)
src/looks/            one file per look, parts in a folder of the same name; index.js is the registry
  sleeves.js          the look that plays most tracks: a scene per track, in sleeves/
  people.js           human bodies moved by recorded dancers (Age of Innocence, Breathe, Seratonin)
  archive/            the V1s, opened only with ?v1
src/ui/               ident, dock, timeline, panels, keys, lock screen, event log
data/                 tracks, music map, scores, baked models and textures; CREDITS.txt beside what needs one
data/channels/        every track in the same 24 channels: how loud each is 40 times a second (NN.bin), every note (NN.notes.bin), and index.json: when each
                      channel plays, how loud, and where in the beat it sits. Made by analysis/channels.mjs, whose head explains the format. The seed (track 21) is grown and lit by it; so is the cloud (track 3), through `sleeves/channels.js`, the ready-made way for a scene to use it
analysis/             offline scripts that make data/ (Node or plain Python 3); `node analysis/channel-read.mjs <track>` reads a track in depth before a scene is designed:
                      where channels come and go, on which steps of the bar each strikes, which are one instrument, which play freely
narrative/            a file per track: what happens when, what the music moves, whether it is in sync
```

## Which look plays which track

`CLIPS` in `src/core/clips.js` maps track → look. For the look `sleeves`, `SLEEVES` in `src/looks/sleeves.js` maps track number → scene. The rest: Breathe in Sunshine, Ultimate State and Doors of Imagination in Fold, Diu in Prism, Desert Storm in Holy Men, Goa Generator in Zen, One Love in Ember, No Escape in Relic, Spiritual Chaos in Portal, Vertigo in Canopy.

## A look

`src/looks/<name>.js` exports `create<Name>(app)` and returns `{ look, frame(levels), resize(), play(), track(i), key(k), dispose() }`. Register it in `src/looks/index.js`. Draw through `threeStage(app)`: one renderer for all, never a new WebGL context per switch. `preview: true` lists a look only on localhost.

## A scene (Sleeves)

`src/looks/sleeves/<id>.js` exports

```js
export default {
  name, scale,            // scale: pixels per CSS pixel it is drawn at
  still: 1,               // how far out it is seen from; without it the music pumps zoom and colour
  samples, white, lead,   // MSAA; a white page; seconds it opens before its own track
  uniforms(THREE), build(THREE, scene, U, state),
  frame(own, U, L, sec, state, renderer),
  fs: `vec3 scene(vec2 p) { ... }`,   // p: -0.5..0.5 over the short side
}
```

- `PRELUDE` (sleeves.js) gives every shader its uniforms (`uKick uBass uPad uLead uHats uProg uLive ...`), noise and tone tools.
- Scenes with meshes write their own `gl_Position`; `scene.children[0]` is the full-screen quad.
- `uProg` is 0..1 through the track. For a guest scene seen early it is negative: clamp it.
- `L.now` is absent while paused: fall back to `U.uProg`.
- `MOUTHS`: a hall that ends in an opening through which the next track's scene is really seen, so there is no cut.
- `notes.js` + `data/*/score.bin` (made by `analysis/score.mjs`): every note of a track in 24 channels, so a light can be struck on the exact frame it sounds and run away from there.

## Hand-overs between tracks

| from → to | how |
|---|---|
| Age of Innocence → Breathe | the eye goes into one engraving until its pattern is the robot's skin (`uInto` in cave.js), the look dissolves (`dissolve()` in app.js), Sunshine draws back from that robot's chest (`OPENING` in sunshine.js) |
| Untitled → Longbaceglider | the vortex's own sheets go on in glider.js (same formula, same pace: `sheet()`), and close up into the creature |
| Polivoks → Tetragrammaton → Juno | through the third eye, whose frames turn into the hall's gates, down the hall, up the stairs: `MOUTHS`, `climb.js` (`way`: one camera for both) |
| Juno → Whirlrain of Fire | the fire scene opens early, far away in the dark |
| Goa Generator → One Love | the moon stands half in the sea and we dive along its path; below is One Love's own field, already running (`app.dive`), so the look changes with no melt |
| No Escape → Spiritual Chaos | the relic crashes; one star becomes the Portal (`relic/crash.js`, `gfx/sky-arrival.js`) |

Any other look change melts over 1.7 s; scenes within Sleeves crossfade.

## Rules that keep it working

- Everything is placed from the time as heard, so a seek or a jump lands on the same picture as playing there.
- Kick-driven things are instant; slow things are eased over seconds. The camera never follows the music.
- 60 fps at 1440x900 and device pixel ratio 2 on a laptop.
- On a phone a scene is drawn finer than its `scale` says (`sizeFor` in sleeves.js) and never under one pixel per CSS pixel. A context lost while the page is out of sight is not counted as a crash (gpu-guard.js).
- When a scene's moments change, change its file in `narrative/` and run `node analysis/narrative.mjs`: it compares them with the real drops and kick gaps. `node analysis/moments.mjs <track>` prints those; look there before giving a scene a time.
- When a baked file in `data/` changes, raise the version constant (`V`) in the module that fetches it.
- `fwidth` and derivatives work only in fragment shaders. Never raise a possibly negative number to a power: one bad vertex shows as a white chip.
