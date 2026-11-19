import { Pressable, StyleSheet, View } from "react-native";

import { useAppTheme } from "@/shared/theme/theme-provider";
import { AppText } from "@/shared/ui/app-text";

type OnboardingChoiceProps = {
  label: string;
  description?: string;
  selected: boolean;
  multiple?: boolean;
  onPress: () => void;
  testID?: string;
};

export function OnboardingChoice({ label, description, selected, multiple = false, onPress, testID }: OnboardingChoiceProps) {
  const { colors, radius, spacing } = useAppTheme();
  return (
    <Pressable
      accessibilityRole={multiple ? "checkbox" : "radio"}
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.choice,
        {
          padding: spacing.md,
          gap: spacing.xs,
          borderRadius: radius.md,
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.surface : colors.background,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <View style={styles.heading}>
        <AppText style={styles.label}>{label}</AppText>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.indicator, { borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? colors.primary : "transparent" }]}
        />
      </View>
      {description ? <AppText variant="caption">{description}</AppText> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  choice: { borderWidth: 1, minHeight: 52, justifyContent: "center" },
  heading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  label: { fontWeight: "600", flexShrink: 1 },
  indicator: { width: 18, height: 18, borderWidth: 2, borderRadius: 9 },
});
