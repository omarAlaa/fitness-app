import { z } from 'zod';

const optionalNotes = z.string().trim().max(2000).nullable().optional();

export const workoutSessionIdSchema = z.string().uuid();

export const startWorkoutSessionSchema = z.object({
  workoutPlanId: z.string().uuid(),
  workoutDayId: z.string().uuid(),
  notes: optionalNotes,
});

export const finishWorkoutSessionSchema = z.object({
  sessionId: z.string().uuid(),
  notes: optionalNotes,
});

export const logWorkoutSetSchema = z.object({
  sessionExerciseId: z.string().uuid(),
  setNumber: z.number().int().min(1).max(100),
  performanceType: z.enum(['weight_reps', 'bodyweight_reps', 'timed', 'distance', 'distance_timed']),
  actualReps: z.number().int().min(0).max(1000).nullable(),
  actualWeightKg: z.number().min(0).max(2000).nullable(),
  actualDurationSeconds: z.number().int().min(0).max(86400).nullable(),
  actualDistanceMeters: z.number().min(0).max(1000000).nullable(),
  rpe: z.number().min(1).max(10).nullable(),
  notes: optionalNotes,
  isCompleted: z.boolean(),
}).superRefine((set, ctx) => {
  if (!set.isCompleted) return;
  if (['weight_reps', 'bodyweight_reps'].includes(set.performanceType) && set.actualReps === null) {
    ctx.addIssue({ code: 'custom', message: 'Enter repetitions before completing a set.', path: ['actualReps'] });
  }
  if (['timed', 'distance_timed'].includes(set.performanceType) && set.actualDurationSeconds === null) {
    ctx.addIssue({ code: 'custom', message: 'Enter duration before completing a set.', path: ['actualDurationSeconds'] });
  }
  if (['distance', 'distance_timed'].includes(set.performanceType) && set.actualDistanceMeters === null) {
    ctx.addIssue({ code: 'custom', message: 'Enter distance before completing a set.', path: ['actualDistanceMeters'] });
  }
});

export const correctCompletedWorkoutSetSchema = z.object({
  setLogId: z.string().uuid(),
  actualReps: z.number().int().min(0).max(1000).nullable(),
  actualWeightKg: z.number().min(0).max(2000).nullable(),
  actualDurationSeconds: z.number().int().min(0).max(86400).nullable(),
  actualDistanceMeters: z.number().min(0).max(1000000).nullable(),
  rpe: z.number().min(1).max(10).nullable(),
  notes: optionalNotes,
  isCompleted: z.boolean(),
});

export const clearCompletedWorkoutSetSchema = z.string().uuid();

export const replaceSessionExerciseSchema = z.object({
  sessionExerciseId: z.string().uuid(),
  replacementExerciseId: z.string().uuid(),
});

export const reorderSessionExercisesSchema = z.object({
  sessionId: z.string().uuid(),
  sessionExerciseIds: z.array(z.string().uuid()).refine(
    (ids) => new Set(ids).size === ids.length,
    { error: 'A session exercise can appear only once in the order.' },
  ),
});

export const sessionHistoryInputSchema = z.object({
  page: z.number().int().min(0),
  pageSize: z.number().int().min(1).max(100),
});

export const startRestTimerSchema = z.object({
  sessionId: z.string().uuid(),
  durationSeconds: z.number().int().min(0).max(3600),
});
