export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  __InternalSupabase: { PostgrestVersion: "14.18" };
  public: {
    Tables: {
      profiles: {
        Row: { id: string; display_name: string | null; unit_system: "metric" | "imperial"; onboarding_completed_at: string | null; created_at: string; updated_at: string };
        Insert: { id: string; display_name?: string | null; unit_system?: "metric" | "imperial"; onboarding_completed_at?: string | null; created_at?: string; updated_at?: string };
        Update: { display_name?: string | null; unit_system?: "metric" | "imperial"; onboarding_completed_at?: string | null; updated_at?: string };
        Relationships: [];
      };
      fitness_goals: {
        Row: { id: string; user_id: string; goal_key: string | null; title: string; target_value: number | null; target_unit: string | null; start_date: string; target_date: string | null; status: "active" | "completed" | "paused" | "archived"; created_at: string; updated_at: string };
        Insert: { id?: string; user_id: string; goal_key?: string | null; title: string; target_value?: number | null; target_unit?: string | null; start_date?: string; target_date?: string | null; status?: "active" | "completed" | "paused" | "archived"; created_at?: string; updated_at?: string };
        Update: { title?: string; target_value?: number | null; target_unit?: string | null; start_date?: string; target_date?: string | null; status?: "active" | "completed" | "paused" | "archived"; updated_at?: string };
        Relationships: [];
      };
      training_preferences: {
        Row: { user_id: string; experience_level: string; training_days_per_week: number; preferred_workout_duration_minutes: number; training_location: string; available_equipment: string[]; created_at: string; updated_at: string };
        Insert: { user_id: string; experience_level: string; training_days_per_week: number; preferred_workout_duration_minutes: number; training_location: string; available_equipment?: string[]; created_at?: string; updated_at?: string };
        Update: { experience_level?: string; training_days_per_week?: number; preferred_workout_duration_minutes?: number; training_location?: string; available_equipment?: string[]; updated_at?: string };
        Relationships: [];
      };
      body_measurements: {
        Row: { id: string; user_id: string; measurement_type: string; value: number; unit: string; measured_at: string; created_at: string };
        Insert: { id?: string; user_id: string; measurement_type: string; value: number; unit: string; measured_at?: string; created_at?: string };
        Update: { measurement_type?: string; value?: number; unit?: string; measured_at?: string };
        Relationships: [];
      };
      onboarding_drafts: {
        Row: { user_id: string; current_step: string; draft_version: number; selected_goal_keys: string[]; experience_level: string | null; training_days_per_week: number | null; preferred_workout_duration_minutes: number | null; training_location: string | null; available_equipment: string[]; height_cm: number | null; current_weight_kg: number | null; target_weight_kg: number | null; created_at: string; updated_at: string };
        Insert: { user_id: string; current_step?: string; draft_version?: number; selected_goal_keys?: string[]; experience_level?: string | null; training_days_per_week?: number | null; preferred_workout_duration_minutes?: number | null; training_location?: string | null; available_equipment?: string[]; height_cm?: number | null; current_weight_kg?: number | null; target_weight_kg?: number | null; created_at?: string; updated_at?: string };
        Update: { current_step?: string; draft_version?: number; selected_goal_keys?: string[]; experience_level?: string | null; training_days_per_week?: number | null; preferred_workout_duration_minutes?: number | null; training_location?: string | null; available_equipment?: string[]; height_cm?: number | null; current_weight_kg?: number | null; target_weight_kg?: number | null; updated_at?: string };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      complete_fitness_onboarding: {
        Args: { p_goal_keys: string[]; p_experience_level: string; p_training_days_per_week: number; p_preferred_workout_duration_minutes: number; p_training_location: string; p_available_equipment: string[]; p_height_cm: number | null; p_current_weight_kg: number | null; p_target_weight_kg: number | null };
        Returns: string;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
