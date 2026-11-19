import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useRouter } from "expo-router";

import { OnboardingFrame } from "@/features/onboarding/components/onboarding-frame";
import { useOnboarding } from "@/features/onboarding/onboarding-provider";
import { useProfile } from "@/features/profile/profile-queries";
import { equipmentOptions, experienceLevelOptions, fitnessGoalOptions } from "@/features/onboarding/onboarding-types";
import { kilogramsToWeight } from "@/features/onboarding/onboarding-measurements";
import { onboardingCompletionSchema, getZodFieldErrors } from "@/features/onboarding/onboarding-validation";
import { useAppTheme } from "@/shared/theme/theme-provider";
import { AppText } from "@/shared/ui/app-text";

function labelFor<T extends string>(options: readonly { key: T; label: string }[], key: T | null): string {
  return options.find((option) => option.key === key)?.label ?? "Not selected";
}

export function ReviewScreen() {
  const router = useRouter();
  const flow = useOnboarding();
  const profile = useProfile();
  const { colors, spacing } = useAppTheme();
  const [error, setError] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);
  const unitSystem = profile.data?.unit_system ?? "metric";

  const finish = async () => {
    const result = onboardingCompletionSchema.safeParse(flow.form);
    if (!result.success) {
      setError(Object.values(getZodFieldErrors(result.error))[0] ?? "Review the required details before continuing.");
      return;
    }
    setCompleting(true);
    setError(null);
    try {
      await flow.complete({
        p_goal_keys: result.data.selected_goal_keys,
        p_experience_level: result.data.experience_level,
        p_training_days_per_week: result.data.training_days_per_week,
        p_preferred_workout_duration_minutes: result.data.preferred_workout_duration_minutes,
        p_training_location: result.data.training_location,
        p_available_equipment: result.data.available_equipment,
        p_height_cm: result.data.height_cm,
        p_current_weight_kg: result.data.current_weight_kg,
        p_target_weight_kg: result.data.target_weight_kg,
      });
      router.replace("/today");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We couldn’t finish setting up your profile. Try again.");
    } finally {
      setCompleting(false);
    }
  };

  const goals = flow.form.selected_goal_keys.map((key) => labelFor(fitnessGoalOptions, key)).join(", ") || "Not selected";
  const experience = labelFor(experienceLevelOptions, flow.form.experience_level);
  const equipment = flow.form.available_equipment.map((key) => labelFor(equipmentOptions, key)).join(", ") || "No equipment selected";
  const weightLabel = (value: number | null) => value === null ? "Not provided" : `${Number(kilogramsToWeight(value, unitSystem).toFixed(1))} ${unitSystem === "imperial" ? "lb" : "kg"}`;
  const heightLabel = flow.form.height_cm === null ? "Not provided" : `${Number((unitSystem === "imperial" ? flow.form.height_cm / 2.54 : flow.form.height_cm).toFixed(1))} ${unitSystem === "imperial" ? "in" : "cm"}`;

  return (
    <OnboardingFrame
      step="review"
      title="Review your plan"
      description="Check your choices. Use Back to change an answer, then return here to finish."
      continueLabel={completing ? "Saving your plan…" : "Complete setup"}
      onContinue={() => { void finish(); }}
      onBack={() => { void flow.goBack(); }}
      busy={completing}
      saving={flow.isSaving}
      saveError={flow.saveError}
      onRetrySave={() => { void flow.retrySave(); }}
      formError={error}
    >
      <View style={{ gap: spacing.md }}>
        <ReviewRow label="Goals" value={goals} />
        <ReviewRow label="Experience" value={experience} />
        <ReviewRow label="Training days" value={flow.form.training_days_per_week ? `${flow.form.training_days_per_week} days per week` : "Not selected"} />
        <ReviewRow label="Workout duration" value={flow.form.preferred_workout_duration_minutes ? `${flow.form.preferred_workout_duration_minutes} minutes` : "Not selected"} />
        <ReviewRow label="Location" value={flow.form.training_location === "home" ? "Home" : flow.form.training_location === "gym" ? "Gym" : "Not selected"} />
        <ReviewRow label="Equipment" value={equipment} />
        <ReviewRow label="Height" value={heightLabel} />
        <ReviewRow label="Current weight" value={weightLabel(flow.form.current_weight_kg)} />
        {flow.form.selected_goal_keys.includes("lose_weight") ? <ReviewRow label="Target weight" value={weightLabel(flow.form.target_weight_kg)} /> : null}
      </View>
      {completing ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <ActivityIndicator color={colors.primary} accessibilityLabel="Saving your training preferences" />
          <AppText accessibilityLiveRegion="polite">Saving your training preferences…</AppText>
        </View>
      ) : null}
    </OnboardingFrame>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  const { colors, spacing } = useAppTheme();
  return (
    <View style={{ gap: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: spacing.sm }}>
      <AppText variant="caption">{label}</AppText>
      <AppText>{value}</AppText>
    </View>
  );
}
