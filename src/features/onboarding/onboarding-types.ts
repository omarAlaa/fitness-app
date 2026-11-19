import type { Database } from "@/lib/supabase/database.types";

export const onboardingSteps = ["welcome", "goals", "experience", "preferences", "measurements", "review"] as const;
export type OnboardingStep = (typeof onboardingSteps)[number];

export const fitnessGoalOptions = [
  { key: "build_muscle", label: "Build muscle" },
  { key: "lose_weight", label: "Lose weight" },
  { key: "improve_endurance", label: "Improve endurance" },
  { key: "get_stronger", label: "Get stronger" },
  { key: "stay_active", label: "Stay active" },
] as const;
export type FitnessGoalKey = (typeof fitnessGoalOptions)[number]["key"];

export const experienceLevelOptions = [
  { key: "beginner", label: "Beginner", description: "I’m new or returning after a break." },
  { key: "intermediate", label: "Intermediate", description: "I train regularly and know the basics." },
  { key: "advanced", label: "Advanced", description: "I have consistent training experience." },
] as const;
export type ExperienceLevel = (typeof experienceLevelOptions)[number]["key"];
export type TrainingLocation = "home" | "gym";

export const equipmentOptions = [
  { key: "bodyweight", label: "Bodyweight" },
  { key: "dumbbells", label: "Dumbbells" },
  { key: "resistance_bands", label: "Resistance bands" },
  { key: "barbell", label: "Barbell" },
  { key: "bench", label: "Bench" },
  { key: "kettlebells", label: "Kettlebells" },
  { key: "machines", label: "Gym machines" },
  { key: "cardio_equipment", label: "Cardio equipment" },
] as const;
export type EquipmentKey = (typeof equipmentOptions)[number]["key"];

export type OnboardingDraft = Database["public"]["Tables"]["onboarding_drafts"]["Row"];
export type OnboardingDraftSave = Pick<
  Database["public"]["Tables"]["onboarding_drafts"]["Insert"],
  | "current_step" | "draft_version" | "selected_goal_keys" | "experience_level"
  | "training_days_per_week" | "preferred_workout_duration_minutes" | "training_location"
  | "available_equipment" | "height_cm" | "current_weight_kg" | "target_weight_kg"
>;

export type CompleteOnboardingInput = {
  p_goal_keys: FitnessGoalKey[];
  p_experience_level: ExperienceLevel;
  p_training_days_per_week: number;
  p_preferred_workout_duration_minutes: number;
  p_training_location: TrainingLocation;
  p_available_equipment: EquipmentKey[];
  p_height_cm: number | null;
  p_current_weight_kg: number | null;
  p_target_weight_kg: number | null;
};

export type OnboardingForm = {
  current_step: OnboardingStep;
  draft_version: number;
  selected_goal_keys: FitnessGoalKey[];
  experience_level: ExperienceLevel | null;
  training_days_per_week: number | null;
  preferred_workout_duration_minutes: number | null;
  training_location: TrainingLocation | null;
  available_equipment: EquipmentKey[];
  height_cm: number | null;
  current_weight_kg: number | null;
  target_weight_kg: number | null;
};
