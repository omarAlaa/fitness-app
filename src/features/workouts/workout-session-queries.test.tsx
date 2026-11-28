import type { PropsWithChildren } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';

import * as service from '@/features/workouts/workout-session-service';
import {
  useFinishWorkoutSessionWithNotes,
  useLogWorkoutSet,
  useStartWorkoutSession,
  workoutSessionQueryKeys,
} from '@/features/workouts/workout-session-queries';

jest.mock('@/features/auth/auth-provider', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));

jest.mock('@/features/workouts/workout-session-service', () => ({
  cancelWorkoutSession: jest.fn(),
  fetchActiveWorkoutSession: jest.fn(),
  fetchCompletedWorkoutSessions: jest.fn(),
  fetchSessionSetHistory: jest.fn(),
  fetchWorkoutSessionById: jest.fn(),
  finishWorkoutSession: jest.fn(),
  finishWorkoutSessionWithNotes: jest.fn(),
  logWorkoutSet: jest.fn(),
  pauseRestTimer: jest.fn(),
  pauseWorkoutSession: jest.fn(),
  reorderSessionExercises: jest.fn(),
  replaceSessionExercise: jest.fn(),
  resumeRestTimer: jest.fn(),
  resumeWorkoutSession: jest.fn(),
  skipSessionExercise: jest.fn(),
  startRestTimer: jest.fn(),
  startWorkoutSession: jest.fn(),
  stopRestTimer: jest.fn(),
}));

let testQueryClient: QueryClient | undefined;

function createQueryClient() {
  testQueryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false, gcTime: 0 },
    },
  });
  return testQueryClient;
}

function createWrapper(client: QueryClient) {
  return function Wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

function watchInvalidations(client: QueryClient) {
  const active = workoutSessionQueryKeys.active('user-1');
  const detail = workoutSessionQueryKeys.detail('user-1', 'session-1');
  const history = workoutSessionQueryKeys.history('user-1', 0, 20);
  const setHistory = workoutSessionQueryKeys.setHistory('user-1', 'session-1');
  jest.spyOn(client, 'invalidateQueries').mockResolvedValue();
  return { active, detail, history, setHistory };
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(service.startWorkoutSession).mockResolvedValue('session-1');
  jest.mocked(service.logWorkoutSet).mockResolvedValue('set-1');
  jest.mocked(service.finishWorkoutSessionWithNotes).mockResolvedValue(undefined);
});

afterEach(() => {
  testQueryClient?.clear();
  testQueryClient = undefined;
});

it('invalidates only the active-session query when a session starts', async () => {
  const client = createQueryClient();
  const keys = watchInvalidations(client);
  const hook = await renderHook(() => useStartWorkoutSession(), { wrapper: createWrapper(client) });

  await act(async () => {
    await hook.result.current.mutateAsync({ workoutPlanId: 'plan-1', workoutDayId: 'day-1' });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  expect(client.invalidateQueries).toHaveBeenCalledTimes(1);
  expect(client.invalidateQueries).toHaveBeenCalledWith({ queryKey: keys.active });
});

it('invalidates active session details after set logging but leaves completed history untouched', async () => {
  const client = createQueryClient();
  const keys = watchInvalidations(client);
  const hook = await renderHook(() => useLogWorkoutSet(), { wrapper: createWrapper(client) });

  await act(async () => {
    await hook.result.current.mutateAsync({
      sessionExerciseId: 'exercise-1',
      setNumber: 1,
      actualReps: 10,
      actualWeightKg: 20,
      rpe: null,
      notes: null,
      isCompleted: true,
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  expect(client.invalidateQueries).toHaveBeenCalledTimes(2);
  expect(client.invalidateQueries).toHaveBeenNthCalledWith(1, { queryKey: keys.active });
  expect(client.invalidateQueries).toHaveBeenNthCalledWith(2, { queryKey: workoutSessionQueryKeys.details('user-1') });
});

it('invalidates completed history after finishing a workout', async () => {
  const client = createQueryClient();
  const keys = watchInvalidations(client);
  const hook = await renderHook(() => useFinishWorkoutSessionWithNotes(), { wrapper: createWrapper(client) });

  await act(async () => {
    await hook.result.current.mutateAsync({ sessionId: 'session-1', notes: '' });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  expect(client.invalidateQueries).toHaveBeenCalledTimes(3);
  expect(client.invalidateQueries).toHaveBeenNthCalledWith(1, { queryKey: keys.active });
  expect(client.invalidateQueries).toHaveBeenNthCalledWith(2, { queryKey: workoutSessionQueryKeys.details('user-1') });
  expect(client.invalidateQueries).toHaveBeenNthCalledWith(3, { queryKey: workoutSessionQueryKeys.histories('user-1') });
});
