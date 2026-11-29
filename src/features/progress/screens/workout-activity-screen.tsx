import { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { useProfile } from '@/features/profile/profile-queries';
import { BarChart, LineChart } from '@/features/progress/components/progress-charts';
import {
  MetricCard,
  ProgressEmptyState,
  ProgressErrorState,
  ProgressLoadingState,
  ProgressSectionHeader,
} from '@/features/progress/components/progress-components';
import { formatDuration, formatNumber } from '@/features/progress/progress-format';
import { useActivityByPeriod, useProgressSummary } from '@/features/progress/progress-queries';
import { useAppTheme } from '@/shared/theme/theme-provider';
import { AppScreen } from '@/shared/ui/app-screen';
import { AppText } from '@/shared/ui/app-text';

export function WorkoutActivityScreen() {
  const { colors } = useAppTheme();
  const profile = useProfile();
  const timezone = profile.data?.timezone ?? 'UTC';
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [range, setRange] = useState<'30d' | '90d' | 'all'>('90d');
  const rangeDates = useMemo(() => {
    if (range === 'all') return { from: null, to: null };
    const end = new Date();
    const start = new Date(end);
    start.setDate(start.getDate() - Number(range.replace('d', '')));
    return { from: start.toISOString(), to: end.toISOString() };
  }, [range]);
  const summary = useProgressSummary(timezone, rangeDates.from, rangeDates.to);
  const activity = useActivityByPeriod(period, timezone, rangeDates.from, rangeDates.to);

  return (
    <AppScreen style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={summary.isRefetching || activity.isRefetching}
            onRefresh={() => { void summary.refetch(); void activity.refetch(); }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <View style={styles.header}>
          <AppText variant="title">Workout activity</AppText>
          <AppText variant="caption">Completed workouts and duration trends</AppText>
        </View>

        <View style={styles.filterRow}>
          {(['30d', '90d', 'all'] as const).map((item) => (
            <AppText
              key={item}
              accessibilityRole="radio"
              accessibilityState={{ checked: range === item }}
              onPress={() => setRange(item)}
              style={[
                styles.filter,
                {
                  color: range === item ? colors.onPrimary : colors.text,
                  backgroundColor: range === item ? colors.primary : colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              {item === 'all' ? 'All time' : item.toUpperCase()}
            </AppText>
          ))}
        </View>

        {summary.isPending ? (
          <ProgressLoadingState message="Loading workout summary..." />
        ) : summary.isError ? (
          <ProgressErrorState onRetry={() => void summary.refetch()} />
        ) : summary.data ? (
          <View style={styles.metrics}>
            <MetricCard label="Workouts" value={String(summary.data.totalCompletedWorkouts)} />
            <MetricCard label="Training days" value={String(summary.data.activeTrainingDays)} />
            <MetricCard label="Total duration" value={formatDuration(summary.data.totalDurationSeconds)} />
            <MetricCard label="Average duration" value={formatDuration(summary.data.averageDurationSeconds)} />
          </View>
        ) : null}

        <View style={styles.filterRow}>
          {(['week', 'month'] as const).map((item) => (
            <AppText
              key={item}
              accessibilityRole="radio"
              accessibilityState={{ checked: period === item }}
              onPress={() => setPeriod(item)}
              style={[
                styles.filter,
                {
                  color: period === item ? colors.onPrimary : colors.text,
                  backgroundColor: period === item ? colors.primary : colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              {item === 'week' ? 'Weekly' : 'Monthly'}
            </AppText>
          ))}
        </View>

        <View style={styles.section}>
          <ProgressSectionHeader title="Workout frequency" caption={`Completed workouts by ${period}`} />
          {activity.isPending ? (
            <ProgressLoadingState message="Loading frequency..." />
          ) : activity.isError ? (
            <ProgressErrorState message="Frequency could not be loaded." onRetry={() => void activity.refetch()} />
          ) : activity.data && activity.data.length > 0 ? (
            <BarChart data={activity.data} label={`Workout count by ${period}`} />
          ) : (
            <ProgressEmptyState title="No workout activity" message="No completed workouts match this date range." />
          )}
        </View>

        <View style={styles.section}>
          <ProgressSectionHeader title="Duration trend" caption="Total minutes by period" />
          {activity.isPending ? (
            <ProgressLoadingState message="Loading duration trend..." />
          ) : activity.isError ? (
            <ProgressErrorState message="Duration could not be loaded." onRetry={() => void activity.refetch()} />
          ) : activity.data && activity.data.length > 0 ? (
            <LineChart
              values={activity.data.map((item) => item.durationSeconds / 60)}
              labels={activity.data.map((item) => new Date(item.periodStart).toLocaleDateString())}
              label="Workout duration trend"
              formatter={(value) => `${formatNumber(value)} min`}
            />
          ) : (
            <ProgressEmptyState title="No duration trend" message="Completed workout durations will appear here." />
          )}
        </View>
      </ScrollView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: 20, gap: 16 },
  header: { gap: 4 },
  filterRow: { flexDirection: 'row', gap: 8 },
  filter: {
    flex: 1,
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
});
