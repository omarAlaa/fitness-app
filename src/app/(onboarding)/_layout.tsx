import { Stack } from "expo-router";

import { OnboardingProvider } from "@/features/onboarding/onboarding-provider";

export default function OnboardingLayout() {
  return (
    <OnboardingProvider>
      <Stack screenOptions={{ headerShown: false, gestureEnabled: false }} />
    </OnboardingProvider>
  );
}
