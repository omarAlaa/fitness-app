import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { useAppTheme } from "@/shared/theme/theme-provider";
import { AppText } from "@/shared/ui/app-text";

export function ExerciseLoadingState() {
  const { colors, spacing } = useAppTheme();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Loading exercises"
      style={[styles.center, { padding: spacing.xl }]}
    >
      <ActivityIndicator color={colors.primary} />
      <AppText variant="caption">Loading exercises...</AppText>
    </View>
  );
}

type EmptyStateProps = {
  title?: string;
  message?: string;
  onClear?: () => void;
};

export function ExerciseEmptyState({
  title = "No exercises found",
  message = "Try changing or clearing your filters.",
  onClear,
}: EmptyStateProps) {
  const { colors, spacing, radius } = useAppTheme();
  return (
    <View style={[styles.center, { padding: spacing.xl, gap: spacing.sm }]}>
      <AppText style={styles.title}>{title}</AppText>
      <AppText variant="caption" style={styles.message}>{message}</AppText>
      {onClear ? (
        <Pressable
          accessibilityRole="button"
          onPress={onClear}
          style={[styles.button, { borderColor: colors.primary, borderRadius: radius.md }]}
        >
          <AppText style={{ color: colors.primary, fontWeight: "600" }}>Clear filters</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

type ErrorStateProps = {
  message?: string;
  onRetry: () => void;
};

export function ExerciseErrorState({
  message = "We could not load the exercise library.",
  onRetry,
}: ErrorStateProps) {
  const { colors, spacing, radius } = useAppTheme();
  return (
    <View style={[styles.center, { padding: spacing.xl, gap: spacing.sm }]}>
      <AppText style={styles.title}>Something went wrong</AppText>
      <AppText variant="caption" style={styles.message}>{message}</AppText>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        style={[styles.button, { backgroundColor: colors.primary, borderRadius: radius.md }]}
      >
        <AppText style={{ color: colors.onPrimary, fontWeight: "600" }}>Try again</AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 18, fontWeight: "700" },
  message: { textAlign: "center" },
  button: {
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
});
