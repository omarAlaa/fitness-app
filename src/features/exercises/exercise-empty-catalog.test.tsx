import { render, screen } from "@testing-library/react-native";
import { ExerciseLibraryScreen } from "@/features/exercises/screens/exercise-library-screen";
import { useInfiniteExercises, useExerciseTaxonomy } from "@/features/exercises/exercise-queries";
import { ThemeProvider } from "@/shared/theme/theme-provider";
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("@/features/exercises/exercise-queries", () => ({ useInfiniteExercises: jest.fn(), useExerciseTaxonomy: jest.fn() }));
const mockList=jest.mocked(useInfiniteExercises);const mockTaxonomy=jest.mocked(useExerciseTaxonomy);
beforeEach(()=>{mockList.mockReset();mockTaxonomy.mockReset();mockList.mockReturnValue({data:{pages:[{items:[],nextOffset:null}]},isPending:false,isError:false,isRefetching:false,isFetchingNextPage:false,isFetchNextPageError:false,hasNextPage:false} as never);mockTaxonomy.mockReturnValue({data:undefined,isError:false} as never);});
it("shows the empty catalog state",async()=>{await render(<ThemeProvider><ExerciseLibraryScreen/></ThemeProvider>);expect(screen.getByText("No exercises yet")).toBeTruthy();});
