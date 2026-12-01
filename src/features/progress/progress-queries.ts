import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/auth-provider';
import * as service from '@/features/progress/progress-service';
import type {
  ExerciseHistoryCursor,
  BodyMeasurementHistoryCursor,
  CreateBodyMeasurementInput,
  CreateProgressGoalInput,
  ExercisePerformanceSetInput,
  UpdateBodyMeasurementInput,
  UpdateProgressGoalInput,
} from '@/features/progress/progress-types';

export const progressQueryKeys = {
  all: ['progress'] as const,
  summary: (userId: string, timezone: string, from?: string | null, to?: string | null) =>
    ['progress', 'summary', userId, timezone, from ?? null, to ?? null] as const,
  activity: (userId: string, period: 'week' | 'month', timezone: string, from?: string | null, to?: string | null) =>
    ['progress', 'activity', userId, period, timezone, from ?? null, to ?? null] as const,
  exerciseHistory: (userId: string, slug: string, limit: number) =>
    ['progress', 'exercise-history', userId, slug, limit] as const,
  personalRecords: (userId: string, slug?: string | null) =>
    ['progress', 'personal-records', userId, slug ?? null] as const,
  measurements: (userId: string, type: string, limit: number) =>
    ['progress', 'measurements', userId, type, limit] as const,
  goals: (userId: string) => ['progress', 'goals', userId] as const,
  goalProgress: (userId: string, goalId: string) =>
    ['progress', 'goal-progress', userId, goalId] as const,
  allGoalProgress: (userId: string) => ['progress', 'goal-progress', userId] as const,
  measurement: (userId: string, measurementId: string) =>
    ['progress', 'measurement', userId, measurementId] as const,
};

export function useProgressSummary(timezone = 'UTC', from?: string | null, to?: string | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: progressQueryKeys.summary(user?.id ?? 'signed-out', timezone, from, to),
    queryFn: () => {
      if (!user) throw new Error('Sign in to view progress.');
      return service.getProgressSummary(timezone, from, to);
    },
    enabled: Boolean(user),
  });
}

export function useActivityByPeriod(
  period: 'week' | 'month',
  timezone = 'UTC',
  from?: string | null,
  to?: string | null,
) {
  const { user } = useAuth();
  return useQuery({
    queryKey: progressQueryKeys.activity(user?.id ?? 'signed-out', period, timezone, from, to),
    queryFn: () => {
      if (!user) throw new Error('Sign in to view activity.');
      return service.getActivityByPeriod(period, timezone, from, to);
    },
    enabled: Boolean(user),
  });
}

export function useInfiniteExerciseHistory(exerciseSlug: string, limit = 50) {
  const { user } = useAuth();
  return useInfiniteQuery({
    queryKey: progressQueryKeys.exerciseHistory(user?.id ?? 'signed-out', exerciseSlug, limit),
    queryFn: ({ pageParam }) => {
      if (!user) throw new Error('Sign in to view exercise history.');
      return service.getExerciseHistory(exerciseSlug, pageParam, limit);
    },
    initialPageParam: null as ExerciseHistoryCursor | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: Boolean(user && exerciseSlug),
  });
}

export function usePersonalRecords(exerciseSlug?: string | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: progressQueryKeys.personalRecords(user?.id ?? 'signed-out', exerciseSlug),
    queryFn: () => {
      if (!user) throw new Error('Sign in to view personal records.');
      return service.getPersonalRecords(exerciseSlug);
    },
    enabled: Boolean(user),
  });
}

export function useInfiniteBodyMeasurements(measurementType: string, limit = 50) {
  const { user } = useAuth();
  return useInfiniteQuery({
    queryKey: progressQueryKeys.measurements(user?.id ?? 'signed-out', measurementType, limit),
    queryFn: ({ pageParam }) => {
      if (!user) throw new Error('Sign in to view measurements.');
      return service.fetchBodyMeasurementHistory(measurementType, pageParam, limit);
    },
    initialPageParam: null as BodyMeasurementHistoryCursor | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: Boolean(user && measurementType),
  });
}

export function useBodyMeasurement(measurementId: string | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: progressQueryKeys.measurement(user?.id ?? 'signed-out', measurementId ?? 'missing'),
    queryFn: () => {
      if (!user || !measurementId) throw new Error('Sign in to view this measurement.');
      return service.getBodyMeasurement(measurementId);
    },
    enabled: Boolean(user && measurementId),
  });
}

export function useFitnessGoalsProgress() {
  const { user } = useAuth();
  return useQuery({
    queryKey: progressQueryKeys.goals(user?.id ?? 'signed-out'),
    queryFn: () => {
      if (!user) throw new Error('Sign in to view goals.');
      return service.fetchFitnessGoals();
    },
    enabled: Boolean(user),
  });
}

export function useGoalProgress(goalId: string | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: progressQueryKeys.goalProgress(user?.id ?? 'signed-out', goalId ?? 'missing'),
    queryFn: () => {
      if (!user || !goalId) throw new Error('Sign in to view goal progress.');
      return service.getGoalProgress(goalId);
    },
    enabled: Boolean(user && goalId),
  });
}

export function useAllGoalProgress() {
  const { user } = useAuth();
  return useQuery({
    queryKey: progressQueryKeys.allGoalProgress(user?.id ?? 'signed-out'),
    queryFn: () => {
      if (!user) throw new Error('Sign in to view goal progress.');
      return service.getGoalsProgress();
    },
    enabled: Boolean(user),
  });
}

export function useProgressMutations() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const invalidateProgress = async () => {
    if (!user) return;
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: progressQueryKeys.all }),
      queryClient.invalidateQueries({ queryKey: ['workout-sessions'] }),
      queryClient.invalidateQueries({ queryKey: ['profile', user.id, 'goals'] }),
    ]);
  };

  return {
    createMeasurement: useMutation({
      mutationFn: (input: CreateBodyMeasurementInput) => service.createBodyMeasurement(input),
      onSuccess: invalidateProgress,
    }),
    updateMeasurement: useMutation({
      mutationFn: (input: UpdateBodyMeasurementInput) => service.updateBodyMeasurement(input),
      onSuccess: invalidateProgress,
    }),
    deleteMeasurement: useMutation({
      mutationFn: (measurementId: string) => service.deleteBodyMeasurement(measurementId),
      onSuccess: invalidateProgress,
    }),
    createGoal: useMutation({
      mutationFn: (input: CreateProgressGoalInput) => service.createProgressGoal(input),
      onSuccess: invalidateProgress,
    }),
    updateGoal: useMutation({
      mutationFn: (input: UpdateProgressGoalInput) => service.updateProgressGoal(input),
      onSuccess: invalidateProgress,
    }),
    deleteGoal: useMutation({
      mutationFn: (goalId: string) => service.deleteProgressGoal(goalId),
      onSuccess: invalidateProgress,
    }),
    logPerformanceSet: useMutation({
      mutationFn: (input: ExercisePerformanceSetInput) => service.logExercisePerformanceSet(input),
      onSuccess: invalidateProgress,
    }),
  };
}
