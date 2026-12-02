import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

import type {
  Equipment,
  ExerciseDifficulty,
  MuscleGroup,
} from "@/features/exercises/exercise-types";
import { useAppTheme } from "@/shared/theme/theme-provider";
import { AppText } from "@/shared/ui/app-text";

type FilterOption<T extends string> = { label: string; value: T };
type FilterPickerProps<T extends string> = {
  label: string;
  value: string;
  options: FilterOption<T>[];
  onChange: (value: string) => void;
  testID: string;
};

function FilterPicker<T extends string>({
  label,
  value,
  options,
  onChange,
  testID,
}: FilterPickerProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const { colors, radius, spacing } = useAppTheme();
  const selectedLabel =
    options.find((option) => option.value === value)?.label ??
    `All ${label.toLowerCase()}`;

  return (
    <View style={styles.item}>
      <AppText variant="caption" style={styles.label}>{label}</AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: selectedLabel }}
        accessibilityState={{ expanded: isOpen }}
        testID={`${testID}-selector`}
        onPress={() => setIsOpen(true)}
        style={({ pressed }) => [
          styles.selector,
          { borderBottomColor: colors.border, opacity: pressed ? 0.75 : 1 },
        ]}
      >
        <AppText numberOfLines={1} style={[styles.selectedValue, { color: colors.text }]}>
          {selectedLabel}
        </AppText>
        <AppText variant="caption" style={{ color: colors.mutedText }}>⌄</AppText>
      </Pressable>
      <Modal
        transparent
        visible={isOpen}
        animationType="fade"
        onRequestClose={() => setIsOpen(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Close ${label} options`}
            onPress={() => setIsOpen(false)}
            style={StyleSheet.absoluteFill}
          />
          <View
            style={[
              styles.optionPanel,
              {
                backgroundColor: colors.surface,
                borderTopLeftRadius: radius.lg,
                borderTopRightRadius: radius.lg,
                paddingBottom: spacing.lg,
              },
            ]}
          >
            <AppText variant="title" style={styles.panelTitle}>{label}</AppText>
            <ScrollView
              style={styles.optionsList}
              contentContainerStyle={styles.options}
              keyboardShouldPersistTaps="handled"
            >
              {options.map((option) => {
                const isSelected = option.value === value;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    testID={`${testID}-option-${option.value || "all"}`}
                    onPress={() => {
                      onChange(option.value);
                      setIsOpen(false);
                    }}
                    style={({ pressed }) => [
                      styles.option,
                      {
                        backgroundColor: isSelected ? colors.background : colors.surface,
                        borderRadius: radius.md,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}
                  >
                    <AppText
                      style={{
                        color: isSelected ? colors.primary : colors.text,
                        fontWeight: isSelected ? "600" : "400",
                      }}
                    >
                      {option.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

export function MuscleGroupFilter({
  groups,
  value,
  onChange,
}: {
  groups: MuscleGroup[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <FilterPicker
      label="Muscle group"
      value={value}
      onChange={onChange}
      testID="muscle-filter"
      options={[
        { label: "All muscle group", value: "" },
        ...groups.map((item) => ({ label: item.name, value: item.id })),
      ]}
    />
  );
}

export function EquipmentFilter({
  equipment,
  value,
  onChange,
}: {
  equipment: Equipment[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <FilterPicker
      label="Equipment"
      value={value}
      onChange={onChange}
      testID="equipment-filter"
      options={[
        { label: "All equipment", value: "" },
        ...equipment.map((item) => ({ label: item.name, value: item.id })),
      ]}
    />
  );
}

export function DifficultyFilter({
  value,
  onChange,
}: {
  value: ExerciseDifficulty | "";
  onChange: (value: ExerciseDifficulty | "") => void;
}) {
  const levels: ExerciseDifficulty[] = ["beginner", "intermediate", "advanced"];
  return (
    <FilterPicker
      label="Difficulty"
      value={value}
      onChange={(nextValue) => onChange(nextValue as ExerciseDifficulty | "")}
      testID="difficulty-filter"
      options={[
        { label: "All difficulty", value: "" },
        ...levels.map((level) => ({
          label: level[0].toUpperCase() + level.slice(1),
          value: level,
        })),
      ]}
    />
  );
}

const styles = StyleSheet.create({
  item: { width: 180, flexShrink: 0, gap: 5 },
  label: { fontWeight: "600", paddingLeft: 16 },
  selector: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingRight: 6,
    borderBottomWidth: 1,
  },
  selectedValue: { flex: 1, paddingLeft: 16 },
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0, 0, 0, 0.4)",
  },
  optionPanel: { width: "100%", maxHeight: "70%", paddingTop: 20 },
  panelTitle: { paddingHorizontal: 20, paddingBottom: 12 },
  optionsList: { flexGrow: 0 },
  options: { paddingHorizontal: 16, paddingBottom: 8 },
  option: { minHeight: 48, justifyContent: "center", paddingHorizontal: 16 },
});
