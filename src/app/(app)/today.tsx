import { ActivityIndicator, View } from "react-native";
import { Link, useRouter, type Href } from "expo-router";

import { AuthMessage } from "@/features/auth/components/auth-message";
import { useAuthActions } from "@/features/auth/use-auth-actions";
import { useActiveWorkoutSession } from "@/features/workouts/workout-session-queries";
import { AppButton } from "@/shared/ui/app-button";
import { AppScreen } from "@/shared/ui/app-screen";
import { AppText } from "@/shared/ui/app-text";

export default function TodayRoute() {
  const auth = useAuthActions();
  const activeWorkout = useActiveWorkoutSession();
  const router = useRouter();
  return (
    <AppScreen>
      <View style={{ flex: 1, justifyContent: "center", gap: 16 }}>
        <AppText variant="title">Today</AppText>
        <AppText>Welcome back{auth.pendingAction === "sign-out" ? ". Signing out…" : "."}</AppText>
        {activeWorkout.data ? (
          <View style={{ gap: 8 }}>
            <AppText>Workout in progress: {activeWorkout.data.workout_day_name_snapshot}</AppText>
            <AppButton
              label="Resume workout"
              onPress={() => router.push(`/(app)/workouts/active/${activeWorkout.data!.id}` as Href)}
            />
          </View>
        ) : null}
        {activeWorkout.isError ? (
          <AuthMessage>Could not check for an active workout. Try again from Workout Programs.</AuthMessage>
        ) : null}
        {auth.error ? <AuthMessage>{auth.error.message}</AuthMessage> : null}
        <Link href={"/(app)/exercises" as Href} asChild><AppButton label="Exercise library" /></Link>
        <Link href="/(app)/workouts" asChild><AppButton label="Workout programs" /></Link>
        <Link href={"/(app)/progress" as Href} asChild><AppButton label="Progress" /></Link>
        <Link href="/profile" asChild><AppButton label="Profile" /></Link>
        <AppButton label="Sign out" onPress={() => void auth.signOut()} disabled={auth.pendingAction !== null} testID="sign-out-button" />
        {auth.pendingAction === "sign-out" ? <ActivityIndicator accessibilityLabel="Signing out" /> : null}
      </View>
    </AppScreen>
  );
}
