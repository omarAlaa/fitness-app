import { StyleSheet, View } from "react-native";

import type { ExerciseDetail as ExerciseDetailData } from "@/features/exercises/exercise-types";
import { ExerciseMedia } from "@/features/exercises/components/exercise-media";
import { useAppTheme } from "@/shared/theme/theme-provider";
import { AppText } from "@/shared/ui/app-text";

type Props = { detail: ExerciseDetailData };

export function ExerciseDetails({ detail }: Props) {
  const { colors, spacing, radius } = useAppTheme();
  const primary = detail.muscleGroups.filter((item) => item.targetRole === "primary");
  const secondary = detail.muscleGroups.filter((item) => item.targetRole === "secondary");

  return (
    <View style={{ gap: spacing.lg }}>
      <ExerciseMedia media={detail.media} />
      <View style={{ gap: spacing.xs }}>
        <AppText variant="title">{detail.exercise.name}</AppText>
        <AppText variant="caption">
          {detail.category.name} � {detail.exercise.difficulty}
        </AppText>
      </View>
      <Section title="About" text={detail.exercise.description} />

      <View
        style={[
          styles.panel,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.lg,
            padding: spacing.md,
          },
        ]}
      >
        <AppText style={styles.heading}>Muscles worked</AppText>
        <DetailLine
          label="Primary"
          text={primary.map((item) => item.muscleGroup.name).join(", ") || "Not specified"}
        />
        <DetailLine
          label="Secondary"
          text={secondary.map((item) => item.muscleGroup.name).join(", ") || "None"}
        />
      </View>

      <View
        style={[
          styles.panel,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.lg,
            padding: spacing.md,
          },
        ]}
      >
        <AppText style={styles.heading}>Equipment</AppText>
        <AppText>{detail.equipment.map((item) => item.name).join(", ") || "Bodyweight"}</AppText>
      </View>

      <View style={{ gap: spacing.sm }}>
        <AppText style={styles.heading}>How to do it</AppText>
        {detail.instructions.length ? (
          detail.instructions.map((instruction) => (
            <View
              key={`${instruction.exercise_id}-${instruction.step_number}`}
              style={styles.instruction}
            >
              <View
                style={[
                  styles.number,
                  { backgroundColor: colors.primary, borderRadius: radius.pill },
                ]}
              >
                <AppText style={{ color: colors.onPrimary, fontWeight: "700" }}>
                  {instruction.step_number}
                </AppText>
              </View>
              <AppText style={{ flex: 1 }}>{instruction.instruction}</AppText>
            </View>
          ))
        ) : (
          <AppText variant="caption">Instructions are not available yet.</AppText>
        )}
      </View>
    </View>
  );
}

function Section({ title, text }: { title: string; text: string }) {
  return (
    <View style={styles.section}>
      <AppText style={styles.heading}>{title}</AppText>
      <AppText>{text}</AppText>
    </View>
  );
}

function DetailLine({ label, text }: { label: string; text: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.detailLine}>
      <AppText variant="caption" style={{ color: colors.mutedText, width: 84 }}>
        {label}
      </AppText>
      <AppText style={{ flex: 1 }}>{text}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderWidth: 1, gap: 8 },
  heading: { fontSize: 18, fontWeight: "700" },
  section: { gap: 4 },
  detailLine: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  instruction: { flexDirection: "row", gap: 12, alignItems: "flex-start", marginTop: 4 },
  number: {
    height: 28,
    minWidth: 28,
    paddingHorizontal: 7,
    alignItems: "center",
    justifyContent: "center",
  },
});
