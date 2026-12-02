import { useMemo } from 'react';
import Card from './Card';
import Thumb from './Thumb';
import type { StoryPage } from './Share';
import { fmtMeasure, fmtMonth } from '../lib/format';
import { topPerPeriod, type Focus, type Metric, type Ranked, type Unit } from '../lib/stats';
import type { Play } from '../lib/types';

interface Props {
  plays: Play[];
  from: string;
  to: string;
  metric: Metric;
  showThumbs: boolean;
  onPick: (focus: Focus) => void;
  isMusic: boolean;
  unit: Unit;
}

function Cell({
  r,
  kind,
  metric,
  showThumbs,
  onPick,
}: {
  r: Ranked | null;
  kind: 'artist' | 'album' | 'track';
  metric: Metric;
  showThumbs: boolean;
  onPick: (focus: Focus) => void;
}) {
  if (!r) return <td className="pt-empty">–</td>;
  return (
    <td>
      <button className="pt-item" onClick={() => onPick({ by: kind, key: r.key, label: r.label })} title={`Focus on ${r.label}`}>
        {showThumbs &&
          (kind === 'artist' ? (
            <Thumb kind="artist" artist={r.artist} label={r.label} />
          ) : r.album ? (
            <Thumb kind="album" artist={r.artist} album={r.album} label={r.album} />
          ) : null)}
        <span className="pt-text">
          <span className="pt-label">{r.label}</span>
          <span className="pt-sub">
            {r.sub && `${r.sub} · `}
            {fmtMeasure(r[metric], metric)}
          </span>
        </span>
      </button>
    </td>
  );
}

function Art({ r, kind }: { r: Ranked; kind: 'artist' | 'album' | 'track' }) {
  return kind === 'artist' ? (
    <Thumb kind="artist" artist={r.artist} label={r.label} />
  ) : (
    <Thumb kind="album" artist={r.artist} album={r.album} label={r.album || r.label} />
  );
}

/** Story card version: one row per period for one of artist, album or song, with full names and pictures. */
function StoryPeriodList({
  rows,
  kind,
  label,
  metric,
  showThumbs,
}: {
  rows: ReturnType<typeof topPerPeriod>;
  kind: 'artist' | 'album' | 'track';
  label: (p: string) => string;
  metric: Metric;
  showThumbs: boolean;
}) {
  const shown = rows.filter((r) => r[kind]);
  if (!shown.length) return <p className="empty">Nothing in this range.</p>;
  const size = shown.length <= 6 ? 'big' : shown.length <= 10 ? 'mid' : 'small';
  return (
    <ol className={`spl ${size}`}>
      {shown.map((r) => {
        const it = r[kind]!;
        return (
          <li key={r.period}>
            <span className="spl-when">{label(r.period)}</span>
            {showThumbs && <Art r={it} kind={kind} />}
            <span className="spl-text">
              <span className="spl-name">{it.label}</span>
              <span className="spl-sub">
                {kind !== 'artist' && it.sub && `${it.sub} · `}
                {fmtMeasure(it[metric], metric)}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function PeriodTable({ plays, from, to, metric, showThumbs, onPick, isMusic, unit }: Props) {
  const rows = useMemo(() => topPerPeriod(plays, from, to, unit, metric), [plays, from, to, unit, metric]);
  const label = (period: string) => (unit === 'month' ? fmtMonth(period) : period);
  // Sharing makes one card each for artists, albums and songs; all three never fit on one.
  const kinds = (isMusic ? ['artist', 'album', 'track'] : ['artist', 'track']) as ('artist' | 'album' | 'track')[];
  const names = { artist: isMusic ? ['Artists', 'artist'] : ['Shows', 'show'], album: ['Albums', 'album'], track: isMusic ? ['Songs', 'song'] : ['Episodes', 'episode'] };
  const storyPages: StoryPage[] = kinds.map((k) => ({
    tab: names[k][0],
    title: `Top ${names[k][1]} of each ${unit}`,
    content: <StoryPeriodList rows={rows} kind={k} label={label} metric={metric} showThumbs={showThumbs} />,
  }));

  return (
    <Card
      wide
      storyPages={storyPages}
      title={`Top of each ${unit}`}
      subtitle={`Your top ${isMusic ? 'artist, album and track' : 'show and episode'} for every ${unit} in the selected range, by ${
        metric === 'plays' ? 'plays' : 'time'
      }. Click one to focus on it.`}
    >
      <div className="pt-wrap">
        <table className="pt">
          <thead>
            <tr>
              <th>{unit === 'month' ? 'Month' : 'Year'}</th>
              <th>{isMusic ? 'Top artist' : 'Top show'}</th>
              {isMusic && <th>Top album</th>}
              <th>{isMusic ? 'Top track' : 'Top episode'}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.period}>
                <th scope="row">
                  {label(r.period)}
                  <span className="pt-sub">{fmtMeasure(r[metric], metric)}</span>
                </th>
                <Cell r={r.artist} kind="artist" metric={metric} showThumbs={showThumbs} onPick={onPick} />
                {isMusic && <Cell r={r.album} kind="album" metric={metric} showThumbs={showThumbs} onPick={onPick} />}
                <Cell r={r.track} kind="track" metric={metric} showThumbs={showThumbs} onPick={onPick} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
