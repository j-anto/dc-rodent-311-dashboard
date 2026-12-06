interface Bar {
  label: string;
  value: number;
}

interface Props {
  typical: Bar;
  scenario: Bar;
  diff: number;
}

const W = 560;
const H = 250;
const M = { top: 34, right: 16, bottom: 40, left: 44 };
const AXIS_DEFAULT_MAX = 150; // fixed so winter and summer dates read on the same scale

export function ComparisonChart({ typical, scenario, diff }: Props) {
  const max = Math.max(AXIS_DEFAULT_MAX, Math.ceil(Math.max(typical.value, scenario.value) / 25) * 25);
  const plotH = H - M.top - M.bottom;
  const plotW = W - M.left - M.right;
  const y = (v: number) => M.top + plotH - (v / max) * plotH;
  const ticks = Array.from({ length: Math.floor(max / 25) + 1 }, (_, i) => i * 25);
  const barW = 120;
  const slots = [typical, scenario];
  const cx = (i: number) => M.left + (plotW / 4) * (1 + 2 * i);

  const diffText =
    diff === 0 ? 'Same as typical' : `${diff > 0 ? '+' : '−'}${Math.abs(diff)} request${Math.abs(diff) === 1 ? '' : 's'} vs. typical`;

  return (
    <figure className="cmp">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${typical.label}: ${typical.value}. ${scenario.label}: ${scenario.value}. ${diffText}.`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} className="grid" />
            <text x={M.left - 8} y={y(t)} className="tick" textAnchor="end" dominantBaseline="middle">{t}</text>
          </g>
        ))}
        {slots.map((b, i) => {
          const top = y(b.value);
          const h = y(0) - top;
          const r = Math.min(4, h);
          const x = cx(i) - barW / 2;
          return (
            <g key={i} className={i === 0 ? 'bar typical' : 'bar scenario'}>
              <title>{`${b.label}: ${b.value} estimated requests`}</title>
              {h > 0 && (
                <path
                  d={`M${x},${y(0)} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${y(0)} Z`}
                />
              )}
              <text x={cx(i)} y={top - 10} textAnchor="middle" className="value">{b.value}</text>
              <text x={cx(i)} y={H - M.bottom + 24} textAnchor="middle" className="cat">{b.label}</text>
            </g>
          );
        })}
        <line x1={M.left} x2={W - M.right} y1={y(0)} y2={y(0)} className="baseline" />
      </svg>
      <figcaption className={diff === 0 ? 'diff' : diff > 0 ? 'diff up' : 'diff down'}>{diffText}</figcaption>
    </figure>
  );
}
