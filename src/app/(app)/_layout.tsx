import { Stack } from "expo-router";

export default function AppRouteLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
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
    </Stack>
  );
}
