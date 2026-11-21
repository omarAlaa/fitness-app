import { Pressable, StyleSheet, View } from "react-native";
import type { ExerciseListItem } from "@/features/exercises/exercise-types";
import { AppText } from "@/shared/ui/app-text";
import { useAppTheme } from "@/shared/theme/theme-provider";
type Props = { item: ExerciseListItem; onPress: () => void };
export function ExerciseCard({ item, onPress }: Props) {
 const { colors, radius } = useAppTheme();
 const { exercise, primaryMuscleGroups, equipment } = item;
 const muscleLabel = primaryMuscleGroups.map((group) => group.name).join(", ") || "Muscle group";
 const equipmentLabel = equipment.map((entry) => entry.name).join(", ") || "Bodyweight";
 return <Pressable accessibilityRole="button" accessibilityLabel={`Open ${exercise.name}, ${muscleLabel}, ${equipmentLabel}, ${exercise.difficulty}`} onPress={onPress} style={({ pressed }) => [styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, opacity: pressed ? 0.86 : 1 }]} testID={`exercise-card-${exercise.id}`}>
  <View style={[styles.media, { backgroundColor: colors.background, borderRadius: radius.md }]}><AppText accessibilityLabel="No exercise image available" style={{ color: colors.mutedText, fontSize: 26 }}>+</AppText></View>
  <View style={{ flex: 1, gap: 4 }}><AppText style={styles.name}>{exercise.name}</AppText><AppText variant="caption">{muscleLabel}</AppText><View style={styles.metaRow}><AppText variant="caption" numberOfLines={1} style={{ flex: 1 }}>{equipmentLabel}</AppText><View style={[styles.badge, { backgroundColor: colors.background, borderRadius: radius.pill }]}><AppText variant="caption" style={styles.badgeText}>{exercise.difficulty}</AppText></View></View></View>
 </Pressable>;
}
const styles = StyleSheet.create({ card:{minHeight:112,flexDirection:"row",alignItems:"center",gap:14,borderWidth:1,padding:12,marginHorizontal:20,marginBottom:12},media:{width:84,height:84,alignItems:"center",justifyContent:"center",overflow:"hidden"},name:{fontSize:16,lineHeight:22,fontWeight:"700"},metaRow:{flexDirection:"row",alignItems:"center",gap:8},badge:{paddingHorizontal:9,paddingVertical:4},badgeText:{textTransform:"capitalize",fontWeight:"600"} });
