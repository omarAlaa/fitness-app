import { useState } from "react";
import { View } from "react-native";

import { OnboardingChoice } from "@/features/onboarding/components/onboarding-choice";
import { OnboardingFrame } from "@/features/onboarding/components/onboarding-frame";
import { useOnboarding } from "@/features/onboarding/onboarding-provider";
import { equipmentOptions } from "@/features/onboarding/onboarding-types";
import { stepValidationSchemas, getZodFieldErrors } from "@/features/onboarding/onboarding-validation";
import { useAppTheme } from "@/shared/theme/theme-provider";
import { AppText } from "@/shared/ui/app-text";

const durationOptions = [15, 30, 45, 60, 90] as const;

export function PreferencesScreen() {
  const flow = useOnboarding();
  const { spacing } = useAppTheme();
  const [error, setError] = useState<string | null>(null);

  const continueFlow = async () => {
    const result = stepValidationSchemas.preferences.safeParse({
      training_days_per_week: flow.form.training_days_per_week,
      preferred_workout_duration_minutes: flow.form.preferred_workout_duration_minutes,
      training_location: flow.form.training_location,
      available_equipment: flow.form.available_equipment,
    });
    if (!result.success) {
      const errors = getZodFieldErrors(result.error);
      setError(errors.training_days_per_week ?? errors.preferred_workout_duration_minutes ?? errors.training_location ?? "Choose your training preferences.");
      return;
    }
    setError(null);
    await flow.goToStep("measurements");
  };

  const toggleEquipment = (key: (typeof equipmentOptions)[number]["key"]) => {
    const current = flow.form.available_equipment;
    flow.updateForm({ available_equipment: current.includes(key) ? current.filter((item) => item !== key) : [...current, key] });
  };

  return (
    <OnboardingFrame
      step="preferences"
      title="Set up your training routine"
      description="Choose a schedule and the equipment you can use. Equipment is optional."
      continueLabel="Continue"
      onContinue={() => { void continueFlow(); }}
      onBack={() => { void flow.goBack(); }}
      busy={flow.isSaving}
      saving={flow.isSaving}
      saveError={flow.saveError}
      onRetrySave={() => { void flow.retrySave(); }}
      formError={error}
    >
      <View style={{ gap: spacing.sm }}>
        <AppText style={{ fontWeight: "600" }}>Training days per week</AppText>
        <View accessibilityRole="radiogroup" accessibilityLabel="Training days per week" style={[styles.row, { gap: spacing.sm }]}>
          {[1, 2, 3, 4, 5, 6, 7].map((days) => (
            <OnboardingChoice
              key={days}
              label={String(days)}
              selected={flow.form.training_days_per_week === days}
              onPress={() => { flow.updateForm({ training_days_per_week: days }); setError(null); }}
              testID={`training-days-${days}`}
            />
          ))}
        </View>
      </View>
      <View style={{ gap: spacing.sm }}>
        <AppText style={{ fontWeight: "600" }}>Preferred workout duration</AppText>
        <View accessibilityRole="radiogroup" accessibilityLabel="Preferred workout duration" style={[styles.row, { gap: spacing.sm }]}>
          {durationOptions.map((minutes) => (
            <OnboardingChoice
              key={minutes}
              label={`${minutes} min`}
              selected={flow.form.preferred_workout_duration_minutes === minutes}
              onPress={() => { flow.updateForm({ preferred_workout_duration_minutes: minutes }); setError(null); }}
              testID={`duration-${minutes}`}
            />
          ))}
        </View>
      </View>
      <View style={{ gap: spacing.sm }}>
        <AppText style={{ fontWeight: "600" }}>Where do you train?</AppText>
        <View accessibilityRole="radiogroup" accessibilityLabel="Training location" style={[styles.row, { gap: spacing.sm }]}>
          {([{ key: "home", label: "Home" }, { key: "gym", label: "Gym" }] as const).map((location) => (
            <OnboardingChoice
              key={location.key}
              label={location.label}
              selected={flow.form.training_location === location.key}
              onPress={() => { flow.updateForm({ training_location: location.key }); setError(null); }}
              testID={`location-${location.key}`}
            />
          ))}
        </View>
      </View>
      <View style={{ gap: spacing.sm }}>
        <AppText style={{ fontWeight: "600" }}>Available equipment</AppText>
        <View accessibilityRole="group" accessibilityLabel="Available equipment" style={{ gap: spacing.sm }}>
          {equipmentOptions.map((option) => (
            <OnboardingChoice
              key={option.key}
              label={option.label}
              selected={flow.form.available_equipment.includes(option.key)}
              multiple
              onPress={() => toggleEquipment(option.key)}
              testID={`equipment-${option.key}`}
            />
          ))}
        </View>
      </View>
    </OnboardingFrame>
  );
}

const styles = { row: { flexDirection: "row" as const, flexWrap: "wrap" as const } };

