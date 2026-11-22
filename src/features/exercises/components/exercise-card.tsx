import { memo, useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";

import type { ExerciseListItem } from "@/features/exercises/exercise-types";
import { useAppTheme } from "@/shared/theme/theme-provider";
import { AppText } from "@/shared/ui/app-text";

type Props = {
  item: ExerciseListItem;
  onOpen: (id: string) => void;
};

function ExerciseCardComponent({ item, onOpen }: Props) {
  const { colors, radius } = useAppTheme();
  const { exercise, primaryMuscleGroups, equipment, thumbnailUrl } = item;
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const showImage = Boolean(thumbnailUrl && failedImageUrl !== thumbnailUrl);
  const onPress = useCallback(() => onOpen(exercise.id), [exercise.id, onOpen]);
  const muscleLabel = primaryMuscleGroups.map((group) => group.name).join(", ") || "Muscle group";
  const equipmentLabel = equipment.map((entry) => entry.name).join(", ") || "Bodyweight";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${exercise.name}, ${muscleLabel}, ${equipmentLabel}, ${exercise.difficulty}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          opacity: pressed ? 0.86 : 1,
        },
      ]}
      testID={`exercise-card-${exercise.id}`}
    >
      <View style={[styles.media, { backgroundColor: colors.background, borderRadius: radius.md }]}>
        {showImage && thumbnailUrl ? (
          <Image
            accessibilityLabel={`${exercise.name} demonstration image`}
            source={{ uri: thumbnailUrl }}
            contentFit="cover"
            cachePolicy="memory-disk"
            recyclingKey={exercise.id}
            onError={() => setFailedImageUrl(thumbnailUrl)}
            style={StyleSheet.absoluteFill}
          />
        ) : (
          <AppText
            accessibilityLabel="No exercise image available"
            style={{ color: colors.mutedText, fontSize: 26 }}
          >
            +
          </AppText>
        )}
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <AppText style={styles.name}>{exercise.name}</AppText>
        <AppText variant="caption">{muscleLabel}</AppText>
        <View style={styles.metaRow}>
          <AppText variant="caption" numberOfLines={1} style={{ flex: 1 }}>
            {equipmentLabel}
          </AppText>
          <View style={[styles.badge, { backgroundColor: colors.background, borderRadius: radius.pill }]}>
            <AppText variant="caption" style={styles.badgeText}>
              {exercise.difficulty}
            </AppText>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

export const ExerciseCard = memo(ExerciseCardComponent);

const styles = StyleSheet.create({
  card: {
    minHeight: 112,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderWidth: 1,
    padding: 12,
    marginHorizontal: 20,
    marginBottom: 12,
  },
  media: {
    width: 84,
    height: 84,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  name: { fontSize: 16, lineHeight: 22, fontWeight: "700" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  badge: { paddingHorizontal: 9, paddingVertical: 4 },
  badgeText: { textTransform: "capitalize", fontWeight: "600" },
});
