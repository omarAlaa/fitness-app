import { Stack } from "expo-router";
import { QueryClientProvider } from "@tanstack/react-query";

import { AuthProvider, useAuth } from "@/features/auth/auth-provider";
import { getAuthRouteAccess } from "@/features/auth/auth-state";
import { getOnboardingRouteAccess } from "@/features/onboarding/onboarding-routing";
import { useProfile } from "@/features/profile/profile-queries";
import { queryClient } from "@/lib/query/query-client";
import { ThemeProvider, useAppTheme } from "@/shared/theme/theme-provider";

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export function RootNavigator() {
  const { colors } = useAppTheme();
  const { status } = useAuth();
  const profile = useProfile();
  const authAccess = getAuthRouteAccess(status);
  const completion = profile.isPending
    ? "loading"
    : profile.data
      ? profile.data.onboarding_completed_at === null ? "incomplete" : "complete"
      : profile.isError ? "error" : "loading";
  const onboardingAccess = getOnboardingRouteAccess(status === "signed-in", authAccess.loading, completion);

  return (
    <Stack screenOptions={{
      contentStyle: { backgroundColor: colors.background },
      headerStyle: { backgroundColor: colors.surface },
      headerTintColor: colors.text,
    }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
      <Stack.Protected guard={authAccess.loading || onboardingAccess.loading}>
        <Stack.Screen name="loading" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={authAccess.auth}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={onboardingAccess.onboarding}>
        <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={onboardingAccess.app}>
        <Stack.Screen name="(app)" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={authAccess.recovery}>
        <Stack.Screen name="reset-password" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}
