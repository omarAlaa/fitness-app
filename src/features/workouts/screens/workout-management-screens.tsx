import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  type StyleProp,
  type ViewStyle,
  useWindowDimensions,
  View,
} from 'react-native';
import { useLocalSearchParams, usePreventRemove, useRouter, type Href } from 'expo-router';

import { DifficultyFilter, EquipmentFilter, MuscleGroupFilter } from '@/features/exercises/components/exercise-filters';
import { ExerciseList } from '@/features/exercises/components/exercise-list';
import { ExerciseSearchBar } from '@/features/exercises/components/exercise-search-bar';
import { useExerciseTaxonomy, useInfiniteExercises } from '@/features/exercises/exercise-queries';
import type { ExerciseDifficulty } from '@/features/exercises/exercise-types';
import {
  useAddWorkoutDay,
  useAddWorkoutExercise,
  useCreateWorkoutProgram,
  useDeleteWorkoutProgram,
  useDeleteWorkoutDay,
  useDuplicateWorkoutProgram,
  useRemoveWorkoutExercise,
  useReorderWorkoutDays,
  useReorderWorkoutExercises,
  useUpdateWorkoutDay,
  useUpdateWorkoutExercise,
  useUpdateWorkoutProgram,
  useWorkoutProgram,
  useWorkoutPrograms,
} from '@/features/workouts/workout-program-queries';
import { useActiveWorkoutSession } from '@/features/workouts/workout-session-queries';
import { workoutDayInputSchema, workoutExerciseInputSchema, workoutProgramInputSchema } from '@/features/workouts/workout-program-validation';
import type {
  WorkoutDayExercise,
  WorkoutExerciseInput,
  WorkoutExercisePrescription,
  WorkoutPlan,
  WorkoutProgramDetail,
} from '@/features/workouts/workout-program-types';
import { useAppTheme } from '@/shared/theme/theme-provider';
import { useAuth } from '@/features/auth/auth-provider';
import { useWorkoutDraft } from '@/features/workouts/use-workout-draft';
import { AppButton } from '@/shared/ui/app-button';
import { AppScreen } from '@/shared/ui/app-screen';
import { AppText } from '@/shared/ui/app-text';

const styles = StyleSheet.create({
  screen: { padding: 0 }, content: { padding: 20, gap: 16 }, row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, card: { padding: 16, borderWidth: 1, gap: 8 },
  programDetailActions: { gap: 8 }, programDetailActionButton: { width: '100%', height: 56 },
  addDayRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  workoutDayActions: { gap: 8 }, workoutDayActionButton: { width: '100%', height: 56 },
  renameActions: { flexDirection: 'row', gap: 8 }, renameActionButton: { flex: 1, minWidth: 0, height: 56 },
  renameField: { flex: 0 },
  listHeader: { gap: 16 }, programHeader: { gap: 8 }, programHeadingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  programActionsRow: { flexDirection: 'row', gap: 8 }, programActionsStack: { gap: 8 },
  programActionButton: { width: '100%', height: 56 }, programActionPairButton: { flex: 1, minWidth: 0, height: 56 },
  exerciseActions: { gap: 8 },
  exerciseActionButton: { width: '100%', height: 56 },
  formActions: { flexDirection: 'row', gap: 8 }, formActionButton: { flex: 1, minWidth: 0, height: 56 },
  field: { gap: 6, flex: 1 }, input: { borderWidth: 1, borderRadius: 12, minHeight: 48, paddingHorizontal: 14, fontSize: 16 },
  multiline: { minHeight: 96, textAlignVertical: 'top', paddingTop: 12 }, modal: { flex: 1, justifyContent: 'center', padding: 20 },
  modalScroll: { flex: 1 }, modalScrollContent: { flexGrow: 1, justifyContent: 'center' },
  modalCard: { padding: 20, borderRadius: 18, gap: 12 }, tiny: { minWidth: 120, flex: 1 }, error: { color: '#B42318' },
});

function useColors() { return useAppTheme().colors; }
function showError(title: string, error: unknown) { Alert.alert(title, error instanceof Error ? error.message : 'The request failed. Check your connection and try again.'); }
function Field({ label, value, onChangeText, multiline = false, keyboardType = 'default', style }: { label: string; value: string; onChangeText: (value: string) => void; multiline?: boolean; keyboardType?: 'default' | 'numeric' | 'decimal-pad'; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return <View style={[styles.field, style]}><AppText>{label}</AppText><TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} multiline={multiline} keyboardType={keyboardType} style={[styles.input, multiline && styles.multiline, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]} /></View>;
}
function State({ title, message, action, onAction }: { title: string; message: string; action?: string; onAction?: () => void }) {
  return <View style={styles.content}><AppText variant="title">{title}</AppText><AppText>{message}</AppText>{action && onAction ? <AppButton label={action} onPress={onAction} /> : null}</View>;
}
export function ProgramForm({ initialName = '', initialDescription = '', submitLabel, busy, draftKey, userId, onSubmit, onSuccess }: { initialName?: string; initialDescription?: string; submitLabel: string; busy: boolean; draftKey: string; userId: string; onSubmit: (name: string, description: string) => Promise<WorkoutPlan>; onSuccess?: (result: WorkoutPlan) => void }) {
  const draftId = `${userId}:program:${draftKey}`;
  const { value: draft, setValue: setDraft, getValue, ready, storageError, clear } = useWorkoutDraft(draftId, { name: initialName, description: initialDescription });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);
  const dirty = draft.name !== initialName || draft.description !== initialDescription;
  usePreventRemove(dirty && !saved, ({ repeat }) => Alert.alert('Discard changes?', 'Your unsaved program details will be lost.', [
    { text: 'Keep editing', style: 'cancel' },
    {
      text: 'Discard',
      style: 'destructive',
      onPress: () => {
        void clear().then(repeat, (cause: unknown) => {
          showError('Could not clear the saved draft', cause);
          repeat();
        });
      },
    },
  ]));
  const submit = async () => {
    if (saved || submitting || busy) return;
    const parsed = workoutProgramInputSchema.safeParse(getValue());
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Check the fields.'); return; }
    setError('');
    setSubmitting(true);
    let result: WorkoutPlan;
    try {
      result = await onSubmit(parsed.data.name, parsed.data.description ?? '');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save. Your draft is still here. Try again.');
      setSubmitting(false);
      return;
    }

    setSaved(true);
    onSuccess?.(result);
    try {
      await clear();
    } catch (cause) {
      Alert.alert(
        'Program saved',
        cause instanceof Error
          ? `The program was saved, but its local draft could not be cleared: ${cause.message}`
          : 'The program was saved, but its local draft could not be cleared.',
      );
    }
  };
  if (!ready) return <State title="Restoring draft" message="Your saved form will appear shortly." />;
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.content}
    >
      <Field label="Program name" value={draft.name} onChangeText={name => setDraft(current => ({ ...current, name }))} />
      <Field label="Description (optional)" value={draft.description} onChangeText={description => setDraft(current => ({ ...current, description }))} multiline />
      {storageError || error ? <AppText style={styles.error}>{storageError || error}</AppText> : null}
      <AppButton label={busy || submitting ? 'Saving...' : saved ? 'Saved' : submitLabel} disabled={busy || submitting || saved} onPress={() => void submit()} />
    </ScrollView>
  );
}

export function getWorkoutProgramsLayout(availableWidth: number, fontScale: number = 1) {
  return {
    titleAndCreateInline: availableWidth >= 310 * fontScale,
    workoutActionsInline: availableWidth >= 320 * fontScale,
  };
}

export function WorkoutProgramsScreen() {
  const query = useWorkoutPrograms(); const active = useActiveWorkoutSession(); const router = useRouter(); const colors = useColors(); const programs = query.data ?? [];
  const { fontScale = 1 } = useWindowDimensions();
  const [programHeaderWidth, setProgramHeaderWidth] = useState(0);
  const { titleAndCreateInline: canFitTitleAndCreate, workoutActionsInline: canFitWorkoutActions } = getWorkoutProgramsLayout(programHeaderWidth, fontScale);
  const workoutActionStyle = canFitTitleAndCreate && canFitWorkoutActions ? styles.programActionPairButton : styles.programActionButton;
  const createButton = <AppButton label="Create" style={canFitTitleAndCreate ? undefined : styles.programActionButton} onPress={() => router.push('/(app)/workouts/new' as Href)} />;
  const startWorkoutButton = <AppButton style={workoutActionStyle} label="Start workout" labelNumberOfLines={1} onPress={() => router.push('/(app)/workouts/start' as Href)} />;
  const workoutHistoryButton = <AppButton style={workoutActionStyle} label="Workout history" labelNumberOfLines={1} onPress={() => router.push('/(app)/workouts/history' as Href)} />;
  return <AppScreen style={styles.screen}><FlatList data={programs} keyExtractor={item => item.id} contentContainerStyle={styles.content}
    ListHeaderComponent={<View style={styles.listHeader}>
      <View style={styles.programHeader} onLayout={event => setProgramHeaderWidth(event.nativeEvent.layout.width)}>
        {canFitTitleAndCreate
          ? <View style={styles.programHeadingRow}><AppText variant="title" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>Workout programs</AppText>{createButton}</View>
          : <AppText variant="title" numberOfLines={1}>Workout programs</AppText>}
        {canFitTitleAndCreate
          ? <View style={canFitWorkoutActions ? styles.programActionsRow : styles.programActionsStack}>{startWorkoutButton}{workoutHistoryButton}</View>
          : <View style={styles.programActionsStack}>{createButton}{startWorkoutButton}{workoutHistoryButton}</View>}
        {active.data ? <AppButton label="Resume workout" onPress={() => router.push(`/(app)/workouts/active/${active.data!.id}` as Href)} /> : null}
      </View>
      {active.isError ? <State title="Active workout unavailable" message="Could not check whether a workout is in progress." action="Retry" onAction={() => void active.refetch()} /> : null}
    </View>}
    ListEmptyComponent={query.isPending ? <State title="Loading programs" message="Your programs will appear here." /> : query.isError ? <State title="Could not load programs" message="Check your connection and try again." action="Retry" onAction={() => void query.refetch()} /> : <State title="No programs yet" message="Create a program to organize your workout days." action="Create program" onAction={() => router.push('/(app)/workouts/new' as Href)} />}
    renderItem={({ item }) => <Pressable accessibilityRole="button" onPress={() => router.push(`/(app)/workouts/${item.id}` as Href)} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}><AppText style={{ fontWeight: '700' }}>{item.name}</AppText>{item.description ? <AppText numberOfLines={2}>{item.description}</AppText> : null}<AppText variant="caption">{item.workout_days.length} days | {item.workout_days.reduce((count, day) => count + day.workout_day_exercises.length, 0)} exercises | Updated {new Date(item.updated_at).toLocaleDateString()}</AppText></Pressable>} /></AppScreen>;
}
export function NewWorkoutProgramScreen() {
  const mutation = useCreateWorkoutProgram(); const router = useRouter(); const { user } = useAuth();
  return <AppScreen style={styles.screen}><ProgramForm userId={user?.id ?? 'signed-out'} draftKey="new" submitLabel="Create program" busy={mutation.isPending} onSubmit={(name, description) => mutation.mutateAsync({ name, description })} onSuccess={result => router.replace(`/(app)/workouts/${result.id}` as Href)} /></AppScreen>;
}
function programHref(program: WorkoutProgramDetail): Href { return `/(app)/workouts/${program.id}` as Href; }
function swap<T>(items: T[], first: number, second: number): T[] { const next = [...items]; [next[first], next[second]] = [next[second]!, next[first]!]; return next; }

export function WorkoutProgramDetailScreen() {
  const { programId } = useLocalSearchParams<{ programId: string }>(); const query = useWorkoutProgram(programId); const router = useRouter(); const colors = useColors();
  const removeProgram = useDeleteWorkoutProgram(); const duplicate = useDuplicateWorkoutProgram(); const addDay = useAddWorkoutDay(); const renameDay = useUpdateWorkoutDay(); const deleteDay = useDeleteWorkoutDay(); const reorder = useReorderWorkoutDays();
  const [dayName, setDayName] = useState(''); const [renameDayName, setRenameDayName] = useState(''); const [renamingDayId, setRenamingDayId] = useState<string | null>(null); const program = query.data;
  if (query.isPending) return <AppScreen><State title="Loading program" message="Loading workout days and exercises." /></AppScreen>;
  if (query.isError || !program) return <AppScreen><State title="Program unavailable" message="Could not load this program." action="Retry" onAction={() => void query.refetch()} /></AppScreen>;
  const confirmDeleteProgram = () => Alert.alert('Delete program?', 'Its days and exercise prescriptions will also be deleted.', [
    { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void removeProgram.mutateAsync(program.id).then(() => router.replace('/(app)/workouts' as Href)).catch(error => showError('Could not delete program', error)) },
  ]);
  const addWorkoutDay = async () => { const parsed = workoutDayInputSchema.safeParse({ name: dayName }); if (!parsed.success) { Alert.alert('Check day name', parsed.error.issues[0]?.message); return; } try { await addDay.mutateAsync({ programId: program.id, input: parsed.data }); setDayName(''); Alert.alert('Workout day added'); } catch (error) { showError('Could not add workout day', error); } };
  const saveDayName = async () => { const parsed = workoutDayInputSchema.safeParse({ name: renameDayName }); if (!parsed.success) { Alert.alert('Check day name', parsed.error.issues[0]?.message); return; } if (!renamingDayId) return; try { const currentDay = program.workout_days.find(day => day.id === renamingDayId); if (!currentDay) throw new Error("Workout day is no longer available. Reload this program."); await renameDay.mutateAsync({ dayId: renamingDayId, input: parsed.data, expectedUpdatedAt: currentDay.updated_at }); setRenamingDayId(null); Alert.alert('Workout day renamed'); } catch (error) { showError('Could not rename day', error); } };
  const cancelRename = () => {
    const currentDay = program.workout_days.find(day => day.id === renamingDayId);
    if (!currentDay || renameDayName === currentDay.name) {
      setRenamingDayId(null);
      return;
    }
    Alert.alert('Discard rename changes?', 'Your unsaved workout day name will be lost.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => setRenamingDayId(null) },
    ]);
  };
  const duplicateProgram = async () => { try { const id = await duplicate.mutateAsync(program.id); Alert.alert('Program duplicated', 'Days, exercise assignments, order, and prescriptions were copied.', [{ text: 'Open copy', onPress: () => router.push(`/(app)/workouts/${id}` as Href) }]); } catch (error) { showError('Could not duplicate program', error); } };
  return <AppScreen edges={['left', 'right', 'bottom']} style={styles.screen}><FlatList data={program.workout_days} keyExtractor={day => day.id} contentContainerStyle={styles.content}
    ListHeaderComponent={<View style={styles.content}><AppText variant="title">{program.name}</AppText>{program.description ? <AppText>{program.description}</AppText> : null}<View style={styles.programDetailActions}><AppButton style={styles.programDetailActionButton} label="Edit program" onPress={() => router.push(`${programHref(program)}/edit` as Href)} /><AppButton style={styles.programDetailActionButton} label="Duplicate program" disabled={duplicate.isPending} onPress={() => void duplicateProgram()} /><AppButton style={styles.programDetailActionButton} label="Delete program" disabled={removeProgram.isPending} onPress={confirmDeleteProgram} /></View><View style={styles.addDayRow}><Field label="New day name" value={dayName} onChangeText={setDayName} /><AppButton label={addDay.isPending ? 'Adding...' : 'Add day'} disabled={addDay.isPending} onPress={() => void addWorkoutDay()} /></View></View>}
    ListEmptyComponent={<State title="No workout days" message="Add a day to start building this program." />}
    renderItem={({ item, index }) => <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}><Pressable onPress={() => router.push(`${programHref(program)}/days/${item.id}` as Href)}><AppText style={{ fontWeight: '700' }}>{item.name}</AppText><AppText variant="caption">{item.workout_day_exercises.length} exercises</AppText></Pressable><View style={styles.workoutDayActions}><AppButton style={styles.workoutDayActionButton} label="Open builder" onPress={() => router.push(`${programHref(program)}/days/${item.id}` as Href)} /><AppButton style={styles.workoutDayActionButton} label="Rename" onPress={() => { setRenamingDayId(item.id); setRenameDayName(item.name); }} /><AppButton style={styles.workoutDayActionButton} label="Move up" disabled={index === 0 || reorder.isPending} onPress={() => void reorder.mutateAsync({ programId: program.id, orderedDayIds: swap(program.workout_days.map(day => day.id), index, index - 1), expectedUpdatedAt: program.updated_at }).catch(error => showError('Could not reorder days', error))} /><AppButton style={styles.workoutDayActionButton} label="Move down" disabled={index === program.workout_days.length - 1 || reorder.isPending} onPress={() => void reorder.mutateAsync({ programId: program.id, orderedDayIds: swap(program.workout_days.map(day => day.id), index, index + 1), expectedUpdatedAt: program.updated_at }).catch(error => showError('Could not reorder days', error))} /><AppButton style={styles.workoutDayActionButton} label="Delete day" disabled={deleteDay.isPending} onPress={() => Alert.alert('Delete workout day?', 'Its assigned exercises will also be removed.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void deleteDay.mutateAsync(item.id).then(() => Alert.alert('Workout day deleted')).catch(error => showError('Could not delete day', error)) }])} /></View></View>} />
    <Modal visible={Boolean(renamingDayId)} transparent animationType="slide" onRequestClose={cancelRename}><KeyboardAvoidingView style={styles.modal} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><View style={[styles.modalCard, { backgroundColor: colors.dialogSurface }]}><AppText variant="title">Rename workout day</AppText><Field label="Day name" value={renameDayName} onChangeText={setRenameDayName} style={styles.renameField} /><View style={styles.renameActions}><AppButton style={styles.renameActionButton} label="Cancel" disabled={renameDay.isPending} onPress={cancelRename} /><AppButton style={styles.renameActionButton} label={renameDay.isPending ? 'Saving...' : 'Save'} disabled={renameDay.isPending} onPress={() => void saveDayName()} /></View></View></KeyboardAvoidingView></Modal>
  </AppScreen>;
}

export function EditWorkoutProgramScreen() {
  const { programId } = useLocalSearchParams<{ programId: string }>(); const query = useWorkoutProgram(programId); const mutation = useUpdateWorkoutProgram(); const router = useRouter(); const { user } = useAuth();
  if (query.isPending) return <AppScreen><State title="Loading program" message="" /></AppScreen>;
  if (!query.data) return <AppScreen><State title="Program unavailable" message="Could not load this program." action="Retry" onAction={() => void query.refetch()} /></AppScreen>;
  return <AppScreen style={styles.screen}><ProgramForm key={query.data.id} userId={user?.id ?? 'signed-out'} draftKey={query.data.id} initialName={query.data.name} initialDescription={query.data.description ?? ''} submitLabel="Save changes" busy={mutation.isPending} onSubmit={(name, description) => mutation.mutateAsync({ programId, input: { name, description }, expectedUpdatedAt: query.data!.updated_at })} onSuccess={() => Alert.alert('Program updated', 'Your program details were saved.', [{ text: 'Done', onPress: () => router.back() }])} /></AppScreen>;
}

function PrescriptionForm({ item, exerciseId, draftKey, busy, onCancel, onRegisterCancel, onSave }: { item?: WorkoutDayExercise; exerciseId: string; draftKey: string; busy: boolean; onCancel: () => void; onRegisterCancel: (handler: (() => void) | null) => void; onSave: (value: WorkoutExercisePrescription) => Promise<void> }) {
  const colors = useColors();
  const userId = useAuth().user?.id ?? 'signed-out';
  const initialDraft = { sets: String(item?.sets ?? 3), reps: item?.target_reps == null ? '' : String(item.target_reps), min: item?.target_reps_min == null ? '' : String(item.target_reps_min), max: item?.target_reps_max == null ? '' : String(item.target_reps_max), weight: item?.target_weight_kg == null ? '' : String(item.target_weight_kg), rest: item?.rest_seconds == null ? '' : String(item.rest_seconds), notes: item?.notes ?? '' };
  const { value: draft, setValue: setDraft, ready, storageError, clear } = useWorkoutDraft(`${userId}:prescription:${draftKey}`, initialDraft);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(initialDraft);
  const discard = useCallback(async () => {
    try {
      await clear();
    } catch (cause) {
      showError('Could not clear the saved prescription draft', cause);
    }
    onCancel();
  }, [clear, onCancel]);
  const cancel = useCallback(() => {
    if (!dirty) {
      void discard();
      return;
    }
    Alert.alert('Discard prescription changes?', 'Your unsaved settings will be lost.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => void discard() },
    ]);
  }, [dirty, discard]);
  useEffect(() => {
    onRegisterCancel(cancel);
    return () => onRegisterCancel(null);
  }, [cancel, onRegisterCancel]);
  const submit = async () => {
    if (saved || submitting || busy) return;
    const parsed = workoutExerciseInputSchema.safeParse({
      exercise_id: exerciseId,
      sets: Number(draft.sets),
      target_reps: draft.reps.trim() ? Number(draft.reps) : null,
      target_reps_min: draft.min.trim() ? Number(draft.min) : null,
      target_reps_max: draft.max.trim() ? Number(draft.max) : null,
      target_weight_kg: draft.weight.trim() ? Number(draft.weight) : null,
      rest_seconds: draft.rest.trim() ? Number(draft.rest) : null,
      notes: draft.notes,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check prescription values.');
      return;
    }

    setError('');
    setSubmitting(true);
    const prescription: WorkoutExercisePrescription = {
      sets: parsed.data.sets,
      target_reps: parsed.data.target_reps ?? null,
      target_reps_min: parsed.data.target_reps_min ?? null,
      target_reps_max: parsed.data.target_reps_max ?? null,
      target_weight_kg: parsed.data.target_weight_kg ?? null,
      rest_seconds: parsed.data.rest_seconds ?? null,
      notes: parsed.data.notes ?? null,
    };

    try {
      await onSave(prescription);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save. Your changes are still here.');
      setSubmitting(false);
      return;
    }

    setSaved(true);
    try {
      await clear();
    } catch (cause) {
      showError('Saved, but the local draft could not be cleared', cause);
    }
  };
  if (!ready) return <View style={styles.modal}><View style={[styles.modalCard, { backgroundColor: colors.dialogSurface }]}><AppText>Restoring prescription draft…</AppText></View></View>;
  return (
    <KeyboardAvoidingView
      style={styles.modal}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.modalScroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.modalScrollContent}
      >
        <View style={[styles.modalCard, { backgroundColor: colors.dialogSurface }]}>
          <AppText variant="title">{item ? 'Edit prescription' : 'Add exercise'}</AppText>
          <View style={styles.row}>
            <Field label="Sets" value={draft.sets} onChangeText={sets => setDraft(current => ({ ...current, sets }))} keyboardType="numeric" />
            <Field label="Target reps (optional)" value={draft.reps} onChangeText={reps => setDraft(current => ({ ...current, reps }))} keyboardType="numeric" />
          </View>
          <View style={styles.row}>
            <Field label="Minimum reps (optional)" value={draft.min} onChangeText={min => setDraft(current => ({ ...current, min }))} keyboardType="numeric" />
            <Field label="Maximum reps (optional)" value={draft.max} onChangeText={max => setDraft(current => ({ ...current, max }))} keyboardType="numeric" />
          </View>
          <View style={styles.row}>
            <Field label="Weight in kg (optional)" value={draft.weight} onChangeText={weight => setDraft(current => ({ ...current, weight }))} keyboardType="decimal-pad" />
            <Field label="Rest in seconds (optional)" value={draft.rest} onChangeText={rest => setDraft(current => ({ ...current, rest }))} keyboardType="numeric" />
          </View>
          <Field label="Notes (optional)" value={draft.notes} onChangeText={notes => setDraft(current => ({ ...current, notes }))} multiline />
          {storageError || error ? <AppText style={styles.error}>{storageError || error}</AppText> : null}
          <View style={styles.formActions}>
            <AppButton style={styles.formActionButton} label="Cancel" disabled={busy || submitting} onPress={cancel} />
            <AppButton style={styles.formActionButton} label={busy || submitting ? 'Saving...' : saved ? 'Saved' : 'Save'} disabled={busy || submitting || saved} onPress={() => void submit()} />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
export function WorkoutDayBuilderScreen() {
  const { programId, dayId } = useLocalSearchParams<{ programId: string; dayId: string }>(); const query = useWorkoutProgram(programId); const day = query.data?.workout_days.find(item => item.id === dayId); const router = useRouter(); const colors = useColors();
  const update = useUpdateWorkoutExercise(); const remove = useRemoveWorkoutExercise(); const reorder = useReorderWorkoutExercises(); const [editing, setEditing] = useState<WorkoutDayExercise | null>(null);
  const cancelPrescriptionRef = useRef<(() => void) | null>(null);
  const registerPrescriptionCancel = useCallback((handler: (() => void) | null) => {
    cancelPrescriptionRef.current = handler;
  }, []);
  if (query.isPending) return <AppScreen><State title="Loading workout day" message="Loading its exercise list." /></AppScreen>;
  if (query.isError || !day) return <AppScreen><State title="Workout day unavailable" message="Could not load this day." action="Retry" onAction={() => void query.refetch()} /></AppScreen>;
  const exerciseHref = `/(app)/workouts/${programId}/days/${dayId}/exercises` as Href;
  const save = async (value: WorkoutExercisePrescription) => { if (!editing) return; await update.mutateAsync({ itemId: editing.id, input: value, expectedUpdatedAt: editing.updated_at }); setEditing(null); Alert.alert('Prescription saved'); };
  return <AppScreen style={styles.screen}><FlatList data={day.workout_day_exercises} keyExtractor={item => item.id} contentContainerStyle={styles.content} ListHeaderComponent={<View style={styles.row}><AppText variant="title" style={{ flex: 1 }}>{day.name}</AppText><AppButton label="Add exercise" onPress={() => router.push(exerciseHref)} /></View>} ListEmptyComponent={<State title="No exercises yet" message="Add exercises to build this day." action="Choose exercises" onAction={() => router.push(exerciseHref)} />}
    renderItem={({ item, index }) => <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}><AppText style={{ fontWeight: '700' }}>{item.exercise?.name ?? 'Exercise'}</AppText>{item.exercise?.description ? <AppText variant="caption">{item.exercise.description}</AppText> : null}<AppText variant="caption">{item.sets} sets | {item.target_reps_min != null ? `${item.target_reps_min}-${item.target_reps_max} reps` : item.target_reps != null ? `${item.target_reps} reps` : 'Reps not set'}{item.target_weight_kg != null ? ` | ${item.target_weight_kg} kg` : ''}{item.rest_seconds != null ? ` | ${item.rest_seconds}s rest` : ''}</AppText>{item.notes ? <AppText>{item.notes}</AppText> : null}<View style={styles.exerciseActions}><AppButton style={styles.exerciseActionButton} label="Edit" labelNumberOfLines={1} onPress={() => setEditing(item)} /><AppButton style={styles.exerciseActionButton} label="Move up" labelNumberOfLines={1} disabled={index === 0 || reorder.isPending} onPress={() => void reorder.mutateAsync({ dayId, orderedItemIds: swap(day.workout_day_exercises.map(row => row.id), index, index - 1), expectedUpdatedAt: day.updated_at }).catch(error => showError('Could not reorder exercises', error))} /><AppButton style={styles.exerciseActionButton} label="Move down" labelNumberOfLines={1} disabled={index === day.workout_day_exercises.length - 1 || reorder.isPending} onPress={() => void reorder.mutateAsync({ dayId, orderedItemIds: swap(day.workout_day_exercises.map(row => row.id), index, index + 1), expectedUpdatedAt: day.updated_at }).catch(error => showError('Could not reorder exercises', error))} /><AppButton style={styles.exerciseActionButton} label="Remove" labelNumberOfLines={1} disabled={remove.isPending} onPress={() => Alert.alert('Remove exercise?', 'This removes it from the workout day.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => void remove.mutateAsync(item.id).then(() => Alert.alert('Exercise removed')).catch(error => showError('Could not remove exercise', error)) }])} /></View></View>} />
    <Modal visible={Boolean(editing)} transparent animationType="slide" onRequestClose={() => cancelPrescriptionRef.current?.()}>{editing ? <PrescriptionForm draftKey={editing.id} item={editing} exerciseId={editing.exercise_id} busy={update.isPending} onCancel={() => setEditing(null)} onRegisterCancel={registerPrescriptionCancel} onSave={save} /> : null}</Modal>
  </AppScreen>;
}

export function WorkoutExercisePickerScreen() {
  const { programId, dayId } = useLocalSearchParams<{ programId: string; dayId: string }>(); const query = useWorkoutProgram(programId); const day = query.data?.workout_days.find(item => item.id === dayId); const router = useRouter(); const add = useAddWorkoutExercise(); const [selected, setSelected] = useState<string | null>(null);
  const cancelPrescriptionRef = useRef<(() => void) | null>(null);
  const registerPrescriptionCancel = useCallback((handler: (() => void) | null) => {
    cancelPrescriptionRef.current = handler;
  }, []);
  if (query.isPending) return <AppScreen style={styles.screen}><State title="Loading workout day" message="Checking exercises already assigned to this day." /></AppScreen>;
  if (query.isError || !day) return <AppScreen style={styles.screen}><State title="Workout day unavailable" message="Exercise selection is paused until this day loads." action="Retry" onAction={() => void query.refetch()} /></AppScreen>;
  const save = async (value: WorkoutExercisePrescription) => {
    if (!selected) return;
    const input: WorkoutExerciseInput = { ...value, exercise_id: selected };
    await add.mutateAsync({ dayId, input });
    setSelected(null);
    Alert.alert('Exercise added', 'The exercise was added to this workout day.');
    router.back();
  };
  return <AppScreen style={styles.screen}>{selected ? <Modal visible transparent animationType="slide" onRequestClose={() => cancelPrescriptionRef.current?.()}><PrescriptionForm draftKey={`${dayId}:${selected}`} exerciseId={selected} busy={add.isPending} onCancel={() => setSelected(null)} onRegisterCancel={registerPrescriptionCancel} onSave={save} /></Modal> : <ExercisePicker day={day} onSelect={setSelected} onOpen={id => router.push({ pathname: '/(app)/exercises/[id]', params: { id } } as Href)} />}</AppScreen>;
}
function ExercisePicker({ day, onSelect, onOpen }: { day: WorkoutProgramDetail['workout_days'][number]; onSelect: (id: string) => void; onOpen: (id: string) => void }) {
  const [search, setSearch] = useState(''); const [queryText, setQueryText] = useState(''); const [muscle, setMuscle] = useState(''); const [equipment, setEquipment] = useState(''); const [difficulty, setDifficulty] = useState<ExerciseDifficulty | ''>('');
  useEffect(() => { const timer = setTimeout(() => setQueryText(search.trim()), 250); return () => clearTimeout(timer); }, [search]);
  const exercises = useInfiniteExercises({ search: queryText || undefined, muscleGroupId: muscle || undefined, equipmentId: equipment || undefined, difficulty: difficulty || undefined }); const taxonomy = useExerciseTaxonomy();
  const items = useMemo(() => exercises.data?.pages.flatMap(page => page.items) ?? [], [exercises.data?.pages]); const alreadyAdded = new Set(day.workout_day_exercises.map(item => item.exercise_id));
  return <View style={{ flex: 1 }}><ExerciseList items={items} header={<View style={styles.content}><AppText variant="title">Choose an exercise</AppText><ExerciseSearchBar value={search} onChangeText={setSearch} />{taxonomy.data ? <View style={styles.actions}><MuscleGroupFilter groups={taxonomy.data.muscleGroups} value={muscle} onChange={setMuscle} /><EquipmentFilter equipment={taxonomy.data.equipment} value={equipment} onChange={setEquipment} /><DifficultyFilter value={difficulty} onChange={setDifficulty} /></View> : null}</View>} empty={exercises.isPending ? <State title="Loading exercises" message="" /> : exercises.isError ? <State title="Exercises unavailable" message="Try again." action="Retry" onAction={() => void exercises.refetch()} /> : <State title="No matching exercises" message="Change your search or filters." />} footer={exercises.isFetchingNextPage ? <AppText>Loading more...</AppText> : undefined} onOpen={onOpen} onSelect={onSelect} selectedIds={alreadyAdded} onEndReached={() => { if (exercises.hasNextPage && !exercises.isFetchingNextPage) void exercises.fetchNextPage(); }} refreshing={exercises.isRefetching && !exercises.isFetchingNextPage} onRefresh={() => void exercises.refetch()} /></View>;
}
