import { useId, useState } from 'react';
import { CHART } from '../dora/palette';

export interface Bar {
  label: string;
  /** Null draws no bar (nothing to measure that week). */
  value: number | null;
  /** Value as words, for the tooltip and the label. */
  text: string;
  group: 'baseline' | 'tracked';
}

interface BarProps {
  title: string;
  /** What the vertical axis counts, e.g. "Deployments per week". */
  unit: string;
  bars: Bar[];
  /** Average of the baseline bars, drawn as a dashed reference line. */
  reference: { value: number; text: string } | null;
  format: (v: number) => string;
  /** The values are counts, so the axis steps in whole numbers. */
  whole?: boolean;
}

/** Round the top of the axis up to a clean number with four or five steps. */
function axis(max: number, whole = false): { top: number; ticks: number[] } {
  if (max <= 0) return { top: 1, ticks: [0, 1] };
  const rough = max / 4;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(whole ? 1 : 0, [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= rough)!);
  const top = Math.ceil(max / step) * step;
  return { top, ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step) };
}

const W = 760;
const H = 310;
const M = { left: 48, right: 16, top: 40, bottom: 44 };

/** Weekly columns: baseline weeks in grey, tracked weeks in blue, baseline average as a dashed line. */
export function BarChart({ title, unit, bars, reference, format, whole }: BarProps) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const plotW = W - M.left - M.right;
  const plotH = H - M.top - M.bottom;
  const { top, ticks } = axis(Math.max(reference?.value ?? 0, ...bars.map((b) => b.value ?? 0)), whole);
  const band = plotW / bars.length;
  const barW = Math.min(24, band - 6);
  const x = (i: number) => M.left + i * band + (band - barW) / 2;
  const y = (v: number) => M.top + plotH - (v / top) * plotH;
  // Where the tracked weeks begin. Zero when there are no baseline bars to set them against.
  const split = Math.max(0, bars.findIndex((b) => b.group === 'tracked'));
  const splitX = M.left + split * band;
  const last = bars.length - 1;
  const hovered = hover !== null ? bars[hover]! : null;

  return (
    <figure className="m-0">
      <div className="overflow-x-auto">
        <div className="relative min-w-[640px]">
          <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-labelledby={`${id}-t ${id}-d`}>
            <title id={`${id}-t`}>{title}</title>
            <desc id={`${id}-d`}>
              Bar graph, one bar per week. {split > 0 ? `${split} baseline weeks, then ` : ''}
              {bars.length - split} tracked weeks.
              {reference ? ` Baseline average ${reference.text}.` : ''} Latest week {bars[last]?.text}. The table below the graph lists every value.
            </desc>

            {ticks.map((t) => (
              <g key={t}>
                <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} stroke={CHART.grid} strokeWidth="1" />
                <text x={M.left - 8} y={y(t) + 4} textAnchor="end" fontSize="12" fill={CHART.inkSoft}>
                  {format(t)}
                </text>
              </g>
            ))}
            <text x={M.left} y={16} fontSize="12" fill={CHART.inkSoft}>
              {unit}
            </text>

            {/* Period labels and the line where tracking began. */}
            {split > 0 && (
              <>
                <line x1={splitX} x2={splitX} y1={M.top - 14} y2={M.top + plotH} stroke={CHART.inkSoft} strokeWidth="1" />
                <text x={splitX - 8} y={M.top - 6} textAnchor="end" fontSize="12" fontWeight="600" fill={CHART.inkSoft}>
                  Baseline
                </text>
                <text x={splitX + 8} y={M.top - 6} fontSize="12" fontWeight="600" fill={CHART.ink}>
                  Tracking began
                </text>
              </>
            )}

            {bars.map((b, i) => {
              if (b.value === null) return null;
              const h = Math.max(1, (b.value / top) * plotH);
              const r = Math.min(4, h, barW / 2);
              const bx = x(i);
              const by = M.top + plotH - h;
              // Rounded at the data end, square at the baseline.
              const d = `M${bx},${by + h} V${by + r} Q${bx},${by} ${bx + r},${by} H${bx + barW - r} Q${bx + barW},${by} ${bx + barW},${by + r} V${by + h} Z`;
              return <path key={i} d={d} fill={b.group === 'baseline' ? CHART.baseline : CHART.tracked} opacity={hover !== null && hover !== i ? 0.55 : 1} />;
            })}

            {reference && (
              <line x1={M.left} x2={W - M.right} y1={y(reference.value)} y2={y(reference.value)} stroke={CHART.inkSoft} strokeWidth="1.5" strokeDasharray="6 4" />
            )}

            {/* One direct label: the latest week. Every value is in the tooltip and the table. */}
            {bars[last]!.value !== null && hover === null && (
              <text x={x(last) + barW / 2} y={y(bars[last]!.value!) - 6} textAnchor="middle" fontSize="12" fontWeight="600" fill={CHART.ink}>
                {format(bars[last]!.value!)}
              </text>
            )}

            <line x1={M.left} x2={W - M.right} y1={M.top + plotH} y2={M.top + plotH} stroke={CHART.inkSoft} strokeWidth="1" />
            {bars.map((b, i) =>
              (i % 4 === 0 && last - i > 1) || i === last ? (
                <text key={i} x={x(i) + barW / 2} y={H - 24} textAnchor={i === last ? 'end' : 'middle'} fontSize="12" fill={CHART.inkSoft}>
                  {b.label}
                </text>
              ) : null,
            )}
            <text x={M.left + plotW / 2} y={H - 4} textAnchor="middle" fontSize="12" fill={CHART.inkSoft}>
              Week beginning
            </text>

            {/* Hover targets: the whole column, so thin bars are easy to hit. */}
            {bars.map((_, i) => (
              <rect key={i} x={M.left + i * band} y={M.top} width={band} height={plotH} fill="transparent" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />
            ))}
          </svg>

          {hovered && hover !== null && (
            <div
              className="pointer-events-none absolute top-1 z-10 -translate-x-1/2 whitespace-nowrap rounded border border-rule bg-white px-2 py-1 text-xs shadow"
              style={{ left: `${Math.min(88, Math.max(12, ((x(hover) + barW / 2) / W) * 100))}%` }}
            >
              <span className="text-ink-soft">
                {hovered.group === 'baseline' ? 'Baseline' : 'Tracked'} · week of {hovered.label}
              </span>
              <br />
              <strong>{hovered.text}</strong>
            </div>
          )}
        </div>
      </div>
      <figcaption className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-soft">
        {split > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm" style={{ background: CHART.baseline }} aria-hidden="true" />
            Baseline weeks (before)
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm" style={{ background: CHART.tracked }} aria-hidden="true" />
          Tracked weeks (since)
        </span>
        {reference && (
        <span className="flex items-center gap-1.5">
          <svg width="22" height="6" aria-hidden="true">
            <line x1="0" x2="22" y1="3" y2="3" stroke={CHART.inkSoft} strokeWidth="1.5" strokeDasharray="6 4" />
          </svg>
          Baseline: {reference.text}
        </span>
        )}
      </figcaption>
    </figure>
  );
}

export interface Slice {
  name: string;
  value: number;
  color: string;
}

/** A pie of a few named parts. The legend beside it carries every name, count and share. */
export function PieChart({ title, slices }: { title: string; slices: Slice[] }) {
  const id = useId();
  const total = slices.reduce((a, s) => a + s.value, 0);
  const R = 70;
  const C = 100;
  const point = (fraction: number, radius: number) => {
    const a = fraction * 2 * Math.PI - Math.PI / 2;
    return [C + radius * Math.cos(a), C + radius * Math.sin(a)] as const;
  };
  const pct = (v: number) => (total ? `${Math.round((v / total) * 100)}%` : '0%');
  let from = 0;
  const parts = slices.map((s) => {
    const share = total ? s.value / total : 0;
    const part = { ...s, share, from, to: from + share };
    from += share;
    return part;
  });

  return (
    <figure className="m-0 flex flex-wrap items-center gap-4">
      <svg viewBox="0 0 200 200" className="h-44 w-44 shrink-0" role="img" aria-labelledby={`${id}-t ${id}-d`}>
        <title id={`${id}-t`}>{title}</title>
        <desc id={`${id}-d`}>Pie chart. {parts.map((p) => `${p.name}: ${p.value} (${pct(p.value)})`).join('. ')}.</desc>
        {parts.map((p) => {
          if (p.share <= 0) return null;
          if (p.share >= 0.9999) return <circle key={p.name} cx={C} cy={C} r={R} fill={p.color} />;
          const [x1, y1] = point(p.from, R);
          const [x2, y2] = point(p.to, R);
          return (
            <path
              key={p.name}
              d={`M${C},${C} L${x1},${y1} A${R},${R} 0 ${p.share > 0.5 ? 1 : 0} 1 ${x2},${y2} Z`}
              fill={p.color}
              // A 2px gap in the surface colour separates the slices.
              stroke="#fff"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          );
        })}
        {parts.map((p) => {
          if (p.share < 0.05) return null;
          const [lx, ly] = point((p.from + p.to) / 2, R + 16);
          return (
            <text key={p.name} x={lx} y={ly + 4} textAnchor="middle" fontSize="13" fontWeight="600" fill={CHART.ink}>
              {pct(p.value)}
            </text>
          );
        })}
      </svg>
      <ul className="min-w-0 space-y-1 text-sm">
        {parts.map((p) => (
          <li key={p.name} className="flex items-start gap-2">
            <span className="mt-1 inline-block h-3 w-3 shrink-0 rounded-sm" style={{ background: p.color }} aria-hidden="true" />
            <span>
              {p.name}: <strong>{p.value}</strong> <span className="text-ink-soft">({pct(p.value)})</span>
            </span>
          </li>
        ))}
        <li className="pl-5 text-ink-soft">Total: {total} deployment{total === 1 ? '' : 's'}</li>
      </ul>
    </figure>
  );
}
