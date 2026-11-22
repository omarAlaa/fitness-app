import { cleanup, render, screen } from "@testing-library/react-native";
import { Platform } from "react-native";
import { ExerciseLibraryScreen } from "@/features/exercises/screens/exercise-library-screen";
import { useInfiniteExercises, useExerciseTaxonomy } from "@/features/exercises/exercise-queries";
import { ThemeProvider } from "@/shared/theme/theme-provider";
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("@/features/exercises/exercise-queries", () => ({ useInfiniteExercises: jest.fn(), useExerciseTaxonomy: jest.fn() }));
const mockList=jest.mocked(useInfiniteExercises);const mockTaxonomy=jest.mocked(useExerciseTaxonomy);
beforeEach(()=>{mockList.mockReset();mockTaxonomy.mockReset();mockList.mockReturnValue({data:{pages:[{items:[],nextCursor:null}]},isPending:false,isError:false,isRefetching:false,isFetchingNextPage:false,isFetchNextPageError:false,hasNextPage:false} as never);mockTaxonomy.mockReturnValue({data:undefined,isError:false} as never);});
it("renders the mobile library layout for iOS and Android platform settings",async()=>{
 const original=Platform.OS;
 try{for(const platform of ["ios","android"] as const){Object.defineProperty(Platform,"OS",{configurable:true,value:platform});await render(<ThemeProvider><ExerciseLibraryScreen/></ThemeProvider>);expect(screen.getByText("Find an exercise")).toBeTruthy();expect(screen.getByTestId("exercise-list")).toBeTruthy();cleanup();}}
 finally{Object.defineProperty(Platform,"OS",{configurable:true,value:original});}
});
