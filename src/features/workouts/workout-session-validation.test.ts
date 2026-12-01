import {
  logWorkoutSetSchema,
  reorderSessionExercisesSchema,
  finishWorkoutSessionSchema,
  sessionHistoryInputSchema,
  startWorkoutSessionSchema,
} from '@/features/workouts/workout-session-validation';

const sessionExerciseId = '40000000-0000-4000-8000-000000000010';

describe('workout session validation', () => {
  it('validates workout origin and trims optional session notes', () => {
    expect(startWorkoutSessionSchema.parse({
      workoutPlanId: '40000000-0000-4000-8000-000000000001',
      workoutDayId: '40000000-0000-4000-8000-000000000002',
      notes: '  Morning session  ',
    })).toMatchObject({ notes: 'Morning session' });
    expect(startWorkoutSessionSchema.safeParse({
      workoutPlanId: 'invalid',
      workoutDayId: '40000000-0000-4000-8000-000000000002',
    }).success).toBe(false);
  });

  it('validates and trims notes supplied when finishing a session', () => {
    expect(finishWorkoutSessionSchema.parse({
      sessionId: '40000000-0000-4000-8000-000000000003',
      notes: '  Strong finish  ',
    })).toMatchObject({ notes: 'Strong finish' });
    expect(finishWorkoutSessionSchema.safeParse({
      sessionId: 'invalid',
      notes: 'ok',
    }).success).toBe(false);
    expect(finishWorkoutSessionSchema.safeParse({
      sessionId: '40000000-0000-4000-8000-000000000003',
      notes: 'n'.repeat(2001),
    }).success).toBe(false);
  });

  it('requires repetitions for completed sets and enforces supported performance ranges', () => {
    const incompleteSet = {
      sessionExerciseId,
      setNumber: 1,
      performanceType: 'weight_reps',
      actualReps: null,
      actualWeightKg: null,
      actualDurationSeconds: null,
      actualDistanceMeters: null,
      rpe: null,
      notes: null,
      isCompleted: false,
    };
    expect(logWorkoutSetSchema.safeParse(incompleteSet).success).toBe(true);
    expect(logWorkoutSetSchema.safeParse({ ...incompleteSet, isCompleted: true }).success).toBe(false);
    expect(logWorkoutSetSchema.safeParse({
      ...incompleteSet,
      actualReps: 10,
      actualWeightKg: 20,
      rpe: 8,
      isCompleted: true,
    }).success).toBe(true);
    expect(logWorkoutSetSchema.safeParse({
      ...incompleteSet,
      performanceType: 'timed',
      actualDurationSeconds: 30,
      isCompleted: true,
    }).success).toBe(true);
    expect(logWorkoutSetSchema.safeParse({
      ...incompleteSet,
      performanceType: 'distance_timed',
      actualDurationSeconds: 30,
      isCompleted: true,
    }).success).toBe(false);
    expect(logWorkoutSetSchema.safeParse({ ...incompleteSet, actualReps: -1 }).success).toBe(false);
    expect(logWorkoutSetSchema.safeParse({ ...incompleteSet, actualWeightKg: 2001 }).success).toBe(false);
    expect(logWorkoutSetSchema.safeParse({ ...incompleteSet, rpe: 11 }).success).toBe(false);
  });

  it('rejects duplicate exercise order entries and invalid history pagination', () => {
    expect(reorderSessionExercisesSchema.safeParse({
      sessionId: '40000000-0000-4000-8000-000000000003',
      sessionExerciseIds: [sessionExerciseId, sessionExerciseId],
    }).success).toBe(false);
    expect(sessionHistoryInputSchema.safeParse({ page: 0, pageSize: 20 }).success).toBe(true);
    expect(sessionHistoryInputSchema.safeParse({ page: -1, pageSize: 20 }).success).toBe(false);
    expect(sessionHistoryInputSchema.safeParse({ page: 0, pageSize: 101 }).success).toBe(false);
  });
});
