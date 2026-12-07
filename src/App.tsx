import { useMemo, useState } from 'react';
import { forecastRequests, PILOT_EFFECT_PER_10F, validate } from './forecast';
import { YearChart } from './YearChart';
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

function longDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  });
}

const GROWTH_PRESETS = [
  { pct: -10, label: '−10%', note: '' },
  { pct: 0, label: '0%', note: 'flat' },
  { pct: 10, label: '+10%', note: '' },
  { pct: 25, label: '+25%', note: '2026 pace' },
];

const PRESETS = [
  { date: '2027-01-11', label: 'Jan. 11', note: 'winter' },
  { date: '2027-07-12', label: 'July 12', note: 'summer' },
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
      <header className="top">BUSI 718D · Data Driven Analytics · Team project</header>

      <h1>How many rodent complaints will D.C. get on a day in 2027?</h1>

      <main className="grid">
        <section className="left" aria-label="Inputs and estimate">
          <div className="estimate" aria-live="polite">
            <div className="estimate-label">Estimated 311 rodent requests</div>
            {result ? (
              <>
                <div className="numeral">{result.estimate}</div>
                <div className="estimate-for">
                  on {longDate(date)}
                  {atTypical ? ', with typical weather' : `, with a high of ${sliderValue}°F`}
                </div>
                <p className="miss">
                  Requests residents submit to 311. In 2026 testing, forecasts like this missed by about{' '}
                  {BACKTEST_MAE_WITH_WEATHER} a day ({BACKTEST_MAE_CALENDAR_ONLY} without weather).
                </p>
              </>
            ) : (
              <div className="error">{error}</div>
            )}
          </div>

          <div className="control">
            <div className="control-head">
              <label htmlFor="date">Date</label>
              <span className="presets">
                {PRESETS.map((p) => (
                  <button
                    key={p.date}
                    type="button"
                    onClick={() => changeDate(p.date)}
                    aria-pressed={date === p.date}
                  >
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
              <label htmlFor="temp">Daily high</label>
              <output htmlFor="temp" className="temp">{sliderValue}°F</output>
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
                <div className="typical-mark" style={{ left: `${typicalPct}%`, ['--pos' as string]: typicalPct / 100 }} aria-hidden="true">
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

          <div className="control growth">
            <div className="control-head">
              <span className="label" id="growth-label">Demand vs. 2026</span>
              <span className="growth-now">{growthPct > 0 ? '+' : growthPct < 0 ? '−' : ''}{Math.abs(growthPct)}%</span>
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

        </section>

        <section className="right">
          <figure className="figure">
            <figcaption>
              Every day of 2027 at typical weather
              <span className="legend">
                <i className="sw typical" /> typical <i className="sw scenario" /> selected day, your temperature
              </span>
            </figcaption>
            {result && typical && (
              <YearChart
                date={date}
                growth={growth}
                scenario={result.estimate}
                typical={typical.estimate}
                onSelect={changeDate}
              />
            )}
            {result && typical && (
              <p className={diff === 0 ? 'delta' : 'delta changed'}>
                {diff === 0
                  ? `Typical weather for this date: ${fmt1(result.typicalHighF)}°F. Move the slider to compare.`
                  : `${sliderValue}°F instead of the typical ${fmt1(result.typicalHighF)}°F: ${typical.estimate} → ${result.estimate} (${diff > 0 ? '+' : '−'}${Math.abs(diff)} requests)`}
              </p>
            )}
            <p className="chart-hint">Click any day to select it.</p>
          </figure>

          <div className="model">
            <h2>The model</h2>
            <p className="eq">
              <var>Ŷ</var> = round( [ <var>B</var><sub>m,d</sub> + {slope.toFixed(4)} (<var>T</var> − <var>T̄</var><sub>m,d</sub>) ] (1 + <var>g</var>) )
            </p>
            {result && (
              <p className="eq worked">
                {result.estimate} = round( [ {fmt1(result.baseline)} + {slope.toFixed(4)} ({atTypical ? fmt1(result.typicalHighF) : sliderValue} − {fmt1(result.typicalHighF)}) ] × {(1 + growth).toFixed(2)} )
              </p>
            )}
            <p className="slope">
              0.3638 = the regression’s temperature effect, <strong>+3.64 requests per 10°F</strong> (95% CI 3.0 to 4.2, <var>t</var> = 11.9).
            </p>
            <details className="more">
              <summary>Model details</summary>
            <dl className="where">
              <dt><var>B</var><sub>m,d</sub></dt>
              <dd>
                Calendar baseline: average daily requests for month <var>m</var> and weekday <var>d</var>, 2020–26, scaled to
                2026 volume and weighted toward recent years (1 for 2020 up to 7 for 2026).
              </dd>
              <dt><var>T</var>, <var>T̄</var><sub>m,d</sub></dt>
              <dd>Your daily high, and the typical high on those same historical days (°F).</dd>
              <dt><var>g</var></dt>
              <dd>Assumed demand change from 2026.</dd>
            </dl>

            <table className="coef">
              <caption>Regression of daily requests, Jan. 2020–Nov. 2026, controlling for month, weekday and year</caption>
              <thead>
                <tr><th scope="col">Term</th><th scope="col">Effect</th><th scope="col">95% CI</th><th scope="col"><var>t</var></th></tr>
              </thead>
              <tbody>
                <tr className="used"><th scope="row">High temperature, per 10°F</th><td>+3.64</td><td>3.0 to 4.2</td><td>11.9</td></tr>
                <tr><th scope="row">Rain day</th><td>−3.7</td><td>−4.8 to −2.7</td><td>−6.9</td></tr>
              </tbody>
            </table>
            <p className="coef-note">Both <var>p</var> &lt; .001. The calculator uses the temperature effect; rain is not an input.</p>
            </details>
          </div>
        </section>
      </main>

      <footer className="foot">
        Sources: D.C. 311 service requests (code S0311) and NOAA daily weather at Reagan National Airport, Jan. 1, 2020–Nov. 30, 2026.
        Model reproduced from the team’s 2027 calculator workbook.
      </footer>
    </div>
  );
}
