import { useMemo, useRef, useState } from 'react';
import { forecastRequests } from './forecast';

interface Props {
  date: string; // selected 2027 date
  growth: number;
  scenario: number; // estimate at the chosen temperature
  typical: number; // estimate at typical weather, same date
  onSelect: (date: string) => void;
}

const W = 760;
const H = 360;
const M = { top: 26, right: 8, bottom: 26, left: 34 };
const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayOfYear = (month0: number, day: number) => Math.round((Date.UTC(2027, month0, day) - Date.UTC(2027, 0, 1)) / 86400000);

// Meteorological seasons: winter Dec–Feb, summer Jun–Aug.
const BANDS = [
  { cls: 'winter', label: 'Winter', from: 0, to: dayOfYear(2, 1) },
  { cls: 'summer', label: 'Summer', from: dayOfYear(5, 1), to: dayOfYear(8, 1) },
  { cls: 'winter', label: '', from: dayOfYear(11, 1), to: 365 },
];

function isoOf(dayIndex: number) {
  return new Date(Date.UTC(2027, 0, 1 + dayIndex)).toISOString().slice(0, 10);
}
function shortDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
  });
}

/** Every day of 2027 at typical weather, with the selected day's scenario overlaid. */
export function YearChart({ date, growth, scenario, typical, onSelect }: Props) {
  const days = useMemo(
    () =>
      Array.from({ length: 365 }, (_, i) => {
        const iso = isoOf(i);
        return { iso, value: forecastRequests({ date: iso, growth, highF: null }).estimate };
      }),
    [growth],
  );
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // Fixed scale (rescales only if a value would overflow) so bars visibly grow and shrink.
  const peak = Math.max(scenario, ...days.map((d) => d.value));
  const max = Math.max(150, Math.ceil(peak / 25) * 25);
  const plotW = W - M.left - M.right;
  const plotH = H - M.top - M.bottom;
  const step = plotW / 365;
  const x = (i: number) => M.left + i * step;
  const y = (v: number) => M.top + plotH - (v / max) * plotH;
  const base = y(0);
  const sel = days.findIndex((d) => d.iso === date);
  const ticks = [0, 50, 100, 150].filter((t) => t <= max);

  const indexAt = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const box = svg.getBoundingClientRect();
    const vx = ((clientX - box.left) / box.width) * W;
    const i = Math.floor((vx - M.left) / step);
    return i >= 0 && i < 365 ? i : null;
  };

  const scale = (v: number) => ({ transform: `scaleY(${Math.max(0, v) / max})` });
  const delta = scenario - typical;
  const selX = x(sel) + step / 2;

  return (
    <div className="year">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Estimated requests for every day of 2027 at typical weather. Selected ${shortDate(date)}: ${typical} at typical weather, ${scenario} in your scenario.`}
        onPointerMove={(e) => setHover(indexAt(e.clientX))}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => {
          const i = indexAt(e.clientX);
          if (i !== null) onSelect(days[i].iso);
        }}
      >
        {BANDS.map((b, i) => (
          <g key={i}>
            <rect x={x(b.from)} y={M.top - 8} width={x(b.to) - x(b.from)} height={base - M.top + 8} className={`band ${b.cls}`} />
            {b.label && (
              <text x={x(b.from) + 5} y={M.top + 6} className={`band-label ${b.cls}`}>{b.label}</text>
            )}
          </g>
        ))}

        {ticks.map((t) => (
          <g key={t}>
            {t > 0 && <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} className="grid" />}
            <text x={M.left - 6} y={y(t)} textAnchor="end" dominantBaseline="central" className="tick">{t}</text>
          </g>
        ))}

        {days.map((d, i) => (
          <rect
            key={d.iso}
            x={x(i) + 0.3}
            width={Math.max(0.6, step - 0.6)}
            y={M.top}
            height={plotH}
            className={i === sel ? 'day is-sel' : hover === i ? 'day hover' : 'day'}
            style={scale(d.value)}
          />
        ))}

        <line x1={M.left} x2={W - M.right} y1={base} y2={base} className="axis" />
        {MONTH_ABBR.map((m, mi) => (
          <text key={m} x={x(dayOfYear(mi, 1)) + step * 15} y={H - 7} textAnchor="middle" className="tick month">{m}</text>
        ))}

        {sel >= 0 && (
          <g className="selected">
            <rect x={x(sel) - 1.5} width={step + 3} y={M.top} height={plotH} className="sel-bar" style={scale(scenario)} />
            <line
              x1={x(sel) - 7}
              x2={x(sel) + step + 7}
              y1={0}
              y2={0}
              className="sel-typical"
              style={{ transform: `translateY(${y(typical)}px)` }}
            />
            <text
              x={selX}
              y={M.top - 12}
              textAnchor={sel < 50 ? 'start' : sel > 315 ? 'end' : 'middle'}
              className="sel-label"
            >
              {shortDate(date)}: {scenario}
              {delta !== 0 && ` (${delta > 0 ? '+' : '−'}${Math.abs(delta)})`}
            </text>
          </g>
        )}

        {hover !== null && hover !== sel && (
          <text
            x={x(hover) + step / 2}
            y={y(days[hover].value) - 8}
            textAnchor={hover < 30 ? 'start' : hover > 335 ? 'end' : 'middle'}
            className="hover-label"
          >
            {shortDate(days[hover].iso)} · {days[hover].value}
          </text>
        )}
      </svg>
    </div>
  );
}
