import type { PropsWithChildren } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";

import { onboardingSteps, type OnboardingStep } from "@/features/onboarding/onboarding-types";
import { useAppTheme } from "@/shared/theme/theme-provider";
import { AppButton } from "@/shared/ui/app-button";
import { AppScreen } from "@/shared/ui/app-screen";
import { AppText } from "@/shared/ui/app-text";

const stepLabels: Record<OnboardingStep, string> = {
  welcome: "Welcome", goals: "Fitness goals", experience: "Experience",
  preferences: "Preferences", measurements: "Measurements", review: "Review",
};

type OnboardingFrameProps = PropsWithChildren<{
  step: OnboardingStep;
  title: string;
  description: string;
  onContinue: () => void;
  continueLabel: string;
  onBack?: () => void;
  onSkip?: () => void;
  onRetrySave?: () => void;
  busy?: boolean;
  saving?: boolean;
  saveError?: string | null;
  formError?: string | null;
}>;

export function OnboardingFrame({
  step, title, description, children, onContinue, continueLabel, onBack, onSkip,
  onRetrySave, busy, saving, saveError, formError,
}: OnboardingFrameProps) {
  const { colors, spacing } = useAppTheme();
  const stepNumber = onboardingSteps.indexOf(step) + 1;

  return (
    <AppScreen style={{ padding: 0 }}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { padding: spacing.lg, gap: spacing.lg }]}>
          <View style={{ gap: spacing.sm }}>
            <AppText variant="caption" accessibilityLabel={`Step ${stepNumber} of ${onboardingSteps.length}: ${stepLabels[step]}`}>
              Step {stepNumber} of {onboardingSteps.length}
            </AppText>
            <View accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: onboardingSteps.length, now: stepNumber }} accessibilityLabel="Onboarding progress" style={[styles.progressTrack, { backgroundColor: colors.border }]}>
              <View style={[styles.progressFill, { width: `${(stepNumber / onboardingSteps.length) * 100}%`, backgroundColor: colors.primary }]} />
            </View>
          </View>
          <View style={{ gap: spacing.xs }}>
            <AppText variant="title">{title}</AppText>
            <AppText>{description}</AppText>
          </View>
          {children}
          {formError ? <AppText accessibilityRole="alert" style={{ color: colors.danger }}>{formError}</AppText> : null}
          {saveError ? <AppText accessibilityRole="alert" style={{ color: colors.danger }}>{saveError}</AppText> : null}
        </ScrollView>
        <View style={[styles.footer, { padding: spacing.lg, gap: spacing.sm, borderTopColor: colors.border }]}>
          {saving ? <AppText variant="caption" accessibilityLiveRegion="polite">Saving your progress…</AppText> : null}
          {saveError && onRetrySave ? <AppButton label="Retry saving" onPress={onRetrySave} disabled={busy || saving} style={[styles.secondaryButton, { borderColor: colors.border, backgroundColor: colors.surface }]} /> : null}
          {onBack ? <AppButton label="Back" onPress={onBack} disabled={busy || saving} style={[styles.secondaryButton, { borderColor: colors.border, backgroundColor: colors.surface }]} /> : null}
          {onSkip ? <AppButton label="Skip measurements" onPress={onSkip} disabled={busy || saving} style={[styles.secondaryButton, { borderColor: colors.border, backgroundColor: colors.surface }]} /> : null}
          <AppButton label={busy ? "Saving…" : continueLabel} onPress={onContinue} disabled={busy || saving} />
        </View>
      </KeyboardAvoidingView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1 },

  progressTrack: { height: 6, borderRadius: 999, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 999 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth },
  secondaryButton: { borderWidth: 1 },
});
