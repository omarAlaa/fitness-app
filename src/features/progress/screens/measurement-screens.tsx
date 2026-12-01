import { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { useProfile } from '@/features/profile/profile-queries';
import { LineChart } from '@/features/progress/components/progress-charts';
import {
  ProgressEmptyState,
  ProgressErrorState,
  ProgressLoadingState,
  ProgressSectionHeader,
} from '@/features/progress/components/progress-components';
import {
  getAllowedUnits,
  getDefaultUnit,
  getMeasurementLabel,
  formatNumber,
  normalizeMeasurementValue,
} from '@/features/progress/progress-format';
import { useBodyMeasurement, useInfiniteBodyMeasurements, useProgressMutations } from '@/features/progress/progress-queries';
import type { BodyMeasurementType } from '@/features/progress/progress-types';
import { measurementFormSchema } from '@/features/progress/progress-validation';
import { useAppTheme } from '@/shared/theme/theme-provider';
import { AppButton } from '@/shared/ui/app-button';
import { AppScreen } from '@/shared/ui/app-screen';
import { AppText } from '@/shared/ui/app-text';

const measurementTypes: BodyMeasurementType[] = [
  'weight', 'body_fat', 'chest', 'waist', 'hips', 'arms', 'thighs', 'height',
];

export function MeasurementHistoryScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [type, setType] = useState<BodyMeasurementType>('weight');
  const history = useInfiniteBodyMeasurements(type, 50);
  const items = useMemo(
    () => history.data?.pages.flatMap((page) => page.items) ?? [],
    [history.data?.pages],
  );
  const chartPoints = useMemo(() => [...items].reverse(), [items]);
  const normalizedChartPoints = useMemo(
    () => chartPoints.map((item) => ({
      item,
      normalized: normalizeMeasurementValue(item.value, item.unit),
    })),
    [chartPoints],
  );
  const chartUnit = normalizedChartPoints[0]?.normalized.unit ?? '';

  return (
    <AppScreen style={styles.screen}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={history.isRefetching && !history.isFetchingNextPage}
            onRefresh={() => void history.refetch()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          <View style={styles.section}>
            <View style={styles.headerRow}>
              <View>
                <AppText variant="title">Body measurements</AppText>
                <AppText variant="caption">Track changes over time</AppText>
              </View>
              <AppButton
                label="Add"
                onPress={() => router.push('/(app)/progress/measurements/new' as Href)}
              />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {measurementTypes.map((item) => (
                <Pressable
                  key={item}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: type === item }}
                  onPress={() => setType(item)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: type === item ? colors.primary : colors.surface,
                      borderColor: type === item ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <AppText style={{ color: type === item ? colors.onPrimary : colors.text, fontWeight: '700' }}>
                    {getMeasurementLabel(item)}
                  </AppText>
                </Pressable>
              ))}
            </ScrollView>
            <View style={styles.section}>
              <ProgressSectionHeader title={`${getMeasurementLabel(type)} trend`} />
              {history.isPending ? (
                <ProgressLoadingState message="Loading measurement trend..." />
              ) : history.isError ? (
                <ProgressErrorState message="Measurements could not be loaded." onRetry={() => void history.refetch()} />
              ) : chartPoints.length > 0 ? (
                <LineChart
                  values={normalizedChartPoints.map(({ normalized }) => normalized.value)}
                  labels={chartPoints.map((item) => new Date(item.measured_at).toLocaleDateString())}
                  label={`${getMeasurementLabel(type)} trend in ${chartUnit}`}
                  formatter={(value) => `${formatNumber(value)} ${chartUnit}`}
                />
              ) : (
                <ProgressEmptyState title={`No ${getMeasurementLabel(type).toLowerCase()} records`} message="Add a measurement to start this trend." />
              )}
            </View>
            <ProgressSectionHeader title="History" />
          </View>
        }
        renderItem={({ item }) => (
          <View style={[styles.recordCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.recordCopy}>
              <AppText style={styles.recordValue}>{formatNumber(item.value)} {item.unit}</AppText>
              <AppText variant="caption">{new Date(item.measured_at).toLocaleString()}</AppText>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({
                pathname: '/(app)/progress/measurements/[measurementId]/edit',
                params: { measurementId: item.id, measurementType: type },
              } as unknown as Href)}
              style={[styles.editButton, { borderColor: colors.border }]}
            >
              <AppText style={{ fontWeight: '700' }}>Edit</AppText>
            </Pressable>
          </View>
        )}
        ListEmptyComponent={
          history.isPending ? (
            <ProgressLoadingState message="Loading history..." />
          ) : history.isError ? (
            <ProgressErrorState message="Measurement history could not be loaded." onRetry={() => void history.refetch()} />
          ) : undefined
        }
        onEndReached={() => {
          if (history.hasNextPage && !history.isFetchingNextPage) void history.fetchNextPage();
        }}
        ListFooterComponent={
          history.isFetchingNextPage
            ? <ProgressLoadingState message="Loading more..." />
            : history.isFetchNextPageError
              ? <ProgressErrorState message="More measurements could not be loaded." onRetry={() => void history.fetchNextPage()} />
              : undefined
        }
      />
    </AppScreen>
  );
}

type MeasurementFormValues = {
  measurementId?: string;
  measurementType: BodyMeasurementType;
  value: number;
  unit: string;
  measuredAt: string;
};

export function NewMeasurementScreen() {
  return <MeasurementForm mode="create" />;
}

export function EditMeasurementScreen() {
  return <MeasurementForm mode="edit" />;
}

function MeasurementForm({ mode }: { mode: 'create' | 'edit' }) {
  const router = useRouter();
  const params = useLocalSearchParams<{
    measurementId?: string | string[];
  }>();
  const measurementId = typeof params.measurementId === 'string' ? params.measurementId : null;
  const profile = useProfile();
  const mutations = useProgressMutations();
  const { colors, radius, spacing } = useAppTheme();
  const measurementQuery = useBodyMeasurement(mode === 'edit' ? measurementId : null);

  const form = useForm<MeasurementFormValues>({
    resolver: zodResolver(measurementFormSchema),
    defaultValues: {
      measurementType: 'weight',
      value: 0,
      unit: getDefaultUnit('weight', profile.data?.unit_system ?? 'metric'),
      measuredAt: new Date().toISOString(),
      ...(mode === 'edit' ? { measurementId: measurementId ?? '' } : {}),
    },
  });

  const type = useWatch({ control: form.control, name: 'measurementType' });

  useEffect(() => {
    if (mode !== 'edit' || !measurementId) return;
    const measurement = measurementQuery.data;
    if (!measurement) return;
    form.reset({
      measurementId,
      measurementType: measurement.measurement_type as BodyMeasurementType,
      value: measurement.value,
      unit: measurement.unit,
      measuredAt: new Date(measurement.measured_at).toISOString(),
    });
  }, [form, measurementId, measurementQuery.data, mode]);

  const submit = form.handleSubmit(async (values) => {
    const dateValue = /^\d{4}-\d{2}-\d{2}$/.test(values.measuredAt)
      ? new Date(`${values.measuredAt}T12:00:00.000Z`).toISOString()
      : values.measuredAt;
    if (mode === 'create') {
      mutations.createMeasurement.mutate({
        measurementType: values.measurementType,
        value: values.value,
        unit: values.unit,
        measuredAt: dateValue,
      }, { onSuccess: () => router.back() });
    } else if (measurementId) {
      mutations.updateMeasurement.mutate({
        measurementId,
        measurementType: values.measurementType,
        value: values.value,
        unit: values.unit,
        measuredAt: dateValue,
      }, { onSuccess: () => router.back() });
    }
  });

  const confirmDelete = () => {
    if (!measurementId) return;
    Alert.alert(
      'Delete measurement?',
      'This measurement will be removed from your history.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => mutations.deleteMeasurement.mutate(measurementId, { onSuccess: () => router.back() }),
        },
      ],
    );
  };

  if (mode === 'edit' && !measurementId) {
    return (
      <AppScreen>
        <ProgressEmptyState title="Measurement unavailable" message="Open a measurement from your history to edit it." />
      </AppScreen>
    );
  }
  if (mode === 'edit' && measurementQuery.isPending) {
    return <AppScreen><ProgressLoadingState message="Loading measurement..." /></AppScreen>;
  }
  if (mode === 'edit' && measurementQuery.isError) {
    return (
      <AppScreen>
        <ProgressErrorState
          message="The measurement could not be loaded."
          onRetry={() => void measurementQuery.refetch()}
        />
      </AppScreen>
    );
  }
  if (mode === 'edit' && !measurementQuery.data) {
    return (
      <AppScreen>
        <ProgressEmptyState title="Measurement unavailable" message="This measurement may have been deleted." />
      </AppScreen>
    );
  }

  return (
    <AppScreen>
      <ScrollView contentContainerStyle={[styles.formContent, { gap: spacing.md }]}>
        <AppText variant="title">{mode === 'create' ? 'Add measurement' : 'Edit measurement'}</AppText>

        <Controller
          control={form.control}
          name="measurementType"
          render={({ field }) => (
            <View style={styles.formField}>
              <AppText>Measurement type</AppText>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {measurementTypes.map((item) => (
                  <Pressable
                    key={item}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: field.value === item }}
                    onPress={() => {
                      field.onChange(item);
                      const allowed = getAllowedUnits(item);
                      form.setValue('unit', allowed.includes(form.getValues('unit')) ? form.getValues('unit') : allowed[0]);
                    }}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: field.value === item ? colors.primary : colors.surface,
                        borderColor: field.value === item ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <AppText style={{ color: field.value === item ? colors.onPrimary : colors.text, fontWeight: '700' }}>
                      {getMeasurementLabel(item)}
                    </AppText>
                  </Pressable>
                ))}
              </ScrollView>
              {form.formState.errors.measurementType ? (
                <AppText accessibilityRole="alert" style={{ color: colors.danger }}>{form.formState.errors.measurementType.message}</AppText>
              ) : null}
            </View>
          )}
        />

        <Controller
          control={form.control}
          name="value"
          render={({ field }) => (
            <View style={styles.formField}>
              <AppText>Value</AppText>
              <TextInput
                accessibilityLabel="Measurement value"
                keyboardType="decimal-pad"
                value={field.value ? String(field.value) : ''}
                onChangeText={(text) => field.onChange(text === '' ? 0 : Number(text))}
                style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.sm }]}
              />
              {form.formState.errors.value ? (
                <AppText accessibilityRole="alert" style={{ color: colors.danger }}>{form.formState.errors.value.message}</AppText>
              ) : null}
            </View>
          )}
        />

        <Controller
          control={form.control}
          name="unit"
          render={({ field }) => (
            <View style={styles.formField}>
              <AppText>Unit</AppText>
              <View style={styles.unitRow}>
                {getAllowedUnits(type).map((unit) => (
                  <Pressable
                    key={unit}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: field.value === unit }}
                    onPress={() => field.onChange(unit)}
                    style={[
                      styles.unit,
                      {
                        backgroundColor: field.value === unit ? colors.primary : colors.surface,
                        borderColor: field.value === unit ? colors.primary : colors.border,
                        borderRadius: radius.sm,
                      },
                    ]}
                  >
                    <AppText style={{ color: field.value === unit ? colors.onPrimary : colors.text, fontWeight: '700' }}>{unit}</AppText>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        />

        <Controller
          control={form.control}
          name="measuredAt"
          render={({ field }) => (
            <View style={styles.formField}>
              <AppText>Measurement date</AppText>
              <TextInput
                accessibilityLabel="Measurement date"
                placeholder="YYYY-MM-DD"
                value={field.value.length === 10 ? field.value : field.value.slice(0, 10)}
                onChangeText={field.onChange}
                style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.sm }]}
              />
              {form.formState.errors.measuredAt ? (
                <AppText accessibilityRole="alert" style={{ color: colors.danger }}>{form.formState.errors.measuredAt.message}</AppText>
              ) : null}
            </View>
          )}
        />

        {mutations.createMeasurement.error || mutations.updateMeasurement.error ? (
          <AppText accessibilityRole="alert" style={{ color: colors.danger }}>
            {(mutations.createMeasurement.error ?? mutations.updateMeasurement.error)?.message}
          </AppText>
        ) : null}

        <AppButton
          label={mutations.createMeasurement.isPending || mutations.updateMeasurement.isPending
            ? 'Saving...'
            : mode === 'create' ? 'Save measurement' : 'Update measurement'}
          onPress={() => void submit()}
          disabled={mutations.createMeasurement.isPending || mutations.updateMeasurement.isPending}
        />
        {mode === 'edit' ? (
          <AppButton label="Delete measurement" onPress={confirmDelete} disabled={mutations.deleteMeasurement.isPending} />
        ) : null}
        {mutations.deleteMeasurement.error ? (
          <AppText accessibilityRole="alert" style={{ color: colors.danger }}>{mutations.deleteMeasurement.error.message}</AppText>
        ) : null}
      </ScrollView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: 20, gap: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  section: { gap: 10 },
  chips: { gap: 8, paddingVertical: 2 },
  chip: { minHeight: 44, borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  recordCard: { borderWidth: 1, borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  recordCopy: { flex: 1, gap: 3 },
  recordValue: { fontSize: 17, fontWeight: '700' },
  editButton: { minHeight: 44, minWidth: 64, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  formContent: { padding: 20, paddingBottom: 40 },
  formField: { gap: 8 },
  input: { minHeight: 48, borderWidth: 1, fontSize: 16, paddingHorizontal: 12 },
  unitRow: { flexDirection: 'row', gap: 8 },
  unit: { flex: 1, minHeight: 48, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
