// The music of each track as the map has it: sections, drops and tempo, in the track's own time and in the mix's.
//   node analysis/moments.mjs [number ...]
import { readFileSync } from "node:fs";
const at = (f) => new URL("../data/" + f, import.meta.url);
const tj = JSON.parse(readFileSync(at("tracks.json"))), list = Array.isArray(tj) ? tj : tj.tracks;
const map = JSON.parse(readFileSync(at("music.json")));
export const clock = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };
export const tracks = list.map((t, i) => ({ ...t, number: t.number || i + 1, end: t.start + t.duration }));
export function moments(t) {
  const sections = [];
  for (const s of map.sections) {
    const a = Math.max(s.start, t.start), b = Math.min(s.end, t.end);
    if (b - a < 1) continue;
    const last = sections[sections.length - 1];
    if (last && last.type === s.type) last.to = b - t.start;
    else sections.push({ type: s.type, from: a - t.start, to: b - t.start });
  }
  const drops = map.drops.filter((d) => d >= t.start && d < t.end).map((d) => d - t.start);
  const kicks = map.kicks.filter((k) => k[0] >= t.start && k[0] < t.end).map((k) => k[0] - t.start), gaps = [];
  let from = 0;
  for (const k of [...kicks, t.duration]) { if (k - from > 4) gaps.push([from, k]); from = k; }
  const bpm = [...new Set(map.tempo.filter((x, i) => x.start < t.end && (map.tempo[i + 1] ? map.tempo[i + 1].start : 1e9) > t.start).map((x) => Math.round(x.bpm)))];
  return { sections, drops, gaps, kicks: kicks.length, bpm };
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const want = process.argv.slice(2).map(Number);
  for (const t of tracks) {
    if (want.length && !want.includes(t.number)) continue;
    const m = moments(t);
    console.log(`${t.number} ${t.title} @${clock(t.start)} len ${clock(t.duration)} bpm ${m.bpm.join("/")} kicks ${m.kicks}`);
    console.log("  " + m.sections.map((s) => `${clock(s.from)}-${clock(s.to)} ${s.type}`).join(" | "));
    console.log("  drops " + m.drops.map(clock).join(" ") + "   no kick " + m.gaps.map(([a, b]) => `${clock(a)}-${clock(b)}`).join(" "));
  }
}
