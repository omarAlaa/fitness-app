import { useCallback, useState } from "react";
import { View } from "react-native";

import { OnboardingChoice } from "@/features/onboarding/components/onboarding-choice";
import { OnboardingFrame } from "@/features/onboarding/components/onboarding-frame";
import { OnboardingNumberField } from "@/features/onboarding/components/onboarding-number-field";
import { useOnboarding } from "@/features/onboarding/onboarding-provider";
import { useProfile } from "@/features/profile/profile-queries";
import { fitnessGoalOptions, type FitnessGoalKey } from "@/features/onboarding/onboarding-types";
import { stepValidationSchemas, getZodFieldErrors } from "@/features/onboarding/onboarding-validation";
import { kilogramsToWeight, weightToKilograms } from "@/features/onboarding/onboarding-measurements";
import { useAppTheme } from "@/shared/theme/theme-provider";
import { AppText } from "@/shared/ui/app-text";

export function GoalsScreen() {
  const flow = useOnboarding();
  const profile = useProfile();
  const { spacing } = useAppTheme();
  const unitSystem = profile.data?.unit_system ?? "metric";
  const [error, setError] = useState<string | null>(null);
  const [targetWeightValid, setTargetWeightValid] = useState(true);
  const selected = flow.form.selected_goal_keys;
  const hasWeightGoal = selected.includes("lose_weight");

  const toStoredWeight = useCallback((value: number) => weightToKilograms(value, unitSystem), [unitSystem]);
  const fromStoredWeight = useCallback((value: number) => kilogramsToWeight(value, unitSystem), [unitSystem]);
  const toggleGoal = (key: FitnessGoalKey) => {
    const next = selected.includes(key) ? selected.filter((goal) => goal !== key) : [...selected, key];
    flow.updateForm({ selected_goal_keys: next, ...(key === "lose_weight" && selected.includes(key) ? { target_weight_kg: null } : {}) });
    setError(null);
  };

  const continueFlow = async () => {
    const result = stepValidationSchemas.goals.safeParse({
      selected_goal_keys: flow.form.selected_goal_keys,
      target_weight_kg: flow.form.target_weight_kg,
    });
    if (!result.success || !targetWeightValid) {
      setError(result.success ? "Enter a valid target weight or clear the field." : getZodFieldErrors(result.error).selected_goal_keys ?? getZodFieldErrors(result.error).target_weight_kg ?? "Review your goal choices.");
      return;
    }
    setError(null);
    await flow.goToStep("experience");
  };

  return (
    <OnboardingFrame
      step="goals"
      title="What would you like to work on?"
      description="Choose one or more goals. You can change them later."
      continueLabel="Continue"
      onContinue={() => { void continueFlow(); }}
      onBack={() => { void flow.goBack(); }}
      busy={flow.isSaving}
      saving={flow.isSaving}
      saveError={flow.saveError}
      onRetrySave={() => { void flow.retrySave(); }}
      formError={error}
    >
      <View accessibilityRole="group" accessibilityLabel="Fitness goals" style={{ gap: spacing.sm }}>
        {fitnessGoalOptions.map((option) => (
          <OnboardingChoice
            key={option.key}
            label={option.label}
            selected={selected.includes(option.key)}
            multiple
            onPress={() => toggleGoal(option.key)}
            testID={`goal-${option.key}`}
          />
        ))}
      </View>
      {hasWeightGoal ? (
        <OnboardingNumberField
          label="Target weight (optional)"
          unit={unitSystem === "imperial" ? "lb" : "kg"}
          value={flow.form.target_weight_kg}
          onValueChange={(value) => flow.updateForm({ target_weight_kg: value })}
          toStoredValue={toStoredWeight}
          fromStoredValue={fromStoredWeight}
          onValidityChange={setTargetWeightValid}
          helperText="Stored privately with your weight goal."
          testID="onboarding-target-weight"
        />
      ) : null}
      <AppText variant="caption">Your goals are private to your account.</AppText>
    </OnboardingFrame>
  );
}

