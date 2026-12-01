import type { PostgrestError } from '@supabase/supabase-js';
import { z } from 'zod';

import {
  logWorkoutSetSchema,
  correctCompletedWorkoutSetSchema,
  clearCompletedWorkoutSetSchema,
  reorderSessionExercisesSchema,
  replaceSessionExerciseSchema,
  finishWorkoutSessionSchema,
  sessionHistoryInputSchema,
  startRestTimerSchema,
  startWorkoutSessionSchema,
  workoutSessionIdSchema,
} from '@/features/workouts/workout-session-validation';
import type {
  LogWorkoutSetInput,
  CorrectCompletedWorkoutSetInput,
  SessionHistoryPage,
  SessionSetHistory,
  StartWorkoutSessionInput,
  WorkoutSession,
  WorkoutSessionDetail,
} from '@/features/workouts/workout-session-types';
import { supabase } from '@/lib/supabase/client';

export class WorkoutSessionServiceError extends Error {
  readonly code: string | undefined;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'WorkoutSessionServiceError';
    this.code = code;
  }
}

export function getCompletedWorkoutHistoryCounts(
  exercises: readonly { set_logs: readonly { is_completed: boolean }[] }[],
): { exerciseCount: number; completedSetCount: number } {
  let exerciseCount = 0;
  let completedSetCount = 0;
  for (const exercise of exercises) {
    const completedSets = exercise.set_logs.filter((set) => set.is_completed).length;
    if (completedSets > 0) exerciseCount += 1;
    completedSetCount += completedSets;
  }
  return { exerciseCount, completedSetCount };
}

function getClient() {
  if (!supabase) {
    throw new WorkoutSessionServiceError('Workout sessions are unavailable. Check the app configuration.');
  }
  return supabase;
}

function throwSafeError(error: PostgrestError): never {
  if (error.code === '42501') {
    throw new WorkoutSessionServiceError('Sign in to manage workout sessions.', error.code);
  }
  if (error.code === '23505') {
    throw new WorkoutSessionServiceError('An active workout already exists or this set was already recorded.', error.code);
  }
  if (error.code === '23503') {
    throw new WorkoutSessionServiceError('The selected workout or exercise is no longer available.', error.code);
  }
  if (error.code === '23514' || error.code === '22023') {
    throw new WorkoutSessionServiceError('Some workout details are invalid. Review them and try again.', error.code);
  }
  if (error.code === '40001') {
    throw new WorkoutSessionServiceError('This workout changed elsewhere. Reload it before saving again.', error.code);
  }
  if (error.code === 'P0002' || error.code === 'PGRST116') {
    throw new WorkoutSessionServiceError('The requested workout session or exercise could not be found.', error.code);
  }
  throw new WorkoutSessionServiceError(
    'The workout session request failed. Check your connection and try again.',
    error.code,
  );
}

function parseInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new WorkoutSessionServiceError(result.error.issues[0]?.message ?? 'Workout details are invalid.');
  }
  return result.data;
}

async function fetchSessionDetail(session: WorkoutSession): Promise<WorkoutSessionDetail> {
  const client = getClient();
  const { data: exercises, error: exercisesError } = await client
    .from('session_exercises')
    .select('*')
    .eq('session_id', session.id)
    .order('position', { ascending: true })
    .order('id', { ascending: true });
  if (exercisesError) throwSafeError(exercisesError);

  const logsByExercise = new Map<string, WorkoutSessionDetail['session_exercises'][number]['set_logs']>();
  if (exercises.length > 0) {
    const { data: setLogs, error: setLogsError } = await client
      .from('set_logs')
      .select('*')
      .in('session_exercise_id', exercises.map((exercise) => exercise.id))
      .order('set_number', { ascending: true });
    if (setLogsError) throwSafeError(setLogsError);
    for (const log of setLogs) {
      const current = logsByExercise.get(log.session_exercise_id) ?? [];
      current.push(log);
      logsByExercise.set(log.session_exercise_id, current);
    }
  }

  return {
    ...session,
    session_exercises: exercises.map((exercise) => ({
      ...exercise,
      set_logs: logsByExercise.get(exercise.id) ?? [],
    })),
  };
}

export async function startWorkoutSession(input: StartWorkoutSessionInput): Promise<string> {
  const parsed = parseInput(startWorkoutSessionSchema, input);
  const { data, error } = await getClient().rpc('start_workout_session', {
    p_workout_plan_id: parsed.workoutPlanId,
    p_workout_day_id: parsed.workoutDayId,
    p_notes: parsed.notes ?? null,
  });
  if (error) throwSafeError(error);
  return data;
}

export async function fetchActiveWorkoutSession(userId: string): Promise<WorkoutSessionDetail | null> {
  const { data, error } = await getClient()
    .from('workout_sessions')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'in_progress')
    .maybeSingle();
  if (error) throwSafeError(error);
  return data ? fetchSessionDetail(data) : null;
}

export async function fetchWorkoutSessionById(userId: string, sessionId: string): Promise<WorkoutSessionDetail> {
  const validSessionId = parseInput(workoutSessionIdSchema, sessionId);
  const { data, error } = await getClient()
    .from('workout_sessions')
    .select('*')
    .eq('user_id', userId)
    .eq('id', validSessionId)
    .maybeSingle();
  if (error) throwSafeError(error);
  if (!data) throw new WorkoutSessionServiceError('Workout session not found.', 'P0002');
  return fetchSessionDetail(data);
}

export async function fetchCompletedWorkoutSessions(
  userId: string,
  input: { page: number; pageSize: number },
): Promise<SessionHistoryPage> {
  const { page, pageSize } = parseInput(sessionHistoryInputSchema, input);
  const from = page * pageSize;
  const to = from + pageSize - 1;
  const { data, error, count } = await getClient()
    .from('workout_sessions')
    .select('*, session_exercises(id, set_logs(id, is_completed))', { count: 'exact' })
    .eq('user_id', userId)
    .eq('status', 'completed')
    .order('started_at', { ascending: false })
    .order('id', { ascending: false })
    .range(from, to);
  if (error) throwSafeError(error);
  if (count === null) {
    throw new WorkoutSessionServiceError('The workout history count was not returned.');
  }
  return {
    items: data.map(({ session_exercises, ...session }) => ({
      ...session,
      ...getCompletedWorkoutHistoryCounts(session_exercises),
    })),
    page,
    pageSize,
    totalCount: count,
    hasNextPage: to + 1 < count,
  };
}

export async function fetchSessionSetHistory(userId: string, sessionId: string): Promise<SessionSetHistory[]> {
  const session = await fetchWorkoutSessionById(userId, sessionId);
  return session.session_exercises.map((exercise) => ({
    sessionExerciseId: exercise.id,
    exerciseName: exercise.exercise_name_snapshot,
    exerciseSnapshot: exercise.exercise_details_snapshot,
    setLogs: exercise.set_logs,
  }));
}

export async function pauseWorkoutSession(sessionId: string): Promise<void> {
  const validSessionId = parseInput(workoutSessionIdSchema, sessionId);
  const { error } = await getClient().rpc('pause_workout_session', { p_session_id: validSessionId });
  if (error) throwSafeError(error);
}

export async function resumeWorkoutSession(sessionId: string): Promise<void> {
  const validSessionId = parseInput(workoutSessionIdSchema, sessionId);
  const { error } = await getClient().rpc('resume_workout_session', { p_session_id: validSessionId });
  if (error) throwSafeError(error);
}

export async function finishWorkoutSession(sessionId: string): Promise<void> {
  const parsed = parseInput(finishWorkoutSessionSchema, { sessionId });
  const { error } = await getClient().rpc('finish_workout_session', { p_session_id: parsed.sessionId });
  if (error) throwSafeError(error);
}

export async function finishWorkoutSessionWithNotes(sessionId: string, notes: string): Promise<void> {
  const parsed = parseInput(finishWorkoutSessionSchema, { sessionId, notes });
  const { error } = await getClient().rpc('finish_workout_session_with_notes', {
    p_session_id: parsed.sessionId,
    p_notes: parsed.notes ?? null,
  });
  if (error) throwSafeError(error);
}

export async function cancelWorkoutSession(sessionId: string): Promise<void> {
  const validSessionId = parseInput(workoutSessionIdSchema, sessionId);
  const { error } = await getClient().rpc('cancel_workout_session', { p_session_id: validSessionId });
  if (error) throwSafeError(error);
}

export async function skipSessionExercise(sessionExerciseId: string): Promise<void> {
  const validSessionExerciseId = parseInput(workoutSessionIdSchema, sessionExerciseId);
  const { error } = await getClient().rpc('skip_session_exercise', {
    p_session_exercise_id: validSessionExerciseId,
  });
  if (error) throwSafeError(error);
}

export async function replaceSessionExercise(sessionExerciseId: string, replacementExerciseId: string): Promise<void> {
  const parsed = parseInput(replaceSessionExerciseSchema, {
    sessionExerciseId,
    replacementExerciseId,
  });
  const { error } = await getClient().rpc('replace_session_exercise', {
    p_session_exercise_id: parsed.sessionExerciseId,
    p_replacement_exercise_id: parsed.replacementExerciseId,
  });
  if (error) throwSafeError(error);
}

export async function reorderSessionExercises(sessionId: string, sessionExerciseIds: string[]): Promise<void> {
  const parsed = parseInput(reorderSessionExercisesSchema, { sessionId, sessionExerciseIds });
  const { error } = await getClient().rpc('reorder_session_exercises', {
    p_session_id: parsed.sessionId,
    p_session_exercise_ids: parsed.sessionExerciseIds,
  });
  if (error) throwSafeError(error);
}

export async function logWorkoutSet(input: LogWorkoutSetInput): Promise<string> {
  const parsed = parseInput(logWorkoutSetSchema, input);
  const { data, error } = await getClient().rpc('log_exercise_performance_set', {
    p_session_exercise_id: parsed.sessionExerciseId,
    p_set_number: parsed.setNumber,
    p_actual_reps: parsed.actualReps,
    p_actual_weight_kg: parsed.actualWeightKg,
    p_actual_duration_seconds: parsed.actualDurationSeconds,
    p_actual_distance_meters: parsed.actualDistanceMeters,
    p_rpe: parsed.rpe,
    p_notes: parsed.notes ?? null,
    p_is_completed: parsed.isCompleted,
  });
  if (error) throwSafeError(error);
  return data;
}

export async function correctCompletedWorkoutSet(input: CorrectCompletedWorkoutSetInput): Promise<string> {
  const parsed = parseInput(correctCompletedWorkoutSetSchema, input);
  const { data, error } = await getClient().rpc('correct_completed_workout_set', {
    p_set_log_id: parsed.setLogId,
    p_actual_reps: parsed.actualReps,
    p_actual_weight_kg: parsed.actualWeightKg,
    p_actual_duration_seconds: parsed.actualDurationSeconds,
    p_actual_distance_meters: parsed.actualDistanceMeters,
    p_rpe: parsed.rpe,
    p_notes: parsed.notes ?? null,
    p_is_completed: parsed.isCompleted,
  });
  if (error) throwSafeError(error);
  return data;
}

export async function clearCompletedWorkoutSet(setLogId: string): Promise<void> {
  const parsed = parseInput(clearCompletedWorkoutSetSchema, setLogId);
  const { error } = await getClient().rpc('clear_completed_workout_set', { p_set_log_id: parsed });
  if (error) throwSafeError(error);
}

export async function startRestTimer(sessionId: string, durationSeconds: number): Promise<void> {
  const parsed = parseInput(startRestTimerSchema, { sessionId, durationSeconds });
  const { error } = await getClient().rpc('start_rest_timer', {
    p_session_id: parsed.sessionId,
    p_duration_seconds: parsed.durationSeconds,
  });
  if (error) throwSafeError(error);
}

export async function stopRestTimer(sessionId: string): Promise<void> {
  const validSessionId = parseInput(workoutSessionIdSchema, sessionId);
  const { error } = await getClient().rpc('stop_rest_timer', { p_session_id: validSessionId });
  if (error) throwSafeError(error);
}

export async function pauseRestTimer(sessionId: string): Promise<void> {
  const validSessionId = parseInput(workoutSessionIdSchema, sessionId);
  const { error } = await getClient().rpc('pause_rest_timer', { p_session_id: validSessionId });
  if (error) throwSafeError(error);
}

export async function resumeRestTimer(sessionId: string): Promise<void> {
  const validSessionId = parseInput(workoutSessionIdSchema, sessionId);
  const { error } = await getClient().rpc('resume_rest_timer', { p_session_id: validSessionId });
  if (error) throwSafeError(error);
}
