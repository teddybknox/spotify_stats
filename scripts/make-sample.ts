/**
 * Builds public/sample-data.zip: the "try it with sample data" export on the landing page.
 *
 * Usage: npx tsx scripts/make-sample.ts <export.zip | folder | Streaming_History_Audio_*.json> ...
 *
 * Keeps plays from Jan 1, 2021 through 2026-11-30 (UTC), and only the fields the app reads, so no IP address,
 * country, device or other account details end up on the site.
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { strToU8, unzipSync, zipSync } from 'fflate';

// Spotify times are UTC. Starting at 10:00 UTC (midnight in Hawaii) means the sample opens on Jan 1, 2021
// in every US time zone instead of showing a few New Year's Eve plays on Dec 31, 2020.
const FROM = '2021-01-01T10:00:00Z';
const TO = '2026-12-01T00:00:00Z';
const KEEP = [
  'ts',
  'ms_played',
  'master_metadata_track_name',
  'master_metadata_album_artist_name',
  'master_metadata_album_album_name',
  'episode_name',
  'episode_show_name',
  'skipped',
] as const;
const AUDIO = /Streaming_History_Audio_.*\.json$|endsong_\d+\.json$/i;

const texts: string[] = [];
const take = (path: string) => {
  if (statSync(path).isDirectory()) return readdirSync(path).forEach((f) => take(join(path, f)));
  if (/\.zip$/i.test(path)) {
    const entries = unzipSync(readFileSync(path), { filter: (f) => AUDIO.test(f.name) && !f.name.includes('__MACOSX') });
    for (const data of Object.values(entries)) texts.push(new TextDecoder().decode(data));
  } else if (AUDIO.test(path)) texts.push(readFileSync(path, 'utf8'));
};
process.argv.slice(2).forEach(take);
if (!texts.length) throw new Error('No Streaming_History_Audio files found in the arguments.');

const seen = new Set<string>();
const rows: Record<string, unknown>[] = [];
for (const text of texts) {
  for (const r of JSON.parse(text) as Record<string, unknown>[]) {
    const ts = String(r.ts);
    if (ts < FROM || ts >= TO) continue;
    if (!r.master_metadata_track_name && !r.episode_name) continue;
    const key = `${ts}|${r.ms_played}|${r.master_metadata_track_name ?? r.episode_name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push(Object.fromEntries(KEEP.filter((k) => r[k] != null).map((k) => [k, r[k]])));
  }
}
rows.sort((a, b) => String(a.ts).localeCompare(String(b.ts)));

const zip = zipSync({ 'Streaming_History_Audio_sample.json': strToU8(JSON.stringify(rows)) }, { level: 9 });
writeFileSync('public/sample-data.zip', zip);
console.log(`${rows.length} plays, ${rows[0]?.ts} to ${rows.at(-1)?.ts}, ${(zip.length / 1e6).toFixed(1)} MB`);
