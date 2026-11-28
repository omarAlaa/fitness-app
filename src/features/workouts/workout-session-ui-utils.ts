import type { Json } from '@/lib/supabase/database.types';
import type { SessionExercise, WorkoutSession, WorkoutSessionDetail } from '@/features/workouts/workout-session-types';

export type ExerciseSnapshot = {
  description: string | null;
  categorySlug: string | null;
  instructions: { step_number: number; instruction: string }[];
  equipment: string[];
};

export type WorkoutSummaryMetrics = {
  exerciseCount: number;
  completedSetCount: number;
  totalReps: number;
  volumeKg: number | null;
};

export function formatDuration(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const remainingSeconds = safeSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
}

export function getWorkoutElapsedSeconds(session: WorkoutSession, now = Date.now()): number {
  if (session.duration_seconds !== null) return session.duration_seconds;
  const startedAt = Date.parse(session.started_at);
  if (!Number.isFinite(startedAt)) return 0;
  const pausedSeconds = session.paused_at
    ? Math.max(0, Math.floor((now - Date.parse(session.paused_at)) / 1000))
    : 0;
  return Math.max(
    0,
    Math.floor((now - startedAt) / 1000) - session.paused_duration_seconds - pausedSeconds,
  );
}

export function getRestRemainingSeconds(session: WorkoutSession, now = Date.now()): number | null {
  if (session.rest_paused_remaining_seconds !== null) {
    return Math.max(0, session.rest_paused_remaining_seconds);
  }
  if (session.rest_started_at === null || session.rest_duration_seconds === null) return null;
  const startedAt = Date.parse(session.rest_started_at);
  if (!Number.isFinite(startedAt)) return 0;
  const elapsed = Math.floor((now - startedAt) / 1000);
  return Math.max(0, session.rest_duration_seconds - elapsed);
}

export function getInitialRepTarget(exercise: SessionExercise): number | null {
  if (exercise.target_reps !== null) return exercise.target_reps;
  if (exercise.target_reps_min === null || exercise.target_reps_max === null) return null;
  return Math.round((exercise.target_reps_min + exercise.target_reps_max) / 2);
}

export function readExerciseSnapshot(value: Json): ExerciseSnapshot {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { description: null, categorySlug: null, instructions: [], equipment: [] };
  }

  const description = typeof value.description === 'string' ? value.description : null;
  const rawCategory = typeof value.category === 'object' && value.category !== null && !Array.isArray(value.category)
    ? value.category
    : null;
  const categorySlug = rawCategory && typeof rawCategory.slug === 'string'
    ? rawCategory.slug.trim().toLowerCase()
    : null;
  const rawInstructions = Array.isArray(value.instructions) ? value.instructions : [];
  const equipment = Array.isArray(value.equipment)
    ? value.equipment.filter((item): item is string => typeof item === 'string')
    : [];
  const instructions = rawInstructions.flatMap((item) => {
    if (
      typeof item !== 'object'
      || item === null
      || Array.isArray(item)
      || typeof item.step_number !== 'number'
      || typeof item.instruction !== 'string'
    ) {
      return [];
    }
    return [{ step_number: item.step_number, instruction: item.instruction }];
  });

  return { description, categorySlug, instructions, equipment };
}

export function getWorkoutSummaryMetrics(session: WorkoutSessionDetail): WorkoutSummaryMetrics {
  let exerciseCount = 0;
  let completedSetCount = 0;
  let totalReps = 0;
  let volumeKg = 0;
  let hasWeightedSets = false;

  for (const exercise of session.session_exercises) {
    const completedSets = exercise.set_logs.filter((set) => set.is_completed);
    if (completedSets.length > 0) exerciseCount += 1;
    completedSetCount += completedSets.length;
    const snapshot = readExerciseSnapshot(exercise.exercise_details_snapshot);
    const equipment = snapshot.equipment;
    const isStrengthExercise = snapshot.categorySlug === 'strength';
    const hasExternalResistance = equipment.some((item) => item.trim().toLowerCase() !== 'bodyweight');

    for (const set of completedSets) {
      totalReps += set.actual_reps ?? 0;
      if (
        isStrengthExercise
        && hasExternalResistance
        && set.actual_reps !== null
        && set.actual_reps > 0
        && set.actual_weight_kg !== null
        && set.actual_weight_kg > 0
      ) {
        volumeKg += set.actual_reps * set.actual_weight_kg;
        hasWeightedSets = true;
      }
    }
  }

  return {
    exerciseCount,
    completedSetCount,
    totalReps,
    volumeKg: hasWeightedSets ? volumeKg : null,
  };
}
