import { useMemo, useState } from 'react';
import { forecastRequests, PILOT_EFFECT_PER_10F, validate } from './forecast';
import { YearChart } from './YearChart';
import { TweenNumber } from './useTween';
import './App.css';

const TEMP_MIN = 10;
const TEMP_MAX = 105;

/**
 * Backtest from the shared workbook's "Start here" tab (DC-rodent-storylines-data.xlsm):
 * regression forecasts fit on 2020–25 (month, weekday, yearly trend), tested on Jan. 1–Nov. 30, 2026.
 */
const BACKTEST_MAE_WITH_WEATHER = 14.8;
const BACKTEST_MAE_CALENDAR_ONLY = 15.8;

const fmt1 = (x: number) => x.toFixed(1);
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '±0');

function longDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC',
  });
}

const DATE_PRESETS = [
  { date: '2027-01-11', label: 'Jan. 11', note: 'winter' },
  { date: '2027-07-12', label: 'July 12', note: 'summer' },
];

const GROWTH_PRESETS = [
  { pct: -10, label: '−10%', note: '' },
  { pct: 0, label: '0%', note: '' },
  { pct: 10, label: '+10%', note: '' },
  { pct: 25, label: '+25%', note: '2026 pace' },
];

export default function App() {
  const [date, setDate] = useState('2027-07-12');
  const [highF, setHighF] = useState<number | null>(null); // null = typical weather
  const [growthPct, setGrowthPct] = useState(0);

  const growth = growthPct / 100;
  const error = validate({ date, growth, highF });

  const result = useMemo(
    () => (error ? null : forecastRequests({ date, growth, highF })),
    [date, growth, highF, error],
  );
  const typical = useMemo(
    () => (error ? null : forecastRequests({ date, growth, highF: null })),
    [date, growth, error],
  );

  const changeDate = (next: string) => {
    setDate(next);
    setHighF(null); // a new date starts from that date's typical weather
  };

  const sliderValue = highF ?? (result ? Math.round(result.typicalHighF) : 70);
  const atTypical = highF === null;
  const diff = result && typical ? result.estimate - typical.estimate : 0;
  const typicalPct = result ? ((result.typicalHighF - TEMP_MIN) / (TEMP_MAX - TEMP_MIN)) * 100 : 0;
  const fillPct = ((sliderValue - TEMP_MIN) / (TEMP_MAX - TEMP_MIN)) * 100;
  const slope = PILOT_EFFECT_PER_10F / 10;

  return (
    <div className="page">
      {/* Dark estimate panel: the one thing the back row must read */}
      <section className="hero" aria-label="Estimate">
        <div className="hero-top">
          <span>D.C. 311 · 2027 forecast</span>
          <span>BUSI 718D</span>
        </div>
        <div className="kicker">Estimated rodent requests</div>
        {result && typical ? (
          <>
            <span className="sr-only" aria-live="polite">{result.estimate} estimated requests</span>
            <TweenNumber value={result.estimate} className="numeral" />
            <div className="hero-date">{longDate(date)}</div>
            <div className={diff === 0 ? 'hero-vs' : 'hero-vs changed'}>
              <strong>{signed(diff)}</strong> vs. typical weather
            </div>
          </>
        ) : (
          <div className="error">{error}</div>
        )}

        <div className="hero-eq">
          <div className="eq">
            <var>Ŷ</var> = round( [ <var>B</var><sub>m,d</sub> + {slope.toFixed(4)}(<var>T</var> − <var>T̄</var><sub>m,d</sub>) ] (1 + <var>g</var>) )
          </div>
          {result && (
            <div className="eq worked">
              <strong>{result.estimate}</strong> = round( [ {fmt1(result.baseline)} + {slope.toFixed(4)}({atTypical ? fmt1(result.typicalHighF) : sliderValue} − {fmt1(result.typicalHighF)}) ] × {(1 + growth).toFixed(2)} )
            </div>
          )}
          <div className="eq-note">
            Temperature effect from regression: +3.64 requests per 10°F (95% CI 3.0–4.2, <var>t</var> = 11.9).
            Counts submitted requests. 2026 test miss ≈ {BACKTEST_MAE_WITH_WEATHER}/day ({BACKTEST_MAE_CALENDAR_ONLY} without weather).
          </div>
        </div>
      </section>

      <section className="controls" aria-label="Inputs">
        <h1>How many rodent complaints will D.C. get on a day in 2027?</h1>

        <div className="row2">
          <div className="control">
            <div className="control-head">
              <label htmlFor="date">Date</label>
              <span className="presets">
                {DATE_PRESETS.map((p) => (
                  <button key={p.date} type="button" onClick={() => changeDate(p.date)} aria-pressed={date === p.date}>
                    {p.label} <span>{p.note}</span>
                  </button>
                ))}
              </span>
            </div>
            <input
              id="date"
              type="date"
              min="2027-01-01"
              max="2027-12-31"
              value={date}
              onChange={(e) => changeDate(e.target.value)}
            />
          </div>

          <div className="control">
            <div className="control-head">
              <span className="label" id="growth-label">Demand vs. 2026</span>
            </div>
            <div className="chips" role="group" aria-labelledby="growth-label">
              {GROWTH_PRESETS.map((g) => (
                <button key={g.pct} type="button" aria-pressed={growthPct === g.pct} onClick={() => setGrowthPct(g.pct)}>
                  {g.label}
                  {g.note && <span>{g.note}</span>}
                </button>
              ))}
              <label className="custom">
                <span className="sr-only">Custom change, percent</span>
                <input
                  type="number"
                  step={1}
                  min={-100}
                  value={growthPct}
                  onChange={(e) => setGrowthPct(e.target.value === '' ? 0 : Number(e.target.value))}
                />
                %
              </label>
            </div>
          </div>
        </div>

        <div className="control temp-control">
          <div className="control-head">
            <label htmlFor="temp">Daily high</label>
            <output htmlFor="temp" className="big-value">{sliderValue}°F</output>
          </div>
          <div className="slider" style={{ ['--fill' as string]: `${fillPct}%` }}>
            <input
              id="temp"
              type="range"
              min={TEMP_MIN}
              max={TEMP_MAX}
              step={1}
              value={sliderValue}
              onChange={(e) => setHighF(Number(e.target.value))}
              aria-valuetext={`${sliderValue} degrees Fahrenheit`}
            />
            {result && (
              <div
                className="typical-mark"
                style={{ left: `${typicalPct}%`, ['--pos' as string]: typicalPct / 100 }}
                aria-hidden="true"
              >
                <span>typical {Math.round(result.typicalHighF)}°</span>
              </div>
            )}
          </div>
          <div className="scale">
            <span>{TEMP_MIN}°F</span>
            {!atTypical && (
              <button type="button" className="reset" onClick={() => setHighF(null)}>
                Back to typical weather
              </button>
            )}
            <span>{TEMP_MAX}°F</span>
          </div>
        </div>
      </section>

      <section className="chart" aria-label="Every day of 2027">
        <div className="chart-head">
          <span className="fig-title">Every day of 2027</span>
          <span className="legend">
            <i className="sw typical" /> typical weather <i className="sw scenario" /> selected day, your temperature
          </span>
        </div>
        {result && typical && (
          <div className="chart-body">
            <YearChart date={date} growth={growth} scenario={result.estimate} typical={typical.estimate} onSelect={changeDate} />
            <div className="compare" aria-label="Selected day compared with typical weather">
              <div>
                <div className="c-label">Typical · {fmt1(result.typicalHighF)}°F</div>
                <TweenNumber value={typical.estimate} className="c-num" />
              </div>
              <div>
                <div className="c-label">Yours · {sliderValue}°F</div>
                <TweenNumber value={result.estimate} className="c-num accent" />
              </div>
              <div>
                <div className="c-label">Weather effect</div>
                <span className={diff === 0 ? 'c-num muted' : 'c-num'}>{signed(diff)}</span>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
