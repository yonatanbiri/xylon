# XYLON

An audio-reactive visualizer for the XYLON mix (90s goa / psytrance, 29 tracks, 1:52:50), built for a ceiling projection.

**Run:** double-click `start.command`, or run `python3 server.py` and open http://127.0.0.1:8765. The server serves this folder, plus `../mixV1.wav` at `/mixV1.wav` with byte ranges so seeking works. `PORT=8766 python3 server.py` runs a second copy.

## Layout

```
index.html            the page: stage, corners, ident card, dock, Visuals and Tracks panels
server.py             static server with range requests
start.command         double-click launcher
styles/
  tokens.css          type, spacing, ink levels, sizes, timings: change the look here
  base.css            reset, .label, .time
  components.css      icon-btn, range, switch, panel, list, btn
  layout.css          stage, corners, ident, dock and timeline, panels, overlay
src/
  main.js             wires the app and UI together; opens on Prism
  core/               no DOM, no drawing
    app.js            the frame loop: levels -> rest -> look.frame -> tracks -> "tick"
    audio.js          audio graph, output-latency offset, sync nudge ([ ] { } \)
    music.js          precomputed music map (kicks, bands, sections, drops, tempo)
    listen.js         live analyser + music map -> the levels every look reads
    spectrum.js       24 log bands from the live FFT
    tracks.js         track list and current track
    settings.js       per-look slider settings (saved), CONTROLS mapping
    drive.js          Dynamic mode: the music drives the slider values
    sigil.js          the point net sampled from assets/sigil.jpg
    util.js           clamp, smoothstep, store, formatTime...
  gfx/
    flavour.js        per-track colour flavour, blended on track change
    points-gl.js      shared WebGL point renderer (MAX blend)
  looks/
    index.js          the Visuals menu: order, controls, defaults per look
    swarm.js          Prism and Canopy
    ember.js          Ember
    relic.js          Relic
    relic-shapes.js   Relic's endless shape families
  ui/                 dom, icons, chrome (auto-hide, panels), timeline, transport,
                      volume, playlist, ident, visuals panel, overlay, keys
data/                 tracks.json, music.json/bin, envelope.json/bin
assets/sigil.jpg      the point source for every look
analysis/             offline scripts that build data/ from the WAV
research/             canopy board, VJ art board, stage and mapping notes
archive/legacy-app/   the previous app and every restore-v* build, untouched
```

## Adding a look

Write `src/looks/<name>.js` exporting `create<Name>(app)`, returning `{ look, frame(levels), resize, play, track, key, dispose }`. Then add an entry to `LOOKS` in `src/looks/index.js`, with the sliders it uses and its Reset defaults.

## Keys

Space play/pause · F fullscreen · V visuals · L tracks · M mute · Esc close · `[` `]` sync −/+10 ms · `{` `}` ±50 ms · `\` reset sync · C canopy ink (swarm looks).

## Rebuilding the music map

```
node analysis/bands.mjs ../mixV1.wav <workdir>
node analysis/structure.mjs <workdir> data/tracks.json
node analysis/export-music.mjs <workdir> data/tracks.json data
```

## Hosting (xylon.live)

The site is static and is meant to be served by GitHub Pages from `main` of an `xylon` repo on
your GitHub account (custom domain in `CNAME`). DNS at GoDaddy: four A records for `@` to
185.199.108.153, .109.153, .110.153, .111.153 and a CNAME `www` to `<your-account>.github.io`.

The mix is not in the repo (1.2 GB). It is published as the GitHub release asset
`mixV1.wav` and streamed to the hosted player through `https://xylon-mix.savory-channel.workers.dev/mixV1.wav`,
which adds CORS and byte ranges so seeking and the visuals work. Locally, `server.py` still
serves `../mixV1.wav`. If the hosted mix cannot be loaded, the start screen offers
"Choose the mix file". Push to `main` to update the site.
