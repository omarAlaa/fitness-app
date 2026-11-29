import { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';

import { useInfiniteExercises } from '@/features/exercises/exercise-queries';
import {
  ProgressBar,
  ProgressEmptyState,
  ProgressErrorState,
  ProgressLoadingState,
} from '@/features/progress/components/progress-components';
import { formatDate, formatNumber } from '@/features/progress/progress-format';
import {
  useFitnessGoalsProgress,
  useGoalProgress,
  useProgressMutations,
} from '@/features/progress/progress-queries';
import type {
  FitnessGoal,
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

export function GoalListScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [status, setStatus] = useState<'active' | 'completed'>('active');
  const goals = useFitnessGoalsProgress();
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
            <View style={styles.titleRow}>
              <View>
                <AppText variant="title">Goals</AppText>
                <AppText variant="caption">Track targets from workout and measurement data</AppText>
              </View>
              <AppButton label="Create" onPress={() => router.push('/(app)/progress/goals/new' as Href)} />
            </View>
            <View style={styles.statusRow}>
              {(['active', 'completed'] as const).map((item) => (
                <AppText
                  key={item}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: status === item }}
                  onPress={() => setStatus(item)}
                  style={[
                    styles.statusFilter,
                    {
                      color: status === item ? colors.onPrimary : colors.text,
                      backgroundColor: status === item ? colors.primary : colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  {item === 'active' ? 'Active' : 'Completed'}
                </AppText>
              ))}
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <GoalCard
            goal={item}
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

function GoalCard({ goal, onPress }: { goal: FitnessGoal; onPress: () => void }) {
  const { colors } = useAppTheme();
  const progress = useGoalProgress(goal.id);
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
      {progress.isPending ? (
        <ProgressLoadingState message="Calculating progress..." />
      ) : progress.isError ? (
        <AppText accessibilityRole="alert" variant="caption">Progress unavailable</AppText>
      ) : progress.data ? (
        <View style={styles.goalProgress}>
          <ProgressBar value={progress.data.progressRatio} label={goal.title} />
          <AppText variant="caption">
            {formatNumber(progress.data.currentValue)}
            {progress.data.targetUnit ? ` / ${formatNumber(progress.data.targetValue ?? 0)} ${progress.data.targetUnit}` : ''}
          </AppText>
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
  const progress = useGoalProgress(goalId);
  const mutations = useProgressMutations();
  const { colors } = useAppTheme();
  const goal = goals.data?.find((item) => item.id === goalId) ?? null;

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
  if (goals.isPending || progress.isPending) {
    return <AppScreen><ProgressLoadingState message="Loading goal..." /></AppScreen>;
  }
  if (goals.isError || progress.isError || !goal) {
    return (
      <AppScreen>
        <ProgressErrorState
          message="The goal could not be loaded."
          onRetry={() => { void goals.refetch(); void progress.refetch(); }}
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

        {progress.data ? (
          <View style={[styles.detailCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <ProgressBar value={progress.data.progressRatio} label={goal.title} />
            <AppText style={styles.detailProgress}>
              {formatNumber(progress.data.currentValue)}
              {progress.data.targetUnit ? ` / ${formatNumber(progress.data.targetValue ?? 0)} ${progress.data.targetUnit}` : ''}
            </AppText>
            {progress.data.reached ? <AppText>Target reached</AppText> : <AppText variant="caption">Progress is calculated from your records.</AppText>}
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
            label="Edit goal"
            onPress={() => router.push({
              pathname: '/(app)/progress/goals/[goalId]/edit',
              params: { goalId: goal.id },
            } as unknown as Href)}
          />
          <AppButton label="Delete goal" onPress={confirmDelete} disabled={mutations.deleteGoal.isPending} />
        </View>
      </ScrollView>
    </AppScreen>
  );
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
  const form = useForm<GoalFormValues>({
    resolver: zodResolver(goalFormSchema),
    defaultValues: {
      goalId: goalId ?? undefined,
      goalType: 'workout_count',
      title: '',
      targetValue: null,
      targetUnit: 'workouts',
      startDate: new Date().toISOString().slice(0, 10),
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

  const goalType = form.watch('goalType');
  const exerciseItems = useMemo(
    () => exercises.data?.pages.flatMap((page) => page.items) ?? [],
    [exercises.data?.pages],
  );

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
        targetDirection: values.goalType === 'weight_target' ? values.targetDirection : null,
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
    <AppScreen>
      <ScrollView contentContainerStyle={[styles.formContent, { gap: spacing.md }]}>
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
                        if (item.value === 'weight_target') form.setValue('targetUnit', 'kg');
                        if (item.value === 'body_measurement_target') form.setValue('targetUnit', 'cm');
                        if (item.value === 'exercise_performance') form.setValue('targetUnit', 'kg');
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

        {goalType === 'weight_target' ? (
          <Controller
            control={form.control}
            name="targetDirection"
            render={({ field }) => (
              <View style={styles.formField}>
                <AppText>Target direction</AppText>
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
                      <AppText style={{ color: field.value === item ? colors.onPrimary : colors.text, fontWeight: '700' }}>{item}</AppText>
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
                <View style={styles.statusRow}>
                  {(['weight', 'body_fat', 'chest', 'waist', 'hips', 'arms', 'thighs', 'height'] as const).map((item) => (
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
                      <AppText style={{ color: field.value === item ? colors.onPrimary : colors.text, fontWeight: '700' }}>{item.replace('_', ' ')}</AppText>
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
                {exercises.isPending ? (
                  <ProgressLoadingState message="Loading exercises..." />
                ) : exercises.isError ? (
                  <ProgressErrorState message="Exercises could not be loaded." onRetry={() => void exercises.refetch()} />
                ) : (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.exerciseChips}>
                    {exerciseItems.map((item) => (
                      <Pressable
                        key={item.exercise.id}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: field.value === item.exercise.id }}
                        onPress={() => field.onChange(item.exercise.id)}
                        style={[
                          styles.exerciseChip,
                          {
                            backgroundColor: field.value === item.exercise.id ? colors.primary : colors.surface,
                            borderColor: field.value === item.exercise.id ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <AppText style={{ color: field.value === item.exercise.id ? colors.onPrimary : colors.text, fontWeight: '700' }}>
                          {item.exercise.name}
                        </AppText>
                      </Pressable>
                    ))}
                  </ScrollView>
                )}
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
              <TextInput
                accessibilityLabel="Goal start date"
                value={field.value}
                onChangeText={field.onChange}
                placeholder="YYYY-MM-DD"
                style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.sm }]}
              />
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
              <TextInput
                accessibilityLabel="Goal target date"
                value={field.value ?? ''}
                onChangeText={(text) => field.onChange(text.trim() || null)}
                placeholder="YYYY-MM-DD"
                style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.sm }]}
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
                <View style={styles.statusRow}>
                  {(['active', 'paused', 'archived', 'completed'] as const).map((item) => (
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
                      <AppText style={{ color: field.value === item ? colors.onPrimary : colors.text, fontWeight: '700' }}>{item}</AppText>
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
          disabled={mutations.createGoal.isPending || mutations.updateGoal.isPending}
        />
      </ScrollView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: 20, gap: 12 },
  header: { gap: 12 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statusFilter: { flexGrow: 1, minHeight: 44, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  goalCard: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 10 },
  goalCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  goalCardCopy: { flex: 1, gap: 2 },
  goalTitle: { fontSize: 17, fontWeight: '700' },
  goalProgress: { gap: 6 },
  detailContent: { padding: 20, gap: 16 },
  detailHeader: { gap: 4 },
  detailCard: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 10 },
  detailProgress: { fontSize: 18, fontWeight: '700' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  formContent: { padding: 20, paddingBottom: 40 },
  formField: { gap: 8 },
  input: { minHeight: 48, borderWidth: 1, fontSize: 16, paddingHorizontal: 12 },
  goalTypeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  goalType: { minHeight: 52, flexBasis: '48%', flexGrow: 1, borderWidth: 1, alignItems: 'center', justifyContent: 'center', padding: 8 },
  exerciseChips: { gap: 8 },
  exerciseChip: { minHeight: 44, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
});
