// Keeps narrative/ (one file per track) true to the music and to the code.
//   node analysis/narrative.mjs          checks every file, and says what does not fit
//   node analysis/narrative.mjs --write  also writes the facts at the head of each file again
// What it checks: the facts (start, length, tempo, scene) against data/ and src/core/clips.js; that every time is inside the
// track and in order; and that a line that says *the drop*, *the kick stops* or *the kick returns* has the time it really happens.
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { tracks, moments, clock } from "./moments.mjs";
const root = new URL("../", import.meta.url), at = (f) => new URL(f, root), write = process.argv.includes("--write"), NEAR = 1.6;
const clips = [...readFileSync(at("src/core/clips.js"), "utf8").matchAll(/(?:artist: "([^"]*)", )?title: "([^"]*)", look: "([^"]*)", name: "([^"]*)"/g)].map(([, artist, title, look, name]) => ({ artist, title, look, name }));
const sec = (s) => s.split(":").reduce((a, b) => a * 60 + +b, 0), files = readdirSync(at("narrative/")).filter((f) => /^\d\d-.*\.md$/.test(f)); let bad = 0;
const say = (f, m) => { bad += 1; console.log(`${f}: ${m}`); };
for (const t of tracks) {
  const f = files.find((x) => +x.slice(0, 2) === t.number); if (!f) { say(`track ${t.number}`, "has no file"); continue; }
  let s = readFileSync(at("narrative/" + f), "utf8"); const m = moments(t), clip = clips.find((c) => c.artist === t.artist && c.title === t.title), scene = (s.match(/<!-- scene: (\S+) -->/) || [])[1];
  const want = clip ? (clip.look === "sleeves" ? `src/looks/sleeves/${clip.name}.js` : `src/looks/${clip.look}.js`) : "src/looks/prism-v2.js";
  if (scene !== want || !existsSync(at(want))) say(f, `the scene is ${want}, not ${scene}`);
  const facts = `<!-- facts: written by analysis/narrative.mjs -->\n# ${t.number}. ${t.title}${t.artist ? ` (${t.artist})` : ""}\n\nIn the mix: ${clock(t.start)} to ${clock(t.end)}, ${clock(t.duration)} long, ${m.bpm.join(" to ")} bpm. Scene: [${want}](../${want}).\n\nKick: ${m.gaps.length ? `none at ${m.gaps.map(([a, b]) => `${clock(a)} to ${clock(b)}`).join(", ")}` : "all the way through"}. Drops: ${m.drops.length ? m.drops.map(clock).join(", ") : "none"}.\n<!-- /facts -->`;
  const old = (s.match(/<!-- facts[\s\S]*?<!-- \/facts -->/) || [])[0];
  if (old !== facts) { if (write) { s = s.replace(old, () => facts); writeFileSync(at("narrative/" + f), s); } else say(f, "its facts are out of date (run with --write)"); }
  let last = -1; const starts = m.gaps.map((g) => g[0]), ends = m.gaps.map((g) => g[1]);
  for (const line of s.match(/^- \*\*\d+:\d\d\*\*.*$/gm) || []) {
    const x = sec(line.match(/\d+:\d\d/)[0]); if (x < last) say(f, `${clock(x)} is out of order`); last = x;
    for (const y of line.match(/\b\d+:\d\d\b/g)) if (sec(y) > t.duration + 0.5) say(f, `${y} is after its end`);
    for (const [word, list] of [["the drop", m.drops], ["the kick stops", starts], ["the kick returns", ends]]) if (line.includes(`*${word}*`) && !list.some((e) => Math.abs(e - x) <= NEAR)) say(f, `${word} is not at ${clock(x)} (${list.map(clock).join(", ") || "there is none"})`);
  }
  for (const [word, list] of [["drop", m.drops], ["stop", starts.filter((e) => e > 1)]]) for (const e of list) if (![...s.matchAll(/^- \*\*(\d+:\d\d)\*\*/gm)].some((q) => Math.abs(sec(q[1]) - e) <= NEAR)) say(f, `says nothing of the ${word} at ${clock(e)}`);
}
console.log(bad ? `${bad} to look at` : `${files.length} files, all in sync with the music map and the code`); process.exit(bad ? 1 : 0);
