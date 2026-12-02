import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Card, { Segmented } from './Card';
import { TipBox, TipCloseProvider, useTapTip } from './ChartTooltip';
import { periodTotals, type Metric, type Unit } from '../lib/stats';
import { fmtAxis, fmtMeasure, fmtPeriod, fmtPeriodShort, niceStep } from '../lib/format';
import { usePalette } from '../lib/theme';
import type { Play } from '../lib/types';

interface Props {
  plays: Play[];
  from: string;
  to: string;
  metric: Metric;
  unit: Unit;
}

type Mode = 'total' | 'perDay';

/** Plays or hours listened for each month or year: the total, or the average per day. */
export default function DailyChart({ plays, from, to, metric, unit }: Props) {
  const [mode, setMode] = useState<Mode>('total');
  const pal = usePalette();
  const tip = useTapTip();
  const data = useMemo(() => periodTotals(plays, from, to, unit, metric), [plays, from, to, unit, metric]);
  const ticks = useMemo(() => {
    const max = Math.max(0, ...data.map((d) => d[mode]));
    const step = metric === 'plays' && mode === 'total' ? Math.max(1, niceStep(max)) : niceStep(max);
    const out: number[] = [0];
    while (out[out.length - 1] < max - 1e-9) out.push(+(out[out.length - 1] + step).toFixed(6));
    if (out.length === 1) out.push(step);
    return out;
  }, [data, metric, mode]);

  const what = metric === 'plays' ? 'Plays' : 'Hours listened';
  const fmtVal = (v: number, m: Mode) =>
    metric === 'plays' && m === 'perDay' ? `${v.toFixed(1)} plays` : fmtMeasure(v, metric);

  return (
    <Card
      wide
      title={mode === 'total' ? `${what} per ${unit}` : `${what} per day`}
      subtitle={mode === 'total' ? `Total for each ${unit}.` : `Daily average for each ${unit}, counting days with no listening.`}
      controls={
        <Segmented
          label="Show"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'total', label: `Total per ${unit}` },
            { value: 'perDay', label: 'Daily average' },
          ]}
        />
      }
    >
      <div className="chart" style={{ height: 280 }}>
        <TipCloseProvider value={tip.close}>
          <ResponsiveContainer>
            <LineChart {...tip.chartProps} data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={pal.grid} vertical={false} />
              <XAxis
                dataKey="period"
                stroke={pal.axis}
                tick={{ fontSize: 12, fill: pal.axis }}
                tickLine={false}
                minTickGap={unit === 'month' ? 30 : 4}
                tickFormatter={fmtPeriodShort}
              />
              <YAxis
                stroke={pal.axis}
                tick={{ fontSize: 12, fill: pal.axis }}
                tickLine={false}
                axisLine={false}
                width={56}
                domain={[0, ticks[ticks.length - 1]]}
                ticks={ticks}
                tickFormatter={(v: number) => fmtAxis(v, metric)}
              />
              <Tooltip
                {...tip.tooltipProps}
                cursor={{ stroke: pal.axis, strokeDasharray: '3 3' }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const p = payload[0].payload as (typeof data)[number];
                  return (
                    <TipBox
                      title={fmtPeriod(p.period)}
                      rows={[
                        { label: `Total`, value: fmtVal(p.total, 'total'), color: mode === 'total' ? pal.series[0] : undefined },
                        { label: 'Per day', value: fmtVal(p.perDay, 'perDay'), color: mode === 'perDay' ? pal.series[0] : undefined },
                      ]}
                    />
                  );
                }}
              />
              <Line
                type="monotoneX"
                dataKey={mode}
                stroke={pal.series[0]}
                strokeWidth={2}
                dot={data.length <= 24 ? { r: 3, fill: pal.series[0], strokeWidth: 0 } : false}
                activeDot={{ r: 4, stroke: pal.surface, strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </TipCloseProvider>
      </div>
    </Card>
  );
}
