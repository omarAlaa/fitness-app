import type { PostgrestError } from '@supabase/supabase-js';

import {
  createBodyMeasurementSchema,
  createProgressGoalSchema,
  exercisePerformanceSetSchema,
  updateBodyMeasurementSchema,
  updateProgressGoalSchema,
} from '@/features/progress/progress-validation';
import type {
  ActivityPeriod,
  BodyMeasurement,
  CreateBodyMeasurementInput,
  CreateProgressGoalInput,
  ExerciseHistoryPoint,
  ExercisePerformanceSetInput,
  FitnessGoal,
  GoalProgress,
  PersonalRecord,
  ProgressSummary,
  UpdateBodyMeasurementInput,
  UpdateProgressGoalInput,
} from '@/features/progress/progress-types';
import { supabase } from '@/lib/supabase/client';

export class ProgressServiceError extends Error {
  readonly code: string | undefined;
  constructor(message: string, code?: string) {
    super(message);
    this.name = 'ProgressServiceError';
    this.code = code;
  }
}

function getClient() {
  if (!supabase) throw new ProgressServiceError('Progress tracking is unavailable. Check the app configuration.');
  return supabase;
}

function throwSafeError(error: PostgrestError): never {
  if (error.code === '42501') throw new ProgressServiceError('Sign in to manage progress.', error.code);
  if (error.code === '23514' || error.code === '22023') {
    throw new ProgressServiceError('Some progress details are invalid. Review them and try again.', error.code);
  }
  if (error.code === 'P0002' || error.code === 'PGRST116') {
    throw new ProgressServiceError('The requested progress record could not be found.', error.code);
  }
  throw new ProgressServiceError('The progress request failed. Check your connection and try again.', error.code);
}

function parseJsonObject(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function numberValue(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function normalizePageLimit(limit: number): number {
  return Number.isFinite(limit) ? Math.max(1, Math.min(100, Math.trunc(limit))) : 50;
}

export async function createBodyMeasurement(input: CreateBodyMeasurementInput): Promise<string> {
  const parsed = createBodyMeasurementSchema.parse(input);
  const { data, error } = await getClient().rpc('create_body_measurement', {
    p_measurement_type: parsed.measurementType,
    p_value: parsed.value,
    p_unit: parsed.unit,
    p_measured_at: parsed.measuredAt ?? null,
  });
  if (error) throwSafeError(error);
  return data;
}

export async function updateBodyMeasurement(input: UpdateBodyMeasurementInput): Promise<string> {
  const parsed = updateBodyMeasurementSchema.parse(input);
  const { data, error } = await getClient().rpc('update_body_measurement', {
    p_measurement_id: parsed.measurementId,
    p_measurement_type: parsed.measurementType,
    p_value: parsed.value,
    p_unit: parsed.unit,
    p_measured_at: parsed.measuredAt,
  });
  if (error) throwSafeError(error);
  return data;
}

export async function deleteBodyMeasurement(measurementId: string): Promise<void> {
  const { error } = await getClient().rpc('delete_body_measurement', { p_measurement_id: measurementId });
  if (error) throwSafeError(error);
}

export async function getBodyMeasurement(measurementId: string): Promise<BodyMeasurement> {
  const { data, error } = await getClient()
    .from('body_measurements')
    .select('*')
    .eq('id', measurementId)
    .maybeSingle();
  if (error) throwSafeError(error);
  if (!data) throw new ProgressServiceError('The requested progress record could not be found.', 'PGRST116');
  return data;
}

export async function fetchBodyMeasurementHistory(
  measurementType: string,
  cursor?: { measuredAt: string; id: string } | null,
  limit = 50,
): Promise<{ items: BodyMeasurement[]; nextCursor: { measuredAt: string; id: string } | null }> {
  const pageLimit = normalizePageLimit(limit);
  const { data, error } = await getClient().rpc('get_body_measurement_history', {
    p_measurement_type: measurementType,
    p_cursor_measured_at: cursor?.measuredAt ?? null,
    p_cursor_id: cursor?.id ?? null,
    p_limit: pageLimit,
  });
  if (error) throwSafeError(error);

  const raw = (Array.isArray(data) ? data : []) as unknown as Record<string, unknown>[];
  const items = raw.map((item) => ({
    id: String(item.id),
    user_id: String(item.user_id),
    measurement_type: String(item.measurement_type),
    value: Number(item.value),
    unit: String(item.unit),
    measured_at: String(item.measured_at),
    created_at: String(item.measured_at),
  })) as BodyMeasurement[];
  const last = items.at(-1);
  return {
    items,
    nextCursor: items.length === pageLimit && last
      ? { measuredAt: last.measured_at, id: last.id }
      : null,
  };
}

export async function getProgressSummary(
  timezone = 'UTC',
  from?: string | null,
  to?: string | null,
): Promise<ProgressSummary> {
  const { data, error } = await getClient().rpc('get_progress_summary', {
    p_timezone: timezone,
    p_from: from ?? null,
    p_to: to ?? null,
  });
  if (error) throwSafeError(error);
  const row = parseJsonObject(data);
  return {
    totalCompletedWorkouts: numberValue(row.total_completed_workouts),
    totalDurationSeconds: numberValue(row.total_duration_seconds),
    averageDurationSeconds: numberValue(row.average_duration_seconds),
    completedExerciseCount: numberValue(row.completed_exercise_count),
    completedSetCount: numberValue(row.completed_set_count),
    weightedVolumeKg: numberValue(row.weighted_volume_kg),
    activeTrainingDays: numberValue(row.active_training_days),
  };
}

export async function getActivityByPeriod(
  period: 'week' | 'month',
  timezone = 'UTC',
  from?: string | null,
  to?: string | null,
): Promise<ActivityPeriod[]> {
  const { data, error } = await getClient().rpc('get_activity_by_period', {
    p_period: period,
    p_timezone: timezone,
    p_from: from ?? null,
    p_to: to ?? null,
  });
  if (error) throwSafeError(error);
  if (!Array.isArray(data)) return [];
  return data.map((item) => {
    const row = parseJsonObject(item);
    return {
      periodStart: String(row.period_start),
      workoutCount: numberValue(row.workout_count),
      durationSeconds: numberValue(row.duration_seconds),
      trainingDays: numberValue(row.training_days),
    };
  });
}

export async function getExerciseHistory(
  exerciseSlug: string,
  cursor?: { completedAt: string; id: string } | null,
  limit = 50,
  from?: string | null,
  to?: string | null,
): Promise<{ items: ExerciseHistoryPoint[]; nextCursor: { completedAt: string; id: string } | null }> {
  const pageLimit = normalizePageLimit(limit);
  const { data, error } = await getClient().rpc('get_exercise_history', {
    p_exercise_slug: exerciseSlug,
    p_from: from ?? null,
    p_to: to ?? null,
    p_cursor_completed_at: cursor?.completedAt ?? null,
    p_cursor_log_id: cursor?.id ?? null,
    p_limit: pageLimit,
  });
  if (error) throwSafeError(error);
  if (!Array.isArray(data)) return { items: [], nextCursor: null };
  const items = data.map((item) => {
    const row = parseJsonObject(item);
    return {
      sessionId: String(row.session_id),
      logId: String(row.log_id),
      completedAt: String(row.completed_at),
      setNumber: numberValue(row.set_number),
      actualReps: typeof row.actual_reps === 'number' ? row.actual_reps : null,
      actualWeightKg: typeof row.actual_weight_kg === 'number' ? row.actual_weight_kg : null,
      actualDurationSeconds: typeof row.actual_duration_seconds === 'number' ? row.actual_duration_seconds : null,
      actualDistanceMeters: typeof row.actual_distance_meters === 'number' ? row.actual_distance_meters : null,
      rpe: typeof row.rpe === 'number' ? row.rpe : null,
      exerciseName: String(row.exercise_name),
      performanceType: String(row.performance_type) as ExerciseHistoryPoint['performanceType'],
    };
  });
  const last = items.at(-1);
  return {
    items,
    nextCursor: items.length === pageLimit && last
      ? { completedAt: last.completedAt, id: last.logId }
      : null,
  };
}

export async function getPersonalRecords(exerciseSlug?: string | null): Promise<PersonalRecord[]> {
  const { data, error } = await getClient().rpc('get_personal_records', {
    p_exercise_slug: exerciseSlug ?? null,
  });
  if (error) throwSafeError(error);
  if (!Array.isArray(data)) return [];
  return data.map((item) => {
    const row = parseJsonObject(item);
    return {
      exerciseSlug: String(row.exercise_slug),
      exerciseName: String(row.exercise_name),
      performanceType: String(row.performance_type) as PersonalRecord['performanceType'],
      maxWeightKg: typeof row.max_weight_kg === 'number' ? row.max_weight_kg : null,
      maxReps: typeof row.max_reps === 'number' ? row.max_reps : null,
      longestDurationSeconds: typeof row.longest_duration_seconds === 'number' ? row.longest_duration_seconds : null,
      longestDistanceMeters: typeof row.longest_distance_meters === 'number' ? row.longest_distance_meters : null,
      estimatedOneRepMaxKg: typeof row.estimated_one_rep_max_kg === 'number' ? row.estimated_one_rep_max_kg : null,
    };
  });
}

export async function createProgressGoal(input: CreateProgressGoalInput): Promise<string> {
  const parsed = createProgressGoalSchema.parse(input);
  const { data, error } = await getClient().rpc('create_progress_goal', {
    p_goal_type: parsed.goalType,
    p_title: parsed.title,
    p_target_value: parsed.targetValue,
    p_target_unit: parsed.targetUnit,
    p_start_date: parsed.startDate,
    p_target_date: parsed.targetDate,
    p_exercise_id: parsed.exerciseId ?? null,
    p_exercise_slug_snapshot: parsed.exerciseSlugSnapshot ?? null,
    p_body_measurement_type: parsed.bodyMeasurementType ?? null,
    p_target_direction: parsed.targetDirection ?? null,
  });
  if (error) throwSafeError(error);
  return data;
}

export async function updateProgressGoal(input: UpdateProgressGoalInput): Promise<string> {
  const parsed = updateProgressGoalSchema.parse(input);
  const { data, error } = await getClient().rpc('update_progress_goal', {
    p_goal_id: parsed.goalId,
    p_title: parsed.title,
    p_target_value: parsed.targetValue,
    p_target_unit: parsed.targetUnit,
    p_start_date: parsed.startDate,
    p_target_date: parsed.targetDate,
    p_status: parsed.status,
    p_target_direction: parsed.targetDirection ?? null,
  });
  if (error) throwSafeError(error);
  return data;
}

export async function deleteProgressGoal(goalId: string): Promise<void> {
  const { error } = await getClient().rpc('delete_progress_goal', { p_goal_id: goalId });
  if (error) throwSafeError(error);
}

export async function fetchFitnessGoals(): Promise<FitnessGoal[]> {
  const { data, error } = await getClient()
    .from('fitness_goals')
    .select('*')
    .not('goal_type', 'is', null)
    .order('created_at', { ascending: false });
  if (error) throwSafeError(error);
  return data;
}

function mapGoalProgress(value: unknown): GoalProgress {
  const row = parseJsonObject(value);
  return {
    goalId: String(row.goal_id),
    goalType: row.goal_type as GoalProgress['goalType'],
    status: String(row.status) as GoalProgress['status'],
    targetValue: typeof row.target_value === 'number' ? row.target_value : null,
    targetUnit: typeof row.target_unit === 'string' ? row.target_unit : null,
    currentValue: typeof row.current_value === 'number' ? row.current_value : null,
    progressRatio: typeof row.progress_ratio === 'number' ? row.progress_ratio : null,
    reached: row.reached === true,
    overdue: row.overdue === true,
    startDate: String(row.start_date),
    targetDate: typeof row.target_date === 'string' ? row.target_date : null,
    completedAt: typeof row.completed_at === 'string' ? row.completed_at : null,
  };
}

export async function getGoalProgress(goalId: string): Promise<GoalProgress> {
  const { data, error } = await getClient().rpc('get_goal_progress', { p_goal_id: goalId });
  if (error) throwSafeError(error);
  return mapGoalProgress(data);
}

export async function getGoalsProgress(): Promise<GoalProgress[]> {
  const { data, error } = await getClient().rpc('get_goals_progress');
  if (error) throwSafeError(error);
  if (!Array.isArray(data)) throw new ProgressServiceError('Goal progress was not returned in the expected format.');
  return data.map(mapGoalProgress);
}

export async function logExercisePerformanceSet(input: ExercisePerformanceSetInput): Promise<string> {
  const parsed = exercisePerformanceSetSchema.parse(input);
  const { data, error } = await getClient().rpc('log_exercise_performance_set', {
    p_session_exercise_id: parsed.sessionExerciseId,
    p_set_number: parsed.setNumber,
    p_actual_reps: parsed.actualReps,
    p_actual_weight_kg: parsed.actualWeightKg,
    p_actual_duration_seconds: parsed.actualDurationSeconds,
    p_actual_distance_meters: parsed.actualDistanceMeters,
    p_rpe: parsed.rpe,
    p_notes: parsed.notes,
    p_is_completed: parsed.isCompleted,
  });
  if (error) throwSafeError(error);
  return data;
}
