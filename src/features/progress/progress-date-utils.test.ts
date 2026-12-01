import {
  getProgressCurrentWeekRange,
  getProgressCurrentWeekStartDate,
  getProgressDateRange,
} from '@/features/progress/progress-date-utils';

describe('progress date ranges', () => {
  it('uses the profile timezone calendar date and includes the current local day', () => {
    expect(getProgressDateRange(
      '7d',
      'America/New_York',
      new Date('2024-03-10T16:00:00.000Z'),
    )).toEqual({
      from: '2024-03-04T05:00:00.000Z',
      to: '2024-03-10T16:00:00.000Z',
    });
  });

  it('uses calendar days across a daylight-saving transition', () => {
    const range = getProgressDateRange(
      '7d',
      'America/New_York',
      new Date('2024-11-03T17:00:00.000Z'),
    );
    expect(range.from).toBe('2024-10-28T04:00:00.000Z');
    expect(range.to).toBe('2024-11-03T17:00:00.000Z');
  });

  it('returns no date bounds for all-time and rejects invalid timezones', () => {
    expect(getProgressDateRange('all', 'UTC')).toEqual({ from: null, to: null });
    expect(() => getProgressDateRange('7d', 'Not/A_Timezone')).toThrow(RangeError);
  });

  it('starts the current week at Monday midnight in the selected timezone', () => {
    const now = new Date('2024-03-10T16:00:00.000Z');
    expect(getProgressCurrentWeekRange(
      'America/Los_Angeles',
      now,
    )).toEqual({
      from: '2024-03-04T08:00:00.000Z',
      to: '2024-03-10T16:00:00.000Z',
    });
    expect(getProgressCurrentWeekStartDate('America/Los_Angeles', now)).toBe('2024-03-04');
  });
});
