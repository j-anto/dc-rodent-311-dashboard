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
const H = 285;
const M = { top: 34, right: 10, bottom: 26, left: 34 };
const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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

  const peak = Math.max(scenario, ...days.map((d) => d.value));
  const max = Math.max(150, Math.ceil(peak / 25) * 25);
  const plotW = W - M.left - M.right;
  const plotH = H - M.top - M.bottom;
  const step = plotW / 365;
  const x = (i: number) => M.left + i * step;
  const y = (v: number) => M.top + plotH - (v / max) * plotH;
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

  const hx = hover !== null ? x(hover) + step / 2 : 0;
  const delta = scenario - typical;

  return (
    <div className="year">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Estimated requests for every day of 2027 at typical weather. Selected date: ${typical} typical, ${scenario} in your scenario.`}
        onPointerMove={(e) => setHover(indexAt(e.clientX))}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => {
          const i = indexAt(e.clientX);
          if (i !== null) onSelect(days[i].iso);
        }}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} className={t === 0 ? 'axis' : 'grid'} />
            <text x={M.left - 6} y={y(t)} textAnchor="end" dominantBaseline="central" className="tick">{t}</text>
          </g>
        ))}
        {MONTH_ABBR.map((m, mi) => {
          const i = Math.round((Date.UTC(2027, mi, 1) - Date.UTC(2027, 0, 1)) / 86400000);
          return (
            <text key={m} x={x(i) + 2} y={H - 8} className="tick month">{m}</text>
          );
        })}

        {days.map((d, i) =>
          i === sel ? null : (
            <rect
              key={d.iso}
              x={x(i) + 0.25}
              width={Math.max(0.6, step - 0.5)}
              y={y(d.value)}
              height={y(0) - y(d.value)}
              className={hover === i ? 'day hover' : 'day'}
            />
          ),
        )}

        {sel >= 0 && (
          <g className="selected">
            <line x1={x(sel) + step / 2} x2={x(sel) + step / 2} y1={M.top - 6} y2={y(0)} className="sel-rule" />
            <rect x={x(sel) - 1} width={step + 2} y={y(scenario)} height={y(0) - y(scenario)} className="sel-bar" />
            {delta !== 0 && (
              <line
                x1={x(sel) - 5}
                x2={x(sel) + step + 5}
                y1={y(typical)}
                y2={y(typical)}
                className="sel-typical"
              />
            )}
            <text
              x={x(sel) + step / 2}
              y={M.top - 12}
              textAnchor={sel < 40 ? 'start' : sel > 325 ? 'end' : 'middle'}
              className="sel-label"
            >
              {shortDate(date)} · {scenario}
              {delta !== 0 && ` (${delta > 0 ? '+' : '−'}${Math.abs(delta)} vs. typical)`}
            </text>
          </g>
        )}

        {hover !== null && hover !== sel && (
          <text
            x={hx}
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
