import { Stack } from "expo-router";

import { useAppTheme } from "@/shared/theme/theme-provider";

export default function AppRouteLayout() {
  const { colors } = useAppTheme();

  return (
    <Stack screenOptions={{
      headerShown: false,
      headerStyle: { backgroundColor: colors.surface },
      headerTintColor: colors.text,
      headerTitleStyle: { color: colors.text },
    }}>
      <Stack.Screen name="exercises" options={{ headerShown: true, title: "Exercise Library" }} />
      <Stack.Screen name="exercises/[id]" options={{ headerShown: true, title: "Exercise Details" }} />
      <Stack.Screen name="workouts/index" options={{ headerShown: true, title: "Workout Programs" }} />
      <Stack.Screen name="workouts/start" options={{ headerShown: true, title: "Start Workout" }} />
      <Stack.Screen name="workouts/active/[sessionId]" options={{ headerShown: true, title: "Active Workout" }} />
      <Stack.Screen name="workouts/summary/[sessionId]" options={{ headerShown: true, title: "Workout Summary" }} />
      <Stack.Screen name="workouts/history/index" options={{ headerShown: true, title: "Workout History" }} />
      <Stack.Screen name="workouts/history/[sessionId]" options={{ headerShown: true, title: "Workout Details" }} />
      <Stack.Screen name="workouts/new" options={{ headerShown: true, title: "New Program" }} />
      <Stack.Screen name="workouts/[programId]/index" options={{ headerShown: true, title: "Program" }} />
      <Stack.Screen name="workouts/[programId]/edit" options={{ headerShown: true, title: "Edit Program" }} />
      <Stack.Screen name="workouts/[programId]/days/[dayId]" options={{ headerShown: true, title: "Workout Day" }} />
      <Stack.Screen name="workouts/[programId]/days/[dayId]/exercises" options={{ headerShown: true, title: "Choose Exercise" }} />
      <Stack.Screen name="progress/index" options={{ headerShown: true, title: "Progress" }} />
      <Stack.Screen name="progress/activity" options={{ headerShown: true, title: "Workout Activity" }} />
      <Stack.Screen name="progress/exercises/index" options={{ headerShown: true, title: "Exercise Progress" }} />
      <Stack.Screen name="progress/exercises/[slug]" options={{ headerShown: true, title: "Exercise Details" }} />
      <Stack.Screen name="progress/measurements/index" options={{ headerShown: true, title: "Measurements" }} />
      <Stack.Screen name="progress/measurements/new" options={{ headerShown: true, title: "Add Measurement" }} />
      <Stack.Screen name="progress/measurements/[measurementId]/edit" options={{ headerShown: true, title: "Edit Measurement" }} />
      <Stack.Screen name="progress/goals/index" options={{ headerShown: true, title: "Goals" }} />
      <Stack.Screen name="progress/goals/new" options={{ headerShown: true, title: "Create Goal" }} />
      <Stack.Screen name="progress/goals/[goalId]/index" options={{ headerShown: true, title: "Goal Details" }} />
      <Stack.Screen name="progress/goals/[goalId]/edit" options={{ headerShown: true, title: "Edit Goal" }} />
    </Stack>
  );
}
