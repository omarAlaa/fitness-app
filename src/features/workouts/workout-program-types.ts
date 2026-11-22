import type { AppDatabase } from '@/features/workouts/workout-database.types';

export type WorkoutPlan = AppDatabase['public']['Tables']['workout_plans']['Row'];
export type WorkoutDay = AppDatabase['public']['Tables']['workout_days']['Row'];
export type WorkoutDayExercise = AppDatabase['public']['Tables']['workout_day_exercises']['Row'];

export type ExerciseCatalogSummary = Pick<
  AppDatabase['public']['Tables']['exercises']['Row'],
  'id' | 'name' | 'slug' | 'description' | 'difficulty' | 'category_id'
>;

export type WorkoutProgramDetail = WorkoutPlan & {
  workout_days: (WorkoutDay & {
    workout_day_exercises: (WorkoutDayExercise & {
      exercise: ExerciseCatalogSummary | null;
    })[];
  })[];
};

export type WorkoutProgramInput = Pick<WorkoutPlan, 'name'> & {
  description?: string | null;
};

export type WorkoutProgramDetailsUpdate = Partial<WorkoutProgramInput>;
export type WorkoutDayInput = Pick<WorkoutDay, 'name'>;
export type WorkoutDayUpdate = Partial<WorkoutDayInput>;
export type WorkoutExercisePrescription = Pick<
  WorkoutDayExercise,
  | 'sets'
  | 'target_reps'
  | 'target_reps_min'
  | 'target_reps_max'
  | 'target_weight_kg'
  | 'rest_seconds'
  | 'notes'
>;
export type WorkoutExerciseInput = WorkoutExercisePrescription & {
  exercise_id: string;
};
export type WorkoutExerciseUpdate = Partial<WorkoutExercisePrescription>;
