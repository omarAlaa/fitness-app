import { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { DateTimePicker } from '@expo/ui/community/datetime-picker';

import { useInfiniteExercises } from '@/features/exercises/exercise-queries';
import {
  ProgressBar,
  ProgressEmptyState,
  ProgressErrorState,
  ProgressLoadingState,
} from '@/features/progress/components/progress-components';
import {
  formatDate,
  formatNumber,
  getCanonicalMeasurementUnit,
} from '@/features/progress/progress-format';
import {
  useAllGoalProgress,
  useFitnessGoalsProgress,
  useProgressMutations,
} from '@/features/progress/progress-queries';
import type {
  FitnessGoal,
  GoalProgress,
  GoalStatus,
  GoalType,
  TargetDirection,
  BodyMeasurementType,
} from '@/features/progress/progress-types';
import { goalFormSchema } from '@/features/progress/progress-validation';
import { useAppTheme } from '@/shared/theme/theme-provider';
import { AppButton } from '@/shared/ui/app-button';
import { AppScreen } from '@/shared/ui/app-screen';
import { AppText } from '@/shared/ui/app-text';

const goalTypes: { value: GoalType; label: string }[] = [
  { value: 'workout_count', label: 'Workout count' },
  { value: 'weekly_training_days', label: 'Training days per week' },
  { value: 'weight_target', label: 'Target weight' },
  { value: 'body_measurement_target', label: 'Body measurement' },
  { value: 'exercise_performance', label: 'Exercise performance' },
];

const exerciseGoalMetrics: Record<string, { value: string; label: string }[]> = {
  weight_reps: [
    { value: 'kg', label: 'Maximum weight (kg)' },
    { value: 'reps', label: 'Maximum repetitions' },
    { value: 'e1rm_kg', label: 'Estimated 1RM (kg)' },
  ],
  bodyweight_reps: [{ value: 'reps', label: 'Maximum repetitions' }],
  timed: [{ value: 'seconds', label: 'Duration (seconds)' }],
  distance: [{ value: 'meters', label: 'Distance (meters)' }],
  distance_timed: [
    { value: 'seconds', label: 'Duration (seconds)' },
    { value: 'meters', label: 'Distance (meters)' },
  ],
};

function getDefaultExerciseGoalMetric(performanceType: string | undefined): string {
  return exerciseGoalMetrics[performanceType ?? '']?.[0]?.value ?? 'kg';
}

function getLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseLocalDateKey(value: string | null): Date | null {
  if (!value) return null;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function GoalListScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [status, setStatus] = useState<'active' | 'completed'>('active');
  const goals = useFitnessGoalsProgress();
  const progress = useAllGoalProgress();
  const items = useMemo(
    () => (goals.data ?? []).filter((goal) =>
      status === 'active' ? goal.status === 'active' || goal.status === 'paused' : goal.status === 'completed',
    ),
    [goals.data, status],
  );

  return (
    <AppScreen style={styles.screen}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={goals.isRefetching}
            onRefresh={() => void goals.refetch()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.heading}>
              <View style={styles.headingCopy}>
                <AppText variant="title">Goals</AppText>
                <AppText variant="caption">Track targets from workout and measurement data</AppText>
              </View>
              <AppButton
                label="+"
                accessibilityLabel="Create goal"
                onPress={() => router.push('/(app)/progress/goals/new' as Href)}
                style={styles.createButton}
              />
            </View>
            <View style={styles.statusRow}>
              {(['active', 'completed'] as const).map((item) => (
                <Pressable
                  key={item}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: status === item }}
                  onPress={() => setStatus(item)}
                  style={[
                    styles.statusFilter,
                    {
                      backgroundColor: status === item ? colors.primary : colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <AppText
                    style={[
                      styles.statusFilterLabel,
                      { color: status === item ? colors.onPrimary : colors.text },
                    ]}
                  >
                    {item === 'active' ? 'Active' : 'Completed'}
                  </AppText>
                </Pressable>
              ))}
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <GoalCard
            goal={item}
            progress={progress.data?.find((row) => row.goalId === item.id)}
            progressLoading={progress.isPending}
            progressError={progress.isError}
            onPress={() => router.push({
              pathname: '/(app)/progress/goals/[goalId]',
              params: { goalId: item.id },
            } as unknown as Href)}
          />
        )}
        ListEmptyComponent={
          goals.isPending ? (
            <ProgressLoadingState message="Loading goals..." />
          ) : goals.isError ? (
            <ProgressErrorState message="Goals could not be loaded." onRetry={() => void goals.refetch()} />
          ) : (
            <ProgressEmptyState
              title={status === 'active' ? 'No active goals' : 'No completed goals'}
              message={status === 'active'
                ? 'Create a goal to track progress from your fitness records.'
                : 'Completed goals will appear here.'}
              actionLabel={status === 'active' ? 'Create goal' : undefined}
              onAction={status === 'active' ? () => router.push('/(app)/progress/goals/new' as Href) : undefined}
            />
          )
        }
      />
    </AppScreen>
  );
}

function GoalCard({
  goal,
  progress,
  progressLoading,
  progressError,
  onPress,
}: {
  goal: FitnessGoal;
  progress?: GoalProgress;
  progressLoading: boolean;
  progressError: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  const progressUnit = getGoalProgressUnit(goal);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.goalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <View style={styles.goalCardHeader}>
        <View style={styles.goalCardCopy}>
          <AppText style={styles.goalTitle}>{goal.title}</AppText>
          <AppText variant="caption">{goal.status}</AppText>
        </View>
        <AppText variant="caption">{goal.target_date ? formatDate(goal.target_date) : 'No target date'}</AppText>
      </View>
      {progressLoading ? (
        <ProgressLoadingState message="Calculating progress..." />
      ) : progressError ? (
        <AppText accessibilityRole="alert" variant="caption">Progress unavailable</AppText>
      ) : progress ? (
        <View style={styles.goalProgress}>
          <ProgressBar value={progress.progressRatio} label={goal.title} />
          <AppText variant="caption">
            {progress.currentValue === null ? 'No data yet' : formatNumber(progress.currentValue)}
            {progressUnit ? ` / ${formatNumber(progress.targetValue ?? 0)} ${progressUnit}` : ''}
          </AppText>
          {progress.overdue ? <AppText accessibilityRole="alert" variant="caption">Overdue</AppText> : null}
        </View>
      ) : null}
    </Pressable>
  );
}

export function GoalDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ goalId?: string | string[] }>();
  const goalId = typeof params.goalId === 'string' ? params.goalId : null;
  const goals = useFitnessGoalsProgress();
  const allProgress = useAllGoalProgress();
  const mutations = useProgressMutations();
  const { colors } = useAppTheme();
  const goal = goals.data?.find((item) => item.id === goalId) ?? null;
  const progress = allProgress.data?.find((item) => item.goalId === goalId);
  const progressUnit = goal ? getGoalProgressUnit(goal) : null;

  const confirmDelete = () => {
    if (!goalId) return;
    Alert.alert(
      'Delete goal?',
      'This goal and its status will be removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => mutations.deleteGoal.mutate(goalId, {
            onSuccess: () => router.replace('/(app)/progress/goals' as Href),
          }),
        },
      ],
    );
  };

  if (!goalId) {
    return <AppScreen><ProgressEmptyState title="Goal unavailable" message="Select a goal from the goals list." /></AppScreen>;
  }
  if (goals.isPending || allProgress.isPending) {
    return <AppScreen><ProgressLoadingState message="Loading goal..." /></AppScreen>;
  }
  if (goals.isError || allProgress.isError || !goal) {
    return (
      <AppScreen>
        <ProgressErrorState
          message="The goal could not be loaded."
          onRetry={() => { void goals.refetch(); void allProgress.refetch(); }}
        />
      </AppScreen>
    );
  }

  return (
    <AppScreen>
      <ScrollView contentContainerStyle={styles.detailContent}>
        <View style={styles.detailHeader}>
          <AppText variant="title">{goal.title}</AppText>
          <AppText variant="caption">{goal.status}</AppText>
        </View>

        {progress ? (
          <View style={[styles.detailCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <ProgressBar value={progress.progressRatio} label={goal.title} />
            <AppText style={styles.detailProgress}>
              {progress.currentValue === null ? 'No data yet' : formatNumber(progress.currentValue)}
              {progressUnit ? ` / ${formatNumber(progress.targetValue ?? 0)} ${progressUnit}` : ''}
            </AppText>
              {progress.overdue ? <AppText accessibilityRole="alert">This goal is overdue.</AppText> : null}
            {progress.reached ? <AppText>Target reached</AppText> : <AppText variant="caption">Progress is calculated from your records.</AppText>}
          </View>
        ) : null}

        <View style={[styles.detailCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <AppText>Start date: {formatDate(goal.start_date)}</AppText>
          <AppText>Target date: {formatDate(goal.target_date)}</AppText>
          <AppText>Completion date: {formatDate(goal.completed_at)}</AppText>
        </View>

        {mutations.deleteGoal.error ? (
          <AppText accessibilityRole="alert" style={{ color: colors.danger }}>{mutations.deleteGoal.error.message}</AppText>
        ) : null}
        <View style={styles.actions}>
          <AppButton
            style={styles.detailActionButton}
            label="Edit goal"
            onPress={() => router.push({
              pathname: '/(app)/progress/goals/[goalId]/edit',
              params: { goalId: goal.id },
            } as unknown as Href)}
          />
          <AppButton style={styles.detailActionButton} label="Delete goal" onPress={confirmDelete} disabled={mutations.deleteGoal.isPending} />
        </View>
      </ScrollView>
    </AppScreen>
  );
}

function getGoalProgressUnit(goal: FitnessGoal): string | null {
  if (goal.goal_type === 'weight_target') return 'kg';
  if (goal.goal_type === 'body_measurement_target' && goal.body_measurement_type) {
    return getCanonicalMeasurementUnit(goal.body_measurement_type as BodyMeasurementType);
  }
  return goal.target_unit;
}

type GoalFormValues = {
  goalId?: string;
  goalType: GoalType;
  title: string;
  targetValue: number | null;
  targetUnit: string | null;
  startDate: string;
  targetDate: string | null;
  exerciseId: string | null;
  exerciseSlugSnapshot?: string | null;
  bodyMeasurementType: BodyMeasurementType | null;
  targetDirection: TargetDirection | null;
  status: GoalStatus;
};

export function NewGoalScreen() {
  return <GoalForm mode="create" />;
}

export function EditGoalScreen() {
  return <GoalForm mode="edit" />;
}

function GoalForm({ mode }: { mode: 'create' | 'edit' }) {
  const router = useRouter();
  const params = useLocalSearchParams<{ goalId?: string | string[] }>();
  const goalId = typeof params.goalId === 'string' ? params.goalId : null;
  const goals = useFitnessGoalsProgress();
  const exercises = useInfiniteExercises();
  const mutations = useProgressMutations();
  const { colors, radius, spacing } = useAppTheme();
  const goal = goals.data?.find((item) => item.id === goalId) ?? null;
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(null);
  const [exercisePickerOpen, setExercisePickerOpen] = useState(false);
  const form = useForm<GoalFormValues>({
    resolver: zodResolver(goalFormSchema),
    mode: 'onChange',
    defaultValues: {
      goalId: goalId ?? undefined,
      goalType: 'workout_count',
      title: '',
      targetValue: null,
      targetUnit: 'workouts',
      startDate: getLocalDateKey(new Date()),
      targetDate: null,
      exerciseId: null,
      exerciseSlugSnapshot: null,
      bodyMeasurementType: null,
      targetDirection: null,
      status: 'active',
    },
  });

  useEffect(() => {
    if (mode !== 'edit' || !goal) return;
    form.reset({
      goalId: goal.id,
      goalType: (goal.goal_type ?? 'workout_count') as GoalType,
      title: goal.title,
      targetValue: goal.target_value,
      targetUnit: goal.target_unit,
      startDate: goal.start_date,
      targetDate: goal.target_date,
      exerciseId: goal.exercise_id,
      exerciseSlugSnapshot: goal.exercise_slug_snapshot,
      bodyMeasurementType: goal.body_measurement_type as BodyMeasurementType | null,
      targetDirection: goal.target_direction as TargetDirection | null,
      status: goal.status,
    });
  }, [form, goal, mode]);

  const goalType = useWatch({ control: form.control, name: 'goalType' });
  const exerciseItems = useMemo(
    () => exercises.data?.pages.flatMap((page) => page.items) ?? [],
    [exercises.data?.pages],
  );
  const selectedExercise = exerciseItems.find(
    (item) => item.exercise.id === (selectedExerciseId ?? (mode === 'edit' ? goal?.exercise_id : null)),
  )?.exercise;
  const metricOptions = exerciseGoalMetrics[selectedExercise?.performance_type ?? ''] ?? [];

  const submit = form.handleSubmit(async (values) => {
    if (mode === 'create') {
      mutations.createGoal.mutate({
        goalType: values.goalType,
        title: values.title,
        targetValue: values.targetValue,
        targetUnit: values.targetUnit,
        startDate: values.startDate,
        targetDate: values.targetDate,
        exerciseId: values.goalType === 'exercise_performance' ? values.exerciseId : null,
        bodyMeasurementType: values.goalType === 'body_measurement_target'
          ? values.bodyMeasurementType
          : values.goalType === 'weight_target' ? 'weight' : null,
        targetDirection: values.goalType === 'weight_target' || values.goalType === 'body_measurement_target'
          ? values.targetDirection
          : null,
      }, { onSuccess: () => router.replace('/(app)/progress/goals' as Href) });
    } else if (goalId) {
      mutations.updateGoal.mutate({
        goalId,
        title: values.title,
        targetValue: values.targetValue,
        targetUnit: values.targetUnit,
        startDate: values.startDate,
        targetDate: values.targetDate,
        status: values.status,
        targetDirection: values.targetDirection,
      }, { onSuccess: () => router.replace('/(app)/progress/goals' as Href) });
    }
  });

  if (mode === 'edit' && goals.isPending) {
    return <AppScreen><ProgressLoadingState message="Loading goal..." /></AppScreen>;
  }
  if (mode === 'edit' && (goals.isError || !goal)) {
    return <AppScreen><ProgressErrorState message="The goal could not be loaded." onRetry={() => void goals.refetch()} /></AppScreen>;
  }

  return (
    <AppScreen style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.formKeyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.formScrollView}
          contentContainerStyle={[styles.formContent, { gap: spacing.md }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentInsetAdjustmentBehavior="automatic"
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        >
          <AppText variant="title">{mode === 'create' ? 'Create goal' : 'Edit goal'}</AppText>

        {mode === 'create' ? (
          <Controller
            control={form.control}
            name="goalType"
            render={({ field }) => (
              <View style={styles.formField}>
                <AppText>Goal type</AppText>
                <View style={styles.goalTypeGrid}>
                  {goalTypes.map((item) => (
                    <Pressable
                      key={item.value}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: field.value === item.value }}
                      onPress={() => {
                        field.onChange(item.value);
                        if (item.value === 'workout_count') form.setValue('targetUnit', 'workouts');
                        if (item.value === 'weekly_training_days') form.setValue('targetUnit', 'days_per_week');
                        if (item.value === 'weight_target') {
                          form.setValue('bodyMeasurementType', 'weight', { shouldValidate: true });
                          form.setValue('targetUnit', 'kg', { shouldValidate: true });
                        }
                        if (item.value === 'body_measurement_target') {
                          const measurementType = form.getValues('bodyMeasurementType') ?? 'weight';
                          form.setValue('bodyMeasurementType', measurementType);
                          form.setValue('targetUnit', getCanonicalMeasurementUnit(measurementType));
                          form.setValue('targetDirection', null);
                        }
                        if (item.value === 'exercise_performance') form.setValue('targetUnit', 'kg');
                        if (item.value !== 'exercise_performance') {
                          setSelectedExerciseId(null);
                          form.setValue('exerciseId', null);
                        }
                      }}
                      style={[
                        styles.goalType,
                        {
                          backgroundColor: field.value === item.value ? colors.primary : colors.surface,
                          borderColor: field.value === item.value ? colors.primary : colors.border,
                          borderRadius: radius.sm,
                        },
                      ]}
                    >
                      <AppText style={{ color: field.value === item.value ? colors.onPrimary : colors.text, textAlign: 'center', fontWeight: '700' }}>
                        {item.label}
                      </AppText>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          />
        ) : null}

        <Controller
          control={form.control}
          name="title"
          render={({ field }) => (
            <View style={styles.formField}>
              <AppText>Title</AppText>
              <TextInput
                accessibilityLabel="Goal title"
                value={field.value}
                onChangeText={field.onChange}
                maxLength={100}
                style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.sm }]}
              />
              {form.formState.errors.title ? <AppText accessibilityRole="alert" style={{ color: colors.danger }}>{form.formState.errors.title.message}</AppText> : null}
            </View>
          )}
        />

        <Controller
          control={form.control}
          name="targetValue"
          render={({ field }) => (
            <View style={styles.formField}>
              <AppText>Target value</AppText>
              <TextInput
                accessibilityLabel="Target value"
                keyboardType="decimal-pad"
                value={field.value === null ? '' : String(field.value)}
                onChangeText={(text) => field.onChange(text === '' ? null : Number(text))}
                style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.sm }]}
              />
              {form.formState.errors.targetValue ? <AppText accessibilityRole="alert" style={{ color: colors.danger }}>{form.formState.errors.targetValue.message}</AppText> : null}
            </View>
          )}
        />

        {goalType === 'weight_target' || goalType === 'body_measurement_target' ? (
          <Controller
            control={form.control}
            name="targetDirection"
            render={({ field }) => (
              <View style={styles.formField}>
                <AppText>{goalType === 'weight_target' ? 'Weight direction' : 'Measurement direction'}</AppText>
                <View style={styles.statusRow}>
                  {(['lose', 'gain', 'maintain'] as const).map((item) => (
                    <Pressable
                      key={item}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: field.value === item }}
                      onPress={() => field.onChange(item)}
                      style={[
                        styles.statusFilter,
                        {
                          backgroundColor: field.value === item ? colors.primary : colors.surface,
                          borderColor: field.value === item ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <AppText style={{ color: field.value === item ? colors.onPrimary : colors.text, fontWeight: '700' }}>
                        {item === 'lose' ? 'Decrease' : item === 'gain' ? 'Increase' : 'Maintain'}
                      </AppText>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          />
        ) : null}

        {goalType === 'body_measurement_target' ? (
          <Controller
            control={form.control}
            name="bodyMeasurementType"
            render={({ field }) => (
              <View style={styles.formField}>
                <AppText>Measurement type</AppText>
                <View style={styles.optionGrid}>
                  {(['weight', 'body_fat', 'chest', 'waist', 'hips', 'arms', 'thighs', 'height'] as const).map((item) => (
                    <Pressable
                      key={item}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: field.value === item }}
                      onPress={() => {
                        field.onChange(item);
                        form.setValue('targetUnit', getCanonicalMeasurementUnit(item));
                      }}
                      style={[
                        styles.optionChip,
                        {
                          backgroundColor: field.value === item ? colors.primary : colors.surface,
                          borderColor: field.value === item ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <AppText style={{ color: field.value === item ? colors.onPrimary : colors.text, fontWeight: '700', textAlign: 'center' }}>{item.replace('_', ' ')}</AppText>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          />
        ) : null}

        {goalType === 'exercise_performance' ? (
          <Controller
            control={form.control}
            name="exerciseId"
            render={({ field }) => (
              <View style={styles.formField}>
                <AppText>Exercise</AppText>
                {mode === 'edit' ? (
                  <AppText>{selectedExercise?.name ?? goal?.exercise_slug_snapshot ?? 'Exercise no longer in catalog'}</AppText>
                ) : exercises.isPending ? (
                  <ProgressLoadingState message="Loading exercises..." />
                ) : exercises.isError ? (
                  <ProgressErrorState message="Exercises could not be loaded." onRetry={() => void exercises.refetch()} />
                ) : (
                  <>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Choose an exercise"
                      accessibilityValue={{ text: selectedExercise?.name ?? 'No exercise selected' }}
                      accessibilityState={{ expanded: exercisePickerOpen }}
                      onPress={() => setExercisePickerOpen(true)}
                      style={[
                        styles.selectorButton,
                        { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.sm },
                      ]}
                    >
                      <AppText style={{ color: selectedExercise ? colors.text : colors.mutedText }}>
                        {selectedExercise?.name ?? 'Select an exercise'}
                      </AppText>
                      <AppText style={{ color: colors.mutedText }}>Choose</AppText>
                    </Pressable>
                    <Modal
                      visible={exercisePickerOpen}
                      transparent
                      animationType="slide"
                      onRequestClose={() => setExercisePickerOpen(false)}
                    >
                      <View style={styles.modalRoot}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Close exercise options"
                          onPress={() => setExercisePickerOpen(false)}
                          style={StyleSheet.absoluteFill}
                        />
                        <View
                          style={[
                            styles.modalPanel,
                            {
                              backgroundColor: colors.surface,
                              borderTopLeftRadius: radius.lg,
                              borderTopRightRadius: radius.lg,
                              paddingBottom: spacing.lg,
                            },
                          ]}
                        >
                          <View style={styles.modalHeader}>
                            <AppText variant="title">Choose an exercise</AppText>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Close exercise options"
                              onPress={() => setExercisePickerOpen(false)}
                            >
                              <AppText style={{ color: colors.primary, fontWeight: '700' }}>Close</AppText>
                            </Pressable>
                          </View>
                          <FlatList
                            data={exerciseItems}
                            keyExtractor={(item) => item.exercise.id}
                            contentContainerStyle={styles.modalOptions}
                            keyboardShouldPersistTaps="handled"
                            renderItem={({ item }) => {
                              const isSelected = field.value === item.exercise.id;
                              return (
                                <Pressable
                                  accessibilityRole="radio"
                                  accessibilityState={{ checked: isSelected }}
                                  onPress={() => {
                                    field.onChange(item.exercise.id);
                                    setSelectedExerciseId(item.exercise.id);
                                    form.setValue('targetUnit', getDefaultExerciseGoalMetric(item.exercise.performance_type));
                                    setExercisePickerOpen(false);
                                  }}
                                  style={[
                                    styles.modalOption,
                                    {
                                      backgroundColor: isSelected ? colors.background : colors.surface,
                                      borderRadius: radius.md,
                                    },
                                  ]}
                                >
                                  <AppText style={{ color: isSelected ? colors.primary : colors.text, fontWeight: isSelected ? '700' : '400' }}>
                                    {item.exercise.name}
                                  </AppText>
                                </Pressable>
                              );
                            }}
                          />
                        </View>
                      </View>
                    </Modal>
                  </>
                )}
              </View>
            )}
          />
        ) : null}

        {goalType === 'exercise_performance' && selectedExercise ? (
          <Controller
            control={form.control}
            name="targetUnit"
            render={({ field }) => (
              <View style={styles.formField}>
                <AppText>Performance metric</AppText>
                <View style={styles.optionGrid}>
                  {metricOptions.map((item) => (
                    <Pressable
                      key={item.value}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: field.value === item.value }}
                      onPress={() => field.onChange(item.value)}
                      style={[
                        styles.optionChip,
                        {
                          backgroundColor: field.value === item.value ? colors.primary : colors.surface,
                          borderColor: field.value === item.value ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <AppText style={{ color: field.value === item.value ? colors.onPrimary : colors.text, fontWeight: '700', textAlign: 'center' }}>
                        {item.label}
                      </AppText>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          />
        ) : null}

        <Controller
          control={form.control}
          name="startDate"
          render={({ field }) => (
            <View style={styles.formField}>
              <AppText>Start date</AppText>
              <GoalDateField label="Goal start date" value={field.value} onChange={field.onChange} />
              {form.formState.errors.startDate ? <AppText accessibilityRole="alert" style={{ color: colors.danger }}>{form.formState.errors.startDate.message}</AppText> : null}
            </View>
          )}
        />

        <Controller
          control={form.control}
          name="targetDate"
          render={({ field }) => (
            <View style={styles.formField}>
              <AppText>Target date</AppText>
              <GoalDateField
                label="Goal target date"
                value={field.value}
                onChange={field.onChange}
                onClear={() => field.onChange(null)}
              />
              {form.formState.errors.targetDate ? <AppText accessibilityRole="alert" style={{ color: colors.danger }}>{form.formState.errors.targetDate.message}</AppText> : null}
            </View>
          )}
        />

        {mode === 'edit' ? (
          <Controller
            control={form.control}
            name="status"
            render={({ field }) => (
              <View style={styles.formField}>
                <AppText>Status</AppText>
                <View style={styles.statusGrid}>
                  {(['active', 'paused', 'archived', 'completed'] as const).map((item) => (
                    <Pressable
                      key={item}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: field.value === item }}
                      onPress={() => field.onChange(item)}
                      style={[
                        styles.statusFilter,
                        styles.statusGridOption,
                        {
                          backgroundColor: field.value === item ? colors.primary : colors.surface,
                          borderColor: field.value === item ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <AppText numberOfLines={1} style={{ color: field.value === item ? colors.onPrimary : colors.text, fontWeight: '700' }}>{item}</AppText>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          />
        ) : null}

        {mutations.createGoal.error || mutations.updateGoal.error ? (
          <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
            {(mutations.createGoal.error ?? mutations.updateGoal.error)?.message}
          </AppText>
        ) : null}

        <AppButton
          label={mutations.createGoal.isPending || mutations.updateGoal.isPending
            ? 'Saving...'
            : mode === 'create' ? 'Create goal' : 'Update goal'}
          onPress={() => void submit()}
          disabled={mutations.createGoal.isPending
            || mutations.updateGoal.isPending
            || !form.formState.isValid}
        />
        </ScrollView>
      </KeyboardAvoidingView>
    </AppScreen>
  );
}

function GoalDateField({
  label,
  value,
  onChange,
  onClear,
}: {
  label: string;
  value: string | null;
  onChange: (date: string) => void;
  onClear?: () => void;
}) {
  const { colors, radius, spacing } = useAppTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [draftDate, setDraftDate] = useState<Date>(new Date());
  const selectedDate = parseLocalDateKey(value);
  const displayValue = selectedDate?.toLocaleDateString() ?? 'Select date';

  const openPicker = () => {
    setDraftDate(selectedDate ?? new Date());
    setIsOpen(true);
  };
  const closePicker = () => setIsOpen(false);

  return (
    <>
      <View style={styles.dateFieldRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityValue={{ text: value ?? 'Not set' }}
          onPress={openPicker}
          style={[
            styles.selectorButton,
            { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.sm },
          ]}
        >
          <AppText style={{ color: selectedDate ? colors.text : colors.mutedText }}>{displayValue}</AppText>
          <AppText style={{ color: colors.primary, fontWeight: '700' }}>Choose date</AppText>
        </Pressable>
        {onClear && value ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear target date" onPress={onClear}>
            <AppText style={{ color: colors.primary, fontWeight: '700' }}>Clear</AppText>
          </Pressable>
        ) : null}
      </View>
      {Platform.OS === 'android' && isOpen ? (
        <DateTimePicker
          value={draftDate}
          mode="date"
          presentation="dialog"
          positiveButton={{ label: 'Select' }}
          negativeButton={{ label: 'Cancel' }}
          accentColor={colors.primary}
          onValueChange={(_event, date) => {
            onChange(getLocalDateKey(date));
            closePicker();
          }}
          onDismiss={closePicker}
        />
      ) : null}
      {Platform.OS === 'ios' ? (
        <Modal visible={isOpen} transparent animationType="slide" onRequestClose={closePicker}>
          <View style={styles.modalRoot}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Close ${label} picker`}
              onPress={closePicker}
              style={StyleSheet.absoluteFill}
            />
            <View
              style={[
                styles.datePickerPanel,
                {
                  backgroundColor: colors.surface,
                  borderTopLeftRadius: radius.lg,
                  borderTopRightRadius: radius.lg,
                  paddingBottom: spacing.lg,
                },
              ]}
            >
              <AppText variant="title">{label}</AppText>
              <DateTimePicker
                value={draftDate}
                mode="date"
                display="inline"
                accentColor={colors.primary}
                onValueChange={(_event, date) => setDraftDate(date)}
              />
              <View style={styles.datePickerActions}>
                <AppButton label="Cancel" onPress={closePicker} style={styles.datePickerAction} />
                <AppButton
                  label="Set date"
                  onPress={() => {
                    onChange(getLocalDateKey(draftDate));
                    closePicker();
                  }}
                  style={styles.datePickerAction}
                />
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: 20, gap: 12 },
  header: { gap: 12 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headingCopy: { flex: 1, gap: 2 },
  createButton: { width: 48, height: 48, paddingHorizontal: 0, borderRadius: 10 },
  statusRow: { flexDirection: 'row', gap: 8 },
  statusGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statusFilter: { flex: 1, minHeight: 44, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  statusGridOption: { flexBasis: '48%', flexGrow: 1, minWidth: 0, paddingHorizontal: 8 },
  statusFilterLabel: { fontWeight: '600' },
  goalCard: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 10 },
  goalCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  goalCardCopy: { flex: 1, gap: 2 },
  goalTitle: { fontSize: 17, fontWeight: '700' },
  goalProgress: { gap: 6 },
  detailContent: { padding: 20, gap: 16 },
  detailHeader: { gap: 4 },
  detailCard: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 10 },
  detailProgress: { fontSize: 18, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 8 },
  detailActionButton: { flex: 1, minWidth: 0 },
  formKeyboardView: { flex: 1 },
  formScrollView: { flex: 1, width: '100%' },
  formContent: { flexGrow: 1, padding: 20, paddingBottom: 40 },
  formField: { gap: 8 },
  input: { minHeight: 48, borderWidth: 1, fontSize: 16, paddingHorizontal: 12 },
  goalTypeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  goalType: { minHeight: 52, flexBasis: '48%', flexGrow: 1, borderWidth: 1, alignItems: 'center', justifyContent: 'center', padding: 8 },
  optionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionChip: { minHeight: 48, flexBasis: '47%', flexGrow: 1, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 8 },
  selectorButton: { minHeight: 48, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 12 },
  dateFieldRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  modalRoot: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.4)' },
  modalPanel: { width: '100%', maxHeight: '70%', paddingTop: 20 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12 },
  modalOptions: { paddingHorizontal: 16, paddingBottom: 8 },
  modalOption: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16 },
  datePickerPanel: { width: '100%', paddingHorizontal: 20, paddingTop: 20, gap: 12 },
  datePickerActions: { flexDirection: 'row', gap: 12 },
  datePickerAction: { flex: 1 },
});
