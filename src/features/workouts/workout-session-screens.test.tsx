/* eslint-disable @typescript-eslint/no-require-imports */
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { type StyleProp, type ViewStyle } from 'react-native';
import { ActiveWorkoutScreen } from '@/features/workouts/screens/active-workout-screen';
import { WorkoutSessionHistoryDetailScreen } from '@/features/workouts/screens/workout-session-history-screens';
import { WorkoutSessionStartScreen } from '@/features/workouts/screens/workout-session-start-screen';
import {
  useActiveWorkoutSession,
  useLogWorkoutSet,
  useStartWorkoutSession,
  useWorkoutSession,
} from '@/features/workouts/workout-session-queries';
import { useWorkoutProgram, useWorkoutPrograms } from '@/features/workouts/workout-program-queries';

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
const mockSetMutation = { mutateAsync: jest.fn() };
const mockStartMutation = { mutateAsync: jest.fn() };
const mockFinishMutation = { mutateAsync: jest.fn() };
const mockStartTimerMutation = { mutateAsync: jest.fn() };
const mockCorrectionMutation = { mutateAsync: jest.fn() };
const mockClearMutation = { mutateAsync: jest.fn() };
const mockWorkoutDrafts = new Map<string, unknown>();
const mockNetworkState = { isConnected: true as boolean | null, isInternetReachable: true as boolean | null };
const mockActiveQuery = {
  data: null,
  isPending: false,
  isError: false,
  refetch: jest.fn(),
};
const mockWorkoutQuery = {
  data: null,
  isPending: false,
  isError: false,
  refetch: jest.fn(),
};
const mockProgramDetail = {
  id: 'program-1',
  name: 'Strength plan',
  description: null,
  user_id: 'user-1',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  workout_days: [{
    id: 'day-1',
    workout_plan_id: 'program-1',
    name: 'Day A',
    position: 0,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    workout_day_exercises: [{
      id: 'plan-exercise-1',
      workout_day_id: 'day-1',
      exercise_id: 'catalog-1',
      position: 0,
      sets: 1,
      target_reps: null,
      target_reps_min: 8,
      target_reps_max: 11,
      target_weight_kg: null,
      rest_seconds: 0,
      notes: null,
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
      exercise: { id: 'catalog-1', name: 'Squat', slug: 'squat', description: null, difficulty: 'beginner', category_id: 'category-1' },
    }],
  }],
};
const mockSession = {
  id: 'session-1',
  user_id: 'user-1',
  source_workout_plan_id: 'program-1',
  source_workout_day_id: 'day-1',
  workout_plan_name_snapshot: 'Strength plan',
  workout_day_name_snapshot: 'Day A',
  status: 'in_progress',
  started_at: '2026-01-01T00:00:00.000Z',
  completed_at: null,
  cancelled_at: null,
  paused_at: null,
  paused_duration_seconds: 0,
  duration_seconds: null,
  rest_started_at: null,
  rest_duration_seconds: null,
  rest_paused_remaining_seconds: null,
  notes: null,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  session_exercises: [{
    id: 'session-exercise-1',
    session_id: 'session-1',
    source_workout_day_exercise_id: 'plan-exercise-1',
    exercise_id: 'catalog-1',
    exercise_identity_id: 'catalog-1',
    position: 0,
    performance_type: 'weight_reps',
    status: 'in_progress',
    exercise_name_snapshot: 'Squat',
    exercise_details_snapshot: { description: 'Saved squat instructions', instructions: [] },
    source_exercise_name_snapshot: 'Squat',
    source_exercise_snapshot: {},
    prescribed_sets: 1,
    target_reps: null,
    target_reps_min: 8,
    target_reps_max: 11,
    target_weight_kg: null,
    rest_seconds: 0,
    prescription_notes: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    set_logs: [{
      id: 'set-1',
      session_exercise_id: 'session-exercise-1',
      set_number: 1,
      actual_reps: null,
      actual_weight_kg: null,
      actual_duration_seconds: null,
      actual_distance_meters: null,
      is_completed: false,
      completed_at: null,
      rpe: null,
      notes: null,
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    }],
  }],
};

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ sessionId: 'session-1' }),
  usePreventRemove: jest.fn(),
  useRouter: () => mockRouter,
}));
jest.mock('@/features/auth/auth-provider', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));
jest.mock('expo-network', () => ({
  useNetworkState: () => ({ ...mockNetworkState }),
}));
jest.mock('@/features/workouts/workout-session-queries', () => ({
  useActiveWorkoutSession: jest.fn(),
  useCancelWorkoutSession: jest.fn(() => ({ mutateAsync: jest.fn() })),
  useClearCompletedWorkoutSet: jest.fn(() => ({ mutateAsync: mockClearMutation.mutateAsync, isPending: false })),
  useCorrectCompletedWorkoutSet: jest.fn(() => ({ mutateAsync: mockCorrectionMutation.mutateAsync, isPending: false })),
  useFinishWorkoutSessionWithNotes: jest.fn(() => ({ mutateAsync: mockFinishMutation.mutateAsync, isPending: false })),
  useLogWorkoutSet: jest.fn(),
  usePauseRestTimer: jest.fn(() => ({ mutateAsync: jest.fn() })),
  usePauseWorkoutSession: jest.fn(() => ({ mutateAsync: jest.fn() })),
  useReplaceSessionExercise: jest.fn(() => ({ mutateAsync: jest.fn() })),
  useResumeRestTimer: jest.fn(() => ({ mutateAsync: jest.fn() })),
  useResumeWorkoutSession: jest.fn(() => ({ mutateAsync: jest.fn() })),
  useSkipSessionExercise: jest.fn(() => ({ mutateAsync: jest.fn() })),
  useStartRestTimer: jest.fn(() => ({ mutateAsync: mockStartTimerMutation.mutateAsync, isPending: false })),
  useStartWorkoutSession: jest.fn(),
  useStopRestTimer: jest.fn(() => ({ mutateAsync: jest.fn() })),
  useWorkoutSession: jest.fn(),
}));
jest.mock('@/features/workouts/workout-program-queries', () => ({
  useWorkoutProgram: jest.fn(),
  useWorkoutPrograms: jest.fn(),
}));
jest.mock('@/features/workouts/workout-draft-storage', () => ({
  loadWorkoutDraft: jest.fn(async (key: string) => mockWorkoutDrafts.get(key) ?? null),
  saveWorkoutDraft: jest.fn(async (key: string, value: unknown) => { mockWorkoutDrafts.set(key, value); }),
  removeWorkoutDraft: jest.fn(async (key: string) => { mockWorkoutDrafts.delete(key); }),
  clearWorkoutDraftsForSession: jest.fn(async (userId: string, sessionId: string) => {
    const prefix = `${userId}:workout-session:${sessionId}:`;
    for (const key of mockWorkoutDrafts.keys()) {
      if (key.startsWith(prefix)) mockWorkoutDrafts.delete(key);
    }
  }),
}));
jest.mock('@/features/exercises/exercise-queries', () => ({
  useExercise: jest.fn(() => ({ data: undefined, isPending: false, isError: false })),
  useInfiniteExercises: jest.fn(),
}));
jest.mock('@/shared/theme/theme-provider', () => ({
  useAppTheme: () => ({
    colors: { background: '#fff', surface: '#fff', dialogSurface: '#E8F3EF', text: '#111', mutedText: '#666', border: '#ddd', primary: '#176B55', onPrimary: '#fff', danger: '#b00' },
    spacing: { lg: 24 },
    radius: { md: 12, lg: 18, pill: 999 },
  }),
}));
jest.mock('@/shared/ui/app-screen', () => {
  const React = require('react');
  const { View } = require('react-native');
  return { AppScreen: ({ children }: { children: React.ReactNode }) => React.createElement(View, null, children) };
});
jest.mock('@/shared/ui/app-text', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { AppText: ({ children, ...props }: { children: React.ReactNode }) => React.createElement(Text, props, children) };
});
jest.mock('@/shared/ui/app-button', () => {
  const React = require('react');
  const { Pressable, Text } = require('react-native');
  return {
    AppButton: ({ label, labelNumberOfLines, onPress, disabled, style }: { label: string; labelNumberOfLines?: number; onPress?: () => void; disabled?: boolean; style?: StyleProp<ViewStyle> }) =>
      React.createElement(Pressable, { onPress, disabled, style, accessibilityRole: 'button' }, React.createElement(Text, { numberOfLines: labelNumberOfLines }, label)),
  };
});

const mockedActiveQuery = jest.mocked(useActiveWorkoutSession);
const mockedProgramList = jest.mocked(useWorkoutPrograms);
const mockedProgramDetail = jest.mocked(useWorkoutProgram);
const mockedWorkoutQuery = jest.mocked(useWorkoutSession);
const mockedLogSet = jest.mocked(useLogWorkoutSet);
const mockedStartSession = jest.mocked(useStartWorkoutSession);

beforeEach(() => {
  jest.clearAllMocks();
  mockWorkoutDrafts.clear();
  mockNetworkState.isConnected = true;
  mockNetworkState.isInternetReachable = true;
  mockActiveQuery.data = null;
  mockActiveQuery.isPending = false;
  mockActiveQuery.isError = false;
  mockActiveQuery.refetch.mockResolvedValue({ data: null, isError: false } as never);
  mockStartMutation.mutateAsync.mockResolvedValue('session-1');
  mockSetMutation.mutateAsync.mockResolvedValue('set-1');
  mockFinishMutation.mutateAsync.mockResolvedValue(undefined);
  mockStartTimerMutation.mutateAsync.mockResolvedValue(undefined);
  mockWorkoutQuery.data = mockSession as never;
  mockWorkoutQuery.isPending = false;
  mockWorkoutQuery.isError = false;
  mockedActiveQuery.mockReturnValue(mockActiveQuery as never);
  mockedProgramList.mockReturnValue({
    data: [{ id: 'program-1', name: 'Strength plan', workout_days: [{ id: 'day-1' }] }],
    isPending: false,
    isError: false,
    refetch: jest.fn(),
  } as never);
  mockedProgramDetail.mockImplementation((programId) => ({
    data: programId ? mockProgramDetail as never : undefined,
    isPending: false,
    isError: false,
    refetch: jest.fn(),
  } as never));
  mockedWorkoutQuery.mockReturnValue(mockWorkoutQuery as never);
  mockedLogSet.mockReturnValue({ mutateAsync: mockSetMutation.mutateAsync, isPending: false } as never);
  mockedStartSession.mockReturnValue({ mutateAsync: mockStartMutation.mutateAsync, isPending: false } as never);
});

it('reviews a selected program day before starting and opens the returned session', async () => {
  await render(<WorkoutSessionStartScreen />);

  await fireEvent.press(screen.getByText('Strength plan'));
  await waitFor(() => expect(screen.getByText('Day A')).toBeTruthy());
  await fireEvent.press(screen.getByText('Day A'));
  expect(screen.getByText('1. Squat')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Start workout' }));

  await waitFor(() => expect(mockStartMutation.mutateAsync).toHaveBeenCalledWith({
    workoutPlanId: 'program-1',
    workoutDayId: 'day-1',
  }));
  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/(app)/workouts/active/session-1'));
});

it('keeps workout history actions full-width, single-line, and keyboard-aware in the correction dialog', async () => {
  const set = {
    ...mockSession.session_exercises[0].set_logs[0],
    actual_reps: 8,
    actual_weight_kg: 20,
    is_completed: true,
  };
  mockWorkoutQuery.data = {
    ...mockSession,
    status: 'completed',
    completed_at: '2026-01-01T01:00:00.000Z',
    session_exercises: [{ ...mockSession.session_exercises[0], set_logs: [set] }],
  } as never;

  await render(<WorkoutSessionHistoryDetailScreen />);

  const correctSet = screen.getByRole('button', { name: 'Correct set' });
  const clearSet = screen.getByRole('button', { name: 'Clear set data' });
  expect(correctSet.props.style).toEqual(clearSet.props.style);
  expect(correctSet.props.style).toMatchObject({ flexBasis: 140, flexGrow: 1, height: 56, minHeight: 56 });
  expect(screen.getByText('Correct set').props.numberOfLines).toBe(1);
  expect(screen.getByRole('button', { name: 'Workout history' }).props.style).toEqual(
    screen.getByRole('button', { name: 'Back to programs' }).props.style,
  );

  await fireEvent.press(correctSet);
  const saveCorrection = screen.getByRole('button', { name: 'Save correction' });
  const cancel = screen.getByRole('button', { name: 'Cancel' });
  expect(saveCorrection.props.style).toEqual(cancel.props.style);
  expect(screen.getByText('Save correction').props.numberOfLines).toBe(1);
  expect(screen.getByText('Correct set 1').parent?.props.style).toEqual(
    expect.arrayContaining([expect.objectContaining({ backgroundColor: '#E8F3EF' })]),
  );
});

it('keeps entered set data visible after the backend rejects a save', async () => {
  mockSetMutation.mutateAsync.mockRejectedValue(new Error('Network unavailable'));
  const activeWorkout = await render(<ActiveWorkoutScreen />);

  const reps = screen.getByLabelText('Repetitions');
  expect(screen.getByDisplayValue('10')).toBeTruthy();
  expect(screen.getByText('Not completed')).toBeTruthy();
  await fireEvent.changeText(reps, '7');
  await fireEvent.press(screen.getByText('Mark set complete'));

  await waitFor(() => expect(screen.getByText('Network unavailable')).toBeTruthy());
  expect(screen.getByDisplayValue('7')).toBeTruthy();
  expect(screen.getByText('Retry failed set save')).toBeTruthy();
  expect(mockSetMutation.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({
    actualReps: 7,
    isCompleted: true,
  }));
  expect([...mockWorkoutDrafts.values()]).toContainEqual(expect.objectContaining({
    reps: '7',
    dirty: true,
  }));

  await activeWorkout.unmount();
  mockSetMutation.mutateAsync.mockResolvedValue('set-1');
  await render(<ActiveWorkoutScreen />);
  await waitFor(() => expect(screen.getByDisplayValue('7')).toBeTruthy());
  expect(screen.getByText(/Not synced to your account/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Mark set complete'));
  await waitFor(() => expect(mockSetMutation.mutateAsync).toHaveBeenCalledTimes(2));
  expect(mockSetMutation.mutateAsync).toHaveBeenLastCalledWith(expect.objectContaining({
    actualReps: 7,
    isCompleted: true,
  }));
});

it('records duration for timed exercises instead of requiring repetitions', async () => {
  const exercise = mockSession.session_exercises[0]!;
  mockWorkoutQuery.data = {
    ...mockSession,
    session_exercises: [{
      ...exercise,
      performance_type: 'timed',
      set_logs: [{
        ...exercise.set_logs[0]!,
        actual_reps: null,
        actual_weight_kg: null,
        actual_duration_seconds: null,
        actual_distance_meters: null,
      }],
    }],
  } as never;

  await render(<ActiveWorkoutScreen />);
  await fireEvent.changeText(screen.getByLabelText('Duration (seconds)'), '45');
  await fireEvent.press(screen.getByText('Mark set complete'));

  await waitFor(() => expect(mockSetMutation.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({
    performanceType: 'timed',
    actualReps: null,
    actualDurationSeconds: 45,
    isCompleted: true,
  })));
});

it('keeps set edits local while offline and only submits after an explicit online save', async () => {
  mockNetworkState.isConnected = false;
  mockNetworkState.isInternetReachable = false;
  const activeWorkout = await render(<ActiveWorkoutScreen />);

  await fireEvent.changeText(screen.getByLabelText('Repetitions'), '6');
  await waitFor(() => expect([...mockWorkoutDrafts.values()]).toContainEqual(expect.objectContaining({
    reps: '6',
    dirty: true,
  })));
  expect(screen.getByText(/Offline\. Set drafts are saved on this device/)).toBeTruthy();
  expect(screen.getByText(/Not synced\. Draft saved on this device/)).toBeTruthy();
  expect(mockSetMutation.mutateAsync).not.toHaveBeenCalled();

  mockNetworkState.isConnected = true;
  mockNetworkState.isInternetReachable = true;
  await activeWorkout.rerender(<ActiveWorkoutScreen />);
  await waitFor(() => expect(screen.getByText('Connected. Set changes sync to your account when saved.')).toBeTruthy());
  await fireEvent.press(screen.getByText('Mark set complete'));
  await waitFor(() => expect(mockSetMutation.mutateAsync).toHaveBeenCalledTimes(1));
  expect(mockSetMutation.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({
    actualReps: 6,
    isCompleted: true,
  }));
});

it('restores the selected exercise after unmounting and reopening the active workout', async () => {
  const firstExercise = mockSession.session_exercises[0]!;
  const secondExercise = {
    ...firstExercise,
    id: 'session-exercise-2',
    position: 1,
    exercise_id: 'catalog-2',
    exercise_name_snapshot: 'Row',
    source_exercise_name_snapshot: 'Row',
    set_logs: [{
      ...firstExercise.set_logs[0]!,
      id: 'set-2',
      session_exercise_id: 'session-exercise-2',
    }],
  };
  mockWorkoutQuery.data = {
    ...mockSession,
    session_exercises: [firstExercise, secondExercise],
  } as never;

  const activeWorkout = await render(<ActiveWorkoutScreen />);
  await waitFor(() => expect(screen.getByText('Exercise 1 of 2')).toBeTruthy());
  await fireEvent.press(screen.getByText('Next'));
  await waitFor(() => expect(screen.getByText('Row')).toBeTruthy());
  await activeWorkout.unmount();

  await render(<ActiveWorkoutScreen />);
  await waitFor(() => expect(screen.getByText('Exercise 2 of 2')).toBeTruthy());
  expect(screen.getByText('Row')).toBeTruthy();
});

it('persists rest duration and exposes the ticking timer without a per-second live region', async () => {
  await render(<ActiveWorkoutScreen />);
  await waitFor(() => expect(screen.getByLabelText('Rest timer not running')).toBeTruthy());

  const timer = screen.getByLabelText('Rest timer not running');
  expect(timer.props.accessibilityLiveRegion).toBeUndefined();
  await fireEvent.changeText(screen.getByLabelText('Rest duration (seconds)'), '45');
  await waitFor(() => expect(mockWorkoutDrafts.get('user-1:workout-session:session-1:rest-duration')).toBe('45'));
  await fireEvent.press(screen.getByRole('button', { name: 'Start timer' }));

  await waitFor(() => expect(mockStartTimerMutation.mutateAsync).toHaveBeenCalledWith({
    sessionId: 'session-1',
    durationSeconds: 45,
  }));
});

it('restores finish notes after a failed finish and clears session drafts after success', async () => {
  await render(<ActiveWorkoutScreen />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Finish workout' }).props.disabled).toBeFalsy());
  await fireEvent.press(screen.getByRole('button', { name: 'Finish workout' }));
  await fireEvent.changeText(screen.getByLabelText('Workout notes (optional)'), 'Keep the last set light');
  await waitFor(() => expect(mockWorkoutDrafts.get('user-1:workout-session:session-1:finish-notes')).toBe('Keep the last set light'));

  mockFinishMutation.mutateAsync.mockRejectedValueOnce(new Error('Network unavailable'));
  await fireEvent.press(screen.getByRole('button', { name: 'Finish and save' }));
  await waitFor(() => expect(screen.getByText('Network unavailable')).toBeTruthy());
  expect(screen.getByDisplayValue('Keep the last set light')).toBeTruthy();

  mockFinishMutation.mutateAsync.mockResolvedValue(undefined);
  await fireEvent.press(screen.getByRole('button', { name: 'Finish and save' }));
  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/(app)/workouts/summary/session-1'));
  expect([...mockWorkoutDrafts.keys()].some((key) => key.startsWith('user-1:workout-session:session-1:'))).toBe(false);
  expect(mockFinishMutation.mutateAsync).toHaveBeenLastCalledWith({
    sessionId: 'session-1',
    notes: 'Keep the last set light',
  });
});
