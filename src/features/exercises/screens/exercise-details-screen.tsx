import { useLocalSearchParams } from "expo-router";
import { ScrollView, StyleSheet } from "react-native";

import { useExercise } from "@/features/exercises/exercise-queries";
import { ExerciseDetails } from "@/features/exercises/components/exercise-details";
import {
  ExerciseEmptyState,
  ExerciseErrorState,
  ExerciseLoadingState,
} from "@/features/exercises/components/exercise-states";
import { useAppTheme } from "@/shared/theme/theme-provider";
import { AppScreen } from "@/shared/ui/app-screen";

export function ExerciseDetailsScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = typeof params.id === "string" ? params.id : null;
  const query = useExercise(id);
  const { spacing } = useAppTheme();

  return (
    <AppScreen style={styles.screen} edges={["bottom"]}>
      {!id ? (
        <ExerciseEmptyState
          title="Exercise not found"
          message="This exercise link is invalid."
        />
      ) : query.isPending ? (
        <ExerciseLoadingState />
      ) : query.isError ? (
        <ExerciseErrorState
          message="This exercise could not be found or loaded."
          onRetry={() => void query.refetch()}
        />
      ) : query.data ? (
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xl }}
        >
          <ExerciseDetails detail={query.data} />
        </ScrollView>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 0 },
});
