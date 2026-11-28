import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';

import { useInfiniteCompletedWorkoutSessions, useWorkoutSession } from '@/features/workouts/workout-session-queries';
import type { WorkoutSessionDetail, WorkoutSessionHistoryItem } from '@/features/workouts/workout-session-types';
import { formatDuration, getWorkoutSummaryMetrics, readExerciseSnapshot } from '@/features/workouts/workout-session-ui-utils';
import { useAppTheme } from '@/shared/theme/theme-provider';
import { AppButton } from '@/shared/ui/app-button';
import { AppScreen } from '@/shared/ui/app-screen';
import { AppText } from '@/shared/ui/app-text';

const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: 20, gap: 16 },
  section: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { padding: 16, borderWidth: 1, borderRadius: 14, gap: 8 },
  stat: { flex: 1, minWidth: 120, padding: 12, borderWidth: 1, borderRadius: 12, gap: 4 },
  error: { color: '#B42318' },
});

export function WorkoutSessionHistoryScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [refreshing, setRefreshing] = useState(false);
  const history = useInfiniteCompletedWorkoutSessions();
  const items = useMemo(
    () => history.data?.pages.flatMap((page) => page.items) ?? [],
    [history.data?.pages],
  );

  const refresh = async () => {
    setRefreshing(true);
    try {
      await history.refetch();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <AppScreen style={styles.screen}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          <View style={styles.section}>
            <AppText variant="title">Workout history</AppText>
            <AppText variant="caption">Completed workouts are saved here with their original exercise and prescription details.</AppText>
          </View>
        }
        ListEmptyComponent={
          history.isPending ? (
            <LoadingState message="Loading completed workouts…" />
          ) : history.isError ? (
            <State
              title="History unavailable"
              message="Your completed workouts could not be loaded."
              action="Retry"
              onAction={() => void history.refetch()}
            />
          ) : (
            <State title="No completed workouts yet" message="Finish a workout and it will appear here." />
          )
        }
        renderItem={({ item }) => (
          <HistoryCard
            item={item}
            onPress={() => router.push(`/(app)/workouts/history/${item.id}` as Href)}
          />
        )}
        ListFooterComponent={
          history.isFetchingNextPage ? (
            <LoadingState message="Loading more workouts…" />
          ) : history.hasNextPage ? (
            <AppButton
              label={history.isFetchingNextPage ? 'Loading…' : 'Load more'}
              disabled={history.isFetchingNextPage}
              onPress={() => void history.fetchNextPage()}
            />
          ) : undefined
        }
        onEndReached={() => {
          if (history.hasNextPage && !history.isFetchingNextPage) void history.fetchNextPage();
        }}
        onEndReachedThreshold={0.4}
        testID="workout-history-list"
      />
    </AppScreen>
  );
}

function HistoryCard({ item, onPress }: { item: WorkoutSessionHistoryItem; onPress: () => void }) {
  const { colors } = useAppTheme();
  const date = new Date(item.completed_at ?? item.started_at).toLocaleDateString();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <AppText style={{ fontWeight: '700' }}>{item.workout_day_name_snapshot}</AppText>
      <AppText variant="caption">{item.workout_plan_name_snapshot} · {date}</AppText>
      <AppText variant="caption">
        {formatDuration(item.duration_seconds ?? 0)} · {item.exerciseCount} exercises · {item.completedSetCount} completed sets
      </AppText>
    </Pressable>
  );
}

export function WorkoutSessionSummaryScreen() {
  return <WorkoutSessionDetailScreen mode="summary" />;
}

export function WorkoutSessionHistoryDetailScreen() {
  return <WorkoutSessionDetailScreen mode="history" />;
}

function WorkoutSessionDetailScreen({ mode }: { mode: 'summary' | 'history' }) {
  const router = useRouter();
  const params = useLocalSearchParams<{ sessionId?: string | string[] }>();
  const sessionId = typeof params.sessionId === 'string' ? params.sessionId : null;
  const query = useWorkoutSession(sessionId);

  if (query.isPending) {
    return <AppScreen><LoadingState message="Loading workout details…" /></AppScreen>;
  }
  if (query.isError || !query.data) {
    return (
      <AppScreen>
        <State
          title="Workout details unavailable"
          message="The saved workout could not be loaded."
          action="Retry"
          onAction={() => void query.refetch()}
        />
      </AppScreen>
    );
  }
  if (query.data.status !== 'completed') {
    return (
      <AppScreen>
        <State
          title="Workout is not completed"
          message="Only completed workouts have a summary and appear in history."
          action="Back to workouts"
          onAction={() => router.replace('/(app)/workouts' as Href)}
        />
      </AppScreen>
    );
  }

  return (
    <AppScreen style={styles.screen}>
      <SessionSummary session={query.data} mode={mode} />
    </AppScreen>
  );
}

function SessionSummary({ session, mode }: { session: WorkoutSessionDetail; mode: 'summary' | 'history' }) {
  const router = useRouter();
  const { colors } = useAppTheme();
  const metrics = getWorkoutSummaryMetrics(session);
  const title = mode === 'summary' ? 'Workout complete' : session.workout_day_name_snapshot;
  const date = new Date(session.completed_at ?? session.started_at).toLocaleString();

  return (
    <FlatList
      data={session.session_exercises}
      keyExtractor={(exercise) => exercise.id}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View style={styles.section}>
          <AppText variant="title">{title}</AppText>
          <AppText>{session.workout_day_name_snapshot}</AppText>
          <AppText variant="caption">{session.workout_plan_name_snapshot} · {date}</AppText>
          <View style={styles.actions}>
            <Metric label="Duration" value={formatDuration(session.duration_seconds ?? 0)} />
            <Metric label="Exercises performed" value={String(metrics.exerciseCount)} />
            <Metric label="Completed sets" value={String(metrics.completedSetCount)} />
            <Metric label="Total repetitions" value={String(metrics.totalReps)} />
            <Metric
              label="Weighted volume"
              value={metrics.volumeKg === null ? 'Not calculated' : `${formatVolume(metrics.volumeKg)} kg`}
            />
          </View>
          {session.notes ? (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <AppText style={{ fontWeight: '700' }}>Workout notes</AppText>
              <AppText>{session.notes}</AppText>
            </View>
          ) : null}
          <AppText style={{ fontSize: 20, fontWeight: '700' }}>Exercises</AppText>
        </View>
      }
      renderItem={({ item }) => {
        const snapshot = readExerciseSnapshot(item.exercise_details_snapshot);
        return (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <AppText style={{ fontWeight: '700' }}>{item.position + 1}. {item.exercise_name_snapshot}</AppText>
            <AppText variant="caption">{formatExerciseStatus(item.status)}</AppText>
            {snapshot.description ? <AppText>{snapshot.description}</AppText> : null}
            <AppText variant="caption">{formatDetailPrescription(item)}</AppText>
            {item.prescription_notes ? <AppText>{item.prescription_notes}</AppText> : null}
            {item.set_logs.map((set) => (
              <View key={set.id} style={[styles.row, { alignItems: 'flex-start' }]}>
                <AppText style={{ width: 52, fontWeight: '700' }}>Set {set.set_number}</AppText>
                <AppText style={{ flex: 1 }}>
                  {set.actual_reps === null ? '—' : `${set.actual_reps} reps`}
                  {set.actual_weight_kg === null ? '' : ` · ${set.actual_weight_kg} kg`}
                  {set.rpe === null ? '' : ` · RPE ${set.rpe}`}
                  {set.is_completed ? ' · Completed' : ' · Not completed'}
                </AppText>
              </View>
            ))}
            {item.set_logs.some((set) => set.notes) ? (
              <View style={styles.section}>
                {item.set_logs.filter((set) => set.notes).map((set) => (
                  <AppText key={`${set.id}-note`} variant="caption">Set {set.set_number} note: {set.notes}</AppText>
                ))}
              </View>
            ) : null}
          </View>
        );
      }}
      ListEmptyComponent={<AppText>No exercise records were saved for this workout.</AppText>}
      ListFooterComponent={
        <View style={styles.actions}>
          <AppButton label="Workout history" onPress={() => router.replace('/(app)/workouts/history' as Href)} />
          <AppButton label="Back to programs" onPress={() => router.replace('/(app)/workouts' as Href)} />
        </View>
      }
    />
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText variant="caption">{label}</AppText>
      <AppText style={{ fontWeight: '700' }}>{value}</AppText>
    </View>
  );
}

function LoadingState({ message }: { message: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.content, { alignItems: 'flex-start' }]}>
      <ActivityIndicator accessibilityLabel={message} color={colors.primary} />
      <AppText>{message}</AppText>
    </View>
  );
}

function State({
  title,
  message,
  action,
  onAction,
}: {
  title: string;
  message: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={[styles.content, { alignItems: 'flex-start' }]}>
      <AppText variant="title">{title}</AppText>
      <AppText>{message}</AppText>
      {action && onAction ? <AppButton label={action} onPress={onAction} /> : null}
    </View>
  );
}

function formatDetailPrescription(exercise: WorkoutSessionDetail['session_exercises'][number]) {
  const reps = exercise.target_reps !== null
    ? `${exercise.target_reps} reps`
    : exercise.target_reps_min !== null && exercise.target_reps_max !== null
      ? `${exercise.target_reps_min}–${exercise.target_reps_max} reps`
      : 'reps not set';
  return `${exercise.prescribed_sets} planned sets · ${reps}${exercise.target_weight_kg === null ? '' : ` · ${exercise.target_weight_kg} kg`}`;
}

function formatExerciseStatus(status: string) {
  if (status === 'completed') return 'Completed';
  if (status === 'skipped') return 'Skipped';
  if (status === 'in_progress') return 'In progress';
  return 'Not started';
}

function formatVolume(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
