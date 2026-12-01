/* eslint-disable import/first */
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));

jest.mock('@/features/profile/profile-queries', () => ({
  useProfile: () => ({
    data: { timezone: 'UTC', unit_system: 'metric' },
    isPending: false,
    isError: false,
  }),
}));

jest.mock('@/features/progress/progress-queries', () => ({
  useProgressSummary: () => ({
    data: {
      totalCompletedWorkouts: 12,
      activeTrainingDays: 8,
      totalDurationSeconds: 36000,
      averageDurationSeconds: 3000,
      completedSetCount: 96,
      weightedVolumeKg: 12000,
    },
    isPending: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
  useActivityByPeriod: () => ({
    data: [],
    isPending: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
  usePersonalRecords: () => ({
    data: [],
    isPending: false,
    isError: false,
    refetch: jest.fn(),
  }),
  useFitnessGoalsProgress: () => ({
    data: [],
    isPending: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
  useAllGoalProgress: () => ({
    data: [],
    isPending: false,
    isError: false,
    refetch: jest.fn(),
  }),
  useInfiniteBodyMeasurements: () => ({
    data: { pages: [{ items: [], nextCursor: null }] },
    isPending: false,
    isError: false,
    isRefetching: false,
    isFetchingNextPage: false,
    hasNextPage: false,
    refetch: jest.fn(),
  }),
}));

import { fireEvent, render } from '@testing-library/react-native';

import { ProgressDashboardScreen } from '@/features/progress/screens/progress-dashboard-screen';
import { ThemeProvider } from '@/shared/theme/theme-provider';

describe('progress dashboard screen', () => {
  it('renders real summary data and supports date filters', async () => {
    const screen = await render(
      <ThemeProvider>
        <ProgressDashboardScreen />
      </ThemeProvider>,
    );

    expect(screen.getByText('Completed workouts')).toBeTruthy();
    expect(screen.getAllByText('12').length).toBeGreaterThan(0);
    fireEvent.press(screen.getByText('7D'));
    expect(screen.getByText('7D')).toBeTruthy();
  });

  it('renders empty sections without fake values', async () => {
    const screen = await render(
      <ThemeProvider>
        <ProgressDashboardScreen />
      </ThemeProvider>,
    );
    expect(screen.getByText('No workouts in this range')).toBeTruthy();
    expect(screen.getByText('No personal records yet')).toBeTruthy();
  });
});
