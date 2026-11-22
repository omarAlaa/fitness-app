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
  return useMutation({ mutationFn: (input: WorkoutProgramInput) => service.createWorkoutProgram(input), onSuccess: invalidate });
}
export function useUpdateWorkoutProgram() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: ({ programId, input }: { programId: string; input: WorkoutProgramDetailsUpdate }) => service.updateWorkoutProgram(programId, input), onSuccess: invalidate });
}
export function useDeleteWorkoutProgram() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: (programId: string) => service.deleteWorkoutProgram(programId), onSuccess: invalidate });
}
export function useDuplicateWorkoutProgram() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: (programId: string) => service.duplicateWorkoutProgram(programId), onSuccess: invalidate });
}
export function useAddWorkoutDay() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: ({ programId, input }: { programId: string; input: WorkoutDayInput }) => service.addWorkoutDay(programId, input), onSuccess: invalidate });
}
export function useUpdateWorkoutDay() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: ({ dayId, input }: { dayId: string; input: WorkoutDayUpdate }) => service.updateWorkoutDay(dayId, input), onSuccess: invalidate });
}
export function useDeleteWorkoutDay() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: (dayId: string) => service.deleteWorkoutDay(dayId), onSuccess: invalidate });
}
export function useReorderWorkoutDays() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: ({ programId, orderedDayIds }: { programId: string; orderedDayIds: string[] }) => service.reorderWorkoutDays(programId, orderedDayIds), onSuccess: invalidate });
}
export function useAddWorkoutExercise() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: ({ dayId, input }: { dayId: string; input: WorkoutExerciseInput }) => service.addWorkoutExercise(dayId, input), onSuccess: invalidate });
}
export function useUpdateWorkoutExercise() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: ({ itemId, input }: { itemId: string; input: WorkoutExerciseUpdate }) => service.updateWorkoutExercise(itemId, input), onSuccess: invalidate });
}
export function useRemoveWorkoutExercise() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: (itemId: string) => service.removeWorkoutExercise(itemId), onSuccess: invalidate });
}
export function useReorderWorkoutExercises() {
  const invalidate = useInvalidateWorkoutPrograms();
  return useMutation({ mutationFn: ({ dayId, orderedItemIds }: { dayId: string; orderedItemIds: string[] }) => service.reorderWorkoutExercises(dayId, orderedItemIds), onSuccess: invalidate });
}
