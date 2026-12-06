import { describe, expect, it } from 'vitest';
import { forecastRequests, validate } from './forecast';

// Expected values are the workbook's own computed cells (Calculator!C12:E17),
// read from the Google Sheet on Dec. 6, 2026.
describe('forecastRequests matches the workbook', () => {
  it('winter: Mon, Jan 11, 2027, typical weather, 0% growth (Scenario A)', () => {
    const r = forecastRequests({ date: '2027-01-11', growth: 0, highF: null });
    expect(r.typicalHighF).toBeCloseTo(44.164516129032265, 10);
    expect(r.baseline).toBeCloseTo(38.14112441593654, 10);
    expect(r.temperatureAdjustment).toBe(0);
    expect(r.estimate).toBe(38);
  });

  it('summer: Mon, Jul 12, 2027, typical weather, 0% growth (Scenario B)', () => {
    const r = forecastRequests({ date: '2027-07-12', growth: 0, highF: null });
    expect(r.typicalHighF).toBeCloseTo(89.99123966942147, 10);
    expect(r.baseline).toBeCloseTo(106.95853151540487, 10);
    expect(r.estimate).toBe(107);
  });

  it('temperature change: Mon, Jul 12, 2027 at 100°F (Scenario C)', () => {
    const r = forecastRequests({ date: '2027-07-12', growth: 0, highF: 100 });
    expect(r.temperatureAdjustment).toBeCloseTo(3.6409868330578563, 10);
    expect(r.estimate).toBe(111);
  });

  it('growth: Mon, Jul 12, 2027, typical weather, +10% (checked example in the project doc)', () => {
    expect(forecastRequests({ date: '2027-07-12', growth: 0.1, highF: null }).estimate).toBe(118);
  });
});

describe('validate mirrors Calculator!C10', () => {
  it('rejects dates outside 2027 and growth below -100%', () => {
    expect(validate({ date: '2026-12-31', growth: 0, highF: null })).toBe('Check date or growth');
    expect(validate({ date: '2027-03-01', growth: -1.5, highF: null })).toBe('Check date or growth');
    expect(validate({ date: '2027-03-01', growth: 0, highF: null })).toBe('');
  });
});
