import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Redirect, type Href } from "expo-router";

import { useAuth } from "@/features/auth/auth-provider";
import { getAuthHome } from "@/features/auth/auth-state";
import { useOnboardingDraft } from "@/features/onboarding/onboarding-queries";
import type { OnboardingStep } from "@/features/onboarding/onboarding-types";
import { useProfile } from "@/features/profile/profile-queries";
import { useAppTheme } from "@/shared/theme/theme-provider";
import { AppButton } from "@/shared/ui/app-button";
import { AppScreen } from "@/shared/ui/app-screen";
import { AppText } from "@/shared/ui/app-text";

const stepRoutes: Record<OnboardingStep, Href> = {
  welcome: "/welcome",
  goals: "/goals",
  experience: "/experience",
  preferences: "/preferences",
  measurements: "/measurements",
  review: "/review",
};

export default function IndexRoute() {
  const { status } = useAuth();
  const profile = useProfile();
  const isIncomplete = status === "signed-in" && profile.data?.onboarding_completed_at === null;
  const draft = useOnboardingDraft(isIncomplete);
  const { colors, spacing } = useAppTheme();

  if (status !== "signed-in") return <Redirect href={getAuthHome(status)} />;
  if (profile.isPending) {
    return (
      <AppScreen>
        <View style={[styles.center, { gap: spacing.md }]}>
          <ActivityIndicator color={colors.primary} accessibilityLabel="Loading your profile" />
          <AppText>Loading your profile…</AppText>
        </View>
      </AppScreen>
    );
  }
  if (profile.isError || !profile.data) {
    return (
      <AppScreen>
        <View style={[styles.center, { gap: spacing.md }]}>
          <AppText variant="title">We couldn’t load your profile</AppText>
          <AppText accessibilityRole="alert">Check your connection and try again.</AppText>
          <AppButton label="Try again" onPress={() => void profile.refetch()} />
        </View>
      </AppScreen>
    );
  }
  if (profile.data.onboarding_completed_at) return <Redirect href="/today" />;

  if (draft.isPending) {
    return (
      <AppScreen>
        <View style={[styles.center, { gap: spacing.md }]}>
          <ActivityIndicator color={colors.primary} accessibilityLabel="Loading onboarding progress" />
          <AppText>Loading your saved progress…</AppText>
        </View>
      </AppScreen>
    );
  }
  if (draft.isError || !draft.data) {
    return (
      <AppScreen>
        <View style={[styles.center, { gap: spacing.md }]}>
          <AppText variant="title">We couldn’t load your onboarding</AppText>
          <AppText accessibilityRole="alert">Check your connection and try again. Your saved details are still on your account.</AppText>
          <AppButton label="Try again" onPress={() => void draft.refetch()} />
        </View>
      </AppScreen>
    );
  }
  return <Redirect href={stepRoutes[draft.data.current_step as OnboardingStep]} />;
}

const styles = StyleSheet.create({ center: { flex: 1, justifyContent: "center", alignItems: "center" } });
