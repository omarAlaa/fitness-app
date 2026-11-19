import { useCallback, useState } from "react";
import { View } from "react-native";

import { OnboardingFrame } from "@/features/onboarding/components/onboarding-frame";
import { OnboardingNumberField } from "@/features/onboarding/components/onboarding-number-field";
import { useOnboarding } from "@/features/onboarding/onboarding-provider";
import { useProfile } from "@/features/profile/profile-queries";
import { centimetersToHeight, heightToCentimeters, kilogramsToWeight, weightToKilograms } from "@/features/onboarding/onboarding-measurements";
import { stepValidationSchemas, getZodFieldErrors } from "@/features/onboarding/onboarding-validation";
import { useAppTheme } from "@/shared/theme/theme-provider";
import { AppText } from "@/shared/ui/app-text";

export function MeasurementsScreen() {
  const flow = useOnboarding();
  const profile = useProfile();
  const { spacing } = useAppTheme();
  const unitSystem = profile.data?.unit_system ?? "metric";
  const [heightValid, setHeightValid] = useState(true);
  const [weightValid, setWeightValid] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const heightToStored = useCallback((value: number) => heightToCentimeters(value, unitSystem), [unitSystem]);
  const heightFromStored = useCallback((value: number) => centimetersToHeight(value, unitSystem), [unitSystem]);
  const weightToStored = useCallback((value: number) => weightToKilograms(value, unitSystem), [unitSystem]);
  const weightFromStored = useCallback((value: number) => kilogramsToWeight(value, unitSystem), [unitSystem]);

  const continueFlow = async () => {
    if (!heightValid || !weightValid) {
      setError("Enter a valid number or leave the optional field blank.");
      return;
    }
    const result = stepValidationSchemas.measurements.safeParse({
      height_cm: flow.form.height_cm,
      current_weight_kg: flow.form.current_weight_kg,
      target_weight_kg: flow.form.target_weight_kg,
    });
    if (!result.success) {
      setError(getZodFieldErrors(result.error).height_cm ?? getZodFieldErrors(result.error).current_weight_kg ?? "Review your measurements or leave them blank.");
      return;
    }
    setError(null);
    await flow.goToStep("review");
  };

  const skip = async () => {
    setHeightValid(true);
    setWeightValid(true);
    setError(null);
    await flow.goToStep("review", { height_cm: null, current_weight_kg: null });
  };

  return (
    <OnboardingFrame
      step="measurements"
      title="Add measurements (optional)"
      description="These can help personalize progress later. Leave either field blank or skip this step. We only save values you choose to enter."
      continueLabel="Review my choices"
      onContinue={() => { void continueFlow(); }}
      onBack={() => { void flow.goBack(); }}
      onSkip={() => { void skip(); }}
      busy={flow.isSaving}
      saving={flow.isSaving}
      saveError={flow.saveError}
      onRetrySave={() => { void flow.retrySave(); }}
      formError={error}
    >
      <View style={{ gap: spacing.lg }}>
        <OnboardingNumberField
          label="Height (optional)"
          unit={unitSystem === "imperial" ? "in" : "cm"}
          value={flow.form.height_cm}
          onValueChange={(value) => flow.updateForm({ height_cm: value })}
          toStoredValue={heightToStored}
          fromStoredValue={heightFromStored}
          onValidityChange={setHeightValid}
          helperText="Stored as centimeters."
          testID="onboarding-height"
        />
        <OnboardingNumberField
          label="Current weight (optional)"
          unit={unitSystem === "imperial" ? "lb" : "kg"}
          value={flow.form.current_weight_kg}
          onValueChange={(value) => flow.updateForm({ current_weight_kg: value })}
          toStoredValue={weightToStored}
          fromStoredValue={weightFromStored}
          onValidityChange={setWeightValid}
          helperText="Stored as kilograms."
          testID="onboarding-current-weight"
        />
        <AppText variant="caption">Target weight is part of your Lose weight goal and can be entered on the Goals step.</AppText>
      </View>
    </OnboardingFrame>
  );
}

