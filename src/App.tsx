import { useMemo, useState } from 'react';
import { forecastRequests, PILOT_EFFECT_PER_10F, validate } from './forecast';
import { ComparisonChart } from './ComparisonChart';
import './App.css';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const TEMP_MIN = 10;
const TEMP_MAX = 105;

/**
 * Backtest from the shared workbook's "Start here" tab (DC-rodent-storylines-data.xlsm):
 * regression forecasts fit on 2020–25 (month, weekday, yearly trend), tested on Jan. 1–Nov. 30, 2026.
 */
const PILOT_BACKTEST_MAE_WITH_WEATHER = 14.8;
const PILOT_BACKTEST_MAE_WITHOUT_WEATHER = 15.8;

const fmt1 = (x: number) => x.toFixed(1);
const signed = (x: number, digits = 1) => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(digits)}`;

function longDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  });
}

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

  return (
    <main className="screen">
      <header className="masthead">
        <div>
          <p className="kicker">BUSI 718D · Data Driven Analytics · University of Maryland Smith</p>
          <h1>How many rodent requests will D.C. get on a day in 2027?</h1>
        </div>
        <p className="source">Model: team calculator workbook, D.C. 311 (S0311) and NOAA Reagan National data, Jan. 2020–Nov. 2026</p>
      </header>

      <section className="controls" aria-label="Inputs">
        <div className="field">
          <label htmlFor="date">2027 date</label>
          <input
            id="date"
            type="date"
            min="2027-01-01"
            max="2027-12-31"
            value={date}
            onChange={(e) => changeDate(e.target.value)}
          />
          <div className="presets">
            <button type="button" onClick={() => changeDate('2027-01-11')} aria-pressed={date === '2027-01-11'}>Winter Monday</button>
            <button type="button" onClick={() => changeDate('2027-07-12')} aria-pressed={date === '2027-07-12'}>Summer Monday</button>
          </div>
          {result && (
            <p className="derived">
              Model uses <strong>{MONTHS[result.month - 1]}</strong> and <strong>{WEEKDAYS[result.isoWeekday - 1]}</strong>
              {' '}· {result.matchingDays} matching past days
            </p>
          )}
        </div>

        <div className="field">
          <div className="label-row">
            <label htmlFor="temp">Daily high temperature</label>
            <output htmlFor="temp" className="temp-value">{sliderValue}°F</output>
          </div>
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
          <div className="scale"><span>{TEMP_MIN}°F</span><span>{TEMP_MAX}°F</span></div>
          {result && (
            <p className="derived">
              {atTypical ? (
                <>Typical high for this date: <strong>{fmt1(result.typicalHighF)}°F</strong></>
              ) : (
                <>
                  {signed(sliderValue - result.typicalHighF)}°F vs. typical {fmt1(result.typicalHighF)}°F{' '}
                  <button type="button" className="link" onClick={() => setHighF(null)}>Reset to typical</button>
                </>
              )}
            </p>
          )}
        </div>

        <div className="field secondary">
          <label htmlFor="growth">Assumed demand change from 2026 (scenario)</label>
          <div className="growth-row">
            <input
              id="growth"
              type="number"
              step={1}
              min={-100}
              value={growthPct}
              onChange={(e) => setGrowthPct(e.target.value === '' ? 0 : Number(e.target.value))}
            />
            <span>%</span>
          </div>
        </div>
      </section>

      <section className="result" aria-live="polite">
        <h2>Estimated 311 rodent requests</h2>
        {result ? (
          <>
            <p className="big">{result.estimate}</p>
            <p className="result-date">{longDate(date)}</p>
            <p className="note">Counts requests people submit to 311, not inspections or confirmed infestations.</p>
            <p className="note">
              Average daily miss: about <strong>{PILOT_BACKTEST_MAE_WITH_WEATHER} requests</strong> for the team’s pilot
              weather model, tested on Jan.–Nov. 2026 ({PILOT_BACKTEST_MAE_WITHOUT_WEATHER} without weather).
            </p>
          </>
        ) : (
          <p className="error">{error}</p>
        )}
      </section>

      <section className="chart" aria-label="Scenario vs. typical weather">
        <h2>Your scenario vs. typical weather, same date</h2>
        {result && typical && (
          <ComparisonChart
            typical={{ label: `Typical high (${fmt1(result.typicalHighF)}°F)`, value: typical.estimate }}
            scenario={{ label: `Your scenario (${sliderValue}°F)`, value: result.estimate }}
            diff={diff}
          />
        )}
      </section>

      <section className="equation" aria-label="Model equation">
        <h2>The model</h2>
        <p className="eq">
          Estimate = round( [ <var>B</var><sub>month, weekday</sub> + {(PILOT_EFFECT_PER_10F / 10).toFixed(5)} × ( High − <var>H̄</var><sub>month, weekday</sub> ) ] × (1 + <var>g</var>) )
        </p>
        {result && (
          <p className="eq worked">
            = round( [ {fmt1(result.baseline)} + {(PILOT_EFFECT_PER_10F / 10).toFixed(3)} × ( {atTypical ? fmt1(result.typicalHighF) : sliderValue} − {fmt1(result.typicalHighF)} ) ] × {(1 + growth).toFixed(2)} ) = <strong>{result.estimate}</strong>
          </p>
        )}
        <p className="eq-notes">
          <var>B</var>: weighted average of daily requests on the same month and weekday, 2020–26, scaled to 2026 volume and
          weighted 1 (2020) to 7 (2026). <var>H̄</var>: weighted average high on those days. <var>g</var>: assumed change from 2026.
          Slope from the team’s regression of daily requests on high temperature and rain, with month, weekday and year
          categories (2020–26): <strong>+3.64 requests per 10°F</strong> (95% CI 3.0 to 4.2; <var>t</var> = 11.9; <var>p</var> &lt; .001);
          rain day −3.7 (95% CI −4.8 to −2.7; <var>t</var> = −6.9). Rain is not a calculator input.
        </p>
      </section>
    </main>
  );
}
