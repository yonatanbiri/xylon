# XYLON

An audio-reactive visualizer for the XYLON mix (90s goa / psytrance, 29 tracks, 1:56:20), built for a ceiling projection.

**Run:** double-click `start.command`, or run `python3 server.py` and open http://127.0.0.1:8765. The server serves this folder, plus the mix at `/mixV3.wav` with byte ranges so seeking works: the site's master `../mixtape V3 - xylon.wav`, or the plain render `../mixtape V3.wav` if the master is missing. `PORT=8766 python3 server.py` runs a second copy.

## Where things are

- `ARCHITECTURE.md`: how it is built, every folder, how to add a look or a scene.
- `AGENTS.md`: how to work on it (checks, taste, publishing); `CLAUDE.md` points there.
- `NARRATIVE.md`: the film, track by track.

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

3D by Three.js (MIT, `vendor/three/LICENSE`). Each folder in `data/` that holds other people's work has a `CREDITS.txt`.

- **Dancers** (Age of Innocence, Breathe, Seratonin Sunrise): recorded routines from the AIST++ Dance Motion Dataset, Google LLC,
  CC BY 4.0, changed here (R. Li, S. Yang, D. A. Ross, A. Kanazawa, ICCV 2021; S. Tsuchida, S. Fukayama, M. Hamasaki, M. Goto, ISMIR 2019).
- **Bodies**: MakeHuman's base mesh and shapes (CC0): the shadow dancers, the outlined dancer, the chrome man of Desert Storm, the figure of
  Polivoks. The robots of Breathe are Mixamo's X Bot (Adobe). That scene is made after the cover of *California Sunshine* (Miko & Har-El);
  its speakers follow Funktion-One's published specifications for the Evo 6.
- **Holy Men's head**: "Infinite, 3D Head Scan" by Lee Perry-Smith (Infinite-Realities, ir-ltd.net), CC BY 3.0, based on a work at
  www.triplegangers.com, changed here. His studio is "Studio Small 09", Poly Haven (CC0).
- **Juno's head**: "Head of Buddha" (1998.22), Fralin Museum of Art, University of Virginia (CC0, https://doi.org/10.18130/V3/NCPOAE).
- **Ever Rest's cave, Tetragrammaton's temple, Four Dimensional's valley**: scans from Poly Haven (CC0), silhouettes from PhyloPic (CC0 or
  public domain), sculptures from the Cleveland Museum of Art (CC0), elevation from Terrain Tiles on AWS (Mapzen, from SRTM and others).
- **The sun**: NASA/SDO and the AIA, EVE and HMI science teams. **The moon**: NASA's Scientific Visualization Studio, CGI Moon Kit.
  **The stars** over Whirlrain of Fire: the Yale Bright Star Catalogue.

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
