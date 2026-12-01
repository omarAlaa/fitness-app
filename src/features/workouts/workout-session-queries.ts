import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-provider';
import * as service from '@/features/workouts/workout-session-service';
import type {
  CorrectCompletedWorkoutSetInput,
  LogWorkoutSetInput,
} from '@/features/workouts/workout-session-types';

export const workoutSessionQueryKeys = {
  all: ['workout-sessions'] as const,
  active: (userId: string) => ['workout-sessions', 'active', userId] as const,
  details: (userId: string) => ['workout-sessions', 'detail', userId] as const,
  detail: (userId: string, sessionId: string) => ['workout-sessions', 'detail', userId, sessionId] as const,
  histories: (userId: string) => ['workout-sessions', 'history', userId] as const,
  history: (userId: string, page: number, pageSize: number) =>
    ['workout-sessions', 'history', userId, page, pageSize] as const,
  infiniteHistory: (userId: string, pageSize: number) =>
    ['workout-sessions', 'history', userId, 'infinite', pageSize] as const,
  setHistories: (userId: string) => ['workout-sessions', 'set-history', userId] as const,
  setHistory: (userId: string, sessionId: string) =>
    ['workout-sessions', 'set-history', userId, sessionId] as const,
};

const workoutMutationNetworkOptions = {
  networkMode: 'always' as const,
  retry: false,
};

function useInvalidateWorkoutSessions() {
  const queryClient = useQueryClient();
  return async (
    userId: string,
    options: { activeOnly?: boolean; includeHistory?: boolean; includeProgress?: boolean } = {},
  ) => {
    const invalidations = [
      queryClient.invalidateQueries({ queryKey: workoutSessionQueryKeys.active(userId) }),
    ];
    if (!options.activeOnly) {
      invalidations.push(
        queryClient.invalidateQueries({ queryKey: workoutSessionQueryKeys.details(userId) }),
      );
    }
    if (options.includeHistory) {
      invalidations.push(
        queryClient.invalidateQueries({ queryKey: workoutSessionQueryKeys.histories(userId) }),
      );
    }
    if (options.includeProgress) {
      invalidations.push(queryClient.invalidateQueries({ queryKey: ['progress'] }));
    }
    await Promise.all(invalidations);
  };
}

export function useActiveWorkoutSession() {
  const { user } = useAuth();
  return useQuery({
    queryKey: workoutSessionQueryKeys.active(user?.id ?? 'signed-out'),
    queryFn: () => {
      if (!user) throw new Error('Sign in to view the active workout.');
      return service.fetchActiveWorkoutSession(user.id);
    },
    enabled: Boolean(user),
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: true,
  });
}

export function useWorkoutSession(sessionId: string | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: workoutSessionQueryKeys.detail(user?.id ?? 'signed-out', sessionId ?? 'missing'),
    queryFn: () => {
      if (!user || !sessionId) throw new Error('Sign in to view this workout session.');
      return service.fetchWorkoutSessionById(user.id, sessionId);
    },
    enabled: Boolean(user && sessionId),
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: true,
  });
}

export function useWorkoutSessionSetHistory(sessionId: string | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: workoutSessionQueryKeys.setHistory(user?.id ?? 'signed-out', sessionId ?? 'missing'),
    queryFn: () => {
      if (!user || !sessionId) throw new Error('Sign in to view set history.');
      return service.fetchSessionSetHistory(user.id, sessionId);
    },
    enabled: Boolean(user && sessionId),
    refetchOnReconnect: true,
  });
}

export function useCompletedWorkoutSessions(page: number, pageSize: number) {
  const { user } = useAuth();
  return useQuery({
    queryKey: workoutSessionQueryKeys.history(user?.id ?? 'signed-out', page, pageSize),
    queryFn: () => {
      if (!user) throw new Error('Sign in to view workout history.');
      return service.fetchCompletedWorkoutSessions(user.id, { page, pageSize });
    },
    enabled: Boolean(user),
    refetchOnReconnect: true,
  });
}

export function useInfiniteCompletedWorkoutSessions(pageSize = 20) {
  const { user } = useAuth();
  return useInfiniteQuery({
    queryKey: workoutSessionQueryKeys.infiniteHistory(user?.id ?? 'signed-out', pageSize),
    queryFn: ({ pageParam }) => {
      if (!user) throw new Error('Sign in to view workout history.');
      return service.fetchCompletedWorkoutSessions(user.id, { page: pageParam, pageSize });
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.hasNextPage ? lastPage.page + 1 : undefined,
    enabled: Boolean(user),
    refetchOnReconnect: true,
  });
}

export function useStartWorkoutSession() {
  const { user } = useAuth();
  const invalidate = useInvalidateWorkoutSessions();
  return useMutation({
    ...workoutMutationNetworkOptions,
    mutationFn: service.startWorkoutSession,
    onSuccess: async () => {
      if (user) await invalidate(user.id, { activeOnly: true });
    },
  });
}

export function usePauseWorkoutSession() {
  const { user } = useAuth();
  const invalidate = useInvalidateWorkoutSessions();
  return useMutation({
    ...workoutMutationNetworkOptions,
    mutationFn: service.pauseWorkoutSession,
    onSuccess: async () => {
      if (user) await invalidate(user.id);
    },
  });
}

export function useResumeWorkoutSession() {
  const { user } = useAuth();
  const invalidate = useInvalidateWorkoutSessions();
  return useMutation({
    ...workoutMutationNetworkOptions,
    mutationFn: service.resumeWorkoutSession,
    onSuccess: async () => {
      if (user) await invalidate(user.id);
    },
  });
}

export function useFinishWorkoutSession() {
  const { user } = useAuth();
  const invalidate = useInvalidateWorkoutSessions();
  return useMutation({
    ...workoutMutationNetworkOptions,
    mutationFn: service.finishWorkoutSession,
    onSuccess: async () => {
      if (user) await invalidate(user.id, { includeHistory: true, includeProgress: true });
    },
  });
}

export function useFinishWorkoutSessionWithNotes() {
  const { user } = useAuth();
  const invalidate = useInvalidateWorkoutSessions();
  return useMutation({
    ...workoutMutationNetworkOptions,
    mutationFn: ({ sessionId, notes }: { sessionId: string; notes: string }) =>
      service.finishWorkoutSessionWithNotes(sessionId, notes),
    onSuccess: async () => {
      if (user) await invalidate(user.id, { includeHistory: true, includeProgress: true });
    },
  });
}

export function useCancelWorkoutSession() {
  const { user } = useAuth();
  const invalidate = useInvalidateWorkoutSessions();
  return useMutation({
    ...workoutMutationNetworkOptions,
    mutationFn: service.cancelWorkoutSession,
    onSuccess: async () => {
      if (user) await invalidate(user.id);
    },
  });
}

export function useSkipSessionExercise() {
  const { user } = useAuth();
  const invalidate = useInvalidateWorkoutSessions();
  return useMutation({
    ...workoutMutationNetworkOptions,
    mutationFn: service.skipSessionExercise,
    onSuccess: async () => {
      if (user) await invalidate(user.id);
    },
  });
}

export function useReplaceSessionExercise() {
  const { user } = useAuth();
  const invalidate = useInvalidateWorkoutSessions();
  return useMutation({
    ...workoutMutationNetworkOptions,
    mutationFn: ({ sessionExerciseId, replacementExerciseId }: {
      sessionExerciseId: string;
      replacementExerciseId: string;
    }) => service.replaceSessionExercise(sessionExerciseId, replacementExerciseId),
    onSuccess: async () => {
      if (user) await invalidate(user.id);
    },
  });
}

export function useReorderSessionExercises() {
  const { user } = useAuth();
  const invalidate = useInvalidateWorkoutSessions();
  return useMutation({
    ...workoutMutationNetworkOptions,
    mutationFn: ({ sessionId, sessionExerciseIds }: { sessionId: string; sessionExerciseIds: string[] }) =>
      service.reorderSessionExercises(sessionId, sessionExerciseIds),
    onSuccess: async () => {
      if (user) await invalidate(user.id);
    },
  });
}

export function useLogWorkoutSet() {
  const { user } = useAuth();
  const invalidate = useInvalidateWorkoutSessions();
  return useMutation({
    ...workoutMutationNetworkOptions,
    mutationFn: (input: LogWorkoutSetInput) => service.logWorkoutSet(input),
    onSuccess: async () => {
      if (user) await invalidate(user.id);
    },
  });
}

export function useCorrectCompletedWorkoutSet() {
  const { user } = useAuth();
  const invalidate = useInvalidateWorkoutSessions();
  return useMutation({
    ...workoutMutationNetworkOptions,
    mutationFn: (input: CorrectCompletedWorkoutSetInput) => service.correctCompletedWorkoutSet(input),
    onSuccess: async () => {
      if (user) await invalidate(user.id, { includeHistory: true, includeProgress: true });
    },
  });
}

export function useClearCompletedWorkoutSet() {
  const { user } = useAuth();
  const invalidate = useInvalidateWorkoutSessions();
  return useMutation({
    ...workoutMutationNetworkOptions,
    mutationFn: service.clearCompletedWorkoutSet,
    onSuccess: async () => {
      if (user) await invalidate(user.id, { includeHistory: true, includeProgress: true });
    },
  });
}

export function useStartRestTimer() {
  const { user } = useAuth();
  const invalidate = useInvalidateWorkoutSessions();
  return useMutation({
    ...workoutMutationNetworkOptions,
    mutationFn: ({ sessionId, durationSeconds }: { sessionId: string; durationSeconds: number }) =>
      service.startRestTimer(sessionId, durationSeconds),
    onSuccess: async () => {
      if (user) await invalidate(user.id);
    },
  });
}

export function useStopRestTimer() {
  const { user } = useAuth();
  const invalidate = useInvalidateWorkoutSessions();
  return useMutation({
    ...workoutMutationNetworkOptions,
    mutationFn: service.stopRestTimer,
    onSuccess: async () => {
      if (user) await invalidate(user.id);
    },
  });
}

export function usePauseRestTimer() {
  const { user } = useAuth();
  const invalidate = useInvalidateWorkoutSessions();
  return useMutation({
    ...workoutMutationNetworkOptions,
    mutationFn: service.pauseRestTimer,
    onSuccess: async () => {
      if (user) await invalidate(user.id);
    },
  });
}

export function useResumeRestTimer() {
  const { user } = useAuth();
  const invalidate = useInvalidateWorkoutSessions();
  return useMutation({
    ...workoutMutationNetworkOptions,
    mutationFn: service.resumeRestTimer,
    onSuccess: async () => {
      if (user) await invalidate(user.id);
    },
  });
}
