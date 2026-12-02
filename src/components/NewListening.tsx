import { useMemo, type ReactNode } from 'react';
import Card from './Card';
import Thumb from './Thumb';
import { fmtInt, fmtMonth, fmtPeriod } from '../lib/format';
import { HOUR_MS, isGenreDim, newListening, type Dim, type GenreMap, type Metric, type Ranked, type Unit } from '../lib/stats';
import type { Kind, Play } from '../lib/types';

interface Props {
  /** Plays across all time, so "new" really means first heard ever. */
  allPlays: Play[];
  from: string;
  to: string;
  /** The range covers all the history, so describe its last month or year instead. */
  allTime: boolean;
  /** How the rest of the app names the range: '2026', 'All time', 'Jan 3 – Mar 4'. */
  rangeLabel: string;
  by: Dim;
  metric: Metric;
  unit: Unit;
  kind: Kind;
  genres?: GenreMap;
  showThumbs: boolean;
}

const SINGULAR: Record<Dim, { music: string; podcast: string }> = {
  artist: { music: 'artist', podcast: 'show' },
  track: { music: 'song', podcast: 'episode' },
  album: { music: 'album', podcast: 'album' },
  genre: { music: 'genre', podcast: 'genre' },
  subgenre: { music: 'sub-genre', podcast: 'sub-genre' },
  decade: { music: 'decade', podcast: 'decade' },
};

const minutes = (hours: number) => fmtInt((hours * HOUR_MS) / 60_000);
/** "1,250 minutes (20.8 hours)" */
const minutesAndHours = (hours: number) => {
  const h = hours >= 100 ? fmtInt(hours) : hours.toFixed(1);
  return `${minutes(hours)} minutes (${h} ${h === '1.0' ? 'hour' : 'hours'})`;
};

function Name({ r, by }: { r: Ranked; by: Dim }) {
  return (
    <strong>
      {r.label}
      {by === 'track' || by === 'album' ? <span className="muted"> by {r.sub}</span> : null}
    </strong>
  );
}

function Pic({ r, by, show }: { r: Ranked; by: Dim; show: boolean }) {
  if (!show || isGenreDim(by) || by === 'decade') return null;
  if (by === 'artist') return <Thumb kind="artist" artist={r.artist} label={r.label} />;
  return r.album ? <Thumb kind="album" artist={r.artist} album={r.album} label={r.album} /> : null;
}

function Block({ heading, r, by, show, children }: { heading: string; r: Ranked | null; by: Dim; show: boolean; children: ReactNode }) {
  return (
    <div className="nl-block">
      <h3>{heading}</h3>
      <div className="nl-row">
        {r && <Pic r={r} by={by} show={show} />}
        <p>{children}</p>
      </div>
    </div>
  );
}

/** What's being described, and what its average is called ('yearly', 'monthly', or null for an odd length). */
function describe(from: string, to: string, allTime: boolean, rangeLabel: string, unit: Unit) {
  if (allTime) {
    const period = unit === 'month' ? to.slice(0, 7) : to.slice(0, 4);
    return { from: unit === 'month' ? `${period}-01` : `${period}-01-01`, when: fmtPeriod(period), avg: unit === 'month' ? 'monthly' : 'yearly' };
  }
  if (/^\d{4}$/.test(rangeLabel)) return { from, when: rangeLabel, avg: 'yearly' };
  const [y, m] = to.split('-').map(Number);
  const monthEnd = `${to.slice(0, 7)}-${new Date(y, m, 0).getDate()}`;
  if (from.slice(0, 7) === to.slice(0, 7) && from.endsWith('-01') && to === monthEnd) {
    return { from, when: fmtMonth(from.slice(0, 7)), avg: 'monthly' };
  }
  return { from, when: rangeLabel, avg: null };
}

export default function NewListening({ allPlays, from, to, allTime, rangeLabel, by, metric, unit, kind, genres, showThumbs }: Props) {
  const d = describe(from, to, allTime, rangeLabel, unit);
  const res = useMemo(() => newListening(allPlays, d.from, to, by, metric, genres), [allPlays, d.from, to, by, metric, genres]);
  const noun = SINGULAR[by][kind];
  const when = d.when;
  const them = by === 'artist' && kind === 'music' ? 'them' : 'it';
  const amount = (v: number) => (metric === 'plays' ? `${fmtInt(v)} ${Math.round(v) === 1 ? 'time' : 'times'}` : minutesAndHours(v));
  const { fresh, growth } = res;

  return (
    <Card
      wide
      title={`New listening in ${when}`}
      subtitle={
        allTime
          ? `The last ${unit} of your history, compared with everything before it. Pick a year or dates to see another stretch.`
          : 'The selected dates, compared with everything you listened to before them.'
      }
    >
      <div className="nl">
        <Block heading={`Biggest new ${noun}`} r={fresh} by={by} show={showThumbs}>
          {fresh ? (
            <>
              In {when} you discovered <Name r={fresh} by={by} />, and{' '}
              {metric === 'plays' ? `played ${them} ${amount(fresh.value)}` : `listened for ${amount(fresh.value)}`}.
            </>
          ) : (
            <span className="muted">Nothing you hadn't heard before.</span>
          )}
        </Block>
        <Block heading="Biggest growth" r={growth} by={by} show={showThumbs}>
          {growth ? (
            <>
              {metric === 'plays' ? 'You played ' : 'You listened to '}
              <Name r={growth} by={by} /> {metric === 'plays' ? amount(growth.value) : `for ${amount(growth.value)}`} in {when},{' '}
              {fmtInt(growth.pct)}% more than {d.avg ? `your previous ${d.avg} average` : 'your previous average for a stretch this long'}.
            </>
          ) : (
            <span className="muted">
              {res.daysBefore ? 'Nothing you already knew grew compared with before.' : 'There is no earlier listening to compare with.'}
            </span>
          )}
        </Block>
      </div>
    </Card>
  );
}
