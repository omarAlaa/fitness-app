import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/auth-provider';
import * as service from '@/features/workouts/workout-program-service';
import type { WorkoutDayInput, WorkoutDayUpdate, WorkoutExerciseInput, WorkoutExerciseUpdate, WorkoutProgramDetailsUpdate, WorkoutProgramInput } from '@/features/workouts/workout-program-types';

export const workoutProgramQueryKeys = {
  all: ['workout-programs'] as const,
  lists: () => ['workout-programs', 'list'] as const,
  list: (userId: string) => ['workout-programs', 'list', userId] as const,
  details: () => ['workout-programs', 'detail'] as const,
  detail: (userId: string, programId: string) => ['workout-programs', 'detail', userId, programId] as const,
};

export function useWorkoutPrograms() {
  const { user } = useAuth();
  return useQuery({ queryKey: workoutProgramQueryKeys.list(user?.id ?? 'signed-out'), queryFn: () => {
    if (!user) throw new Error('Sign in to view workout programs.');
    return service.fetchWorkoutPrograms(user.id);
  }, enabled: Boolean(user) });
}

export function useWorkoutProgram(programId: string | null) {
  const { user } = useAuth();
  return useQuery({ queryKey: workoutProgramQueryKeys.detail(user?.id ?? 'signed-out', programId ?? 'missing'), queryFn: () => {
    if (!user || !programId) throw new Error('Sign in to view this workout program.');
    return service.fetchWorkoutProgramById(programId);
  }, enabled: Boolean(user && programId) });
}

function useInvalidateWorkoutPrograms() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: workoutProgramQueryKeys.all });
}

export function useCreateWorkoutProgram() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: (input: WorkoutProgramInput) => service.createWorkoutProgram(input), onSettled: invalidate });
}
export function useUpdateWorkoutProgram() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: ({ programId, input, expectedUpdatedAt }: { programId: string; input: WorkoutProgramDetailsUpdate; expectedUpdatedAt: string }) => service.updateWorkoutProgram(programId, input, expectedUpdatedAt), onSettled: invalidate });
}
export function useDeleteWorkoutProgram() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: (programId: string) => service.deleteWorkoutProgram(programId), onSettled: invalidate });
}
export function useDuplicateWorkoutProgram() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: (programId: string) => service.duplicateWorkoutProgram(programId), onSettled: invalidate });
}
export function useAddWorkoutDay() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: ({ programId, input }: { programId: string; input: WorkoutDayInput }) => service.addWorkoutDay(programId, input), onSettled: invalidate });
}
export function useUpdateWorkoutDay() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: ({ dayId, input, expectedUpdatedAt }: { dayId: string; input: WorkoutDayUpdate; expectedUpdatedAt: string }) => service.updateWorkoutDay(dayId, input, expectedUpdatedAt), onSettled: invalidate });
}
export function useDeleteWorkoutDay() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: (dayId: string) => service.deleteWorkoutDay(dayId), onSettled: invalidate });
}
export function useReorderWorkoutDays() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: ({ programId, orderedDayIds, expectedUpdatedAt }: { programId: string; orderedDayIds: string[]; expectedUpdatedAt: string }) => service.reorderWorkoutDays(programId, orderedDayIds, expectedUpdatedAt), onSettled: invalidate });
}
export function useAddWorkoutExercise() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: ({ dayId, input }: { dayId: string; input: WorkoutExerciseInput }) => service.addWorkoutExercise(dayId, input), onSettled: invalidate });
}
export function useUpdateWorkoutExercise() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: ({ itemId, input, expectedUpdatedAt }: { itemId: string; input: WorkoutExerciseUpdate; expectedUpdatedAt: string }) => service.updateWorkoutExercise(itemId, input, expectedUpdatedAt), onSettled: invalidate });
}
export function useRemoveWorkoutExercise() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: (itemId: string) => service.removeWorkoutExercise(itemId), onSettled: invalidate });
}
export function useReorderWorkoutExercises() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: ({ dayId, orderedItemIds, expectedUpdatedAt }: { dayId: string; orderedItemIds: string[]; expectedUpdatedAt: string }) => service.reorderWorkoutExercises(dayId, orderedItemIds, expectedUpdatedAt), onSettled: invalidate });
}
