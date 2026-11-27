import { z } from 'zod';
const optionalText = (maxLength: number) => z.string().trim().max(maxLength).nullable().optional();

export const workoutProgramInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter a program name.').max(120),
  description: optionalText(2000),
});
export const workoutDayInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter a workout day name.').max(100),
});
export const workoutExerciseInputSchema = z.object({
  exercise_id: z.string().uuid(),
  sets: z.number().int().min(1).max(100),
  target_reps: z.number().int().min(1).max(1000).nullable().optional(),
  target_reps_min: z.number().int().min(1).max(1000).nullable().optional(),
  target_reps_max: z.number().int().min(1).max(1000).nullable().optional(),
  target_weight_kg: z.number().min(0).max(2000).nullable().optional(),
  rest_seconds: z.number().int().min(0).max(3600).nullable().optional(),
  notes: optionalText(2000),
}).refine((prescription) => {
  const min = prescription.target_reps_min;
  const max = prescription.target_reps_max;
  const hasMin = min != null;
  const hasMax = max != null;
  if (hasMin !== hasMax) return false;
  if (!hasMin || !hasMax) return true;
  return min <= max
    && (prescription.target_reps == null || (prescription.target_reps >= min && prescription.target_reps <= max));
}, {
  error: 'Enter a valid repetition range containing the target repetitions.',
  path: ['target_reps_max'],
});
export const workoutDayOrderSchema = z.array(z.string().uuid()).refine(
  (ids) => new Set(ids).size === ids.length,
  { error: 'A workout day can appear only once in the order.' },
);
export const workoutExerciseOrderSchema = z.array(z.string().uuid()).refine(
  (ids) => new Set(ids).size === ids.length,
  { error: 'An exercise can appear only once in the order.' },
);
export type WorkoutProgramInputValues = z.infer<typeof workoutProgramInputSchema>;
export type WorkoutDayInputValues = z.infer<typeof workoutDayInputSchema>;
export type WorkoutExerciseInputValues = z.infer<typeof workoutExerciseInputSchema>;
