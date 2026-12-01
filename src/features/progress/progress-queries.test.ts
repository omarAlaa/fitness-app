import { progressQueryKeys } from '@/features/progress/progress-queries';

describe('progress query keys', () => {
  it('separates measurement histories requested with different page sizes', () => {
    expect(progressQueryKeys.measurements('user-1', 'weight', 5))
      .not.toEqual(progressQueryKeys.measurements('user-1', 'weight', 50));
  });
});
