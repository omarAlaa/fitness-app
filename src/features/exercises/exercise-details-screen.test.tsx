import { fireEvent, render, screen } from "@testing-library/react-native";
import { ExerciseDetailsScreen } from "@/features/exercises/screens/exercise-details-screen";
import { useExercise } from "@/features/exercises/exercise-queries";
import { ThemeProvider } from "@/shared/theme/theme-provider";

let mockParams: { id?: string | string[] } = { id: "ex-1" };
jest.mock("expo-router", () => ({ useLocalSearchParams: () => mockParams, Stack: { Screen: () => null } }));
jest.mock("@/features/exercises/exercise-queries", () => ({ useExercise: jest.fn() }));
const mockExercise = jest.mocked(useExercise);
const detail = { exercise: { id: "ex-1", name: "Push-up", description: "A bodyweight press.", difficulty: "beginner" }, category: { name: "Strength" }, instructions: [{ exercise_id: "ex-1", step_number: 1, instruction: "Start in a plank." }], muscleGroups: [{ targetRole: "primary", muscleGroup: { name: "Chest" } }], equipment: [], media: [] } as never;
beforeEach(() => { jest.clearAllMocks(); mockParams = { id: "ex-1" }; mockExercise.mockReturnValue({ data: detail, isPending: false, isError: false, refetch: jest.fn() } as never); });
describe("exercise details screen", () => {
 it("shows full exercise details and media fallback", async () => {
   await render(<ThemeProvider><ExerciseDetailsScreen /></ThemeProvider>);
   expect(screen.getByText("Push-up")).toBeTruthy();
   expect(screen.getByText("A bodyweight press.")).toBeTruthy();
   expect(screen.getByText("Start in a plank.")).toBeTruthy();
   expect(screen.getByText("Media coming soon")).toBeTruthy();
 });
 it("handles invalid IDs and loading and error states", async () => {
   mockParams = {};
   await render(<ThemeProvider><ExerciseDetailsScreen /></ThemeProvider>);
   expect(screen.getByText("This exercise link is invalid.")).toBeTruthy();
   mockParams = { id: "ex-1" };
   mockExercise.mockReturnValueOnce({ data: undefined, isPending: true } as never);
   const view = await render(<ThemeProvider><ExerciseDetailsScreen /></ThemeProvider>);
   expect(screen.getByLabelText("Loading exercises")).toBeTruthy();
   view.unmount();
   const refetch = jest.fn();
   mockExercise.mockReturnValueOnce({ data: undefined, isPending: false, isError: true, refetch } as never);
   await render(<ThemeProvider><ExerciseDetailsScreen /></ThemeProvider>);
   await fireEvent.press(screen.getByText("Try again"));
   expect(refetch).toHaveBeenCalled();
 });
});
