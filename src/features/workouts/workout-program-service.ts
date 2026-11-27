import type { PostgrestError } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase/client';
import type {
  WorkoutDay,
  WorkoutDayExercise,
  WorkoutDayInput,
  WorkoutDayUpdate,
  WorkoutExerciseInput,
  WorkoutExerciseUpdate,
  WorkoutPlan,
  WorkoutProgramDetail,
  WorkoutProgramDetailsUpdate,
  WorkoutProgramInput,
} from '@/features/workouts/workout-program-types';

export class WorkoutProgramServiceError extends Error {
  readonly code: string | undefined;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'WorkoutProgramServiceError';
    this.code = code;
  }
}

function getClient() {
  if (!supabase) {
    throw new WorkoutProgramServiceError('Workout programs are unavailable. Check the app configuration.');
  }
  return supabase;
}

function throwSafeError(error: PostgrestError): never {
  if (error.code === '42501') {
    throw new WorkoutProgramServiceError('Sign in to manage workout programs.', error.code);
  }
  if (error.code === '23505') {
    throw new WorkoutProgramServiceError('This exercise is already on the workout day.', error.code);
  }
  if (error.code === '23503') {
    throw new WorkoutProgramServiceError('The selected exercise or workout day is no longer available.', error.code);
  }
  if (error.code === '23514' || error.code === '22023') {
    throw new WorkoutProgramServiceError('Some workout details are invalid. Review them and try again.', error.code);
  }
  if (error.code === '40001') {
    throw new WorkoutProgramServiceError('This workout changed elsewhere. Reload it before saving again.', error.code);
  }
  if (error.code === 'P0002' || error.code === 'PGRST116') {
    throw new WorkoutProgramServiceError('The requested workout program or item could not be found.', error.code);
  }
  throw new WorkoutProgramServiceError(
    'The workout program request failed. Check your connection and try again.',
    error.code,
  );
}

export async function createWorkoutProgram(input: WorkoutProgramInput): Promise<WorkoutPlan> {
  const { data, error } = await getClient()
    .from('workout_plans')
    .insert({ name: input.name.trim(), description: input.description?.trim() || null })
    .select('*')
    .single();
  if (error) throwSafeError(error);
  return data;
}

export type WorkoutProgramSummary = WorkoutPlan & {
  workout_days: { id: string; workout_day_exercises: { id: string }[] }[];
};

export async function fetchWorkoutPrograms(userId: string): Promise<WorkoutProgramSummary[]> {
  const { data, error } = await getClient()
    .from('workout_plans')
    .select('*, workout_days(id, workout_day_exercises(id))')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });
  if (error) throwSafeError(error);
  return data as unknown as WorkoutProgramSummary[];
}

export async function fetchWorkoutProgramById(programId: string): Promise<WorkoutProgramDetail> {
  const { data, error } = await getClient()
    .from('workout_plans')
    .select('*, workout_days(*, workout_day_exercises(*, exercise:exercises!workout_day_exercises_exercise_id_fkey(id, name, slug, description, difficulty, category_id)))')
    .eq('id', programId)
    .maybeSingle();
  if (error) throwSafeError(error);
  if (!data) throw new WorkoutProgramServiceError('Workout program not found.', 'P0002');

  const program = data as unknown as WorkoutProgramDetail;
  return {
    ...program,
    workout_days: [...program.workout_days]
      .sort((left, right) => left.position - right.position)
      .map((day) => ({
        ...day,
        workout_day_exercises: [...day.workout_day_exercises]
          .sort((left, right) => left.position - right.position),
      })),
  };
}

export async function updateWorkoutProgram(
  programId: string,
  input: WorkoutProgramDetailsUpdate,
  expectedUpdatedAt: string,
): Promise<WorkoutPlan> {
  const update = {
    ...(input.name !== undefined ? { name: input.name.trim() } : {}),
    ...(input.description !== undefined ? { description: input.description?.trim() || null } : {}),
  };
  const { data, error } = await getClient()
    .from('workout_plans')
    .update(update)
    .eq('id', programId)
    .eq('updated_at', expectedUpdatedAt)
    .select('*')
    .maybeSingle();
  if (error) throwSafeError(error);
  if (!data) throw new WorkoutProgramServiceError('This program changed or is no longer available. Reload it before saving again.', '40001');
  return data;
}

export async function deleteWorkoutProgram(programId: string): Promise<void> {
  const { data, error } = await getClient().from('workout_plans').delete().eq('id', programId).select('id').maybeSingle();
  if (error) throwSafeError(error);
  if (!data) throw new WorkoutProgramServiceError('Workout program not found.', 'P0002');
}

export async function duplicateWorkoutProgram(programId: string): Promise<string> {
  const { data, error } = await getClient().rpc('duplicate_workout_plan', {
    p_source_plan_id: programId,
  });
  if (error) throwSafeError(error);
  return data;
}

export async function addWorkoutDay(programId: string, input: WorkoutDayInput): Promise<string> {
  const { data, error } = await getClient().rpc('add_workout_day', {
    p_plan_id: programId,
    p_name: input.name.trim(),
  });
  if (error) throwSafeError(error);
  return data;
}

export async function updateWorkoutDay(dayId: string, input: WorkoutDayUpdate, expectedUpdatedAt: string): Promise<WorkoutDay> {
  const { data, error } = await getClient()
    .from('workout_days')
    .update({ ...(input.name !== undefined ? { name: input.name.trim() } : {}) })
    .eq('id', dayId)
    .eq('updated_at', expectedUpdatedAt)
    .select('*')
    .maybeSingle();
  if (error) throwSafeError(error);
  if (!data) throw new WorkoutProgramServiceError('This workout day changed or is no longer available. Reload it before saving again.', '40001');
  return data;
}

export async function deleteWorkoutDay(dayId: string): Promise<void> {
  const { error } = await getClient().rpc('delete_workout_day', { p_day_id: dayId });
  if (error) throwSafeError(error);
}

export async function reorderWorkoutDays(programId: string, orderedDayIds: string[], expectedUpdatedAt: string): Promise<void> {
  const { error } = await getClient().rpc('reorder_workout_days', {
    p_plan_id: programId,
    p_day_ids: orderedDayIds,
    p_expected_updated_at: expectedUpdatedAt,
  });
  if (error) throwSafeError(error);
}

export async function addWorkoutExercise(
  dayId: string,
  input: WorkoutExerciseInput,
): Promise<string> {
  const { data, error } = await getClient().rpc('add_workout_day_exercise', {
    p_day_id: dayId,
    p_exercise_id: input.exercise_id,
    p_sets: input.sets,
    p_target_reps: input.target_reps,
    p_target_reps_min: input.target_reps_min,
    p_target_reps_max: input.target_reps_max,
    p_target_weight_kg: input.target_weight_kg,
    p_rest_seconds: input.rest_seconds,
    p_notes: input.notes?.trim() || null,
  });
  if (error) throwSafeError(error);
  return data;
}

export async function updateWorkoutExercise(
  itemId: string,
  input: WorkoutExerciseUpdate,
  expectedUpdatedAt: string,
): Promise<WorkoutDayExercise> {
  const { data, error } = await getClient()
    .from('workout_day_exercises')
    .update({ ...input, ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}) })
    .eq('id', itemId)
    .eq('updated_at', expectedUpdatedAt)
    .select('*')
    .maybeSingle();
  if (error) throwSafeError(error);
  if (!data) throw new WorkoutProgramServiceError('This exercise prescription changed or is no longer available. Reload it before saving again.', '40001');
  return data;
}

export async function removeWorkoutExercise(itemId: string): Promise<void> {
  const { error } = await getClient().rpc('remove_workout_day_exercise', { p_item_id: itemId });
  if (error) throwSafeError(error);
}

export async function reorderWorkoutExercises(dayId: string, orderedItemIds: string[], expectedUpdatedAt: string): Promise<void> {
  const { error } = await getClient().rpc('reorder_workout_day_exercises', {
    p_day_id: dayId,
    p_item_ids: orderedItemIds,
    p_expected_updated_at: expectedUpdatedAt,
  });
  if (error) throwSafeError(error);
}
