import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { fetchExercises } from "@/features/exercises/exercise-service";
import { useExercises, useInfiniteExercises } from "@/features/exercises/exercise-queries";

jest.mock("@tanstack/react-query", () => ({
  useInfiniteQuery: jest.fn((options) => options),
  useQuery: jest.fn(),
  useQueryClient: jest.fn(),
}));
jest.mock("@/features/auth/auth-provider", () => ({
  useAuth: () => ({ user: { id: "user-1" } }),
}));
jest.mock("@/features/exercises/exercise-service", () => ({
  fetchExercises: jest.fn().mockResolvedValue({ items: [], nextCursor: null }),
  getExerciseById: jest.fn(),
  getExerciseTaxonomy: jest.fn(),
}));

type InfiniteOptions = {
  queryKey: readonly unknown[];
  initialPageParam: { name: string; id: string } | null;
  queryFn: (context: { pageParam: { name: string; id: string } | null }) => Promise<unknown>;
};

it("uses distinct filter keys and starts a new filter result set at page zero", async () => {
  const firstOptions = useInfiniteExercises({ search: "press" }) as unknown as InfiniteOptions;
  expect(firstOptions.queryKey).toContainEqual({ search: "press" });
  expect(firstOptions.initialPageParam).toBeNull();
  await firstOptions.queryFn({ pageParam: { name: "Bench", id: "exercise-1" } });
  expect(fetchExercises).toHaveBeenCalledWith({ search: "press", cursor: { name: "Bench", id: "exercise-1" } });

  const nextFilterOptions = useInfiniteExercises({ search: "press", muscleGroupId: "chest" }) as unknown as InfiniteOptions;
  expect(nextFilterOptions.queryKey).not.toEqual(firstOptions.queryKey);
  expect(nextFilterOptions.initialPageParam).toBeNull();
  expect(useInfiniteQuery).toHaveBeenCalledTimes(2);

  useExercises({ search: "press" });
  const normalQueryOptions = jest.mocked(useQuery).mock.calls[0]?.[0] as { queryKey: readonly unknown[] };
  expect(normalQueryOptions.queryKey).not.toEqual(firstOptions.queryKey);
});






