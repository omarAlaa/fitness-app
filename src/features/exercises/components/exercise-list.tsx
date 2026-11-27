import { useCallback, type ReactElement } from "react";
import { FlatList, RefreshControl, type ListRenderItemInfo } from "react-native";

import type { ExerciseListItem } from "@/features/exercises/exercise-types";
import { ExerciseCard } from "@/features/exercises/components/exercise-card";
import { useAppTheme } from "@/shared/theme/theme-provider";

type ExerciseListProps = {
  items: ExerciseListItem[];
  header: ReactElement;
  empty: ReactElement;
  footer?: ReactElement;
  onOpen: (id: string) => void;
  onSelect?: (id: string) => void;
  selectedIds?: ReadonlySet<string>;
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
  onSelect,
  selectedIds,
  onEndReached,
  refreshing,
  onRefresh,
}: ExerciseListProps) {
  const { colors } = useAppTheme();
  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<ExerciseListItem>) => (
      <ExerciseCard item={item} onOpen={onOpen} onSelect={onSelect} unavailable={selectedIds?.has(item.exercise.id)} />
    ),
    [onOpen, onSelect, selectedIds],
  );

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.exercise.id}
      renderItem={renderItem}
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

