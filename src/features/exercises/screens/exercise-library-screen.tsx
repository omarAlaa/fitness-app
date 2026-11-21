import { useEffect, useMemo, useState } from "react";
import { Keyboard, ScrollView, StyleSheet, View } from "react-native";
import { useRouter, type Href } from "expo-router";

import {
  useExerciseTaxonomy,
  useInfiniteExercises,
} from "@/features/exercises/exercise-queries";
import type { ExerciseDifficulty } from "@/features/exercises/exercise-types";
import { ExerciseList } from "@/features/exercises/components/exercise-list";
import {
  DifficultyFilter,
  EquipmentFilter,
  MuscleGroupFilter,
} from "@/features/exercises/components/exercise-filters";
import { ExerciseSearchBar } from "@/features/exercises/components/exercise-search-bar";
import {
  ExerciseEmptyState,
  ExerciseErrorState,
  ExerciseLoadingState,
} from "@/features/exercises/components/exercise-states";
import { useAppTheme } from "@/shared/theme/theme-provider";
import { AppScreen } from "@/shared/ui/app-screen";
import { AppText } from "@/shared/ui/app-text";

export function ExerciseLibraryScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const [search, setSearch] = useState("");
  const [searchFilter, setSearchFilter] = useState("");
  const [muscleGroupId, setMuscleGroupId] = useState("");
  const [equipmentId, setEquipmentId] = useState("");
  const [difficulty, setDifficulty] = useState<ExerciseDifficulty | "">("");

  useEffect(() => {
    const timer = setTimeout(() => setSearchFilter(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const filters = useMemo(
    () => ({
      search: searchFilter || undefined,
      muscleGroupId: muscleGroupId || undefined,
      equipmentId: equipmentId || undefined,
      difficulty: difficulty || undefined,
    }),
    [searchFilter, muscleGroupId, equipmentId, difficulty],
  );
  const exercises = useInfiniteExercises(filters);
  const taxonomy = useExerciseTaxonomy();
  const items = exercises.data?.pages.flatMap((page) => page.items) ?? [];
  const hasActiveFilters = Boolean(search || muscleGroupId || equipmentId || difficulty);

  const clearFilters = () => {
    setSearch("");
    setSearchFilter("");
    setMuscleGroupId("");
    setEquipmentId("");
    setDifficulty("");
  };

  const header = (
    <View style={[styles.header, { padding: spacing.lg, gap: spacing.md }]}>
      <View>
        <AppText variant="title">Find an exercise</AppText>
        <AppText variant="caption">Search by name or training setup</AppText>
      </View>
      <ExerciseSearchBar value={search} onChangeText={setSearch} />
      {taxonomy.data ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.filters}
        >
          <MuscleGroupFilter
            groups={taxonomy.data.muscleGroups}
            value={muscleGroupId}
            onChange={setMuscleGroupId}
          />
          <EquipmentFilter
            equipment={taxonomy.data.equipment}
            value={equipmentId}
            onChange={setEquipmentId}
          />
          <DifficultyFilter value={difficulty} onChange={setDifficulty} />
        </ScrollView>
      ) : null}
      {taxonomy.isError ? (
        <AppText variant="caption">
          Filters are unavailable right now. Exercises can still be searched.
        </AppText>
      ) : null}
      <AppText accessibilityRole="header" variant="caption" style={styles.count}>
        {exercises.isPending ? "Loading" : `${items.length} loaded`}
      </AppText>
    </View>
  );

  const empty = exercises.isPending ? (
    <ExerciseLoadingState />
  ) : exercises.isError ? (
    <ExerciseErrorState onRetry={() => void exercises.refetch()} />
  ) : (
    <ExerciseEmptyState
      onClear={hasActiveFilters ? clearFilters : undefined}
      title={hasActiveFilters ? "No matching exercises" : "No exercises yet"}
      message={
        hasActiveFilters
          ? "Try changing or clearing your filters."
          : "The exercise catalog is empty right now."
      }
    />
  );

  const footer = exercises.isFetchingNextPage ? (
    <ExerciseLoadingState />
  ) : exercises.isFetchNextPageError ? (
    <ExerciseErrorState
      message="More exercises could not be loaded."
      onRetry={() => void exercises.fetchNextPage()}
    />
  ) : undefined;

  return (
    <AppScreen style={styles.screen} edges={["bottom"]}>
      <ExerciseList
        items={items}
        header={header}
        empty={empty}
        footer={footer}
        onOpen={(id) => {
          Keyboard.dismiss();
          router.push(
            { pathname: "/(app)/exercises/[id]", params: { id } } as unknown as Href,
          );
        }}
        onEndReached={() => {
          if (exercises.hasNextPage && !exercises.isFetchingNextPage) {
            void exercises.fetchNextPage();
          }
        }}
        refreshing={exercises.isRefetching && !exercises.isFetchingNextPage}
        onRefresh={() => void exercises.refetch()}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 0 },
  header: { paddingBottom: 12 },
  filters: { gap: 10, paddingRight: 20 },
  count: { fontWeight: "600" },
});
