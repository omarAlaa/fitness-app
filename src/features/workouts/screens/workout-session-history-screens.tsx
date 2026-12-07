import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';

import {
  useClearCompletedWorkoutSet,
  useCorrectCompletedWorkoutSet,
  useInfiniteCompletedWorkoutSessions,
  useWorkoutSession,
} from '@/features/workouts/workout-session-queries';
import type { SetLog, WorkoutSessionDetail, WorkoutSessionHistoryItem } from '@/features/workouts/workout-session-types';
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
  pairedActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pairedActionButton: { flexBasis: 140, flexGrow: 1, minWidth: 0, height: 56, minHeight: 56, paddingHorizontal: 8 },
  card: { padding: 16, borderWidth: 1, borderRadius: 14, gap: 8 },
  modal: { flex: 1, justifyContent: 'center', padding: 20 },
  modalScroll: { flex: 1 },
  modalScrollContent: { flexGrow: 1, justifyContent: 'center' },
  modalCard: { padding: 20, borderRadius: 18, gap: 12 },
  field: { gap: 5 },
  input: { minHeight: 46, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 16 },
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
  const [editingSet, setEditingSet] = useState<{ set: SetLog; performanceType: WorkoutSessionDetail['session_exercises'][number]['performance_type'] } | null>(null);
  const correctSet = useCorrectCompletedWorkoutSet();
  const clearSet = useClearCompletedWorkoutSet();
  const metrics = getWorkoutSummaryMetrics(session);
  const title = mode === 'summary' ? 'Workout complete' : session.workout_day_name_snapshot;
  const date = new Date(session.completed_at ?? session.started_at).toLocaleString();

  return (
    <View style={{ flex:  1 }}>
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
              <View key={set.id} style={styles.section}>
                <View style={[styles.row, { alignItems: 'flex-start' }]}>
                  <AppText style={{ width: 52, fontWeight: '700' }}>Set {set.set_number}</AppText>
                  <AppText style={{ flex: 1 }}>
                    {set.actual_reps === null ? '' : `${set.actual_reps} reps`}
                    {set.actual_weight_kg === null ? '' : ` · ${set.actual_weight_kg} kg`}
                    {set.actual_duration_seconds === null ? '' : ` · ${formatDuration(set.actual_duration_seconds)}`}
                    {set.actual_distance_meters === null ? '' : ` · ${formatVolume(set.actual_distance_meters)} m`}
                    {set.rpe === null ? '' : ` · RPE ${set.rpe}`}
                    {set.is_completed ? ' · Completed' : ' · Not completed'}
                  </AppText>
                </View>
                {mode === 'history' ? (
                  <View style={styles.pairedActions}>
                    <AppButton style={styles.pairedActionButton} label="Correct set" labelNumberOfLines={1} onPress={() => setEditingSet({ set, performanceType: item.performance_type })} />
                    {hasSetData(set) ? (
                      <AppButton
                        style={styles.pairedActionButton}
                        label="Clear set data"
                        labelNumberOfLines={1}
                        disabled={clearSet.isPending}
                        onPress={() => Alert.alert(
                          'Clear set data?',
                          'This removes the recorded performance from this set and recalculates progress records.',
                          [
                            { text: 'Cancel', style: 'cancel' },
                            {
                              text: 'Clear',
                              style: 'destructive',
                              onPress: () => void clearSet.mutateAsync(set.id)
                                .catch((error: unknown) => Alert.alert('Could not clear set data', error instanceof Error ? error.message : 'The request failed. Try again.')),
                            },
                          ],
                        )}
                      />
                    ) : null}
                  </View>
                ) : null}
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
        <View style={styles.pairedActions}>
          <AppButton style={styles.pairedActionButton} label="Workout history" labelNumberOfLines={1} onPress={() => router.replace('/(app)/workouts/history' as Href)} />
          <AppButton style={styles.pairedActionButton} label="Back to programs" labelNumberOfLines={1} onPress={() => router.replace('/(app)/workouts' as Href)} />
        </View>
      }
    />
    {editingSet ? (
      <CompletedSetEditor
        key={editingSet.set.id}
        set={editingSet.set}
        performanceType={editingSet.performanceType}
        isSaving={correctSet.isPending}
        onClose={() => setEditingSet(null)}
        onSave={async (input) => {
          await correctSet.mutateAsync(input);
          setEditingSet(null);
        }}
      />
    ) : null}
    </View>
  );
}

function hasSetData(set: SetLog): boolean {
  return set.is_completed
    || set.actual_reps !== null
    || set.actual_weight_kg !== null
    || set.actual_duration_seconds !== null
    || set.actual_distance_meters !== null
    || set.rpe !== null
    || set.notes !== null;
}

function CompletedSetEditor({
  set,
  performanceType,
  isSaving,
  onClose,
  onSave,
}: {
  set: SetLog;
  performanceType: WorkoutSessionDetail['session_exercises'][number]['performance_type'];
  isSaving: boolean;
  onClose: () => void;
  onSave: (input: {
    setLogId: string;
    actualReps: number | null;
    actualWeightKg: number | null;
    actualDurationSeconds: number | null;
    actualDistanceMeters: number | null;
    rpe: number | null;
    notes: string | null;
    isCompleted: boolean;
  }) => Promise<void>;
}) {
  const { colors } = useAppTheme();
  const [reps, setReps] = useState(set.actual_reps === null ? '' : String(set.actual_reps));
  const [weight, setWeight] = useState(set.actual_weight_kg === null ? '' : String(set.actual_weight_kg));
  const [duration, setDuration] = useState(set.actual_duration_seconds === null ? '' : String(set.actual_duration_seconds));
  const [distance, setDistance] = useState(set.actual_distance_meters === null ? '' : String(set.actual_distance_meters));
  const [rpe, setRpe] = useState(set.rpe === null ? '' : String(set.rpe));
  const [notes, setNotes] = useState(set.notes ?? '');
  const [isCompleted, setIsCompleted] = useState(set.is_completed);
  const [error, setError] = useState('');
  const usesReps = performanceType === 'weight_reps' || performanceType === 'bodyweight_reps';
  const usesWeight = performanceType === 'weight_reps';
  const usesDuration = performanceType === 'timed' || performanceType === 'distance_timed';
  const usesDistance = performanceType === 'distance' || performanceType === 'distance_timed';

  const save = async () => {
    const parsedReps = parseHistoryNumber(reps, true);
    const parsedWeight = parseHistoryNumber(weight, false);
    const parsedDuration = parseHistoryNumber(duration, true);
    const parsedDistance = parseHistoryNumber(distance, false);
    const parsedRpe = parseHistoryNumber(rpe, false);
    if (
      parsedReps.error
      || parsedWeight.error
      || parsedDuration.error
      || parsedDistance.error
      || parsedRpe.error
      || (parsedRpe.value !== null && (parsedRpe.value < 1 || parsedRpe.value > 10))
    ) {
      setError('Enter valid non-negative set values and an RPE from 1 to 10.');
      return;
    }
    if (isCompleted && usesReps && parsedReps.value === null) {
      setError('Enter repetitions before completing this set.');
      return;
    }
    if (isCompleted && usesDuration && parsedDuration.value === null) {
      setError('Enter duration before completing this set.');
      return;
    }
    if (isCompleted && usesDistance && parsedDistance.value === null) {
      setError('Enter distance before completing this set.');
      return;
    }
    try {
      setError('');
      await onSave({
        setLogId: set.id,
        actualReps: usesReps ? parsedReps.value : null,
        actualWeightKg: usesWeight ? parsedWeight.value : null,
        actualDurationSeconds: usesDuration ? parsedDuration.value : null,
        actualDistanceMeters: usesDistance ? parsedDistance.value : null,
        rpe: parsedRpe.value,
        notes: notes.trim() || null,
        isCompleted,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this set correction.');
    }
  };

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.modal} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          style={styles.modalScroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.modalScrollContent}
        >
          <View style={[styles.modalCard, { backgroundColor: colors.dialogSurface }]}>
            <AppText variant="title">Correct set {set.set_number}</AppText>
            {usesReps ? <HistoryField label="Repetitions" value={reps} onChangeText={setReps} keyboardType="number-pad" /> : null}
            {usesWeight ? <HistoryField label="Weight (kg)" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" /> : null}
            {usesDuration ? <HistoryField label="Duration (seconds)" value={duration} onChangeText={setDuration} keyboardType="number-pad" /> : null}
            {usesDistance ? <HistoryField label="Distance (meters)" value={distance} onChangeText={setDistance} keyboardType="decimal-pad" /> : null}
            <HistoryField label="RPE (optional)" value={rpe} onChangeText={setRpe} keyboardType="decimal-pad" />
            <HistoryField label="Set notes (optional)" value={notes} onChangeText={setNotes} />
            <AppButton
              label={isCompleted ? 'Mark as incomplete' : 'Mark as completed'}
              disabled={isSaving}
              onPress={() => setIsCompleted((current) => !current)}
            />
            {error ? <AppText accessibilityRole="alert" style={styles.error}>{error}</AppText> : null}
            <View style={styles.pairedActions}>
              <AppButton style={styles.pairedActionButton} label="Save correction" labelNumberOfLines={1} disabled={isSaving} onPress={() => void save()} />
              <AppButton style={styles.pairedActionButton} label="Cancel" labelNumberOfLines={1} disabled={isSaving} onPress={onClose} />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function HistoryField({
  label,
  value,
  onChangeText,
  keyboardType = 'default',
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  keyboardType?: 'default' | 'number-pad' | 'decimal-pad';
}) {
  const { colors, radius } = useAppTheme();
  return (
    <View style={styles.field}>
      <AppText>{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.sm }]}
      />
    </View>
  );
}

function parseHistoryNumber(input: string, integer: boolean): { value: number | null; error: boolean } {
  const value = input.trim();
  if (!value) return { value: null, error: false };
  const number = Number(value);
  return {
    value: Number.isFinite(number) ? number : null,
    error: !Number.isFinite(number) || number < 0 || (integer && !Number.isInteger(number)),
  };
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
