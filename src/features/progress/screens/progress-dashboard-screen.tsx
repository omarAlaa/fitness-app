import { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';

import { useProfile } from '@/features/profile/profile-queries';
import { BarChart } from '@/features/progress/components/progress-charts';
import {
  MetricCard,
  ProgressEmptyState,
  ProgressErrorState,
  ProgressLoadingState,
  ProgressSectionHeader,
} from '@/features/progress/components/progress-components';
import { formatDuration, formatNumber, getMeasurementLabel } from '@/features/progress/progress-format';
import {
  useActivityByPeriod,
  useFitnessGoalsProgress,
  useInfiniteBodyMeasurements,
  usePersonalRecords,
  useProgressSummary,
} from '@/features/progress/progress-queries';
import { useAppTheme } from '@/shared/theme/theme-provider';
import { AppScreen } from '@/shared/ui/app-screen';
import { AppText } from '@/shared/ui/app-text';

type DateRange = '7d' | '30d' | '90d' | 'all';

function getRange(range: DateRange): { from: string | null; to: string | null } {
  if (range === 'all') return { from: null, to: null };
  const end = new Date();
  const start = new Date(end);
  start.setDate(start.getDate() - Number(range.replace('d', '')) + 1);
  return { from: start.toISOString(), to: end.toISOString() };
}

export function ProgressDashboardScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const profile = useProfile();
  const [range, setRange] = useState<DateRange>('30d');
  const rangeDates = useMemo(() => getRange(range), [range]);
  const timezone = profile.data?.timezone ?? 'UTC';
  const summary = useProgressSummary(timezone, rangeDates.from, rangeDates.to);
  const activity = useActivityByPeriod('week', timezone, rangeDates.from, rangeDates.to);
  const records = usePersonalRecords();
  const goals = useFitnessGoalsProgress();
  const measurements = useInfiniteBodyMeasurements('weight', 5);
  const measurementItems = useMemo(
    () => measurements.data?.pages.flatMap((page) => page.items) ?? [],
    [measurements.data?.pages],
  );

  return (
    <AppScreen style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={summary.isRefetching || activity.isRefetching}
            onRefresh={() => {
              void summary.refetch();
              void activity.refetch();
              void records.refetch();
              void goals.refetch();
              void measurements.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <View style={styles.header}>
          <AppText variant="title">Progress</AppText>
          <AppText variant="caption">Completed workout and body trends</AppText>
        </View>

        <View style={styles.rangeRow}>
          {(['7d', '30d', '90d', 'all'] as const).map((item) => (
            <View key={item} style={styles.rangeItem}>
              <AppText
                accessibilityRole="radio"
                accessibilityState={{ checked: range === item }}
                onPress={() => setRange(item)}
                style={[
                  styles.rangeLabel,
                  {
                    color: range === item ? colors.onPrimary : colors.text,
                    backgroundColor: range === item ? colors.primary : colors.surface,
                    borderColor: range === item ? colors.primary : colors.border,
                  },
                ]}
              >
                {item === 'all' ? 'All time' : item.toUpperCase()}
              </AppText>
            </View>
          ))}
        </View>

        {summary.isPending ? (
          <ProgressLoadingState message="Loading workout summary..." />
        ) : summary.isError ? (
          <ProgressErrorState onRetry={() => void summary.refetch()} />
        ) : summary.data ? (
          <View style={styles.metrics}>
            <MetricCard label="Completed workouts" value={String(summary.data.totalCompletedWorkouts)} />
            <MetricCard label="Active training days" value={String(summary.data.activeTrainingDays)} />
            <MetricCard label="Total duration" value={formatDuration(summary.data.totalDurationSeconds)} />
            <MetricCard label="Average duration" value={formatDuration(summary.data.averageDurationSeconds)} />
            <MetricCard label="Completed sets" value={String(summary.data.completedSetCount)} />
            <MetricCard
              label="Weighted volume"
              value={summary.data.weightedVolumeKg > 0 ? `${formatNumber(summary.data.weightedVolumeKg)} kg` : 'Not applicable'}
            />
          </View>
        ) : null}

        <View style={styles.section}>
          <ProgressSectionHeader
            title="Workout activity"
            caption="Completed workouts by week"
            actionLabel="View activity"
            onAction={() => router.push('/(app)/progress/activity' as Href)}
          />
          {activity.isPending ? (
            <ProgressLoadingState message="Loading activity..." />
          ) : activity.isError ? (
            <ProgressErrorState message="Activity could not be loaded." onRetry={() => void activity.refetch()} />
          ) : activity.data && activity.data.length > 0 ? (
            <BarChart data={activity.data} label="Weekly workout count" />
          ) : (
            <ProgressEmptyState title="No workouts in this range" message="Finish a workout and it will appear here." />
          )}
        </View>

        <View style={styles.section}>
          <ProgressSectionHeader
            title="Recent personal records"
            actionLabel="View exercises"
            onAction={() => router.push('/(app)/progress/exercises' as Href)}
          />
          {records.isPending ? (
            <ProgressLoadingState message="Loading personal records..." />
          ) : records.isError ? (
            <ProgressErrorState message="Personal records could not be loaded." onRetry={() => void records.refetch()} />
          ) : records.data && records.data.length > 0 ? (
            <View style={styles.list}>
              {records.data.slice(0, 5).map((record) => (
                <View key={record.exerciseSlug} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <AppText style={styles.cardTitle}>{record.exerciseName}</AppText>
                  <AppText variant="caption">
                    {record.maxWeightKg !== null ? `Max weight ${formatNumber(record.maxWeightKg)} kg · ` : ''}
                    {record.maxReps !== null ? `Max reps ${record.maxReps} · ` : ''}
                    {record.longestDurationSeconds !== null ? `Longest ${formatDuration(record.longestDurationSeconds)} · ` : ''}
                    {record.longestDistanceMeters !== null ? `Longest ${formatNumber(record.longestDistanceMeters)} m` : ''}
                  </AppText>
                </View>
              ))}
            </View>
          ) : (
            <ProgressEmptyState title="No personal records yet" message="Complete sets in workout sessions to build records." />
          )}
        </View>

        <View style={styles.section}>
          <ProgressSectionHeader
            title="Current goals"
            actionLabel="View goals"
            onAction={() => router.push('/(app)/progress/goals' as Href)}
          />
          {goals.isPending ? (
            <ProgressLoadingState message="Loading goals..." />
          ) : goals.isError ? (
            <ProgressErrorState message="Goals could not be loaded." onRetry={() => void goals.refetch()} />
          ) : goals.data && goals.data.length > 0 ? (
            <View style={styles.list}>
              {goals.data.filter((goal) => goal.status === 'active').slice(0, 3).map((goal) => (
                <View key={goal.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <AppText style={styles.cardTitle}>{goal.title}</AppText>
                  <AppText variant="caption">
                    {goal.target_value === null ? 'Target not set' : `Target ${formatNumber(goal.target_value)} ${goal.target_unit ?? ''}`}
                  </AppText>
                </View>
              ))}
            </View>
          ) : (
            <ProgressEmptyState
              title="No active goals"
              message="Create a goal to track progress from your workouts and measurements."
              actionLabel="Create goal"
              onAction={() => router.push('/(app)/progress/goals/new' as Href)}
            />
          )}
        </View>

        <View style={styles.section}>
          <ProgressSectionHeader
            title="Recent measurement"
            actionLabel="View measurements"
            onAction={() => router.push('/(app)/progress/measurements' as Href)}
          />
          {measurements.isPending ? (
            <ProgressLoadingState message="Loading measurements..." />
          ) : measurements.isError ? (
            <ProgressErrorState message="Measurements could not be loaded." onRetry={() => void measurements.refetch()} />
          ) : measurementItems.length > 0 ? (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <AppText style={styles.cardTitle}>
                {getMeasurementLabel(measurementItems[0].measurement_type as 'weight')} 
              </AppText>
              <AppText>{formatNumber(measurementItems[0].value)} {measurementItems[0].unit}</AppText>
              <AppText variant="caption">{new Date(measurementItems[0].measured_at).toLocaleString()}</AppText>
            </View>
          ) : (
            <ProgressEmptyState
              title="No weight measurements"
              message="Record a measurement to see weight trends."
              actionLabel="Add measurement"
              onAction={() => router.push('/(app)/progress/measurements/new' as Href)}
            />
          )}
        </View>
      </ScrollView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: 20, gap: 20 },
  header: { gap: 4 },
  rangeRow: { flexDirection: 'row', gap: 8 },
  rangeItem: { flex: 1 },
  rangeLabel: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 10,
    textAlign: 'center',
    textAlignVertical: 'center',
    lineHeight: 42,
    fontWeight: '700',
  },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  section: { gap: 10 },
  list: { gap: 8 },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 4 },
  cardTitle: { fontWeight: '700' },
});
