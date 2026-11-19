import { useState } from "react";
import { View } from "react-native";

import { OnboardingChoice } from "@/features/onboarding/components/onboarding-choice";
import { OnboardingFrame } from "@/features/onboarding/components/onboarding-frame";
import { useOnboarding } from "@/features/onboarding/onboarding-provider";
import { experienceLevelOptions } from "@/features/onboarding/onboarding-types";
import { stepValidationSchemas, getZodFieldErrors } from "@/features/onboarding/onboarding-validation";
import { useAppTheme } from "@/shared/theme/theme-provider";

export function ExperienceScreen() {
  const flow = useOnboarding();
  const { spacing } = useAppTheme();
  const [error, setError] = useState<string | null>(null);

  const continueFlow = async () => {
    const result = stepValidationSchemas.experience.safeParse({ experience_level: flow.form.experience_level });
    if (!result.success) {
      setError(getZodFieldErrors(result.error).experience_level ?? "Choose an experience level.");
      return;
    }
    setError(null);
    await flow.goToStep("preferences");
  };

  return (
    <OnboardingFrame
      step="experience"
      title="How would you describe your experience?"
      description="This helps us choose a comfortable starting point."
      continueLabel="Continue"
      onContinue={() => { void continueFlow(); }}
      onBack={() => { void flow.goBack(); }}
      busy={flow.isSaving}
      saving={flow.isSaving}
      saveError={flow.saveError}
      onRetrySave={() => { void flow.retrySave(); }}
      formError={error}
    >
      <View accessibilityRole="radiogroup" accessibilityLabel="Fitness experience" style={{ gap: spacing.sm }}>
        {experienceLevelOptions.map((option) => (
          <OnboardingChoice
            key={option.key}
            label={option.label}
            description={option.description}
            selected={flow.form.experience_level === option.key}
            onPress={() => { flow.updateForm({ experience_level: option.key }); setError(null); }}
            testID={`experience-${option.key}`}
          />
        ))}
      </View>
    </OnboardingFrame>
  );
}

