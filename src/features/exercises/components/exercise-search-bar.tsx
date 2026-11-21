import { StyleSheet, TextInput, View } from "react-native";
import { AppText } from "@/shared/ui/app-text";
import { useAppTheme } from "@/shared/theme/theme-provider";
type Props = { value: string; onChangeText: (value: string) => void };
export function ExerciseSearchBar({ value, onChangeText }: Props) {
 const { colors, radius, spacing } = useAppTheme();
 return <View style={{ gap: spacing.xs }}><AppText variant="caption" style={styles.label}>Search exercises</AppText><TextInput accessibilityLabel="Search exercises" accessibilityRole="search" autoCapitalize="none" autoCorrect={false} clearButtonMode="while-editing" onChangeText={onChangeText} placeholder="Search by name" placeholderTextColor={colors.mutedText} returnKeyType="search" value={value} testID="exercise-search-input" style={[styles.input,{color:colors.text,backgroundColor:colors.surface,borderColor:colors.border,borderRadius:radius.md}]} /></View>;
}
const styles=StyleSheet.create({input:{minHeight:48,borderWidth:1,paddingHorizontal:14,fontSize:16},label:{fontWeight:"600"}});
