/**
 * 2027 D.C. rodent-request forecast.
 *
 * A line-for-line port of the "Calculator" tab in the team's
 * "2027 D.C. Rodent Request Calculator" Google Sheet. Cell references in the
 * comments point at column C of that tab (Scenario A); columns D and E repeat
 * the same formulas.
 *
 *   C12 Typical high        = INDEX(HB!I, MATCH(MONTH(date)*10 + WEEKDAY(date,2), HB!B, 0))
 *   C13 Calendar baseline   = INDEX(HB!H, MATCH(same key, HB!B, 0))
 *   C14 Temperature adj.    = IF(override = "", 0, (override - C12) * C21 / 10)
 *   C15 Growth adj.         = (C13 + C14) * growth
 *   C17 Estimate            = ROUND(MAX(0, C13 + C14 + C15), 0)
 *   C21 Pilot effect/10°F   = 3.6378
 *
 * HB!H and HB!I are themselves =D/E and =F/G on the "Historical Baseline" tab,
 * so the baseline and typical high are computed here from the same sums.
 */
import { HISTORICAL_BASELINE } from './baselineData';

/** Pilot regression: change in daily requests per 10°F of daily high (Calculator!C21). */
export const PILOT_EFFECT_PER_10F = 3.6378;

export interface ForecastInput {
  /** A 2027 calendar date, as an ISO string "YYYY-MM-DD". */
  date: string;
  /** Assumed change in demand from 2026, as a fraction (0.10 = +10%). Calculator!C7. */
  growth: number;
  /**
   * Daily high in °F. `null` means "leave the override blank", which the
   * workbook treats as typical weather (no temperature adjustment). Calculator!C8.
   */
  highF: number | null;
}

export interface ForecastResult {
  month: number; // 1–12
  isoWeekday: number; // 1 = Monday … 7 = Sunday, like Excel WEEKDAY(d, 2)
  calendarKey: number; // month * 10 + isoWeekday
  matchingDays: number;
  typicalHighF: number; // C12
  baseline: number; // C13
  temperatureAdjustment: number; // C14
  growthAdjustment: number; // C15
  unrounded: number; // C13 + C14 + C15
  estimate: number; // C17
}

const byKey = new Map(HISTORICAL_BASELINE.map((row) => [row[0], row]));

/** Spreadsheet ROUND(x, 0): halves round away from zero. */
function roundLikeSheets(x: number): number {
  return Math.sign(x) * Math.round(Math.abs(x));
}

/** Month and ISO weekday for a "YYYY-MM-DD" date, independent of the viewer's time zone. */
export function calendarParts(date: string): { year: number; month: number; day: number; isoWeekday: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) throw new Error(`Expected a YYYY-MM-DD date, got "${date}"`);
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) {
    throw new Error(`"${date}" is not a real calendar date`);
  }
  const jsDay = utc.getUTCDay(); // 0 = Sunday
  return { year, month, day, isoWeekday: jsDay === 0 ? 7 : jsDay };
}

/** The workbook's validation message (Calculator!C10), or "" when inputs are valid. */
export function validate(input: ForecastInput): string {
  if (!Number.isFinite(input.growth)) return 'Enter date and growth';
  let year: number;
  try {
    year = calendarParts(input.date).year;
  } catch {
    return 'Enter date and growth';
  }
  if (year !== 2027 || input.growth < -1) return 'Check date or growth';
  if (input.highF !== null && !Number.isFinite(input.highF)) return 'Enter a high in °F';
  return '';
}

export function forecastRequests(input: ForecastInput): ForecastResult {
  const problem = validate(input);
  if (problem) throw new Error(problem);

  const { month, isoWeekday } = calendarParts(input.date);
  const calendarKey = month * 10 + isoWeekday;
  const row = byKey.get(calendarKey);
  if (!row) throw new Error(`No historical baseline for calendar key ${calendarKey}`);
  const [, matchingDays, weightedRequestSum, requestWeights, weightedHighSum, weatherWeights] = row;

  const baseline = weightedRequestSum / requestWeights;
  const typicalHighF = weightedHighSum / weatherWeights;
  const temperatureAdjustment =
    input.highF === null ? 0 : ((input.highF - typicalHighF) * PILOT_EFFECT_PER_10F) / 10;
  const growthAdjustment = (baseline + temperatureAdjustment) * input.growth;
  const unrounded = baseline + temperatureAdjustment + growthAdjustment;

  return {
    month,
    isoWeekday,
    calendarKey,
    matchingDays,
    typicalHighF,
    baseline,
    temperatureAdjustment,
    growthAdjustment,
    unrounded,
    estimate: roundLikeSheets(Math.max(0, unrounded)),
  };
}
