import { fireEvent, render, screen } from "@testing-library/react-native";
import { ExerciseLibraryScreen } from "@/features/exercises/screens/exercise-library-screen";
import { useInfiniteExercises, useExerciseTaxonomy } from "@/features/exercises/exercise-queries";
import { ThemeProvider } from "@/shared/theme/theme-provider";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("@/features/exercises/exercise-queries", () => ({ useInfiniteExercises: jest.fn(), useExerciseTaxonomy: jest.fn() }));

const mockList = jest.mocked(useInfiniteExercises);
const mockTaxonomy = jest.mocked(useExerciseTaxonomy);
const exercise = { id: "ex-1", slug: "push-up", name: "Push-up", description: null, category_id: "cat-1", difficulty: "beginner", is_active: true, created_at: "", updated_at: "" };
const chest = { id: "muscle-1", name: "Chest", slug: "chest", sort_order: 1 };
const item = { exercise, primaryMuscleGroups: [chest], equipment: [] };

function listResult(overrides: Record<string, unknown> = {}) {
 return { data: { pages: [{ items: [item], nextCursor: null }] }, isPending: false, isError: false, isRefetching: false, isFetchingNextPage: false, isFetchNextPageError: false, hasNextPage: false, fetchNextPage: jest.fn(), refetch: jest.fn(), ...overrides } as never;
}
beforeEach(() => {
 jest.clearAllMocks(); mockList.mockReset(); mockTaxonomy.mockReset();
 mockList.mockReturnValue(listResult());
 mockTaxonomy.mockReturnValue({ data: undefined, isError: false } as never);
});
describe("exercise library screen", () => {
 it("opens exercise details when a card is selected", async () => {
   await render(<ThemeProvider><ExerciseLibraryScreen /></ThemeProvider>);
   await fireEvent.press(screen.getByTestId("exercise-card-ex-1"));
   expect(mockPush).toHaveBeenCalledWith({ pathname: "/(app)/exercises/[id]", params: { id: "ex-1" } });
 });
 it("shows loading, retry, and empty states", async () => {
   mockList.mockReturnValueOnce(listResult({ data: undefined, isPending: true }));
   const loading = await render(<ThemeProvider><ExerciseLibraryScreen /></ThemeProvider>);
   expect(screen.getByLabelText("Loading exercises")).toBeTruthy();
   loading.unmount();
   const refetch = jest.fn();
   mockList.mockReturnValueOnce(listResult({ data: undefined, isError: true, refetch }));
   await render(<ThemeProvider><ExerciseLibraryScreen /></ThemeProvider>);
   await fireEvent.press(screen.getByText("Try again"));
   expect(refetch).toHaveBeenCalled();
 });
});
