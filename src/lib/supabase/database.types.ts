export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      body_measurements: {
        Row: {
          created_at: string
          id: string
          measured_at: string
          measurement_type: string
          unit: string
          user_id: string
          value: number
        }
        Insert: {
          created_at?: string
          id?: string
          measured_at?: string
          measurement_type: string
          unit: string
          user_id: string
          value: number
        }
        Update: {
          created_at?: string
          id?: string
          measured_at?: string
          measurement_type?: string
          unit?: string
          user_id?: string
          value?: number
        }
        Relationships: []
      }
      equipment: {
        Row: {
          id: string
          name: string
          slug: string
          sort_order: number
        }
        Insert: {
          id?: string
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      exercise_categories: {
        Row: {
          id: string
          name: string
          slug: string
          sort_order: number
        }
        Insert: {
          id?: string
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      exercise_equipment: {
        Row: {
          equipment_id: string
          exercise_id: string
        }
        Insert: {
          equipment_id: string
          exercise_id: string
        }
        Update: {
          equipment_id?: string
          exercise_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercise_equipment_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_equipment_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      exercise_instructions: {
        Row: {
          exercise_id: string
          instruction: string
          step_number: number
        }
        Insert: {
          exercise_id: string
          instruction: string
          step_number: number
        }
        Update: {
          exercise_id?: string
          instruction?: string
          step_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "exercise_instructions_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      exercise_media: {
        Row: {
          alt_text: string | null
          attribution_text: string | null
          created_at: string
          exercise_id: string
          external_url: string | null
          id: string
          license_url: string | null
          media_type: string
          sort_order: number
          source_url: string | null
          storage_path: string | null
        }
        Insert: {
          alt_text?: string | null
          attribution_text?: string | null
          created_at?: string
          exercise_id: string
          external_url?: string | null
          id?: string
          license_url?: string | null
          media_type: string
          sort_order?: number
          source_url?: string | null
          storage_path?: string | null
        }
        Update: {
          alt_text?: string | null
          attribution_text?: string | null
          created_at?: string
          exercise_id?: string
          external_url?: string | null
          id?: string
          license_url?: string | null
          media_type?: string
          sort_order?: number
          source_url?: string | null
          storage_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exercise_media_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      exercise_muscle_groups: {
        Row: {
          exercise_id: string
          muscle_group_id: string
          target_role: string
        }
        Insert: {
          exercise_id: string
          muscle_group_id: string
          target_role: string
        }
        Update: {
          exercise_id?: string
          muscle_group_id?: string
          target_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercise_muscle_groups_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_muscle_groups_muscle_group_id_fkey"
            columns: ["muscle_group_id"]
            isOneToOne: false
            referencedRelation: "muscle_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      exercises: {
        Row: {
          category_id: string
          created_at: string
          description: string
          difficulty: string
          id: string
          is_active: boolean
          name: string
          performance_type: "weight_reps" | "bodyweight_reps" | "timed" | "distance" | "distance_timed"
          slug: string
          updated_at: string
        }
        Insert: {
          category_id: string
          created_at?: string
          description: string
          difficulty: string
          id?: string
          is_active?: boolean
          name: string
          performance_type: "weight_reps" | "bodyweight_reps" | "timed" | "distance" | "distance_timed"
          slug: string
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          description?: string
          difficulty?: string
          id?: string
          is_active?: boolean
          name?: string
          performance_type?: "weight_reps" | "bodyweight_reps" | "timed" | "distance" | "distance_timed"
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercises_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "exercise_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      fitness_goals: {
        Row: {
          body_measurement_type: string | null
          completed_at: string | null
          created_at: string
          exercise_id: string | null
          exercise_identity_id: string | null;
          exercise_slug_snapshot: string | null
          goal_type: string | null
          goal_key: string | null
          id: string
          start_date: string
          status: "active" | "completed" | "paused" | "archived"
          target_date: string | null
          target_direction: "lose" | "gain" | "maintain" | null
          target_unit: string | null
          target_value: number | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          body_measurement_type?: string | null
          completed_at?: string | null
          created_at?: string
          exercise_id?: string | null
          exercise_identity_id?: string | null;
          exercise_slug_snapshot?: string | null
          goal_type?: string | null
          goal_key?: string | null
          id?: string
          start_date?: string
          status?: string
          target_date?: string | null
          target_direction?: "lose" | "gain" | "maintain" | null
          target_unit?: string | null
          target_value?: number | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body_measurement_type?: string | null
          completed_at?: string | null
          created_at?: string
          exercise_id?: string | null
          exercise_identity_id?: string | null;
          exercise_slug_snapshot?: string | null
          goal_type?: string | null
          goal_key?: string | null
          id?: string
          start_date?: string
          status?: string
          target_date?: string | null
          target_direction?: "lose" | "gain" | "maintain" | null
          target_unit?: string | null
          target_value?: number | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      muscle_groups: {
        Row: {
          id: string
          name: string
          slug: string
          sort_order: number
        }
        Insert: {
          id?: string
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      onboarding_drafts: {
        Row: {
          available_equipment: string[]
          created_at: string
          current_step: string
          current_weight_kg: number | null
          draft_version: number
          experience_level: string | null
          height_cm: number | null
          preferred_workout_duration_minutes: number | null
          selected_goal_keys: string[]
          target_weight_kg: number | null
          training_days_per_week: number | null
          training_location: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          available_equipment?: string[]
          created_at?: string
          current_step?: string
          current_weight_kg?: number | null
          draft_version?: number
          experience_level?: string | null
          height_cm?: number | null
          preferred_workout_duration_minutes?: number | null
          selected_goal_keys?: string[]
          target_weight_kg?: number | null
          training_days_per_week?: number | null
          training_location?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          available_equipment?: string[]
          created_at?: string
          current_step?: string
          current_weight_kg?: number | null
          draft_version?: number
          experience_level?: string | null
          height_cm?: number | null
          preferred_workout_duration_minutes?: number | null
          selected_goal_keys?: string[]
          target_weight_kg?: number | null
          training_days_per_week?: number | null
          training_location?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          onboarding_completed_at: string | null
          timezone: string
          unit_system: "metric" | "imperial"
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          onboarding_completed_at?: string | null
          timezone?: string
          unit_system?: "metric" | "imperial"
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          onboarding_completed_at?: string | null
          timezone?: string
          unit_system?: "metric" | "imperial"
          updated_at?: string
        }
        Relationships: []
      }
      training_preferences: {
        Row: {
          available_equipment: string[]
          created_at: string
          experience_level: string
          preferred_workout_duration_minutes: number
          training_days_per_week: number
          training_location: string
          updated_at: string
          user_id: string
        }
        Insert: {
          available_equipment?: string[]
          created_at?: string
          experience_level: string
          preferred_workout_duration_minutes: number
          training_days_per_week: number
          training_location: string
          updated_at?: string
          user_id: string
        }
        Update: {
          available_equipment?: string[]
          created_at?: string
          experience_level?: string
          preferred_workout_duration_minutes?: number
          training_days_per_week?: number
          training_location?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      complete_fitness_onboarding: {
        Args: {
          p_available_equipment: string[]
          p_current_weight_kg: number | null
          p_experience_level: string
          p_goal_keys: string[]
          p_height_cm: number | null
          p_preferred_workout_duration_minutes: number
          p_target_weight_kg: number | null
          p_training_days_per_week: number
          p_training_location: string
        }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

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
  workout_sessions: {
    Row: {
      id: string;
      user_id: string;
      source_workout_plan_id: string | null;
      source_workout_day_id: string | null;
      workout_plan_name_snapshot: string;
      workout_day_name_snapshot: string;
      status: string;
      started_at: string;
      completed_at: string | null;
      cancelled_at: string | null;
      paused_at: string | null;
      paused_duration_seconds: number;
      duration_seconds: number | null;
      rest_started_at: string | null;
      rest_duration_seconds: number | null;
      rest_paused_remaining_seconds: number | null;
      notes: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      user_id?: string;
      source_workout_plan_id?: string | null;
      source_workout_day_id?: string | null;
      workout_plan_name_snapshot: string;
      workout_day_name_snapshot: string;
      status?: string;
      started_at?: string;
      completed_at?: string | null;
      cancelled_at?: string | null;
      paused_at?: string | null;
      paused_duration_seconds?: number;
      duration_seconds?: number | null;
      rest_started_at?: string | null;
      rest_duration_seconds?: number | null;
      rest_paused_remaining_seconds?: number | null;
      notes?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      user_id?: string;
      source_workout_plan_id?: string | null;
      source_workout_day_id?: string | null;
      workout_plan_name_snapshot?: string;
      workout_day_name_snapshot?: string;
      status?: string;
      started_at?: string;
      completed_at?: string | null;
      cancelled_at?: string | null;
      paused_at?: string | null;
      paused_duration_seconds?: number;
      duration_seconds?: number | null;
      rest_started_at?: string | null;
      rest_duration_seconds?: number | null;
      rest_paused_remaining_seconds?: number | null;
      notes?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [
      { foreignKeyName: 'workout_sessions_source_workout_plan_id_fkey'; columns: ['source_workout_plan_id']; isOneToOne: false; referencedRelation: 'workout_plans'; referencedColumns: ['id'] },
      { foreignKeyName: 'workout_sessions_source_workout_day_id_fkey'; columns: ['source_workout_day_id']; isOneToOne: false; referencedRelation: 'workout_days'; referencedColumns: ['id'] },
    ];
  };
  session_exercises: {
    Row: {
      id: string;
      session_id: string;
      exercise_slug_snapshot: string;
      performance_type: "weight_reps" | "bodyweight_reps" | "timed" | "distance" | "distance_timed";
      source_workout_day_exercise_id: string | null;
      exercise_id: string | null;
      exercise_identity_id: string | null
      position: number;
      status: string;
      exercise_name_snapshot: string;
      exercise_details_snapshot: Json;
      source_exercise_name_snapshot: string;
      source_exercise_snapshot: Json;
      prescribed_sets: number;
      target_reps: number | null;
      target_reps_min: number | null;
      target_reps_max: number | null;
      target_weight_kg: number | null;
      rest_seconds: number | null;
      prescription_notes: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      session_id: string;
      exercise_slug_snapshot: string;
      performance_type: "weight_reps" | "bodyweight_reps" | "timed" | "distance" | "distance_timed";
      source_workout_day_exercise_id?: string | null;
      exercise_id?: string | null;
      exercise_identity_id?: string | null
      position: number;
      status?: string;
      exercise_name_snapshot: string;
      exercise_details_snapshot: Json;
      source_exercise_name_snapshot: string;
      source_exercise_snapshot: Json;
      prescribed_sets: number;
      target_reps?: number | null;
      target_reps_min?: number | null;
      target_reps_max?: number | null;
      target_weight_kg?: number | null;
      rest_seconds?: number | null;
      prescription_notes?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      session_id?: string;
      exercise_slug_snapshot?: string;
      performance_type?: "weight_reps" | "bodyweight_reps" | "timed" | "distance" | "distance_timed";
      source_workout_day_exercise_id?: string | null;
      exercise_id?: string | null;
      exercise_identity_id?: string | null
      position?: number;
      status?: string;
      exercise_name_snapshot?: string;
      exercise_details_snapshot?: Json;
      source_exercise_name_snapshot?: string;
      source_exercise_snapshot?: Json;
      prescribed_sets?: number;
      target_reps?: number | null;
      target_reps_min?: number | null;
      target_reps_max?: number | null;
      target_weight_kg?: number | null;
      rest_seconds?: number | null;
      prescription_notes?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [
      { foreignKeyName: 'session_exercises_session_id_fkey'; columns: ['session_id']; isOneToOne: false; referencedRelation: 'workout_sessions'; referencedColumns: ['id'] },
      { foreignKeyName: 'session_exercises_source_workout_day_exercise_id_fkey'; columns: ['source_workout_day_exercise_id']; isOneToOne: false; referencedRelation: 'workout_day_exercises'; referencedColumns: ['id'] },
      { foreignKeyName: 'session_exercises_exercise_id_fkey'; columns: ['exercise_id']; isOneToOne: false; referencedRelation: 'exercises'; referencedColumns: ['id'] },
    ];
  };
  set_logs: {
    Row: {
      id: string;
      session_exercise_id: string;
      set_number: number;
      actual_reps: number | null;
      actual_weight_kg: number | null;
      actual_duration_seconds: number | null;
      actual_distance_meters: number | null;
      is_completed: boolean;
      completed_at: string | null;
      rpe: number | null;
      notes: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      session_exercise_id: string;
      set_number: number;
      actual_reps?: number | null;
      actual_weight_kg?: number | null;
      actual_duration_seconds?: number | null;
      actual_distance_meters?: number | null;
      is_completed?: boolean;
      completed_at?: string | null;
      rpe?: number | null;
      notes?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      session_exercise_id?: string;
      set_number?: number;
      actual_reps?: number | null;
      actual_weight_kg?: number | null;
      actual_duration_seconds?: number | null;
      actual_distance_meters?: number | null;
      is_completed?: boolean;
      completed_at?: string | null;
      rpe?: number | null;
      notes?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [
      { foreignKeyName: 'set_logs_session_exercise_id_fkey'; columns: ['session_exercise_id']; isOneToOne: false; referencedRelation: 'session_exercises'; referencedColumns: ['id'] },
    ];
  };
};

type WorkoutFunctions = {
  add_workout_day: { Args: { p_plan_id: string; p_name: string }; Returns: string };
  create_body_measurement: { Args: { p_measurement_type: string; p_value: number; p_unit: string; p_measured_at?: string | null }; Returns: string };
  update_body_measurement: { Args: { p_measurement_id: string; p_measurement_type: string; p_value: number; p_unit: string; p_measured_at: string }; Returns: string };
  delete_body_measurement: { Args: { p_measurement_id: string }; Returns: undefined };
  create_progress_goal: { Args: { p_goal_type: string; p_title: string; p_target_value: number | null; p_target_unit: string | null; p_start_date: string; p_target_date: string | null; p_exercise_id?: string | null; p_exercise_slug_snapshot?: string | null; p_body_measurement_type?: string | null; p_target_direction?: "lose" | "gain" | "maintain" | null }; Returns: string };
  correct_completed_workout_set: { Args: { p_set_log_id: string; p_actual_reps: number | null; p_actual_weight_kg: number | null; p_actual_duration_seconds: number | null; p_actual_distance_meters: number | null; p_rpe: number | null; p_notes: string | null; p_is_completed: boolean }; Returns: string };
  clear_completed_workout_set: { Args: { p_set_log_id: string }; Returns: undefined };
  update_progress_goal: { Args: { p_goal_id: string; p_title: string; p_target_value: number | null; p_target_unit: string | null; p_start_date: string; p_target_date: string | null; p_status: "active" | "completed" | "paused" | "archived"; p_target_direction?: "lose" | "gain" | "maintain" | null }; Returns: string };
  delete_progress_goal: { Args: { p_goal_id: string }; Returns: undefined };
  get_progress_summary: { Args: { p_timezone?: string; p_from?: string | null; p_to?: string | null }; Returns: Json };
  get_activity_by_period: { Args: { p_period: "week" | "month"; p_timezone?: string; p_from?: string | null; p_to?: string | null }; Returns: Json };
  get_exercise_history: { Args: { p_exercise_slug: string; p_from?: string | null; p_to?: string | null; p_cursor_completed_at?: string | null; p_cursor_log_id?: string | null; p_limit?: number }; Returns: Json };
  get_personal_records: { Args: { p_exercise_slug?: string | null }; Returns: Json };
  get_body_measurement_history: { Args: { p_measurement_type: string; p_cursor_measured_at?: string | null; p_cursor_id?: string | null; p_limit?: number }; Returns: Json };
  get_goal_progress: { Args: { p_goal_id: string }; Returns: Json };
  get_goals_progress: { Args: Record<PropertyKey, never>; Returns: Json };
  log_exercise_performance_set: { Args: { p_session_exercise_id: string; p_set_number: number; p_actual_reps?: number | null; p_actual_weight_kg?: number | null; p_actual_duration_seconds?: number | null; p_actual_distance_meters?: number | null; p_rpe?: number | null; p_notes?: string | null; p_is_completed?: boolean }; Returns: string };
  add_workout_day_exercise: { Args: { p_day_id: string; p_exercise_id: string; p_sets: number; p_target_reps: number | null; p_target_reps_min?: number | null; p_target_reps_max?: number | null; p_target_weight_kg?: number | null; p_rest_seconds?: number | null; p_notes?: string | null }; Returns: string };
  cancel_workout_session: { Args: { p_session_id: string }; Returns: string };
  delete_workout_day: { Args: { p_day_id: string }; Returns: undefined };
  duplicate_workout_plan: { Args: { p_source_plan_id: string }; Returns: string };
  finish_workout_session: { Args: { p_session_id: string }; Returns: string };
  finish_workout_session_with_notes: { Args: { p_session_id: string; p_notes: string | null }; Returns: string };
  log_workout_set: { Args: { p_session_exercise_id: string; p_set_number: number; p_actual_reps: number | null; p_actual_weight_kg: number | null; p_rpe: number | null; p_notes: string | null; p_is_completed: boolean }; Returns: string };
  pause_workout_session: { Args: { p_session_id: string }; Returns: string };
  pause_rest_timer: { Args: { p_session_id: string }; Returns: string };
  remove_workout_day_exercise: { Args: { p_item_id: string }; Returns: undefined };
  reorder_session_exercises: { Args: { p_session_id: string; p_session_exercise_ids: string[] }; Returns: undefined };
  reorder_workout_days: { Args: { p_plan_id: string; p_day_ids: string[]; p_expected_updated_at: string }; Returns: undefined };
  reorder_workout_day_exercises: { Args: { p_day_id: string; p_item_ids: string[]; p_expected_updated_at: string }; Returns: undefined };
  replace_session_exercise: { Args: { p_session_exercise_id: string; p_replacement_exercise_id: string }; Returns: string };
  resume_workout_session: { Args: { p_session_id: string }; Returns: string };
  resume_rest_timer: { Args: { p_session_id: string }; Returns: string };
  skip_session_exercise: { Args: { p_session_exercise_id: string }; Returns: string };
  start_rest_timer: { Args: { p_session_id: string; p_duration_seconds: number }; Returns: string };
  start_workout_session: { Args: { p_workout_plan_id: string; p_workout_day_id: string; p_notes?: string | null }; Returns: string };
  stop_rest_timer: { Args: { p_session_id: string }; Returns: string };
};

export type AppDatabase = Omit<Database, 'public'> & {
  public: Omit<Database['public'], 'Tables' | 'Functions'> & {
    Tables: Database['public']['Tables'] & WorkoutTables;
    Functions: Database['public']['Functions'] & WorkoutFunctions;
  };
};
