import {
  workoutDayInputSchema,
  workoutExerciseInputSchema,
  workoutProgramInputSchema,
} from '@/features/workouts/workout-program-validation';

const validExercise = {
  exercise_id: '40000000-0000-4000-8000-000000000010',
  sets: 3,
  target_reps: 10,
};

describe('workout program validation', () => {
  it('trims program and day names and accepts an optional description', () => {
    expect(workoutProgramInputSchema.parse({ name: '  Strength  ', description: '  Four days  ' })).toEqual({
      name: 'Strength', description: 'Four days',
    });
    expect(workoutDayInputSchema.parse({ name: '  Pull  ' })).toEqual({ name: 'Pull' });
    expect(workoutProgramInputSchema.safeParse({ name: '   ' }).success).toBe(false);
  });

  it('accepts a prescription without optional targets and trims notes', () => {
    expect(workoutExerciseInputSchema.parse({ ...validExercise, notes: '  Slow tempo  ' })).toMatchObject({
      ...validExercise, notes: 'Slow tempo',
    });
  });

  it('requires a complete rep range that contains the target', () => {
    expect(workoutExerciseInputSchema.safeParse({ ...validExercise, target_reps_min: 8 }).success).toBe(false);
    expect(workoutExerciseInputSchema.safeParse({ ...validExercise, target_reps_min: 12, target_reps_max: 8 }).success).toBe(false);
    expect(workoutExerciseInputSchema.safeParse({ ...validExercise, target_reps_min: 11, target_reps_max: 14 }).success).toBe(false);
    expect(workoutExerciseInputSchema.safeParse({ ...validExercise, target_reps_min: 8, target_reps_max: 12 }).success).toBe(true);
  });

  it('accepts an omitted rep target and a range without a single target', () => {
    expect(workoutExerciseInputSchema.safeParse({ ...validExercise, target_reps: null, target_reps_min: null, target_reps_max: null }).success).toBe(true);
    expect(workoutExerciseInputSchema.safeParse({ ...validExercise, target_reps: null, target_reps_min: 8, target_reps_max: 12 }).success).toBe(true);
  });
  it('rejects prescription values outside supported database ranges', () => {
    expect(workoutExerciseInputSchema.safeParse({ ...validExercise, sets: 0 }).success).toBe(false);
    expect(workoutExerciseInputSchema.safeParse({ ...validExercise, rest_seconds: -1 }).success).toBe(false);
    expect(workoutExerciseInputSchema.safeParse({ ...validExercise, target_weight_kg: 2001 }).success).toBe(false);
  });
});
