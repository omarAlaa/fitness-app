import { formatDuration, getAllowedUnits, getMeasurementLabel } from '@/features/progress/progress-format';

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
});
