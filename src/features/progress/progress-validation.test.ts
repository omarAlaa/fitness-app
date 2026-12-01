import {
  createBodyMeasurementSchema,
  createProgressGoalSchema,
  exercisePerformanceSetSchema,
  measurementFormSchema,
  updateProgressGoalSchema,
} from '@/features/progress/progress-validation';

describe('progress validation', () => {
  it('accepts valid metric and imperial measurements', () => {
    expect(createBodyMeasurementSchema.safeParse({
      measurementType: 'weight',
      value: 75,
      unit: 'kg',
    }).success).toBe(true);
    expect(createBodyMeasurementSchema.safeParse({
      measurementType: 'waist',
      value: 32,
      unit: 'in',
    }).success).toBe(true);
  });

  it('rejects invalid unit pairs and out-of-range values', () => {
    expect(createBodyMeasurementSchema.safeParse({
      measurementType: 'weight',
      value: 75,
      unit: 'cm',
    }).success).toBe(false);
    expect(createBodyMeasurementSchema.safeParse({
      measurementType: 'body_fat',
      value: 80,
      unit: '%',
    }).success).toBe(false);
  });

  it('rejects impossible values in the measurement form before saving', () => {
    expect(measurementFormSchema.safeParse({
      measurementType: 'weight',
      value: 10,
      unit: 'kg',
      measuredAt: '2026-11-29',
    }).success).toBe(false);
  });

  it('requires an exercise for exercise performance goals', () => {
    expect(createProgressGoalSchema.safeParse({
      goalType: 'exercise_performance',
      title: 'Bench 100kg',
      targetValue: 100,
      targetUnit: 'kg',
      startDate: '2026-01-01',
      targetDate: '2026-12-31',
    }).success).toBe(false);
  });

  it('requires explicit direction for body measurement goals', () => {
    const goal = {
      goalType: 'body_measurement_target' as const,
      title: 'Reduce waist',
      targetValue: 80,
      targetUnit: 'cm',
      startDate: '2026-01-01',
      targetDate: null,
      bodyMeasurementType: 'waist' as const,
      targetDirection: null,
    };
    expect(createProgressGoalSchema.safeParse(goal).success).toBe(false);
    expect(createProgressGoalSchema.safeParse({ ...goal, targetDirection: 'lose' }).success).toBe(true);
  });

  it('requires target values and units to be supplied together', () => {
    const goal = {
      goalType: 'workout_count' as const,
      title: 'Complete workouts',
      targetValue: 10,
      targetUnit: null,
      startDate: '2026-01-01',
      targetDate: null,
    };
    expect(createProgressGoalSchema.safeParse(goal).success).toBe(false);
    expect(updateProgressGoalSchema.safeParse({
      goalId: '40000000-0000-4000-8000-000000000001',
      title: 'Complete workouts',
      targetValue: null,
      targetUnit: 'workouts',
      startDate: '2026-01-01',
      targetDate: null,
      status: 'active',
    }).success).toBe(false);
  });

  it('validates exercise performance set ranges', () => {
    expect(exercisePerformanceSetSchema.safeParse({
      sessionExerciseId: '40000000-0000-4000-8000-000000000001',
      setNumber: 1,
      actualReps: null,
      actualWeightKg: null,
      actualDurationSeconds: 60,
      actualDistanceMeters: null,
      rpe: 8,
      notes: null,
      isCompleted: true,
    }).success).toBe(true);
  });
});
