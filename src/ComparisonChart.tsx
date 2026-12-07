interface Bar {
  label: string;
  sub: string;
  value: number;
}

interface Props {
  typical: Bar;
  scenario: Bar;
  diff: number;
}

const W = 640;
const LABEL_W = 160;
const RIGHT = 52;
const BAR_H = 32;
const ROW = 58;
const TOP = 10;
const AXIS_DEFAULT_MAX = 150; // fixed so winter and summer dates share one scale

export function ComparisonChart({ typical, scenario, diff }: Props) {
  const max = Math.max(AXIS_DEFAULT_MAX, Math.ceil(Math.max(typical.value, scenario.value) / 25) * 25);
  const plotW = W - LABEL_W - RIGHT;
  const x = (v: number) => LABEL_W + (v / max) * plotW;
  const ticks = Array.from({ length: Math.floor(max / 25) + 1 }, (_, i) => i * 25);
  const H = TOP + ROW * 2 + 22;
  const rows = [typical, scenario];

  const diffText =
    diff === 0
      ? 'No difference from typical weather'
      : `${diff > 0 ? '+' : '−'}${Math.abs(diff)} request${Math.abs(diff) === 1 ? '' : 's'} vs. typical weather`;

  return (
    <div className="cmp">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${typical.label}: ${typical.value}. ${scenario.label}: ${scenario.value}. ${diffText}.`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={TOP - 2} y2={TOP + ROW * 2 - 6} className={t === 0 ? 'axis' : 'grid'} />
            <text x={x(t)} y={H - 4} textAnchor="middle" className="tick">{t}</text>
          </g>
        ))}
        {rows.map((b, i) => {
          const y0 = TOP + i * ROW + 6;
          const w = Math.max(0, x(b.value) - x(0));
          const r = Math.min(4, w);
          return (
            <g key={b.label} className={i === 0 ? 'row typical' : 'row scenario'}>
              <title>{`${b.label} (${b.sub}): ${b.value} estimated requests`}</title>
              <text x={0} y={y0 + 14} className="row-label">{b.label}</text>
              <text x={0} y={y0 + 33} className="row-sub">{b.sub}</text>
              {w > 0 && (
                <path
                  d={`M${x(0)},${y0} H${x(0) + w - r} Q${x(0) + w},${y0} ${x(0) + w},${y0 + r} V${y0 + BAR_H - r} Q${x(0) + w},${y0 + BAR_H} ${x(0) + w - r},${y0 + BAR_H} H${x(0)} Z`}
                />
              )}
              <text x={x(b.value) + 8} y={y0 + BAR_H / 2} dominantBaseline="central" className="row-value">{b.value}</text>
            </g>
          );
        })}
      </svg>
      <p className={diff === 0 ? 'delta' : 'delta changed'}>{diffText}</p>
    </div>
  );
}
