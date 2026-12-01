import {
  formatDuration,
  formatPeriodStart,
  getAllowedUnits,
  getCanonicalMeasurementUnit,
  getMeasurementLabel,
  normalizeMeasurementValue,
} from '@/features/progress/progress-format';

describe('progress formatting', () => {
  it('formats durations consistently', () => {
    expect(formatDuration(3661)).toBe('1:01:01');
    expect(formatDuration(125)).toBe('2:05');
  });

  it('uses the approved measurement units', () => {
    expect(getAllowedUnits('weight')).toEqual(['kg', 'lb']);
    expect(getAllowedUnits('body_fat')).toEqual(['%']);
    expect(getMeasurementLabel('waist')).toBe('Waist');
  });

  it('normalizes imperial measurement points to a consistent chart unit', () => {
    expect(normalizeMeasurementValue(220.46226218, 'lb')).toEqual({ value: 100, unit: 'kg' });
    expect(normalizeMeasurementValue(10, 'in')).toEqual({ value: 25.4, unit: 'cm' });
    expect(normalizeMeasurementValue(18, '%')).toEqual({ value: 18, unit: '%' });
  });

  it('uses canonical units for measurement goal targets', () => {
    expect(getCanonicalMeasurementUnit('weight')).toBe('kg');
    expect(getCanonicalMeasurementUnit('body_fat')).toBe('%');
    expect(getCanonicalMeasurementUnit('waist')).toBe('cm');
  });

  it('formats timezone-free database period starts as calendar dates', () => {
    expect(formatPeriodStart('2024-03-10T00:00:00')).toBe(
      new Date(Date.UTC(2024, 2, 10)).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      }),
    );
  });
});
