import { z } from 'zod';

export const measurementTypes = [
  'height',
  'weight',
  'body_fat',
  'chest',
  'waist',
  'hips',
  'arms',
  'thighs',
] as const;

export const goalTypes = [
  'weight_target',
  'workout_count',
  'weekly_training_days',
  'exercise_performance',
  'body_measurement_target',
] as const;

const uuid = z.string().uuid();

type MeasurementDetails = {
  measurementType: (typeof measurementTypes)[number];
  value: number;
  unit: string;
};

function addTargetPairIssue(
  target: { targetValue: number | null; targetUnit: string | null },
  ctx: z.RefinementCtx,
): void {
  if ((target.targetValue === null) !== (target.targetUnit === null)) {
    ctx.addIssue({
      code: 'custom',
      message: 'A target value and unit must both be set or both be empty.',
      path: [target.targetValue === null ? 'targetUnit' : 'targetValue'],
    });
  }
}

function getMeasurementIssue(value: MeasurementDetails): { field: 'unit' | 'value'; message: string } | null {
  const validPairs: Record<(typeof measurementTypes)[number], readonly string[]> = {
    height: ['cm', 'in'],
    weight: ['kg', 'lb'],
    body_fat: ['%'],
    chest: ['cm', 'in'],
    waist: ['cm', 'in'],
    hips: ['cm', 'in'],
    arms: ['cm', 'in'],
    thighs: ['cm', 'in'],
  };
  if (!validPairs[value.measurementType].includes(value.unit)) {
    return { field: 'unit', message: 'The unit is invalid for this measurement.' };
  }
  if (value.measurementType === 'height') {
    const valid = value.unit === 'cm'
      ? value.value >= 60 && value.value <= 250
      : value.value >= 23.62 && value.value <= 98.43;
    if (!valid) return { field: 'value', message: 'Height is outside the supported range.' };
  }
  if (value.measurementType === 'weight') {
    const valid = value.unit === 'kg'
      ? value.value >= 20 && value.value <= 500
      : value.value >= 44.09 && value.value <= 1102.31;
    if (!valid) return { field: 'value', message: 'Weight is outside the supported range.' };
  }
  if (value.measurementType === 'body_fat' && (value.value < 1 || value.value > 75)) {
    return { field: 'value', message: 'Body fat percentage must be from 1 to 75.' };
  }
  if (['chest', 'waist', 'hips', 'arms', 'thighs'].includes(value.measurementType)) {
    const valid = value.unit === 'cm'
      ? value.value >= 10 && value.value <= 300
      : value.value >= 3.94 && value.value <= 118.11;
    if (!valid) return { field: 'value', message: 'Measurement is outside the supported range.' };
  }
  return null;
}

export const createBodyMeasurementSchema = z.object({
  measurementType: z.enum(measurementTypes),
  value: z.number().positive(),
  unit: z.string().trim().min(1).max(10),
  measuredAt: z.string().datetime().nullable().optional(),
}).superRefine((value, ctx) => {
  const issue = getMeasurementIssue(value);
  if (issue) ctx.addIssue({ code: 'custom', message: issue.message, path: [issue.field] });
});

export const updateBodyMeasurementSchema = createBodyMeasurementSchema.safeExtend({
  measurementId: uuid,
  measuredAt: z.string().datetime(),
});

export const createProgressGoalSchema = z.object({
  goalType: z.enum(goalTypes),
  title: z.string().trim().min(1).max(100),
  targetValue: z.number().positive().nullable(),
  targetUnit: z.string().trim().min(1).max(20).nullable(),
  startDate: z.string().date(),
  targetDate: z.string().date().nullable(),
  exerciseId: uuid.nullable().optional(),
  exerciseSlugSnapshot: z.string().trim().min(1).max(120).nullable().optional(),
  bodyMeasurementType: z.enum(measurementTypes).nullable().optional(),
  targetDirection: z.enum(['lose', 'gain', 'maintain']).nullable().optional(),
}).superRefine((goal, ctx) => {
  addTargetPairIssue(goal, ctx);
  if (goal.targetDate && goal.targetDate < goal.startDate) {
    ctx.addIssue({ code: 'custom', message: 'Target date cannot precede start date.' });
  }
  if (goal.goalType === 'exercise_performance' && !goal.exerciseId && !goal.exerciseSlugSnapshot) {
    ctx.addIssue({ code: 'custom', message: 'Choose an exercise for this goal.' });
  }
  if (goal.goalType === 'weight_target'
    && (goal.bodyMeasurementType !== 'weight' || !goal.targetDirection)) {
    ctx.addIssue({
      code: 'custom',
      message: 'Weight goals require the weight measurement type and target direction.',
    });
  }
  if (goal.goalType === 'body_measurement_target'
    && (!goal.bodyMeasurementType || !goal.targetDirection)) {
    ctx.addIssue({ code: 'custom', message: 'Choose a body measurement type and target direction.' });
  }
});

export const updateProgressGoalSchema = z.object({
  goalId: uuid,
  title: z.string().trim().min(1).max(100),
  targetValue: z.number().positive().nullable(),
  targetUnit: z.string().trim().min(1).max(20).nullable(),
  startDate: z.string().date(),
  targetDate: z.string().date().nullable(),
  status: z.enum(['active', 'completed', 'paused', 'archived']),
  targetDirection: z.enum(['lose', 'gain', 'maintain']).nullable().optional(),
}).superRefine((goal, ctx) => {
  addTargetPairIssue(goal, ctx);
  if (goal.targetDate && goal.targetDate < goal.startDate) {
    ctx.addIssue({ code: 'custom', message: 'Target date cannot precede start date.', path: ['targetDate'] });
  }
});

export const exercisePerformanceSetSchema = z.object({
  sessionExerciseId: uuid,
  setNumber: z.number().int().min(1).max(100),
  actualReps: z.number().int().min(0).max(1000).nullable(),
  actualWeightKg: z.number().min(0).max(2000).nullable(),
  actualDurationSeconds: z.number().int().min(0).max(86400).nullable(),
  actualDistanceMeters: z.number().min(0).max(1000000).nullable(),
  rpe: z.number().min(1).max(10).nullable(),
  notes: z.string().trim().max(2000).nullable(),
  isCompleted: z.boolean(),
});

export const measurementFormSchema = z.object({
  measurementId: z.string().uuid().optional(),
  measurementType: z.enum(measurementTypes),
  value: z.number().positive(),
  unit: z.string().trim().min(1).max(10),
  measuredAt: z.union([z.string().datetime(), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
}).superRefine((value, ctx) => {
  const issue = getMeasurementIssue(value);
  if (issue) ctx.addIssue({ code: 'custom', message: issue.message, path: [issue.field] });
});

export const goalFormSchema = z.object({
  goalId: z.string().uuid().optional(),
  goalType: z.enum(goalTypes),
  title: z.string().trim().min(1).max(100),
  targetValue: z.number().positive().nullable(),
  targetUnit: z.string().trim().min(1).max(20).nullable(),
  startDate: z.string().date(),
  targetDate: z.string().date().nullable(),
  exerciseId: z.string().uuid().nullable(),
  exerciseSlugSnapshot: z.string().trim().min(1).max(120).nullable().optional(),
  bodyMeasurementType: z.enum(measurementTypes).nullable(),
  targetDirection: z.enum(['lose', 'gain', 'maintain']).nullable(),
  status: z.enum(['active', 'completed', 'paused', 'archived']),
}).superRefine((goal, ctx) => {
  addTargetPairIssue(goal, ctx);
  if (goal.targetDate && goal.targetDate < goal.startDate) {
    ctx.addIssue({ code: 'custom', message: 'Target date cannot precede start date.' });
  }
  if (goal.goalType === 'exercise_performance' && !goal.exerciseId) {
    ctx.addIssue({ code: 'custom', message: 'Choose an exercise for this goal.' });
  }
  if (goal.goalType === 'weight_target'
    && (goal.bodyMeasurementType !== 'weight' || !goal.targetDirection)) {
    ctx.addIssue({
      code: 'custom',
      message: 'Weight goals require the weight measurement type and target direction.',
    });
  }
  if (goal.goalType === 'body_measurement_target'
    && (!goal.bodyMeasurementType || !goal.targetDirection)) {
    ctx.addIssue({ code: 'custom', message: 'Choose a body measurement type and target direction.' });
  }
});
