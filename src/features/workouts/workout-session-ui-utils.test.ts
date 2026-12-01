import type { Json } from '@/lib/supabase/database.types';
import type { SessionExercise, SetLog, WorkoutSession, WorkoutSessionDetail } from '@/features/workouts/workout-session-types';
import {
  formatDuration,
  getInitialRepTarget,
  getRestRemainingSeconds,
  getWorkoutElapsedSeconds,
  getWorkoutSummaryMetrics,
  readExerciseSnapshot,
} from '@/features/workouts/workout-session-ui-utils';

const now = Date.parse('2026-01-01T00:02:00.000Z');

function makeSession(overrides: Partial<WorkoutSession> = {}): WorkoutSession {
  return {
    id: 'session-1',
    user_id: 'user-1',
    source_workout_plan_id: 'plan-1',
    source_workout_day_id: 'day-1',
    workout_plan_name_snapshot: 'Strength',
    workout_day_name_snapshot: 'Day A',
    status: 'in_progress',
    started_at: '2026-01-01T00:00:00.000Z',
    completed_at: null,
    cancelled_at: null,
    paused_at: null,
    paused_duration_seconds: 10,
    duration_seconds: null,
    rest_started_at: null,
    rest_duration_seconds: null,
    rest_paused_remaining_seconds: null,
    notes: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeExercise(overrides: Partial<SessionExercise> = {}): SessionExercise {
  return {
    id: 'exercise-1',
    session_id: 'session-1',
    exercise_slug_snapshot: 'squat',
    performance_type: 'weight_reps',
    source_workout_day_exercise_id: 'plan-exercise-1',
    exercise_id: 'catalog-exercise-1',
    exercise_identity_id: 'catalog-exercise-1',
    position: 0,
    status: 'in_progress',
    exercise_name_snapshot: 'Squat',
    exercise_details_snapshot: { description: 'Exercise description', instructions: [] },
    source_exercise_name_snapshot: 'Squat',
    source_exercise_snapshot: {},
    prescribed_sets: 3,
    target_reps: null,
    target_reps_min: 8,
    target_reps_max: 11,
    target_weight_kg: null,
    rest_seconds: 60,
    prescription_notes: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeSet(overrides: Partial<SetLog> = {}): SetLog {
  return {
    id: 'set-1',
    session_exercise_id: 'exercise-1',
    set_number: 1,
    actual_reps: 10,
    actual_weight_kg: 20,
    actual_duration_seconds: null,
    actual_distance_meters: null,
    is_completed: true,
    completed_at: '2026-01-01T00:01:00.000Z',
    rpe: null,
    notes: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:01:00.000Z',
    ...overrides,
  };
}

describe('workout session UI utilities', () => {
  it('derives elapsed and rest time from timestamps and paused state', () => {
    expect(getWorkoutElapsedSeconds(makeSession(), now)).toBe(110);
    expect(getWorkoutElapsedSeconds(makeSession({
      paused_at: '2026-01-01T00:01:00.000Z',
    }), now)).toBe(50);
    expect(getRestRemainingSeconds(makeSession({
      rest_started_at: '2026-01-01T00:01:30.000Z',
      rest_duration_seconds: 60,
    }), now)).toBe(30);
    expect(getRestRemainingSeconds(makeSession({
      rest_paused_remaining_seconds: 17,
    }), now)).toBe(17);
    expect(getRestRemainingSeconds(makeSession({
      rest_started_at: '2026-01-01T00:00:30.000Z',
      rest_duration_seconds: 60,
    }), now)).toBe(0);
    expect(getRestRemainingSeconds(makeSession(), now)).toBeNull();
  });

  it('formats duration and applies exact-target-before-range rep prefills', () => {
    expect(formatDuration(65)).toBe('01:05');
    expect(formatDuration(3661)).toBe('1:01:01');
    expect(getInitialRepTarget(makeExercise())).toBe(10);
    expect(getInitialRepTarget(makeExercise({ target_reps: 9 }))).toBe(9);
    expect(getInitialRepTarget(makeExercise({ target_reps_min: null, target_reps_max: null }))).toBeNull();
  });

  it('safely reads exercise snapshot instructions', () => {
    expect(readExerciseSnapshot({
      description: 'Saved description',
      instructions: [
        { step_number: 1, instruction: 'Brace your core.' },
        { step_number: '2', instruction: 'Invalid step.' },
      ],
    } as Json)).toEqual({
      description: 'Saved description',
      categorySlug: null,
      instructions: [{ step_number: 1, instruction: 'Brace your core.' }],
      equipment: [],
    });
    expect(readExerciseSnapshot(null)).toEqual({
      description: null,
      categorySlug: null,
      instructions: [],
      equipment: [],
    });
  });

  it('calculates only completed set metrics and omits meaningless zero-weight volume', () => {
    const exercise = {
      ...makeExercise(),
      exercise_details_snapshot: { category: { slug: 'strength' }, equipment: ['Dumbbells'] } as Json,
      set_logs: [
        makeSet(),
        makeSet({
          id: 'set-2',
          set_number: 2,
          actual_reps: 15,
          actual_weight_kg: 0,
        }),
        makeSet({
          id: 'set-3',
          set_number: 3,
          actual_reps: 99,
          actual_weight_kg: 99,
          is_completed: false,
          completed_at: null,
        }),
      ],
    };
    const detail = {
      ...makeSession({ status: 'completed', duration_seconds: 120 }),
      session_exercises: [exercise],
    } satisfies WorkoutSessionDetail;

    expect(getWorkoutSummaryMetrics(detail)).toEqual({
      exerciseCount: 1,
      completedSetCount: 2,
      totalReps: 25,
      volumeKg: 200,
    });

    const bodyweightOnly = {
      ...detail,
      session_exercises: [{
        ...exercise,
        exercise_details_snapshot: { category: { slug: 'strength' }, equipment: ['Bodyweight'] } as Json,
        set_logs: [makeSet({ actual_weight_kg: 60 })],
      }],
    };
    expect(getWorkoutSummaryMetrics(bodyweightOnly).volumeKg).toBeNull();

    const zeroRepSet = {
      ...detail,
      session_exercises: [{
        ...exercise,
        set_logs: [makeSet({ actual_reps: 0, actual_weight_kg: 60 })],
      }],
    };
    expect(getWorkoutSummaryMetrics(zeroRepSet).volumeKg).toBeNull();

    const cardioWithEquipment = {
      ...detail,
      session_exercises: [{
        ...exercise,
        exercise_details_snapshot: { category: { slug: 'cardio' }, equipment: ['Dumbbells'] } as Json,
        set_logs: [makeSet({ actual_reps: 10, actual_weight_kg: 20 })],
      }],
    };
    expect(getWorkoutSummaryMetrics(cardioWithEquipment).volumeKg).toBeNull();
  });
});
