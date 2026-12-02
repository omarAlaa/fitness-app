/* eslint-disable @typescript-eslint/no-require-imports */
import type { ReactElement, ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { ExerciseLibraryScreen } from "@/features/exercises/screens/exercise-library-screen";
import { MuscleGroupFilter as AndroidMuscleGroupFilter } from "@/features/exercises/components/exercise-filters.android";
import { useInfiniteExercises, useExerciseTaxonomy } from "@/features/exercises/exercise-queries";
import { ThemeProvider } from "@/shared/theme/theme-provider";

jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("@/features/exercises/exercise-queries", () => ({
  useInfiniteExercises: jest.fn(),
  useExerciseTaxonomy: jest.fn(),
}));
jest.mock("@expo/ui", () => {
  const React = require("react");
  const { Pressable, Text } = require("react-native");
  const Item = () => null;
  const Picker = ({ children, onValueChange, testID }: { children: ReactNode; onValueChange: (value: string) => void; testID: string }) =>
    React.createElement(
      React.Fragment,
      null,
      React.Children.map(children, (child: ReactElement<{ value: string; label: string }>) =>
        React.createElement(
          Pressable,
          {
            key: String(child.props.value),
            testID: testID + "-option-" + (child.props.value || "all"),
            onPress: () => onValueChange(child.props.value),
          },
          React.createElement(Text, null, child.props.label),
        ),
      ),
    );
  Picker.Item = Item;
  return { Host: ({ children }: { children: ReactNode }) => children, Picker };
});

const listHook = jest.mocked(useInfiniteExercises);
const taxonomyHook = jest.mocked(useExerciseTaxonomy);
const chest = { id: "chest", slug: "chest", name: "Chest", sort_order: 1 };
const back = { id: "back", slug: "back", name: "Back", sort_order: 2 };
const dumbbells = { id: "dumbbells", slug: "dumbbells", name: "Dumbbells", sort_order: 1 };
const exercise = { id: "e1", slug: "press", name: "Press", description: "Press", category_id: "cat", difficulty: "beginner", is_active: true, created_at: "", updated_at: "" };
const row = { exercise, primaryMuscleGroups: [chest], equipment: [dumbbells], thumbnailUrl: null };
const fetchNextPage = jest.fn();
const refetch = jest.fn();
function result(hasNextPage = false, items = [row]) {
  return {
    data: { pages: [{ items, nextCursor: null }] },
    isPending: false, isError: false, isRefetching: false,
    isFetchingNextPage: false, isFetchNextPageError: false,
    hasNextPage, fetchNextPage, refetch,
  } as never;
}
beforeEach(() => {
  jest.clearAllMocks();
  listHook.mockReset();
  taxonomyHook.mockReset();
  listHook.mockReturnValue(result());
  taxonomyHook.mockReturnValue({
    data: { muscleGroups: [chest, back], equipment: [dumbbells], categories: [] },
    isError: false,
  } as never);
});

it("clears one filter while preserving the remaining selected filters", async () => {
  await render(<ThemeProvider><ExerciseLibraryScreen /></ThemeProvider>);
  await fireEvent.press(screen.getByTestId("muscle-filter-option-chest"));
  await fireEvent.press(screen.getByTestId("equipment-filter-option-dumbbells"));
  await fireEvent.press(screen.getByTestId("muscle-filter-option-all"));
  expect(listHook).toHaveBeenLastCalledWith(expect.objectContaining({
    muscleGroupId: undefined,
    equipmentId: "dumbbells",
  }));
});

it("applies Android filter selections from the option sheet", async () => {
  const onChange = jest.fn();
  await render(
    <ThemeProvider>
      <AndroidMuscleGroupFilter groups={[chest]} value="" onChange={onChange} />
    </ThemeProvider>,
  );
  await fireEvent.press(screen.getByTestId("muscle-filter-selector"));
  await fireEvent.press(screen.getByTestId("muscle-filter-option-chest"));
  expect(onChange).toHaveBeenCalledWith("chest");
});

it("clears all selected filters", async () => {
  listHook.mockReturnValue(result(false, []));
  await render(<ThemeProvider><ExerciseLibraryScreen /></ThemeProvider>);
  await fireEvent.press(screen.getByTestId("muscle-filter-option-chest"));
  await fireEvent.press(screen.getByTestId("equipment-filter-option-dumbbells"));
  await fireEvent.press(screen.getByTestId("difficulty-filter-option-advanced"));
  await fireEvent.press(screen.getByText("Clear filters"));
  expect(listHook).toHaveBeenLastCalledWith(expect.objectContaining({
    search: undefined, muscleGroupId: undefined, equipmentId: undefined, difficulty: undefined,
  }));
});

it("requests the next page when the list reaches its end", async () => {
  listHook.mockReturnValue(result(true));
  await render(<ThemeProvider><ExerciseLibraryScreen /></ThemeProvider>);
  await fireEvent(screen.getByTestId("exercise-list"), "onEndReached");
  expect(fetchNextPage).toHaveBeenCalledTimes(1);
});




