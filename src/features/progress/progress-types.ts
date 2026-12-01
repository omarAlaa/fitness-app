import type { AppDatabase, Json } from '@/lib/supabase/database.types';

export type PerformanceType =
  | 'weight_reps'
  | 'bodyweight_reps'
  | 'timed'
  | 'distance'
  | 'distance_timed';

export type BodyMeasurementType =
  | 'height'
  | 'weight'
  | 'body_fat'
  | 'chest'
  | 'waist'
  | 'hips'
  | 'arms'
  | 'thighs';

export type BodyMeasurement = AppDatabase['public']['Tables']['body_measurements']['Row'];
export type FitnessGoal = AppDatabase['public']['Tables']['fitness_goals']['Row'];

export type GoalType =
  | 'weight_target'
  | 'workout_count'
  | 'weekly_training_days'
  | 'exercise_performance'
  | 'body_measurement_target';

export type GoalStatus = 'active' | 'completed' | 'paused' | 'archived';
export type TargetDirection = 'lose' | 'gain' | 'maintain';

export type CreateBodyMeasurementInput = {
  measurementType: BodyMeasurementType;
  value: number;
  unit: string;
  measuredAt?: string | null;
};

export type UpdateBodyMeasurementInput = CreateBodyMeasurementInput & {
  measurementId: string;
};

export type CreateProgressGoalInput = {
  goalType: GoalType;
  title: string;
  targetValue: number | null;
  targetUnit: string | null;
  startDate: string;
  targetDate: string | null;
  exerciseId?: string | null;
  exerciseSlugSnapshot?: string | null;
  bodyMeasurementType?: BodyMeasurementType | null;
  targetDirection?: TargetDirection | null;
};

export type UpdateProgressGoalInput = {
  goalId: string;
  title: string;
  targetValue: number | null;
  targetUnit: string | null;
  startDate: string;
  targetDate: string | null;
  status: GoalStatus;
  targetDirection?: TargetDirection | null;
};

export type ProgressSummary = {
  totalCompletedWorkouts: number;
  totalDurationSeconds: number;
  averageDurationSeconds: number;
  completedExerciseCount: number;
  completedSetCount: number;
  weightedVolumeKg: number;
  activeTrainingDays: number;
};

export type ActivityPeriod = {
  periodStart: string;
  workoutCount: number;
  durationSeconds: number;
  trainingDays: number;
};

export type ExerciseHistoryPoint = {
  sessionId: string;
  logId: string;
  completedAt: string;
  setNumber: number;
  actualReps: number | null;
  actualWeightKg: number | null;
  actualDurationSeconds: number | null;
  actualDistanceMeters: number | null;
  rpe: number | null;
  exerciseName: string;
  performanceType: PerformanceType;
};

export type PersonalRecord = {
  exerciseSlug: string;
  exerciseName: string;
  performanceType: PerformanceType;
  maxWeightKg: number | null;
  maxReps: number | null;
  longestDurationSeconds: number | null;
  longestDistanceMeters: number | null;
  estimatedOneRepMaxKg: number | null;
};

export type GoalProgress = {
  goalId: string;
  goalType: GoalType | null;
  status: GoalStatus;
  targetValue: number | null;
  targetUnit: string | null;
  currentValue: number | null;
  progressRatio: number | null;
  reached: boolean;
  overdue: boolean;
  startDate: string;
  targetDate: string | null;
  completedAt: string | null;
};

export type ExercisePerformanceSetInput = {
  sessionExerciseId: string;
  setNumber: number;
  actualReps: number | null;
  actualWeightKg: number | null;
  actualDurationSeconds: number | null;
  actualDistanceMeters: number | null;
  rpe: number | null;
  notes: string | null;
  isCompleted: boolean;
};

export type BodyMeasurementHistoryCursor = {
  measuredAt: string;
  id: string;
};

export type ExerciseHistoryCursor = {
  completedAt: string;
  id: string;
};

export type JsonRecord = Record<string, Json>;
