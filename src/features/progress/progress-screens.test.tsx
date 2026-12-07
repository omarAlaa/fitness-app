/* eslint-disable import/first */
const mockRouterPush = jest.fn();
const mockRouteParams: { goalId?: string } = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockRouterPush, replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => mockRouteParams,
}));

jest.mock('@/features/exercises/exercise-queries', () => ({
  useInfiniteExercises: () => ({
    data: {
      pages: [{
        items: [{
          exercise: {
            id: '40000000-0000-4000-8000-000000000001',
            slug: 'bench-press',
            name: 'Bench Press',
            performance_type: 'weight_reps',
          },
        }],
      }],
    },
    isPending: false,
    isError: false,
    isRefetching: false,
    isFetchingNextPage: false,
    hasNextPage: false,
    isFetchNextPageError: false,
    refetch: jest.fn(),
    fetchNextPage: jest.fn(),
  }),
}));

jest.mock('@/features/profile/profile-queries', () => ({
  useProfile: () => ({
    data: { timezone: 'UTC', unit_system: 'metric' },
    isPending: false,
    isError: false,
  }),
}));

jest.mock('@/features/progress/progress-queries', () => {
  const goals = [{
    id: '40000000-0000-4000-8000-000000000002',
    title: 'Complete workouts',
    goal_type: 'workout_count',
    target_value: 10,
    target_unit: 'workouts',
    start_date: '2026-01-01',
    target_date: null,
    exercise_id: null,
    exercise_slug_snapshot: null,
    body_measurement_type: null,
    target_direction: null,
    status: 'active',
  }];

  return {
    useProgressMutations: () => ({
      createGoal: { mutate: jest.fn(), error: null, isPending: false },
      updateGoal: { mutate: jest.fn(), error: null, isPending: false },
      createMeasurement: { mutate: jest.fn(), error: null, isPending: false },
      updateMeasurement: { mutate: jest.fn(), error: null, isPending: false },
      deleteMeasurement: { mutate: jest.fn(), error: null, isPending: false },
    }),
    useBodyMeasurement: () => ({ data: null, isPending: false, isError: false, refetch: jest.fn() }),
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
      data: goals,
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
  };
});

jest.mock('@expo/ui/community/datetime-picker', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { Pressable, Text } = jest.requireActual<typeof import('react-native')>('react-native');

  return {
    DateTimePicker: ({
      value,
      onValueChange,
    }: {
      value: Date;
      onValueChange: (event: { nativeEvent: { timestamp: number; utcOffset: number } }, date: Date) => void;
    }) => React.createElement(
      Pressable,
      {
        accessibilityRole: 'button',
        accessibilityLabel: 'Mock date picker',
        onPress: () => onValueChange(
          { nativeEvent: { timestamp: new Date(2026, 0, 2).getTime(), utcOffset: 0 } },
          new Date(2026, 0, 2),
        ),
      },
      React.createElement(Text, null, value.toISOString()),
    ),
  };
});

import { fireEvent, render, userEvent, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { ProgressDashboardScreen } from '@/features/progress/screens/progress-dashboard-screen';
import { ExerciseProgressSelectionScreen } from '@/features/progress/screens/exercise-progress-screen';
import { EditGoalScreen, NewGoalScreen } from '@/features/progress/screens/goal-screens';
import { NewMeasurementScreen } from '@/features/progress/screens/measurement-screens';
import { ThemeProvider } from '@/shared/theme/theme-provider';

beforeEach(() => {
  delete mockRouteParams.goalId;
  Object.defineProperty(Platform, 'OS', { configurable: true, value: 'ios' });
});

describe('exercise progress selection screen', () => {
  it('opens progress details when any part of an exercise card is pressed', async () => {
    const screen = await render(
      <ThemeProvider>
        <ExerciseProgressSelectionScreen />
      </ThemeProvider>,
    );

    fireEvent.press(screen.getByLabelText('Open Bench Press progress'));

    expect(mockRouterPush).toHaveBeenCalledWith({
      pathname: '/(app)/progress/exercises/[slug]',
      params: { slug: 'bench-press' },
    });
  });
});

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

describe('goal creation screen', () => {
  it('keeps the create button disabled until required values are valid', async () => {
    const user = userEvent.setup();
    const screen = await render(
      <ThemeProvider>
        <NewGoalScreen />
      </ThemeProvider>,
    );
    const createButton = () => screen.getByRole('button', { name: 'Create goal' });

    expect(createButton().props.accessibilityState.disabled).toBe(true);

    await user.type(screen.getByLabelText('Goal title'), 'Complete workouts');
    expect(createButton().props.accessibilityState.disabled).toBe(true);

    await user.type(screen.getByLabelText('Target value'), '10');
    expect(createButton().props.accessibilityState.disabled).toBe(false);
  });

  it('enables weight goals after choosing a direction and entering the target', async () => {
    const user = userEvent.setup();
    const screen = await render(
      <ThemeProvider>
        <NewGoalScreen />
      </ThemeProvider>,
    );

    await user.press(screen.getByRole('radio', { name: 'Target weight' }));
    await user.type(screen.getByLabelText('Goal title'), 'Reach target weight');
    await user.type(screen.getByLabelText('Target value'), '75');
    expect(screen.getByRole('button', { name: 'Create goal' }).props.accessibilityState.disabled).toBe(true);

    await user.press(screen.getByRole('radio', { name: 'Increase' }));

    expect(screen.getByRole('button', { name: 'Create goal' }).props.accessibilityState.disabled).toBe(false);
  });

  it('revalidates when switching a non-weight measurement goal to target weight', async () => {
    const user = userEvent.setup();
    const screen = await render(
      <ThemeProvider>
        <NewGoalScreen />
      </ThemeProvider>,
    );

    await user.press(screen.getByRole('radio', { name: 'Body measurement' }));
    await user.press(screen.getByRole('radio', { name: 'waist' }));
    await user.press(screen.getByRole('radio', { name: 'Increase' }));
    await user.type(screen.getByLabelText('Goal title'), 'Reach target weight');
    await user.type(screen.getByLabelText('Target value'), '75');
    expect(screen.getByRole('button', { name: 'Create goal' }).props.accessibilityState.disabled).toBe(false);

    await user.press(screen.getByRole('radio', { name: 'Target weight' }));

    expect(screen.getByRole('button', { name: 'Create goal' }).props.accessibilityState.disabled).toBe(false);
  });

  it('uses a date picker for the start date', async () => {
    const user = userEvent.setup();
    const screen = await render(
      <ThemeProvider>
        <NewGoalScreen />
      </ThemeProvider>,
    );

    await user.press(screen.getByRole('button', { name: 'Goal start date' }));
    await user.press(screen.getByLabelText('Mock date picker'));
    await user.press(screen.getByText('Set date'));

    expect(screen.getByLabelText('Goal start date').props.accessibilityValue).toEqual({
      text: '2026-01-02',
    });

    await user.press(screen.getByRole('button', { name: 'Goal target date' }));
    await user.press(screen.getByLabelText('Mock date picker'));
    await user.press(screen.getByText('Set date'));
    expect(screen.getByLabelText('Goal target date').props.accessibilityValue).toEqual({
      text: '2026-01-02',
    });

    await user.press(screen.getByLabelText('Clear target date'));
    expect(screen.getByLabelText('Goal target date').props.accessibilityValue).toEqual({
      text: 'Not set',
    });
  });

  it('commits a native Android date selection', async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'android' });
    const user = userEvent.setup();
    const screen = await render(
      <ThemeProvider>
        <NewGoalScreen />
      </ThemeProvider>,
    );

    await user.press(screen.getByRole('button', { name: 'Goal start date' }));
    await user.press(screen.getByLabelText('Mock date picker'));

    expect(screen.getByLabelText('Goal start date').props.accessibilityValue).toEqual({
      text: '2026-01-02',
    });
  });

  describe('goal editing screen', () => {
    beforeEach(() => {
      mockRouteParams.goalId = '40000000-0000-4000-8000-000000000002';
    });

    it('disables update while required values are missing', async () => {
      const user = userEvent.setup();
      const screen = await render(
        <ThemeProvider>
          <EditGoalScreen />
        </ThemeProvider>,
      );
      const updateButton = () => screen.getByRole('button', { name: 'Update goal' });
      const titleInput = screen.getByLabelText('Goal title');

      await waitFor(() => {
        expect(updateButton().props.accessibilityState.disabled).toBe(false);
      });

      await user.clear(titleInput);

      await waitFor(() => {
        expect(updateButton().props.accessibilityState.disabled).toBe(true);
      });
    });

    it('keeps status options on a single line', async () => {
      const screen = await render(
        <ThemeProvider>
          <EditGoalScreen />
        </ThemeProvider>,
      );

      expect(screen.getByText('completed').props.numberOfLines).toBe(1);
    });
  });

  it('shows body measurements and exercise metrics in responsive option groups', async () => {
    const user = userEvent.setup();
    const screen = await render(
      <ThemeProvider>
        <NewGoalScreen />
      </ThemeProvider>,
    );

    await user.press(screen.getByRole('radio', { name: 'Body measurement' }));
    expect(screen.getByText('body fat')).toBeTruthy();
    expect(screen.getByText('thighs')).toBeTruthy();

    await user.press(screen.getByRole('radio', { name: 'Exercise performance' }));
    await user.type(screen.getByLabelText('Goal title'), 'Bench press target');
    await user.type(screen.getByLabelText('Target value'), '100');
    expect(screen.getByRole('button', { name: 'Create goal' }).props.accessibilityState.disabled).toBe(true);

    await user.press(screen.getByLabelText('Choose an exercise'));
    await user.press(screen.getByRole('radio', { name: 'Bench Press' }));

    expect(screen.getByText('Maximum weight (kg)')).toBeTruthy();
    expect(screen.getByText('Maximum repetitions')).toBeTruthy();
    expect(screen.getByText('Estimated 1RM (kg)')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create goal' }).props.accessibilityState.disabled).toBe(false);
  });
});

describe('measurement creation screen', () => {
  it('keeps save disabled until a valid value is entered and clears it when the type changes', async () => {
    const user = userEvent.setup();
    const screen = await render(
      <ThemeProvider>
        <NewMeasurementScreen />
      </ThemeProvider>,
    );
    const saveButton = () => screen.getByRole('button', { name: 'Save measurement' });

    expect(saveButton().props.accessibilityState.disabled).toBe(true);

    await user.type(screen.getByLabelText('Measurement value'), '70');
    await waitFor(() => {
      expect(saveButton().props.accessibilityState.disabled).toBe(false);
    });

    await user.press(screen.getByRole('radio', { name: 'Waist' }));

    expect(screen.getByLabelText('Measurement value').props.value).toBe('');
    await waitFor(() => {
      expect(saveButton().props.accessibilityState.disabled).toBe(true);
    });
  });

  it('uses a date picker instead of allowing manual date entry', async () => {
    const user = userEvent.setup();
    const screen = await render(
      <ThemeProvider>
        <NewMeasurementScreen />
      </ThemeProvider>,
    );

    await user.press(screen.getByRole('button', { name: 'Measurement date' }));
    await user.press(screen.getByLabelText('Mock date picker'));
    await user.press(screen.getByText('Set date'));

    expect(screen.getByRole('button', { name: 'Measurement date' }).props.accessibilityValue).toEqual({
      text: '2026-01-02',
    });
    expect(screen.queryByPlaceholderText('YYYY-MM-DD')).toBeNull();
  });
});
