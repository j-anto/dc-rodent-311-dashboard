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
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

function longDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC',
  });
}

const DATE_PRESETS = [
  { date: '2027-01-11', label: 'Jan. 11' },
  { date: '2027-07-12', label: 'July 12' },
];
const GROWTH_PRESETS = [-50, -25, -10, 0, 10, 25, 50];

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
      <h1>How many rodent complaints will D.C. get on a day in 2027?</h1>

      <main className="grid">
        <section className="left" aria-label="Estimate and inputs">
          <div className="kicker">Estimated 311 rodent requests</div>
          {result && typical ? (
            <>
              <span className="sr-only" aria-live="polite">{result.estimate} estimated requests</span>
              <TweenNumber value={result.estimate} className="numeral" />
              <p className="context">
                {longDate(date)}
                {diff !== 0 && <span className="vs"> · {signed(diff)} vs. typical weather</span>}
              </p>
            </>
          ) : (
            <p className="error">{error}</p>
          )}

          <div className="control">
            <div className="control-head">
              <label htmlFor="date">Date</label>
              <span className="presets">
                {DATE_PRESETS.map((p) => (
                  <button key={p.date} type="button" onClick={() => changeDate(p.date)} aria-pressed={date === p.date}>
                    {p.label}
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
          </div>

          <div className="control growth">
            <span className="label" id="growth-label">Demand vs. 2026</span>
            <span className="seg" role="group" aria-labelledby="growth-label">
              {GROWTH_PRESETS.map((g) => (
                <button key={g} type="button" aria-pressed={growthPct === g} onClick={() => setGrowthPct(g)}>
                  {g > 0 ? `+${g}%` : g < 0 ? `−${Math.abs(g)}%` : '0%'}
                </button>
              ))}
            </span>
          </div>
        </section>

        <section className="right" aria-label="Every day of 2027 and the model">
          <div className="fig-title">Every day of 2027</div>
          {result && typical && (
            <YearChart date={date} growth={growth} scenario={result.estimate} typical={typical.estimate} onSelect={changeDate} />
          )}

          {result && (
            <div className="model">
              <p className="eq">
                <var>Ŷ</var> = [ <var>B</var><sub>month, weekday</sub> + {slope.toFixed(3)} (<var>T</var> − <var>T̄</var>) ] (1 + <var>g</var>)
              </p>
              <p className="eq worked">
                <strong>{result.estimate}</strong> ≈ [ {fmt1(result.baseline)} + {slope.toFixed(3)} ({atTypical ? fmt1(result.typicalHighF) : sliderValue} − {fmt1(result.typicalHighF)}) ] × {(1 + growth).toFixed(2)}
              </p>
              <details className="more" open>
                <summary>About the model</summary>
                <p>
                  <var>B</var> is the average for that month and weekday, 2020–26, weighted toward recent years. <var>T̄</var> is
                  the typical high on those days. The slope is our regression’s temperature effect, +3.64 requests per 10°F
                  (95% CI 3.0–4.2, <var>t</var> = 11.9, <var>p</var>&nbsp;&lt;&nbsp;.001), controlling for month, weekday and year. The
                  estimate counts requests residents submit to 311 and is rounded.
                </p>
                <p>
                  In the Jan.–Nov. 2026 test, forecasts were typically off by about 15 requests a day
                  ({BACKTEST_MAE_WITH_WEATHER} with weather, {BACKTEST_MAE_CALENDAR_ONLY} without).
                </p>
              </details>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
