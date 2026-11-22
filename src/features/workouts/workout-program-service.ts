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
  if (error.code === '23503') {
    throw new WorkoutProgramServiceError('The selected exercise or workout day is no longer available.', error.code);
  }
  if (error.code === '23514' || error.code === '22023') {
    throw new WorkoutProgramServiceError('Some workout details are invalid. Review them and try again.', error.code);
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

export async function fetchWorkoutPrograms(userId: string): Promise<WorkoutPlan[]> {
  const { data, error } = await getClient()
    .from('workout_plans')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });
  if (error) throwSafeError(error);
  return data;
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
): Promise<WorkoutPlan> {
  const update = {
    ...(input.name !== undefined ? { name: input.name.trim() } : {}),
    ...(input.description !== undefined ? { description: input.description?.trim() || null } : {}),
  };
  const { data, error } = await getClient()
    .from('workout_plans')
    .update(update)
    .eq('id', programId)
    .select('*')
    .maybeSingle();
  if (error) throwSafeError(error);
  if (!data) throw new WorkoutProgramServiceError('Workout program not found.', 'P0002');
  return data;
}

export async function deleteWorkoutProgram(programId: string): Promise<void> {
  const { error } = await getClient().from('workout_plans').delete().eq('id', programId);
  if (error) throwSafeError(error);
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

export async function updateWorkoutDay(dayId: string, input: WorkoutDayUpdate): Promise<WorkoutDay> {
  const { data, error } = await getClient()
    .from('workout_days')
    .update({ ...(input.name !== undefined ? { name: input.name.trim() } : {}) })
    .eq('id', dayId)
    .select('*')
    .maybeSingle();
  if (error) throwSafeError(error);
  if (!data) throw new WorkoutProgramServiceError('Workout day not found.', 'P0002');
  return data;
}

export async function deleteWorkoutDay(dayId: string): Promise<void> {
  const { error } = await getClient().from('workout_days').delete().eq('id', dayId);
  if (error) throwSafeError(error);
}

export async function reorderWorkoutDays(programId: string, orderedDayIds: string[]): Promise<void> {
  const { error } = await getClient().rpc('reorder_workout_days', {
    p_plan_id: programId,
    p_day_ids: orderedDayIds,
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
): Promise<WorkoutDayExercise> {
  const { data, error } = await getClient()
    .from('workout_day_exercises')
    .update({ ...input, ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}) })
    .eq('id', itemId)
    .select('*')
    .maybeSingle();
  if (error) throwSafeError(error);
  if (!data) throw new WorkoutProgramServiceError('Workout exercise not found.', 'P0002');
  return data;
}

export async function removeWorkoutExercise(itemId: string): Promise<void> {
  const { error } = await getClient().from('workout_day_exercises').delete().eq('id', itemId);
  if (error) throwSafeError(error);
}

export async function reorderWorkoutExercises(dayId: string, orderedItemIds: string[]): Promise<void> {
  const { error } = await getClient().rpc('reorder_workout_day_exercises', {
    p_day_id: dayId,
    p_item_ids: orderedItemIds,
  });
  if (error) throwSafeError(error);
}
