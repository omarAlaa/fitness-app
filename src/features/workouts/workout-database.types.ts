import type { Database } from '@/lib/supabase/database.types';

type WorkoutTables = {
  workout_plans: {
    Row: { id: string; user_id: string; name: string; description: string | null; created_at: string; updated_at: string };
    Insert: { id?: string; user_id?: string; name: string; description?: string | null; created_at?: string; updated_at?: string };
    Update: { id?: string; user_id?: string; name?: string; description?: string | null; created_at?: string; updated_at?: string };
    Relationships: [];
  };
  workout_days: {
    Row: { id: string; workout_plan_id: string; name: string; position: number; created_at: string; updated_at: string };
    Insert: { id?: string; workout_plan_id: string; name: string; position: number; created_at?: string; updated_at?: string };
    Update: { id?: string; workout_plan_id?: string; name?: string; position?: number; created_at?: string; updated_at?: string };
    Relationships: [{ foreignKeyName: 'workout_days_workout_plan_id_fkey'; columns: ['workout_plan_id']; isOneToOne: false; referencedRelation: 'workout_plans'; referencedColumns: ['id'] }];
  };
  workout_day_exercises: {
    Row: { id: string; workout_day_id: string; exercise_id: string; position: number; sets: number; target_reps: number | null; target_reps_min: number | null; target_reps_max: number | null; target_weight_kg: number | null; rest_seconds: number | null; notes: string | null; created_at: string; updated_at: string };
    Insert: { id?: string; workout_day_id: string; exercise_id: string; position: number; sets: number; target_reps: number | null; target_reps_min?: number | null; target_reps_max?: number | null; target_weight_kg?: number | null; rest_seconds?: number | null; notes?: string | null; created_at?: string; updated_at?: string };
    Update: { id?: string; workout_day_id?: string; exercise_id?: string; position?: number; sets?: number; target_reps?: number | null; target_reps_min?: number | null; target_reps_max?: number | null; target_weight_kg?: number | null; rest_seconds?: number | null; notes?: string | null; created_at?: string; updated_at?: string };
    Relationships: [
      { foreignKeyName: 'workout_day_exercises_workout_day_id_fkey'; columns: ['workout_day_id']; isOneToOne: false; referencedRelation: 'workout_days'; referencedColumns: ['id'] },
      { foreignKeyName: 'workout_day_exercises_exercise_id_fkey'; columns: ['exercise_id']; isOneToOne: false; referencedRelation: 'exercises'; referencedColumns: ['id'] },
    ];
  };
};

type WorkoutFunctions = {
  delete_workout_day: { Args: { p_day_id: string }; Returns: undefined };
  remove_workout_day_exercise: { Args: { p_item_id: string }; Returns: undefined };
  add_workout_day: { Args: { p_plan_id: string; p_name: string }; Returns: string };
  add_workout_day_exercise: { Args: { p_day_id: string; p_exercise_id: string; p_sets: number; p_target_reps: number | null; p_target_reps_min?: number | null; p_target_reps_max?: number | null; p_target_weight_kg?: number | null; p_rest_seconds?: number | null; p_notes?: string | null }; Returns: string };
  duplicate_workout_plan: { Args: { p_source_plan_id: string }; Returns: string };
  reorder_workout_days: { Args: { p_plan_id: string; p_day_ids: string[]; p_expected_updated_at: string }; Returns: undefined };
  reorder_workout_day_exercises: { Args: { p_day_id: string; p_item_ids: string[]; p_expected_updated_at: string }; Returns: undefined };
};

export type AppDatabase = Omit<Database, 'public'> & {
  public: Omit<Database['public'], 'Tables' | 'Functions'> & {
    Tables: Database['public']['Tables'] & WorkoutTables;
    Functions: Database['public']['Functions'] & WorkoutFunctions;
  };
};
