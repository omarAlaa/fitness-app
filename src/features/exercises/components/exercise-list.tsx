import type { ReactElement } from "react";
import { FlatList, RefreshControl } from "react-native";

import type { ExerciseListItem } from "@/features/exercises/exercise-types";
import { useAppTheme } from "@/shared/theme/theme-provider";
import { ExerciseCard } from "@/features/exercises/components/exercise-card";

type ExerciseListProps = {
  items: ExerciseListItem[];
  header: ReactElement;
  empty: ReactElement;
  footer?: ReactElement;
  onOpen: (id: string) => void;
  onEndReached: () => void;
  refreshing: boolean;
  onRefresh: () => void;
};

export function ExerciseList({
  items,
  header,
  empty,
  footer,
  onOpen,
  onEndReached,
  refreshing,
  onRefresh,
}: ExerciseListProps) {
  const { colors } = useAppTheme();

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.exercise.id}
      renderItem={({ item }) => (
        <ExerciseCard item={item} onPress={() => onOpen(item.exercise.id)} />
      )}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={footer}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      onEndReached={onEndReached}
      onEndReachedThreshold={0.45}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
      testID="exercise-list"
    />
  );
}
