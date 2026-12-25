# XYLON

An audio-reactive visualizer for the XYLON mix (90s goa / psytrance, 29 tracks, 1:52:50), built for a ceiling projection.

**Run:** double-click `start.command`, or run `python3 server.py` and open http://127.0.0.1:8765. The server serves this folder, plus the mix at `/mixV3.wav` with byte ranges so seeking works: the site's master `../mixtape V3 - xylon.wav`, or the plain render `../mixtape V3.wav` if the master is missing. `PORT=8766 python3 server.py` runs a second copy.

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
  main.js             wires the app and UI together; opens on Prism V2
  core/               no DOM, no drawing
    app.js            the frame loop: levels -> rest -> look.frame -> tracks -> "tick";
                      steps the resolution down if a device can't keep up
    audio.js          playback straight from <audio> (keeps going locked or in the background),
                      pause/play fades, stall recovery, the listening copy, sync nudge ([ ] { } \)
    music.js          precomputed music map (kicks, bands, sections, drops, tempo), and the
                      texture it stands in with where there is no listening copy (Safari, Firefox)
    listen.js         live analyser + music map -> the levels every look reads
    spectrum.js       24 log bands from the live FFT (or from the map)
    accents.js        each band against its own recent level: what just changed, instant attack (Prism, Ember and Canopy lock to the hits with it)
    tracks.js         track list and current track
    settings.js       per-look slider settings (saved), CONTROLS mapping
    drive.js          Dynamic mode: the music drives the slider values
    sigil.js          the point net sampled from assets/sigil.jpg
    util.js           clamp, smoothstep, store, formatTime, fetchData (retries)...
    clips.js          per-track clips: a track's opening played by its look (Electric Universe: Ember)
    log.js            the event log: errors, playback, stream, tracks, looks, slow frames
  gfx/
    three-stage.js    the one shared Three.js renderer of the V2s (made on the first pick, kept), the
                      beat helper (thump, kicks, energy, drop), springs, freeScene
    flavour.js        per-track colour flavour, blended on track change
    inks.js           OKLCH UV inks and analogous ink sets
    space.js          Relic's flight: dust, nebula, warp streaks
    deep-sky.js       Relic's background: deep-space scenes after photographs, drawn procedurally
    planets.js        passing planets and moons (eleven surfaces, each one varied) and the stars
    xbot.js           the X Bot body (Sunshine's dancer), fetched once and shared: Holy Men, Relic's pilot
  looks/
    index.js          the Visuals menu: order, controls, defaults per look; each look's module loads
                      only when it is picked, and the rest are fetched quietly once the first is up
    prism-v2.js       Prism V2
    ember-v2.js       Ember V2: a field of glowing tiles that morph from one pagan relief to the next
    pagan/            Ember's library: deities.js, more.js (figures drawn as code), reliefs.js (the atlas),
                      order.js (the cleanest morph order, computed offline)
    canopy-v2.js      Canopy V2: sailing a sunset sea toward the sun; the sky plays the music
    relic-v2.js       Relic V2: a lit sculpture flying through deep space, a tiny pilot in a glass core
    relic/shapes.js   Relic's endless shape families
    fold-v2.js        Fold V2
    portal-v2.js      Portal V2: the geodesic dome seen from below, hanging overhead (K.U.R.O. palette)
    holy-men.js       Holy Men: the sleeve as a scene: a chrome man beneath a giant scanned head worn by 200 men
    holy/place.js     where everything stands, in the sleeve's own pixels; the arch as mirrors and glass see it
    holy/man.js       the chrome man (holy/relief.js: his fine modelling); holy/studio.js: the light he reflects
    holy/arch.js      the arch's fibres; holy/glass.js: the pink spheres; holy/bolts.js: the electricity
    holy/scan.js      Holy Men's head: the scan, its skin in the sleeve's colours, the change from man to man
    holy/men.js       the 200 men as numbers, and how each reshapes the scan
    sunshine.js       Sunshine: a 3D dance floor after the California Sunshine cover (own renderer): four
                      patterned mannequins dancing motion capture locked to the kick, in formations
                      that change with the phrases; two PA stacks whose drivers move like a real
                      system's; leaping dolphins; a day cycle. P walks you onto the floor (W A S D,
                      mouse to look)
    sunshine/world.js Sunshine's scene: sky, floor, speakers, dolphins, skins, lights, day cycle
    archive/          the V1s (Prism and Canopy in swarm.js, Ember, Relic, Portal, Fold, with
                      points-gl.js), open only with ?v1
  ui/                 dom, icons, chrome (auto-hide, panels), timeline, transport,
                      volume, playlist, ident, visuals panel, overlay, keys,
                      session (lock screen and media keys), pull (pull to refresh),
                      logview (the event log on screen, #log), loading (the seed that
                      grows with the download, ~10 s of the mix; the stream status after a play)
data/                 tracks.json, music.json/bin, envelope.json/bin; sunshine/ (body and dances, baked)
vendor/three/         Three.js r188 (MIT), for the V2s, Holy Men and Sunshine
assets/sigil.jpg      the point source for the V1 point looks and Relic
analysis/             offline scripts that build data/ from the WAV
research/             canopy board, VJ art board, stage and mapping notes
archive/legacy-app/   the previous app and every restore-v* build, untouched
```

## Adding a look

Write `src/looks/<name>.js` exporting `create<Name>(app)`, returning `{ look, frame(levels), resize, play, track, key, dispose }` (a 3D look draws through `threeStage(app)`, see `portal-v2.js`). Parts only that look uses go in a folder named after it. Then add an entry to `ALL` in `src/looks/index.js` with the sliders it uses, its Reset defaults and `load: () => import("./<name>.js").then((m) => m.create<Name>)`. A track that should open with it gets a line in `CLIPS` (`src/core/clips.js`).

## Playback

The mix plays straight from the `<audio>` element, so it keeps playing with the phone locked or the
browser in the background; the lock screen shows the track with play, pause, previous and next track.
The visuals listen to a copy of the sound (`captureStream`, Chrome/Edge/Android); Safari and Firefox
have none and draw that texture from the music map, so every browser follows the same kicks and bands.
Pause and play fade over a fifth of a second, and a stream that stalls is reopened where it stopped.
On touch screens, drag down on the visual to refresh.

## Event log

Everything that matters for a bug report is logged as it happens and kept across reloads in the
browser (last 500 events): uncaught errors, failed loads and retries, play/pause requests, system
pauses, stream errors, stalls and reopens, track and look changes, resolution steps, long frames and
crashed frames (a look that throws no longer stops the loop). Shift+D downloads it; on a phone open
`xylon.live/#log` to read, copy or save it; in the console, `xylon.log()`.

## Keys

Space play/pause · F fullscreen · V visuals · L tracks · M mute · Esc close · `[` `]` sync −/+10 ms · `{` `}` ±50 ms · `\` reset sync · C canopy ink (swarm looks) · P walk mode in Sunshine (W A S D or arrows, mouse to look, Esc frees the pointer) · Shift+D save the event log.

## Rebuilding the music map

```
node analysis/bands.mjs "../mixtape V3.wav" <workdir>
# raise the band envelopes by 6.09 dB (x2.0158) in <workdir>/bands.bin, see below
node analysis/structure.mjs <workdir> data/tracks.json
node analysis/export-music.mjs <workdir> data/tracks.json data
node analysis/kicks.mjs "../mixtape V3.wav" data/music.json --write
```

The map is built from the plain render `mixtape V3.wav`. V3 is V1's mix rendered 6.09 dB lower (V1 clipped; V3
peaks at 0 dBFS cleanly), up to 1:45:21; there about 113 s of Vertigo's tail were cut, and Seratonin Sunrise
and Specimen carry audio fixes. The analysis gates kicks at an absolute level (−36 dB), so the band envelopes
are raised by 6.09 dB first: the first 1:22:40 then give the same kicks (within 1 ms), drops and sections as
the V1 map did. `data/envelope.bin` (40 Hz loudness, the scale the per-track `rms*` values use) is measured
on the plain V3 render too. Track starts 22–29 are the cue times the user gave.

**The hosted master.** `mixtape V3 - xylon.wav` is the plain render raised 7.5 dB into a lookahead limiter
that works on true peaks (4× oversampled): −10 LUFS integrated, −1 dBTP, about as loud as V1 was but without
its clipping, so the mix is full on headphones with the player at its default full volume. Same length and
sample positions as the plain render, so the map fits both.

## Credits

Sunshine is made after the cover of *California Sunshine* (Miko & Har-El). Its dancers move to motion
capture from the CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, created with funding from
NSF EIA-0196217), in the BVH conversion by B. Hahne (cgspeed). The body is Mixamo's X Bot (Adobe), baked
into `data/sunshine` by `analysis/sunshine-bake.mjs`. 3D by Three.js (MIT licence, `vendor/three/LICENSE`).
The speakers work like a Funktion-One Evo 6 system (bands from Funktion-One's published specifications).

Holy Men's head is made from "Infinite, 3D Head Scan" by Lee Perry-Smith (Infinite-Realities, ir-ltd.net), licensed
under CC BY 3.0, based on a work at www.triplegangers.com; changed here (see `data/holy/CREDITS.txt`), baked by
`analysis/holy-bake.py`. The chrome man's body comes from MakeHuman's base mesh (CC0), baked by
`analysis/holy-man-bake.mjs`; the studio he reflects is "Studio Small 09" from Poly Haven (CC0).
Juno's head of faces is made from the 3D scan "Head of Buddha" (1998.22), Fralin Museum of Art, University of
Virginia (CC0, https://doi.org/10.18130/V3/NCPOAE), unwrapped and baked by `analysis/juno-unwrap.mjs` and
`analysis/juno-bake.mjs` (see `data/juno/CREDITS.txt`).
Ever Rest's cave, Tetragrammaton's temple and Four Dimensional's valley use CC0 scans from Poly Haven, CC0 silhouettes
from PhyloPic, CC0 photographs from the Cleveland Museum of Art and public elevation data (Terrain Tiles on AWS, by
Mapzen, from SRTM and others); each is listed in `data/cave`, `data/temple` and `data/desert` (`CREDITS.txt`).
The stars over Whirlrain of Fire are the Yale Bright Star Catalogue's (see `data/sky/CREDITS.txt`).

## Hosting (xylon.live)

The site is static and is meant to be served by GitHub Pages from `main` of an `xylon` repo on
your GitHub account (custom domain in `CNAME`). DNS at GoDaddy: four A records for `@` to
185.199.108.153, .109.153, .110.153, .111.153 and a CNAME `www` to `<your-account>.github.io`.
Pages lets browsers keep each file for 10 minutes, so every release raises `?v=` on the styles and
`src/main.js` in `index.html`: a phone that kept the old page never pairs it with new files, or the reverse.

The mix is not in the repo (1.23 GB). It is published as the asset `mixV1.wav` of the GitHub release
`mix` (the name the worker asks for; since 2026-12-23 the asset holds `mixtape V3 - xylon.wav`) and streamed
to the hosted player through `https://xylon-mix.savory-channel.workers.dev/mixV3.wav`, which adds CORS and
byte ranges so seeking and the visuals work. The worker ignores the path, so the page's path only names the
version and keeps browser caches of different versions apart. Locally, `server.py` serves the same master. If the hosted mix cannot be loaded, the start screen offers
"Choose the mix file". Push to `main` to update the site.
