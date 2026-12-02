import { Host, Picker } from "@expo/ui";
import { StyleSheet, View } from "react-native";

import type {
  Equipment,
  ExerciseDifficulty,
  MuscleGroup,
} from "@/features/exercises/exercise-types";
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
  return (
    <View style={styles.item}>
      <AppText variant="caption" style={styles.label}>{label}</AppText>
      <Host matchContents={{ vertical: true }} style={styles.host}>
        <Picker
          selectedValue={value}
          onValueChange={onChange}
          accessibilityLabel={label}
          testID={testID}
        >
          <Picker.Item label={`All ${label.toLowerCase()}`} value="" />
          {options.map((option) => (
            <Picker.Item key={option.value} label={option.label} value={option.value} />
          ))}
        </Picker>
      </Host>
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
      options={groups.map((item) => ({ label: item.name, value: item.id }))}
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
      options={equipment.map((item) => ({ label: item.name, value: item.id }))}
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
      options={levels.map((level) => ({
        label: level[0].toUpperCase() + level.slice(1),
        value: level,
      }))}
    />
  );
}

const styles = StyleSheet.create({
  item: { width: 180, flexShrink: 0, gap: 5 },
  label: { fontWeight: "600" },
  host: { width: "100%", minHeight: 44, justifyContent: "center" },
});
