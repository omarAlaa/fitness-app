import { createContext, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useLocalSearchParams, usePreventRemove, useRouter, type Href } from 'expo-router';
import { useNetworkState } from 'expo-network';

import { useAuth } from '@/features/auth/auth-provider';
import { ExerciseList } from '@/features/exercises/components/exercise-list';
import { ExerciseMedia } from '@/features/exercises/components/exercise-media';
import { ExerciseSearchBar } from '@/features/exercises/components/exercise-search-bar';
import { useInfiniteExercises, useExercise } from '@/features/exercises/exercise-queries';
import { useWorkoutDraft } from '@/features/workouts/use-workout-draft';
import { clearWorkoutDraftsForSession } from '@/features/workouts/workout-draft-lifecycle';
import {
  useCancelWorkoutSession,
  useFinishWorkoutSessionWithNotes,
  useLogWorkoutSet,
  usePauseRestTimer,
  usePauseWorkoutSession,
  useReplaceSessionExercise,
  useResumeRestTimer,
  useResumeWorkoutSession,
  useSkipSessionExercise,
  useStartRestTimer,
  useStopRestTimer,
  useWorkoutSession,
} from '@/features/workouts/workout-session-queries';
import type { LogWorkoutSetInput, SessionExerciseDetail, WorkoutSessionDetail } from '@/features/workouts/workout-session-types';
import { getInitialRepTarget, getRestRemainingSeconds, getWorkoutElapsedSeconds, readExerciseSnapshot, formatDuration } from '@/features/workouts/workout-session-ui-utils';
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
  stackedActions: { gap: 8 },
  stackedActionButton: { width: '100%', height: 48 },
  navigationActions: { width: 128, gap: 8 },
  equalActions: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  equalActionButton: { flex: 1, minWidth: 0, minHeight: 48 },
  timerControls: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  card: { padding: 16, borderWidth: 1, borderRadius: 14, gap: 10 },
  field: { flex: 1, minWidth: 84, gap: 5 },
  input: { minHeight: 46, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 16 },
  error: { color: '#B42318' },
  timer: { fontSize: 32, lineHeight: 40, fontWeight: '700', fontVariant: ['tabular-nums'], textAlign: 'center', flexShrink: 1 },
  modal: { flex: 1, justifyContent: 'center', padding: 20 },
  modalCard: { maxHeight: '90%', padding: 20, borderRadius: 18, gap: 12 },
  modalField: { flex: 0, minWidth: 0 },
  modalActions: { gap: 8 },
  modalActionButton: { width: '100%', height: 48 },
});

const WorkoutClockContext = createContext<number | null>(null);

function WorkoutClockProvider({ children }: PropsWithChildren) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(Date.now());
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);

  return <WorkoutClockContext.Provider value={now}>{children}</WorkoutClockContext.Provider>;
}

function useWorkoutClock(): number {
  const now = useContext(WorkoutClockContext);
  if (now === null) throw new Error('Workout clock is not available.');
  return now;
}

function ElapsedWorkoutClock({ session }: { session: WorkoutSessionDetail }) {
  const now = useWorkoutClock();
  const elapsed = getWorkoutElapsedSeconds(session, now);
  return (
    <View accessibilityLabel={`Elapsed workout time ${formatDuration(elapsed)}`} style={{ alignItems: 'flex-end' }}>
      <AppText variant="caption">Elapsed</AppText>
      <AppText style={{ fontVariant: ['tabular-nums'], fontWeight: '700' }}>{formatDuration(elapsed)}</AppText>
    </View>
  );
}

type WorkoutSetDraft = {
  reps: string;
  weight: string;
  duration: string;
  distance: string;
  rpe: string;
  notes: string;
  dirty: boolean;
};

function getInitialRestDuration(session?: WorkoutSessionDetail): string {
  if (!session) return '60';
  return String(
    session.rest_duration_seconds
      ?? session.rest_paused_remaining_seconds
      ?? session.session_exercises.find((exercise) => exercise.rest_seconds !== null)?.rest_seconds
      ?? 60,
  );
}

export function ActiveWorkoutScreen() {
  const { user } = useAuth();
  const networkState = useNetworkState();
  const isOffline = networkState.isConnected === false || networkState.isInternetReachable === false;
  const isConnectionUnknown = networkState.isConnected == null && networkState.isInternetReachable == null;
  const params = useLocalSearchParams<{ sessionId?: string | string[] }>();
  const sessionId = typeof params.sessionId === 'string' ? params.sessionId : null;
  const query = useWorkoutSession(sessionId);
  const router = useRouter();
  const { colors } = useAppTheme();
  const finishNotesDraft = useWorkoutDraft(
    `${user?.id ?? 'pending'}:workout-session:${sessionId ?? 'missing'}:finish-notes`,
    query.data?.notes ?? '',
    Boolean(query.data),
  );
  const pauseWorkoutMutation = usePauseWorkoutSession();
  const resumeWorkoutMutation = useResumeWorkoutSession();
  const finishMutation = useFinishWorkoutSessionWithNotes();
  const cancelMutation = useCancelWorkoutSession();
  const allowLeaveRef = useRef(false);
  const replaceHandlerRef = useRef<((exerciseId: string) => Promise<void>) | null>(null);
  const [actionError, setActionError] = useState('');
  const [finishModalOpen, setFinishModalOpen] = useState(false);
  const [finishError, setFinishError] = useState('');
  const [replaceExercise, setReplaceExercise] = useState<SessionExerciseDetail | null>(null);

  const session = query.data;
  const isActive = session?.status === 'in_progress';
  const paused = Boolean(session?.paused_at);

  usePreventRemove(Boolean(isActive), ({ repeat }) => {
    if (allowLeaveRef.current) {
      repeat();
      return;
    }
    Alert.alert(
      'Leave active workout?',
      'Workout progress and drafts saved on this device will remain available when you return.',
      [
        { text: 'Keep working out', style: 'cancel' },
        {
          text: 'Leave workout',
          onPress: () => {
            allowLeaveRef.current = true;
            repeat();
          },
        },
      ],
    );
  });

  useEffect(() => {
    if (session?.status === 'completed') {
      allowLeaveRef.current = true;
      router.replace(`/(app)/workouts/summary/${session.id}` as Href);
    } else if (session?.status === 'cancelled') {
      allowLeaveRef.current = true;
      router.replace('/(app)/workouts' as Href);
    }
  }, [router, session?.id, session?.status]);

  if (query.isPending) {
    return <AppScreen><State title="Restoring workout" message="Loading your saved workout progress." loading /></AppScreen>;
  }
  if (query.isError || !session) {
    return (
      <AppScreen>
        <State
          title="Workout unavailable"
          message={query.error instanceof Error ? query.error.message : 'Could not load this workout.'}
          action="Retry"
          onAction={() => void query.refetch()}
        />
      </AppScreen>
    );
  }
  if (session.status !== 'in_progress') {
    return <AppScreen><State title="Opening workout…" message="Loading the saved session." loading /></AppScreen>;
  }

  const pauseWorkout = async () => {
    setActionError('');
    try {
      await pauseWorkoutMutation.mutateAsync(session.id);
    } catch (error) {
      setActionError(errorMessage(error, 'Could not pause the workout. Your progress is still saved.'));
    }
  };
  const resumeWorkout = async () => {
    setActionError('');
    try {
      await resumeWorkoutMutation.mutateAsync(session.id);
    } catch (error) {
      setActionError(errorMessage(error, 'Could not resume the workout. Try again.'));
    }
  };
  const finishWorkout = async () => {
    setFinishError('');
    try {
      if (!finishNotesDraft.ready) throw new Error('Workout notes are still being restored. Try again shortly.');
      await finishNotesDraft.flush();
      await finishMutation.mutateAsync({ sessionId: session.id, notes: finishNotesDraft.getValue() });
      let cleanupFailed = false;
      try {
        await clearWorkoutDraftsForSession(session.user_id, session.id);
      } catch (error) {
        cleanupFailed = true;
        console.error('Workout finished, but local workout drafts could not be cleared.', error);
      }
      setFinishModalOpen(false);
      allowLeaveRef.current = true;
      router.replace(`/(app)/workouts/summary/${session.id}` as Href);
      if (cleanupFailed) {
        Alert.alert('Workout saved', 'Some local drafts could not be removed from this device.');
      }
    } catch (error) {
      setFinishError(errorMessage(error, 'Could not finish the workout. Your saved progress and notes are still here.'));
    }
  };
  const cancelWorkout = () => {
    Alert.alert(
      'Cancel this workout?',
      'This workout will be saved as cancelled and will not appear in completed history.',
      [
        { text: 'Keep workout', style: 'cancel' },
        {
          text: 'Cancel workout',
          style: 'destructive',
          onPress: () => {
            void cancelMutation.mutateAsync(session.id).then(() => {
              return clearWorkoutDraftsForSession(session.user_id, session.id).catch((error: unknown) => {
                console.error('Workout cancelled, but local workout drafts could not be cleared.', error);
                Alert.alert('Workout cancelled', 'Some local drafts could not be removed from this device.');
              });
            }).then(() => {
              allowLeaveRef.current = true;
              router.replace('/(app)/workouts' as Href);
            }).catch((error: unknown) => {
              setActionError(errorMessage(error, 'Could not cancel the workout. Your progress is still saved.'));
            });
          },
        },
      ],
    );
  };

  return (
    <WorkoutClockProvider>
    <AppScreen style={styles.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <AppText variant="title">{session.workout_day_name_snapshot}</AppText>
              <AppText variant="caption">{session.workout_plan_name_snapshot}</AppText>
            </View>
            <ElapsedWorkoutClock session={session} />
          </View>

          <AppText accessibilityLiveRegion="polite" variant="caption">
            {isOffline
              ? 'Offline. Set drafts are saved on this device; syncing is unavailable until you reconnect.'
              : isConnectionUnknown
                ? 'Connection status is unknown. Set saves will report whether they sync successfully.'
                : 'Connected. Set changes sync to your account when saved.'}
          </AppText>

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <AppText style={{ fontWeight: '700' }}>{paused ? 'Workout paused' : 'Workout in progress'}</AppText>
            <View style={styles.stackedActions}>
              {paused ? (
                <AppButton style={styles.stackedActionButton} label={resumeWorkoutMutation.isPending ? 'Resuming…' : 'Resume workout'} disabled={resumeWorkoutMutation.isPending} onPress={() => void resumeWorkout()} />
              ) : (
                <AppButton style={styles.stackedActionButton} label={pauseWorkoutMutation.isPending ? 'Pausing…' : 'Pause workout'} disabled={pauseWorkoutMutation.isPending} onPress={() => void pauseWorkout()} />
              )}
              <AppButton
                style={styles.stackedActionButton}
                label="Finish workout"
                disabled={finishMutation.isPending || cancelMutation.isPending || !finishNotesDraft.ready}
                onPress={() => { setFinishError(''); setFinishModalOpen(true); }}
              />
              <AppButton style={styles.stackedActionButton} label="Cancel workout" disabled={cancelMutation.isPending || finishMutation.isPending} onPress={cancelWorkout} />
            </View>
          </View>

          {session.session_exercises.length ? (
            <ActiveExercise
              session={session}
              isOffline={isOffline}
              onError={setActionError}
              onReplace={(exercise, replace) => {
                replaceHandlerRef.current = replace;
                setReplaceExercise(exercise);
              }}
            />
          ) : (
            <State title="No exercises in this session" message="The workout can still be finished or cancelled." />
          )}

          {actionError ? <AppText accessibilityRole="alert" style={styles.error}>{actionError}</AppText> : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <FinishWorkoutModal
        visible={finishModalOpen}
        notes={finishNotesDraft.value}
        error={finishError || finishNotesDraft.storageError}
        busy={finishMutation.isPending || !finishNotesDraft.ready}
        onNotesChange={finishNotesDraft.setValue}
        onCancel={() => setFinishModalOpen(false)}
        onFinish={() => void finishWorkout()}
      />
      {replaceExercise ? (
        <ReplaceExerciseModal
          visible
          sessionExercise={replaceExercise}
          onClose={() => {
            replaceHandlerRef.current = null;
            setReplaceExercise(null);
          }}
          onError={setActionError}
          onReplaced={() => {
            replaceHandlerRef.current = null;
            setReplaceExercise(null);
          }}
          onSelect={async (exerciseId) => {
            if (!replaceHandlerRef.current) throw new Error('The active exercise is no longer available.');
            await replaceHandlerRef.current(exerciseId);
          }}
        />
      ) : null}
    </AppScreen>
    </WorkoutClockProvider>
  );
}

function ActiveExercise({
  session,
  isOffline,
  onError,
  onReplace,
}: {
  session: WorkoutSessionDetail;
  isOffline: boolean;
  onError: (message: string) => void;
  onReplace: (exercise: SessionExerciseDetail, replace: (exerciseId: string) => Promise<void>) => void;
}) {
  const firstExerciseId = session.session_exercises.find((exercise) => exercise.status !== 'skipped')?.id
    ?? session.session_exercises[0]?.id
    ?? '';
  const exerciseSelection = useWorkoutDraft(
    `${session.user_id}:workout-session:${session.id}:current-exercise`,
    firstExerciseId,
  );
  const [timerError, setTimerError] = useState('');
  const visibleExercises = useMemo(
    () => session.session_exercises.filter((exercise) => exercise.status !== 'skipped'),
    [session.session_exercises],
  );
  const selectedExerciseId = exerciseSelection.ready
    && visibleExercises.some((exercise) => exercise.id === exerciseSelection.value)
    ? exerciseSelection.value
    : visibleExercises[0]?.id ?? '';
  const selectedIndex = visibleExercises.findIndex((exercise) => exercise.id === selectedExerciseId);
  const currentIndex = selectedIndex < 0 ? 0 : selectedIndex;
  const currentExercise = visibleExercises[currentIndex] ?? visibleExercises[0] ?? null;
  const detail = currentExercise ? readExerciseSnapshot(currentExercise.exercise_details_snapshot) : null;
  const mediaQuery = useExercise(currentExercise?.exercise_id ?? null);
  const workoutPaused = session.paused_at !== null;

  const logSet = useLogWorkoutSet();
  const skipExercise = useSkipSessionExercise();
  const replaceExercise = useReplaceSessionExercise();
  const startTimer = useStartRestTimer();

  const updateSet = async (input: LogWorkoutSetInput) => {
    try {
      await logSet.mutateAsync(input);
      if (!input.isCompleted) return;
      const currentSet = currentExercise?.set_logs.find((set) => set.set_number === input.setNumber);
      if (currentSet?.is_completed) return;
      const restSeconds = currentExercise?.rest_seconds;
      if (restSeconds === null || restSeconds === undefined || restSeconds <= 0 || workoutPaused) return;
      try {
        await startTimer.mutateAsync({ sessionId: session.id, durationSeconds: restSeconds });
      } catch (error) {
        setTimerError(errorMessage(error, 'The set was saved, but the rest timer did not start. You can start it below.'));
      }
    } catch (error) {
      throw new Error(errorMessage(error, 'Could not save this set. Your entered values are still here.'));
    }
  };

  const skipCurrentExercise = async () => {
    if (!currentExercise) return;
    onError('');
    try {
      const next = visibleExercises[currentIndex + 1] ?? visibleExercises[currentIndex - 1];
      await skipExercise.mutateAsync(currentExercise.id);
      exerciseSelection.setValue(next?.id ?? '');
    } catch (error) {
      onError(errorMessage(error, 'Could not skip this exercise. Try again.'));
    }
  };

  const replaceCurrentExercise = async (exerciseId: string) => {
    if (!currentExercise) return;
    onError('');
    try {
      await replaceExercise.mutateAsync({
        sessionExerciseId: currentExercise.id,
        replacementExerciseId: exerciseId,
      });
    } catch (error) {
      onError(errorMessage(error, 'Could not replace this exercise. Your session is unchanged.'));
      throw error;
    }
  };

  if (!currentExercise) {
    return <State title="All exercises skipped" message="You can finish the workout or return to its saved exercises." />;
  }

  return (
    <View style={styles.section}>
      <View style={styles.row}>
        <AppText variant="title" style={{ flex: 1 }}>Exercise {currentIndex + 1} of {visibleExercises.length}</AppText>
        <View style={styles.navigationActions}>
          <AppButton style={styles.stackedActionButton} label="Previous" disabled={!exerciseSelection.ready || currentIndex <= 0} onPress={() => exerciseSelection.setValue(visibleExercises[currentIndex - 1]!.id)} />
          <AppButton style={styles.stackedActionButton} label="Next" disabled={!exerciseSelection.ready || currentIndex >= visibleExercises.length - 1} onPress={() => exerciseSelection.setValue(visibleExercises[currentIndex + 1]!.id)} />
        </View>
      </View>
      {exerciseSelection.storageError ? (
        <AppText accessibilityRole="alert" style={styles.error}>{exerciseSelection.storageError}</AppText>
      ) : null}

      {mediaQuery.data ? <ExerciseMedia media={mediaQuery.data.media} /> : null}
      {mediaQuery.isError ? (
        <View style={styles.section}>
          <AppText variant="caption">Exercise media could not be loaded. The saved instructions are shown below.</AppText>
          <AppButton label="Retry exercise details" onPress={() => void mediaQuery.refetch()} />
        </View>
      ) : null}
      <View style={styles.section}>
        <AppText variant="title">{currentExercise.exercise_name_snapshot}</AppText>
        {detail?.description ? <AppText>{detail.description}</AppText> : null}
        <AppText variant="caption">{formatSessionPrescription(currentExercise)}</AppText>
        {currentExercise.prescription_notes ? <AppText>{currentExercise.prescription_notes}</AppText> : null}
        {detail?.instructions.length ? (
          <View style={styles.section}>
            <AppText style={{ fontWeight: '700' }}>Instructions</AppText>
            {detail.instructions.map((instruction) => (
              <AppText key={`${currentExercise.id}-${instruction.step_number}`}>
                {instruction.step_number}. {instruction.instruction}
              </AppText>
            ))}
          </View>
        ) : null}
      </View>

      <RestTimer
        session={session}
        workoutPaused={workoutPaused}
        timerError={timerError}
        onError={setTimerError}
      />

      <View style={styles.section}>
        <AppText style={{ fontSize: 20, fontWeight: '700' }}>Sets</AppText>
        {currentExercise.set_logs.map((set) => (
          <WorkoutSetCard
            key={set.id}
            draftKey={`${session.user_id}:workout-session:${session.id}:exercise:${currentExercise.id}:set:${set.set_number}`}
            set={set}
            exercise={currentExercise}
            disabled={workoutPaused || logSet.isPending}
            isOffline={isOffline}
            onSave={updateSet}
          />
        ))}
        {workoutPaused ? <AppText variant="caption">Resume the workout to log or edit sets.</AppText> : null}
      </View>

      <View style={styles.equalActions}>
        <AppButton style={styles.equalActionButton} label="Skip exercise" disabled={workoutPaused || skipExercise.isPending} onPress={() => void skipCurrentExercise()} />
        <AppButton style={styles.equalActionButton} label="Replace exercise" disabled={workoutPaused || replaceExercise.isPending} onPress={() => onReplace(currentExercise, replaceCurrentExercise)} />
      </View>
    </View>
  );
}

function RestTimer({
  session,
  workoutPaused,
  timerError,
  onError,
}: {
  session: WorkoutSessionDetail;
  workoutPaused: boolean;
  timerError: string;
  onError: (message: string) => void;
}) {
  const { colors } = useAppTheme();
  const now = useWorkoutClock();
  const restRemaining = getRestRemainingSeconds(session, now);
  const restDuration = useWorkoutDraft(
    `${session.user_id}:workout-session:${session.id}:rest-duration`,
    getInitialRestDuration(session),
  );
  const startTimer = useStartRestTimer();
  const stopTimer = useStopRestTimer();
  const pauseTimer = usePauseRestTimer();
  const resumeTimer = useResumeRestTimer();
  const timerBusy = startTimer.isPending || stopTimer.isPending || pauseTimer.isPending || resumeTimer.isPending;
  const isTimerPaused = session.rest_paused_remaining_seconds !== null;
  const hasRunningTimer = session.rest_started_at !== null && session.rest_duration_seconds !== null;
  const timerExpired = restRemaining === 0;

  const runTimerAction = async (action: 'start' | 'pause' | 'resume' | 'stop') => {
    onError('');
    try {
      if (action === 'start') {
        const durationSeconds = Number(restDuration.getValue());
        if (!Number.isInteger(durationSeconds) || durationSeconds < 1 || durationSeconds > 3600) {
          throw new Error('Enter a rest duration from 1 to 3600 seconds.');
        }
        await restDuration.flush();
        await startTimer.mutateAsync({ sessionId: session.id, durationSeconds });
      } else if (action === 'pause') {
        await pauseTimer.mutateAsync(session.id);
      } else if (action === 'resume') {
        await resumeTimer.mutateAsync(session.id);
      } else {
        await stopTimer.mutateAsync(session.id);
      }
    } catch (error) {
      onError(errorMessage(error, 'Could not update the rest timer. Try again.'));
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText style={{ fontWeight: '700' }}>Rest timer</AppText>
      <AppText accessibilityLabel={`Rest timer ${restRemaining === null ? 'not running' : formatDuration(restRemaining)}`} style={styles.timer}>
        {restRemaining === null ? '--:--' : formatDuration(restRemaining)}
      </AppText>
      {timerExpired ? <AppText accessibilityLiveRegion="polite" variant="caption">Rest complete</AppText> : null}
      {workoutPaused ? (
        <AppText variant="caption">The timer is paused with the workout and will resume with it.</AppText>
      ) : (
        <>
          <View style={styles.timerControls}>
            <Field
              label="Rest duration (seconds)"
              value={restDuration.value}
              onChangeText={restDuration.setValue}
              keyboardType="number-pad"
              disabled={!restDuration.ready}
            />
            {hasRunningTimer && !timerExpired ? (
              <AppButton label="Pause timer" disabled={timerBusy} onPress={() => void runTimerAction('pause')} />
            ) : isTimerPaused ? (
              <AppButton label="Resume timer" disabled={timerBusy} onPress={() => void runTimerAction('resume')} />
            ) : (
              <AppButton
                label={timerExpired ? 'Restart timer' : 'Start timer'}
                disabled={timerBusy || !restDuration.ready}
                onPress={() => void runTimerAction('start')}
              />
            )}
          </View>
          {restRemaining !== null ? (
            <AppButton label="Skip rest" disabled={timerBusy} onPress={() => void runTimerAction('stop')} />
          ) : null}
        </>
      )}
      {timerError ? <AppText accessibilityRole="alert" style={styles.error}>{timerError}</AppText> : null}
    </View>
  );
}

function WorkoutSetCard({
  draftKey,
  set,
  exercise,
  disabled,
  isOffline,
  onSave,
}: {
  draftKey: string;
  set: SessionExerciseDetail['set_logs'][number];
  exercise: SessionExerciseDetail;
  disabled: boolean;
  isOffline: boolean;
  onSave: (input: LogWorkoutSetInput) => Promise<void>;
}) {
  const { colors } = useAppTheme();
  const initialDraft: WorkoutSetDraft = {
    reps: set.actual_reps === null ? String(getInitialRepTarget(exercise) ?? '') : String(set.actual_reps),
    weight: set.actual_weight_kg === null
      ? exercise.target_weight_kg === null ? '' : String(exercise.target_weight_kg)
      : String(set.actual_weight_kg),
    duration: set.actual_duration_seconds === null ? '' : String(set.actual_duration_seconds),
    distance: set.actual_distance_meters === null ? '' : String(set.actual_distance_meters),
    rpe: set.rpe === null ? '' : String(set.rpe),
    notes: set.notes ?? '',
    dirty: false,
  };
  const draft = useWorkoutDraft(draftKey, initialDraft);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [failedInput, setFailedInput] = useState<LogWorkoutSetInput | null>(null);
  const [localCleanupError, setLocalCleanupError] = useState('');

  const save = async (isCompleted: boolean, retryInput?: LogWorkoutSetInput) => {
    if (savingRef.current || saving || disabled || !draft.ready) return;
    setError('');
    setLocalCleanupError('');
    let input = retryInput;
    if (!input) {
      const current = draft.getValue();
      const usesReps = exercise.performance_type === 'weight_reps' || exercise.performance_type === 'bodyweight_reps';
      const usesDuration = exercise.performance_type === 'timed' || exercise.performance_type === 'distance_timed';
      const usesDistance = exercise.performance_type === 'distance' || exercise.performance_type === 'distance_timed';
      const actualReps = usesReps
        ? parseOptionalNumber(current.reps, 'Repetitions', true, isCompleted)
        : { value: null, error: null };
      const actualWeightKg = exercise.performance_type === 'weight_reps'
        ? parseOptionalNumber(current.weight, 'Weight', false)
        : { value: null, error: null };
      const actualDurationSeconds = usesDuration
        ? parseOptionalNumber(current.duration, 'Duration', true, isCompleted)
        : { value: null, error: null };
      const actualDistanceMeters = usesDistance
        ? parseOptionalNumber(current.distance, 'Distance', false, isCompleted)
        : { value: null, error: null };
      const actualRpe = parseOptionalNumber(current.rpe, 'RPE', false);
      if (actualReps.error || actualWeightKg.error || actualDurationSeconds.error || actualDistanceMeters.error || actualRpe.error) {
        setError(actualReps.error ?? actualWeightKg.error ?? actualDurationSeconds.error ?? actualDistanceMeters.error ?? actualRpe.error ?? 'Check the set details.');
        return;
      }
      input = {
        sessionExerciseId: exercise.id,
        setNumber: set.set_number,
        performanceType: exercise.performance_type,
        actualReps: actualReps.value,
        actualWeightKg: actualWeightKg.value,
        actualDurationSeconds: actualDurationSeconds.value,
        actualDistanceMeters: actualDistanceMeters.value,
        rpe: actualRpe.value,
        notes: current.notes.trim() || null,
        isCompleted,
      };
    }
    savingRef.current = true;
    setSaving(true);
    try {
      draft.setValue((current) => ({ ...current, dirty: true }));
      try {
        await draft.flush();
      } catch {
        // The device backup error is shown below; still attempt the online save.
      }
      await onSave(input);
      draft.setValue((current) => ({ ...current, dirty: false }));
      setFailedInput(null);
      try {
        await draft.flush();
        await draft.clear();
      } catch {
        setLocalCleanupError('Set synced to your account, but its device draft could not be cleared.');
      }
    } catch (cause) {
      setFailedInput(input);
      setError(errorMessage(cause, 'Could not sync this set. Your entered values are still here.'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const updateDraft = (field: keyof Omit<WorkoutSetDraft, 'dirty'>, value: string) => {
    setFailedInput(null);
    setError('');
    draft.setValue((current) => ({ ...current, [field]: value, dirty: true }));
  };
  const syncStatus = !draft.ready
    ? 'Restoring saved set draft…'
    : saving
      ? 'Syncing set to your account…'
      : isOffline && draft.value.dirty
        ? 'Not synced. Draft saved on this device until you reconnect.'
      : error
        ? 'Not synced. Retry this set when your connection is available.'
        : draft.value.dirty
          ? 'Not synced to your account. The draft autosaves on this device.'
          : set.actual_reps === null
            && set.actual_weight_kg === null
            && set.actual_duration_seconds === null
            && set.actual_distance_meters === null
            && set.rpe === null
            && set.notes === null
            && !set.is_completed
            ? 'Planned values only. This set has not been logged.'
            : 'Synced to your account.';

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: set.is_completed ? colors.primary : colors.border,
        },
      ]}
      accessibilityLabel={`Set ${set.set_number}${set.is_completed ? ', completed' : ''}`}
    >
      <View style={styles.row}>
        <AppText style={{ flex: 1, fontWeight: '700' }}>Set {set.set_number}</AppText>
        <AppText accessibilityLabel={set.is_completed ? 'Set completed' : 'Set not completed'}>
          {set.is_completed ? 'Completed' : 'Not completed'}
        </AppText>
      </View>
      <AppText variant="caption">{syncStatus}</AppText>
      {draft.storageError ? <AppText accessibilityRole="alert" style={styles.error}>{draft.storageError}</AppText> : null}
      {localCleanupError ? <AppText accessibilityRole="alert" style={styles.error}>{localCleanupError}</AppText> : null}
      <View style={styles.row}>
        {exercise.performance_type === 'weight_reps' || exercise.performance_type === 'bodyweight_reps' ? (
          <Field label="Repetitions" value={draft.value.reps} onChangeText={(value) => updateDraft('reps', value)} keyboardType="number-pad" disabled={!draft.ready || disabled || saving} />
        ) : null}
        {exercise.performance_type === 'weight_reps' ? (
          <Field label="Weight (kg)" value={draft.value.weight} onChangeText={(value) => updateDraft('weight', value)} keyboardType="decimal-pad" disabled={!draft.ready || disabled || saving} />
        ) : null}
        {exercise.performance_type === 'timed' || exercise.performance_type === 'distance_timed' ? (
          <Field label="Duration (seconds)" value={draft.value.duration} onChangeText={(value) => updateDraft('duration', value)} keyboardType="number-pad" disabled={!draft.ready || disabled || saving} />
        ) : null}
        {exercise.performance_type === 'distance' || exercise.performance_type === 'distance_timed' ? (
          <Field label="Distance (meters)" value={draft.value.distance} onChangeText={(value) => updateDraft('distance', value)} keyboardType="decimal-pad" disabled={!draft.ready || disabled || saving} />
        ) : null}
        <Field label="RPE (optional)" value={draft.value.rpe} onChangeText={(value) => updateDraft('rpe', value)} keyboardType="decimal-pad" disabled={!draft.ready || disabled || saving} />
      </View>
      <Field label="Set notes (optional)" value={draft.value.notes} onChangeText={(value) => updateDraft('notes', value)} disabled={!draft.ready || disabled || saving} />
      {error ? <AppText accessibilityRole="alert" style={styles.error}>{error}</AppText> : null}
      <View style={styles.stackedActions}>
        <AppButton
          style={styles.stackedActionButton}
          label={saving ? 'Saving…' : set.is_completed ? 'Save as incomplete' : 'Save progress'}
          disabled={!draft.ready || disabled || saving || isOffline}
          onPress={() => void save(false)}
        />
        <AppButton
          style={styles.stackedActionButton}
          label={saving ? 'Saving…' : set.is_completed ? 'Update completed set' : 'Mark set complete'}
          disabled={!draft.ready || disabled || saving || isOffline}
          onPress={() => void save(true)}
        />
        {failedInput ? (
          <AppButton
            style={styles.stackedActionButton}
            label="Retry failed set save"
            disabled={!draft.ready || disabled || saving || isOffline}
            onPress={() => void save(failedInput.isCompleted, failedInput)}
          />
        ) : null}
      </View>
    </View>
  );
}

function FinishWorkoutModal({
  visible,
  notes,
  error,
  busy,
  onNotesChange,
  onCancel,
  onFinish,
}: {
  visible: boolean;
  notes: string;
  error: string;
  busy: boolean;
  onNotesChange: (value: string) => void;
  onCancel: () => void;
  onFinish: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <KeyboardAvoidingView style={styles.modal} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.modalCard, { backgroundColor: colors.dialogSurface }]}>
          <AppText variant="title">Finish workout?</AppText>
          <AppText>Review your optional notes. Finishing cannot be undone.</AppText>
          <Field
            label="Workout notes (optional)"
            value={notes}
            onChangeText={onNotesChange}
            multiline
            containerStyle={styles.modalField}
          />
          {error ? <AppText accessibilityRole="alert" style={styles.error}>{error}</AppText> : null}
          <View style={styles.modalActions}>
            <AppButton style={styles.modalActionButton} label="Keep working out" disabled={busy} onPress={onCancel} />
            <AppButton style={styles.modalActionButton} label={busy ? 'Finishing…' : 'Finish and save'} disabled={busy} onPress={onFinish} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function ReplaceExerciseModal({
  visible,
  sessionExercise,
  onClose,
  onError,
  onReplaced,
  onSelect,
}: {
  visible: boolean;
  sessionExercise: SessionExerciseDetail;
  onClose: () => void;
  onError: (message: string) => void;
  onReplaced: () => void;
  onSelect: (exerciseId: string) => Promise<void>;
}) {
  const { colors } = useAppTheme();
  const [search, setSearch] = useState('');
  const [queryText, setQueryText] = useState('');
  const [replacing, setReplacing] = useState(false);
  const [selectionError, setSelectionError] = useState('');
  useEffect(() => {
    const timeout = setTimeout(() => setQueryText(search.trim()), 250);
    return () => clearTimeout(timeout);
  }, [search]);
  const exercises = useInfiniteExercises({ search: queryText || undefined });
  const items = useMemo(() => exercises.data?.pages.flatMap((page) => page.items) ?? [], [exercises.data?.pages]);
  const selectedIds = useMemo(
    () => new Set(sessionExercise.exercise_id ? [sessionExercise.exercise_id] : []),
    [sessionExercise.exercise_id],
  );

  const selectExercise = async (exerciseId: string) => {
    if (replacing || selectedIds.has(exerciseId)) return;
    setReplacing(true);
    setSelectionError('');
    onError('');
    try {
      await onSelect(exerciseId);
      onReplaced();
    } catch (error) {
      const message = errorMessage(error, 'Could not replace this exercise. Try again.');
      setSelectionError(message);
      onError(message);
    } finally {
      setReplacing(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <AppScreen style={{ padding: 0 }}>
        <View style={{ padding: 20, gap: 12 }}>
          <AppText variant="title">Replace {sessionExercise.exercise_name_snapshot}</AppText>
          <ExerciseSearchBar value={search} onChangeText={setSearch} />
          {selectionError ? <AppText accessibilityRole="alert" style={styles.error}>{selectionError}</AppText> : null}
          <AppButton label="Close exercise picker" onPress={onClose} />
          {replacing ? <ActivityIndicator accessibilityLabel="Replacing exercise" color={colors.primary} /> : null}
        </View>
        {exercises.isError ? (
          <View style={{ padding: 20, gap: 12 }}>
            <AppText style={styles.error}>Exercises could not be loaded.</AppText>
            <AppButton label="Retry" onPress={() => void exercises.refetch()} />
          </View>
        ) : (
          <ExerciseList
            items={items}
            header={<View style={{ paddingHorizontal: 20 }}><AppText variant="caption">Select a replacement from the exercise library.</AppText></View>}
            empty={exercises.isPending ? <State title="Loading exercises" message="" loading /> : <State title="No matching exercises" message="Try a different search." />}
            onOpen={() => undefined}
            onSelect={(id) => void selectExercise(id)}
            selectedIds={selectedIds}
            onEndReached={() => {
              if (exercises.hasNextPage && !exercises.isFetchingNextPage) void exercises.fetchNextPage();
            }}
            refreshing={exercises.isRefetching && !exercises.isFetchingNextPage}
            onRefresh={() => void exercises.refetch()}
            footer={exercises.isFetchingNextPage ? <AppText>Loading more exercises…</AppText> : undefined}
          />
        )}
      </AppScreen>
    </Modal>
  );
}

function State({
  title,
  message,
  action,
  onAction,
  loading = false,
}: {
  title: string;
  message: string;
  action?: string;
  onAction?: () => void;
  loading?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.content, { alignItems: 'flex-start' }]}>
      {loading ? <ActivityIndicator accessibilityLabel={title} color={colors.primary} /> : null}
      <AppText variant="title">{title}</AppText>
      {message ? <AppText>{message}</AppText> : null}
      {action && onAction ? <AppButton label={action} onPress={onAction} /> : null}
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  keyboardType = 'default',
  multiline = false,
  disabled = false,
  containerStyle,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  keyboardType?: 'default' | 'number-pad' | 'decimal-pad';
  multiline?: boolean;
  disabled?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.field, containerStyle]}>
      <AppText variant="caption">{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        multiline={multiline}
        editable={!disabled}
        maxLength={multiline ? 2000 : undefined}
        placeholder={label}
        placeholderTextColor={colors.mutedText}
        style={[
          styles.input,
          multiline ? { minHeight: 80, textAlignVertical: 'top', paddingTop: 10 } : null,
          { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      />
    </View>
  );
}

function formatSessionPrescription(exercise: SessionExerciseDetail): string {
  const reps = exercise.target_reps !== null
    ? `${exercise.target_reps} reps`
    : exercise.target_reps_min !== null && exercise.target_reps_max !== null
      ? `${exercise.target_reps_min}–${exercise.target_reps_max} reps`
      : 'reps not set';
  return `${exercise.prescribed_sets} planned sets · ${reps}${exercise.target_weight_kg === null ? '' : ` · ${exercise.target_weight_kg} kg`}${exercise.rest_seconds === null ? '' : ` · ${exercise.rest_seconds}s rest`}`;
}

function parseOptionalNumber(
  input: string,
  label: string,
  integer: boolean,
  required = false,
): { value: number | null; error: string | null } {
  const trimmed = input.trim();
  if (trimmed === '') return {
    value: null,
    error: required ? `Enter ${label.toLowerCase()} before completing this set.` : null,
  };
  const value = Number(trimmed);
  if (!Number.isFinite(value) || (integer && !Number.isInteger(value))) {
    return { value: null, error: `${label} must be ${integer ? 'a whole number' : 'a number'}.` };
  }
  if (value < 0 || (label === 'RPE' && (value < 1 || value > 10))) {
    return { value: null, error: label === 'RPE' ? 'RPE must be between 1 and 10.' : `${label} cannot be negative.` };
  }
  return { value, error: null };
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}
