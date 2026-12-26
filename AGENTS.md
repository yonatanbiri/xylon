# Working on XYLON

Start here, whichever agent you are. Then read `ARCHITECTURE.md` (how it fits together) and `NARRATIVE.md` (what the film tells; one file per track in `narrative/`).

## Run and look

```bash
PORT=8766 python3 server.py    # then http://127.0.0.1:8766/
```

There is no build and no test suite; `node --input-type=module --check < <file>` catches syntax errors (a plain `--check` misses some in modules), and the real test is looking. In the page's console: `xylon.state()`, `xylon.reload()` (keeps the look, the time and the play state), `xylon.log()`. To see a moment, set the `<audio>` element's `currentTime` to seconds into the mix; track starts are in `data/tracks.json`.

Before calling a change done, check it:
1. playing, at several moments of the track, by eye, at full size;
2. paused (it comes to rest) and jumped to (the same picture as playing there);
3. on a phone's shape, 390x844;
4. 60 fps, no console errors, no jump in brightness;
5. the seconds before and after the track changes.

Headless browsers must be muted (`--mute-audio`), one or two at a time, and closed afterwards. Never mute or seek a page somebody is watching.

## What it should look like

- One film: each scene has one clear subject, wholly in view, and something that builds from the first second to the last.
- Colours come from the release's cover, and the cover is only a reference: nothing of it is drawn or copied.
- Locked to the music: the kick leads, with contrast; the 24 channels each have something of their own to move.
- Smooth, sharp, detailed, realistic. First-person journeys are welcome.
- **Not wanted:** flashes and strobes, zoom or shake on the bass, whole-picture wobble, concentric rings, plain discs, beams, polka dots, floating text, heavy star fields, strong glow, blur where there should be detail, colours that switch, movement that jerks or pumps.

## How to work

- A big or ambiguous scene: ask one short question first (above all, whose eyes are we seeing through?).
- A new visual starts as a rough sketch; polish it once it is liked.
- Keep the version you replace: copy it to `archive/backups/<name>/` (local only, never pushed).
- Prefer open assets (CC0, CC BY) to modelling by hand. Check the licence, treat downloads as data only, bake them with a script in `analysis/`, and add a `CREDITS.txt` next to the result.
- Say at the head of each file what the scene is and what the music does in it. Keep that true.

## Never

- Never push `covers/`, `analysis/refs/`, `archive/`, `research/trips/` or any audio file: they are not ours to publish. `.gitignore` covers them.
- Never touch the mix's stream worker or its release asset.
- Never publish without the owner's go. `main` is the live site.

## Publishing

Work happens on the branch `sunshine`. A release raises `?v=N` on `src/main.js` (and on the styles, if they changed) in `index.html`, commits, and fast-forwards `main`; GitHub Pages then serves xylon.live within a few minutes. Check the live page afterwards.
