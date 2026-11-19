import { z } from "zod";

import { onboardingSteps } from "@/features/onboarding/onboarding-types";

export const onboardingStepSchema = z.enum(onboardingSteps);
export const goalKeySchema = z.enum(["build_muscle", "lose_weight", "improve_endurance", "get_stronger", "stay_active"]);
export const experienceLevelSchema = z.enum(["beginner", "intermediate", "advanced"], { error: "Choose an experience level." });
export const equipmentKeySchema = z.enum(["bodyweight", "dumbbells", "resistance_bands", "barbell", "bench", "kettlebells", "machines", "cardio_equipment"]);

const durationSchema = z.union([z.literal(15), z.literal(30), z.literal(45), z.literal(60), z.literal(90)], { error: "Choose a workout duration." });
const heightSchema = z.number().min(60, "Enter a height of at least 60 cm.").max(250, "Enter a height of 250 cm or less.");
const weightSchema = z.number().min(20, "Enter a weight of at least 20 kg.").max(500, "Enter a weight of 500 kg or less.");

export const onboardingDraftSchema = z.object({
  current_step: onboardingStepSchema,
  draft_version: z.number().int().positive(),
  selected_goal_keys: z.array(goalKeySchema),
  experience_level: experienceLevelSchema.nullable(),
  training_days_per_week: z.number({ error: "Choose training days from 1 to 7." }).int().min(1).max(7).nullable(),
  preferred_workout_duration_minutes: durationSchema.nullable(),
  training_location: z.enum(["home", "gym"], { error: "Choose where you train." }).nullable(),
  available_equipment: z.array(equipmentKeySchema),
  height_cm: heightSchema.nullable(),
  current_weight_kg: weightSchema.nullable(),
  target_weight_kg: weightSchema.nullable(),
});

function targetWeightNeedsGoal(
  value: { selected_goal_keys: string[]; target_weight_kg: number | null },
  context: z.RefinementCtx,
) {
  if (value.target_weight_kg !== null && !value.selected_goal_keys.includes("lose_weight")) {
    context.addIssue({ code: "custom", path: ["target_weight_kg"], message: "Select Lose weight to set a target weight." });
  }
}

export const onboardingCompletionSchema = onboardingDraftSchema
  .omit({ current_step: true, draft_version: true })
  .extend({
    selected_goal_keys: z.array(goalKeySchema).min(1, "Choose at least one fitness goal."),
    experience_level: experienceLevelSchema,
    training_days_per_week: z.number({ error: "Choose training days from 1 to 7." }).int().min(1).max(7),
    preferred_workout_duration_minutes: durationSchema,
    training_location: z.enum(["home", "gym"], { error: "Choose where you train." }),
  })
  .superRefine(targetWeightNeedsGoal);

export const stepValidationSchemas = {
  goals: z.object({
    selected_goal_keys: z.array(goalKeySchema).min(1, "Choose at least one fitness goal."),
    target_weight_kg: weightSchema.nullable(),
  }).superRefine(targetWeightNeedsGoal),
  experience: z.object({ experience_level: experienceLevelSchema }),
  preferences: z.object({
    training_days_per_week: z.number({ error: "Choose training days from 1 to 7." }).int().min(1).max(7),
    preferred_workout_duration_minutes: durationSchema,
    training_location: z.enum(["home", "gym"], { error: "Choose where you train." }),
    available_equipment: z.array(equipmentKeySchema),
  }),
  measurements: z.object({
    height_cm: heightSchema.nullable(),
    current_weight_kg: weightSchema.nullable(),
    target_weight_kg: weightSchema.nullable(),
  }),
} as const;

export type OnboardingCompletion = z.infer<typeof onboardingCompletionSchema>;

export function getZodFieldErrors(error: z.ZodError): Record<string, string> {
  return Object.fromEntries(error.issues.map((issue) => [String(issue.path[0] ?? "form"), issue.message]));
}

