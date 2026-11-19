import { useEffect, useRef, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";

import { useAppTheme } from "@/shared/theme/theme-provider";
import { AppText } from "@/shared/ui/app-text";

type OnboardingNumberFieldProps = {
  label: string;
  unit: string;
  value: number | null;
  onValueChange: (value: number | null) => void;
  toStoredValue: (value: number) => number;
  fromStoredValue: (value: number) => number;
  helperText?: string;
  testID: string;
  onValidityChange?: (isValid: boolean) => void;
};

export function OnboardingNumberField({
  label, unit, value, onValueChange, toStoredValue, fromStoredValue, helperText, testID, onValidityChange,
}: OnboardingNumberFieldProps) {
  const { colors, radius, spacing } = useAppTheme();
  const [text, setText] = useState(value === null ? "" : String(Number(fromStoredValue(value).toFixed(1))));
  const [invalid, setInvalid] = useState(false);
  const isEditingRef = useRef(false);

  useEffect(() => {
    if (isEditingRef.current) return;
    setText(value === null ? "" : String(Number(fromStoredValue(value).toFixed(1))));
    setInvalid(false);
    onValidityChange?.(true);
  }, [fromStoredValue, onValidityChange, value]);

  const handleChange = (nextText: string) => {
    isEditingRef.current = true;
    setText(nextText);
    if (nextText.trim() === "") {
      setInvalid(false);
      onValidityChange?.(true);
      onValueChange(null);
      return;
    }
    const numericValue = Number(nextText);
    const isValid = Number.isFinite(numericValue);
    setInvalid(!isValid);
    onValidityChange?.(isValid);
    if (isValid) onValueChange(toStoredValue(numericValue));
  };

  return (
    <View style={{ gap: spacing.xs }}>
      <AppText>{label}</AppText>
      <View style={[styles.field, { borderColor: invalid ? colors.danger : colors.border, backgroundColor: colors.surface, borderRadius: radius.sm, paddingHorizontal: spacing.md }]}>
        <TextInput
          accessibilityLabel={invalid ? `${label}, invalid entry` : label}
          accessibilityHint={helperText}
          value={text}
          onChangeText={handleChange}
          onBlur={() => { isEditingRef.current = false; }}
          keyboardType="decimal-pad"
          returnKeyType="done"
          selectTextOnFocus
          testID={testID}
          style={[styles.input, { color: colors.text }]}
        />
        <AppText variant="caption">{unit}</AppText>
      </View>
      {invalid ? <AppText accessibilityRole="alert" style={{ color: colors.danger }}>Enter a valid number.</AppText> : helperText ? <AppText variant="caption">{helperText}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { minHeight: 48, borderWidth: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  input: { flex: 1, minHeight: 46, fontSize: 16, paddingVertical: 8 },
});
