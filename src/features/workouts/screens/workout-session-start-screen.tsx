import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';

import { useActiveWorkoutSession, useStartWorkoutSession } from '@/features/workouts/workout-session-queries';
import { useWorkoutProgram, useWorkoutPrograms } from '@/features/workouts/workout-program-queries';
import type { WorkoutProgramDetail } from '@/features/workouts/workout-program-types';
import { useAppTheme } from '@/shared/theme/theme-provider';
import { AppButton } from '@/shared/ui/app-button';
import { AppScreen } from '@/shared/ui/app-screen';
import { AppText } from '@/shared/ui/app-text';

const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: 20, gap: 16 },
  section: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  card: { padding: 16, borderWidth: 1, borderRadius: 14, gap: 6 },
  error: { color: '#B42318' },
});

export function WorkoutSessionStartScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const programs = useWorkoutPrograms();
  const active = useActiveWorkoutSession();
  const start = useStartWorkoutSession();
  const [selectedProgramId, setSelectedProgramId] = useState<string | null>(null);
  const [selectedDayId, setSelectedDayId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const program = useWorkoutProgram(selectedProgramId);
  const selectedDay = program.data?.workout_days.find((day) => day.id === selectedDayId) ?? null;

  const openSession = (sessionId: string) => {
    router.replace(`/(app)/workouts/active/${sessionId}` as Href);
  };

  const startWorkout = async () => {
    if (!selectedDay || !program.data || start.isPending) return;
    setErrorMessage('');

    try {
      const currentActive = await active.refetch();
      if (currentActive.isError) {
        throw currentActive.error;
      }
      if (currentActive.data) {
        openSession(currentActive.data.id);
        return;
      }

      const sessionId = await start.mutateAsync({
        workoutPlanId: program.data.id,
        workoutDayId: selectedDay.id,
      });
      openSession(sessionId);
    } catch (error) {
      const currentActive = await active.refetch();
      if (currentActive.data) {
        openSession(currentActive.data.id);
        return;
      }
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'The workout could not be started. Your selection is still here; try again.',
      );
    }
  };

  const selectProgram = (programId: string) => {
    setSelectedProgramId(programId);
    setSelectedDayId(null);
    setErrorMessage('');
  };

  return (
    <AppScreen style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppText variant="title">Start workout</AppText>
        <AppText variant="caption">
          Choose a saved program and day, then review the plan before starting.
        </AppText>

        {active.isPending ? (
          <View style={styles.row}>
            <ActivityIndicator accessibilityLabel="Checking active workout" color={colors.primary} />
            <AppText>Checking for an active workout…</AppText>
          </View>
        ) : active.isError ? (
          <View style={styles.section}>
            <AppText style={styles.error}>Could not check for an active workout.</AppText>
            <AppButton label="Retry" onPress={() => void active.refetch()} />
          </View>
        ) : active.data ? (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <AppText style={{ fontWeight: '700' }}>Workout in progress</AppText>
            <AppText>{active.data.workout_day_name_snapshot}</AppText>
            <AppButton
              label="Resume workout"
              onPress={() => openSession(active.data!.id)}
            />
          </View>
        ) : null}

        <View style={styles.section}>
          <AppText style={{ fontSize: 18, fontWeight: '700' }}>1. Choose a program</AppText>
          {programs.isPending ? (
            <View style={styles.row}>
              <ActivityIndicator accessibilityLabel="Loading workout programs" color={colors.primary} />
              <AppText>Loading programs…</AppText>
            </View>
          ) : programs.isError ? (
            <View style={styles.section}>
              <AppText style={styles.error}>Your workout programs could not be loaded.</AppText>
              <AppButton label="Retry" onPress={() => void programs.refetch()} />
            </View>
          ) : programs.data?.length ? (
            programs.data.map((item) => (
              <ProgramChoice
                key={item.id}
                name={item.name}
                description={`${item.workout_days.length} days`}
                selected={selectedProgramId === item.id}
                onPress={() => selectProgram(item.id)}
              />
            ))
          ) : (
            <AppText>No saved programs yet. Create a program before starting a workout.</AppText>
          )}
        </View>

        {selectedProgramId ? (
          <View style={styles.section}>
            <AppText style={{ fontSize: 18, fontWeight: '700' }}>2. Choose a day</AppText>
            {program.isPending ? (
              <View style={styles.row}>
                <ActivityIndicator accessibilityLabel="Loading workout plan" color={colors.primary} />
                <AppText>Loading workout days…</AppText>
              </View>
            ) : program.isError || !program.data ? (
              <View style={styles.section}>
                <AppText style={styles.error}>This program could not be loaded.</AppText>
                <AppButton label="Retry" onPress={() => void program.refetch()} />
              </View>
            ) : program.data.workout_days.length ? (
              program.data.workout_days.map((day) => (
                <DayChoice
                  key={day.id}
                  day={day}
                  selected={selectedDayId === day.id}
                  onPress={() => {
                    setSelectedDayId(day.id);
                    setErrorMessage('');
                  }}
                />
              ))
            ) : (
              <AppText>This program has no workout days yet.</AppText>
            )}
          </View>
        ) : null}

        {selectedDay ? (
          <WorkoutReview program={program.data!} dayId={selectedDay.id} />
        ) : null}

        {errorMessage ? <AppText accessibilityRole="alert" style={styles.error}>{errorMessage}</AppText> : null}
        {selectedDay ? (
          <AppButton
            label={start.isPending ? 'Starting…' : 'Start workout'}
            disabled={start.isPending || active.isPending || active.isError || selectedDay.workout_day_exercises.length === 0}
            onPress={() => void startWorkout()}
          />
        ) : null}
      </ScrollView>
    </AppScreen>
  );
}

function ProgramChoice({
  name,
  description,
  selected,
  onPress,
}: {
  name: string;
  description: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: selected ? colors.primary : colors.border },
      ]}
    >
      <AppText style={{ fontWeight: '700' }}>{name}</AppText>
      <AppText variant="caption">{description}</AppText>
    </Pressable>
  );
}

function DayChoice({
  day,
  selected,
  onPress,
}: {
  day: WorkoutProgramDetail['workout_days'][number];
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: selected ? colors.primary : colors.border },
      ]}
    >
      <AppText style={{ fontWeight: '700' }}>{day.name}</AppText>
      <AppText variant="caption">{day.workout_day_exercises.length} exercises</AppText>
    </Pressable>
  );
}

function WorkoutReview({ program, dayId }: { program: WorkoutProgramDetail; dayId: string }) {
  const { colors } = useAppTheme();
  const day = program.workout_days.find((item) => item.id === dayId);
  if (!day) return null;

  return (
    <View style={styles.section}>
      <AppText style={{ fontSize: 18, fontWeight: '700' }}>3. Review workout</AppText>
      <AppText>{program.name} · {day.name}</AppText>
      {day.workout_day_exercises.length ? day.workout_day_exercises.map((item, index) => (
        <View
          key={item.id}
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <AppText style={{ fontWeight: '700' }}>
            {index + 1}. {item.exercise?.name ?? 'Exercise'}
          </AppText>
          <AppText variant="caption">{formatPrescription(item)}</AppText>
          {item.notes ? <AppText variant="caption">{item.notes}</AppText> : null}
        </View>
      )) : <AppText>This day has no exercises and cannot be started.</AppText>}
    </View>
  );
}

function formatPrescription(item: WorkoutProgramDetail['workout_days'][number]['workout_day_exercises'][number]) {
  const reps = item.target_reps !== null
    ? `${item.target_reps} reps`
    : item.target_reps_min !== null && item.target_reps_max !== null
      ? `${item.target_reps_min}–${item.target_reps_max} reps`
      : 'reps not set';
  return `${item.sets} sets · ${reps}${item.target_weight_kg === null ? '' : ` · ${item.target_weight_kg} kg`}${item.rest_seconds === null ? '' : ` · ${item.rest_seconds}s rest`}`;
}
