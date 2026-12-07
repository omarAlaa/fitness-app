import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';

import { useInfiniteExercises } from '@/features/exercises/exercise-queries';
import { ExerciseSearchBar } from '@/features/exercises/components/exercise-search-bar';
import { ExerciseEmptyState, ExerciseErrorState, ExerciseLoadingState } from '@/features/exercises/components/exercise-states';
import { ExerciseHistoryChart } from '@/features/progress/components/progress-charts';
import {
  MetricCard,
  ProgressEmptyState,
  ProgressErrorState,
  ProgressLoadingState,
  ProgressSectionHeader,
} from '@/features/progress/components/progress-components';
import { formatDuration, formatNumber } from '@/features/progress/progress-format';
import {
  useInfiniteExerciseHistory,
  usePersonalRecords,
} from '@/features/progress/progress-queries';
import { useAppTheme } from '@/shared/theme/theme-provider';
import { AppButton } from '@/shared/ui/app-button';
import { AppScreen } from '@/shared/ui/app-screen';
import { AppText } from '@/shared/ui/app-text';

export function ExerciseProgressSelectionScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [search, setSearch] = useState('');
  const exercises = useInfiniteExercises({ search: search.trim() || undefined });
  const items = useMemo(
    () => exercises.data?.pages.flatMap((page) => page.items) ?? [],
    [exercises.data?.pages],
  );

  return (
    <AppScreen style={styles.selectionScreen}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.exercise.id}
        contentContainerStyle={styles.selectionContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={exercises.isRefetching && !exercises.isFetchingNextPage}
            onRefresh={() => void exercises.refetch()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          <View style={styles.selectionHeader}>
            <AppText variant="title">Exercise progress</AppText>
            <ExerciseSearchBar value={search} onChangeText={setSearch} />
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open ${item.exercise.name} progress`}
            onPress={() => router.push({
                pathname: '/(app)/progress/exercises/[slug]',
                params: { slug: item.exercise.slug },
            } as unknown as Href)}
            style={[styles.exerciseCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <AppText style={styles.exerciseName}>{item.exercise.name}</AppText>
            <AppText variant="caption">{item.exercise.performance_type.replace('_', ' ')}</AppText>
          </Pressable>
        )}
        ListEmptyComponent={
          exercises.isPending ? (
            <ExerciseLoadingState />
          ) : exercises.isError ? (
            <ExerciseErrorState onRetry={() => void exercises.refetch()} />
          ) : (
            <ExerciseEmptyState title="No matching exercises" message="Try a different exercise name." />
          )
        }
        onEndReached={() => {
          if (exercises.hasNextPage && !exercises.isFetchingNextPage) void exercises.fetchNextPage();
        }}
        ListFooterComponent={
          exercises.isFetchingNextPage
            ? <ExerciseLoadingState />
            : exercises.isFetchNextPageError
              ? <ExerciseErrorState message="More exercises could not be loaded." onRetry={() => void exercises.fetchNextPage()} />
              : undefined
        }
      />
    </AppScreen>
  );
}

export function ExerciseProgressDetailScreen() {
  const params = useLocalSearchParams<{ slug?: string | string[] }>();
  const slug = typeof params.slug === 'string' ? params.slug : null;
  const { colors } = useAppTheme();
  const history = useInfiniteExerciseHistory(slug ?? '');
  const records = usePersonalRecords(slug);
  const points = useMemo(
    () => history.data?.pages.flatMap((page) => page.items).reverse() ?? [],
    [history.data?.pages],
  );
  const record = records.data?.find((item) => item.exerciseSlug === slug) ?? null;
  const performanceType = points[0]?.performanceType ?? record?.performanceType ?? null;

  if (!slug) {
    return (
      <AppScreen>
        <ProgressEmptyState title="Exercise unavailable" message="Select an exercise from the exercise progress list." />
      </AppScreen>
    );
  }

  return (
    <AppScreen style={styles.detailScreen}>
      <ScrollView
        contentContainerStyle={styles.detailContent}
        refreshControl={
          <RefreshControl
            refreshing={history.isRefetching || records.isRefetching}
            onRefresh={() => { void history.refetch(); void records.refetch(); }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <View style={styles.header}>
          <AppText variant="title">{points[0]?.exerciseName ?? record?.exerciseName ?? 'Exercise progress'}</AppText>
          {performanceType ? (
            <AppText variant="caption">{performanceType.replace('_', ' ')}</AppText>
          ) : null}
        </View>

        {records.isPending ? (
          <ProgressLoadingState message="Loading personal records..." />
        ) : records.isError ? (
          <ProgressErrorState message="Personal records could not be loaded." onRetry={() => void records.refetch()} />
        ) : record ? (
          <View style={styles.metrics}>
            {record.maxWeightKg !== null ? <MetricCard label="Max weight" value={`${formatNumber(record.maxWeightKg)} kg`} /> : null}
            {record.maxReps !== null ? <MetricCard label="Max reps" value={String(record.maxReps)} /> : null}
            {record.longestDurationSeconds !== null ? <MetricCard label="Longest duration" value={formatDuration(record.longestDurationSeconds)} /> : null}
            {record.longestDistanceMeters !== null ? <MetricCard label="Longest distance" value={`${formatNumber(record.longestDistanceMeters)} m`} /> : null}
            {record.estimatedOneRepMaxKg !== null ? <MetricCard label="Estimated 1RM" value={`${formatNumber(record.estimatedOneRepMaxKg)} kg`} /> : null}
          </View>
        ) : null}

        <View style={styles.section}>
          <ProgressSectionHeader title="Performance trend" caption="Completed sets over time" />
          {history.isPending ? (
            <ProgressLoadingState message="Loading exercise history..." />
          ) : history.isError ? (
            <ProgressErrorState message="Exercise history could not be loaded." onRetry={() => void history.refetch()} />
          ) : points.length > 0 && performanceType ? (
            <ExerciseHistoryChart points={points} performanceType={performanceType} />
          ) : (
            <ProgressEmptyState title="No completed performances" message="Complete a set for this exercise to start its history." />
          )}
        </View>

        <View style={styles.section}>
          <ProgressSectionHeader title="Previous performances" />
          {history.isPending ? (
            <ProgressLoadingState message="Loading previous sets..." />
          ) : history.isError ? (
            <ProgressErrorState message="Previous sets could not be loaded." onRetry={() => void history.refetch()} />
          ) : points.length > 0 ? (
            <View style={styles.list}>
              {[...points].reverse().map((point) => (
                <View key={point.logId} style={[styles.performanceCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <AppText style={styles.cardTitle}>
                    {new Date(point.completedAt).toLocaleString()}
                  </AppText>
                  <AppText variant="caption">
                    Set {point.setNumber}
                    {point.actualReps !== null ? ` · ${point.actualReps} reps` : ''}
                    {point.actualWeightKg !== null ? ` · ${formatNumber(point.actualWeightKg)} kg` : ''}
                    {point.actualDurationSeconds !== null ? ` · ${formatDuration(point.actualDurationSeconds)}` : ''}
                    {point.actualDistanceMeters !== null ? ` · ${formatNumber(point.actualDistanceMeters)} m` : ''}
                    {point.rpe !== null ? ` · RPE ${point.rpe}` : ''}
                  </AppText>
                </View>
              ))}
              {history.hasNextPage ? (
                <AppLoadMore
                  loading={history.isFetchingNextPage}
                  onPress={() => void history.fetchNextPage()}
                />
              ) : null}
            </View>
          ) : (
            <ProgressEmptyState title="No previous sets" message="Completed sets will be listed here." />
          )}
        </View>
      </ScrollView>
    </AppScreen>
  );
}

function AppLoadMore({ loading, onPress }: { loading: boolean; onPress: () => void }) {
  return <AppButton label={loading ? 'Loading...' : 'Load more'} disabled={loading} onPress={onPress} />;
}

const styles = StyleSheet.create({
  selectionScreen: { padding: 0 },
  selectionContent: { padding: 20, gap: 10 },
  selectionHeader: { gap: 12, marginBottom: 4 },
  exerciseCard: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 4 },
  exerciseName: { fontSize: 17, fontWeight: '700' },
  detailScreen: { padding: 0 },
  detailContent: { padding: 20, gap: 16 },
  header: { gap: 4 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  section: { gap: 10 },
  list: { gap: 8 },
  performanceCard: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  cardTitle: { fontWeight: '700' },
});
