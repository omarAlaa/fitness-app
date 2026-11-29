import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useAppTheme } from '@/shared/theme/theme-provider';
import { AppButton } from '@/shared/ui/app-button';
import { AppText } from '@/shared/ui/app-text';

export function MetricCard({
  label,
  value,
  caption,
}: {
  label: string;
  value: string;
  caption?: string;
}) {
  const { colors, radius, spacing } = useAppTheme();
  return (
    <View
      accessibilityRole="summary"
      style={[
        styles.metricCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.md,
          padding: spacing.md,
        },
      ]}
    >
      <AppText variant="caption">{label}</AppText>
      <AppText style={styles.metricValue}>{value}</AppText>
      {caption ? <AppText variant="caption">{caption}</AppText> : null}
    </View>
  );
}

export function ProgressSectionHeader({
  title,
  caption,
  actionLabel,
  onAction,
}: {
  title: string;
  caption?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionCopy}>
        <AppText accessibilityRole="header" style={styles.sectionTitle}>{title}</AppText>
        {caption ? <AppText variant="caption">{caption}</AppText> : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction}>
          <AppText style={styles.actionText}>{actionLabel}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ProgressLoadingState({ message = 'Loading progress...' }: { message?: string }) {
  const { colors, spacing } = useAppTheme();
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={message} style={[styles.state, { padding: spacing.xl }]}>
      <ActivityIndicator color={colors.primary} />
      <AppText variant="caption">{message}</AppText>
    </View>
  );
}

export function ProgressErrorState({
  message = 'Progress could not be loaded.',
  onRetry,
}: {
  message?: string;
  onRetry: () => void;
}) {
  const { spacing } = useAppTheme();
  return (
    <View accessibilityRole="alert" style={[styles.state, { padding: spacing.lg }]}>
      <AppText style={styles.stateTitle}>Something went wrong</AppText>
      <AppText variant="caption" style={styles.centerText}>{message}</AppText>
      <AppButton label="Try again" onPress={onRetry} />
    </View>
  );
}

export function ProgressEmptyState({
  title,
  message,
  actionLabel,
  onAction,
}: {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { spacing } = useAppTheme();
  return (
    <View style={[styles.state, { padding: spacing.lg }]}>
      <AppText accessibilityRole="header" style={styles.stateTitle}>{title}</AppText>
      <AppText variant="caption" style={styles.centerText}>{message}</AppText>
      {actionLabel && onAction ? <AppButton label={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

export function ProgressBar({
  value,
  label,
}: {
  value: number | null;
  label: string;
}) {
  const { colors, radius } = useAppTheme();
  const ratio = Math.max(0, Math.min(1, value ?? 0));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`${label}: ${Math.round(ratio * 100)} percent`}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
      style={[styles.progressTrack, { backgroundColor: colors.border, borderRadius: radius.pill }]}
    >
      <View
        style={[
          styles.progressFill,
          { width: `${ratio * 100}%`, backgroundColor: colors.primary, borderRadius: radius.pill },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  metricCard: { flexGrow: 1, flexBasis: 150, minHeight: 104, borderWidth: 1, gap: 4 },
  metricValue: { fontSize: 21, lineHeight: 28, fontWeight: '700' },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  sectionCopy: { flex: 1, gap: 3 },
  sectionTitle: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  actionText: { fontWeight: '700' },
  state: { alignItems: 'center', justifyContent: 'center', gap: 12, width: '100%' },
  stateTitle: { fontSize: 18, lineHeight: 24, fontWeight: '700', textAlign: 'center' },
  centerText: { textAlign: 'center' },
  progressTrack: { height: 10, width: '100%', overflow: 'hidden' },
  progressFill: { height: '100%' },
});
