import type { AppDatabase, Json } from '@/lib/supabase/database.types';

export type WorkoutSession = AppDatabase['public']['Tables']['workout_sessions']['Row'];
export type SessionExercise = AppDatabase['public']['Tables']['session_exercises']['Row'];
export type SetLog = AppDatabase['public']['Tables']['set_logs']['Row'];

export type SessionExerciseDetail = SessionExercise & {
  set_logs: SetLog[];
};

export type WorkoutSessionDetail = WorkoutSession & {
  session_exercises: SessionExerciseDetail[];
};

export type WorkoutSessionHistoryItem = WorkoutSession & {
  exerciseCount: number;
  completedSetCount: number;
};

export type SessionHistoryPage = {
  items: WorkoutSessionHistoryItem[];
  page: number;
  pageSize: number;
  totalCount: number;
  hasNextPage: boolean;
};

export type SessionSetHistory = {
  sessionExerciseId: string;
  exerciseName: string;
  exerciseSnapshot: Json;
  setLogs: SetLog[];
};

export type StartWorkoutSessionInput = {
  workoutPlanId: string;
  workoutDayId: string;
  notes?: string | null;
};

export type LogWorkoutSetInput = {
  sessionExerciseId: string;
  setNumber: number;
  performanceType: SessionExercise['performance_type'];
  actualReps: number | null;
  actualWeightKg: number | null;
  actualDurationSeconds: number | null;
  actualDistanceMeters: number | null;
  rpe: number | null;
  notes: string | null;
  isCompleted: boolean;
};

export type CorrectCompletedWorkoutSetInput = Omit<LogWorkoutSetInput, 'sessionExerciseId' | 'setNumber' | 'performanceType'> & {
  setLogId: string;
};

export type SessionHistoryInput = {
  page: number;
  pageSize: number;
};
