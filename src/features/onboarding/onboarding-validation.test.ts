import { onboardingCompletionSchema, onboardingDraftSchema, stepValidationSchemas } from "@/features/onboarding/onboarding-validation";

const completeDraft = {
  current_step: "review" as const,
  draft_version: 1,
  selected_goal_keys: ["build_muscle", "lose_weight"] as const,
  experience_level: "intermediate" as const,
  training_days_per_week: 4,
  preferred_workout_duration_minutes: 45,
  training_location: "gym" as const,
  available_equipment: ["dumbbells"] as const,
  height_cm: null,
  current_weight_kg: null,
  target_weight_kg: null,
};

describe("onboarding validation", () => {
  it("accepts complete required data with optional measurements omitted", () => {
    expect(onboardingCompletionSchema.safeParse(completeDraft).success).toBe(true);
  });

  it("accepts partially completed draft state for persistence", () => {
    expect(onboardingDraftSchema.safeParse({
      current_step: "goals",
      draft_version: 1,
      selected_goal_keys: [],
      experience_level: null,
      training_days_per_week: null,
      preferred_workout_duration_minutes: null,
      training_location: null,
      available_equipment: [],
      height_cm: null,
      current_weight_kg: null,
      target_weight_kg: null,
    }).success).toBe(true);
  });

  it("requires one or more goals and all required training preferences at completion", () => {
    expect(onboardingCompletionSchema.safeParse({ ...completeDraft, selected_goal_keys: [] }).success).toBe(false);
    expect(onboardingCompletionSchema.safeParse({ ...completeDraft, training_days_per_week: null }).success).toBe(false);
    expect(stepValidationSchemas.preferences.safeParse({
      training_days_per_week: 8,
      preferred_workout_duration_minutes: 30,
      training_location: "home",
      available_equipment: [],
    }).success).toBe(false);
  });

  it("keeps optional measurements optional and enforces safe ranges when provided", () => {
    expect(stepValidationSchemas.measurements.safeParse({
      height_cm: null, current_weight_kg: null, target_weight_kg: null,
    }).success).toBe(true);
    expect(stepValidationSchemas.measurements.safeParse({
      height_cm: 251, current_weight_kg: null, target_weight_kg: null,
    }).success).toBe(false);
  });

  it("only permits a target weight when the weight-loss goal is selected", () => {
    expect(onboardingCompletionSchema.safeParse({
      ...completeDraft,
      selected_goal_keys: ["build_muscle"],
      target_weight_kg: 70,
    }).success).toBe(false);
  });
});
