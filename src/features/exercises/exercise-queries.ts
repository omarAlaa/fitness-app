import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuth } from "@/features/auth/auth-provider";
import { fetchExercises, getExerciseById, getExerciseTaxonomy } from "@/features/exercises/exercise-service";
import type { ExerciseCursor, ExerciseFilters } from "@/features/exercises/exercise-types";

export const exerciseQueryKeys = {
  all: ["exercises"] as const,
  lists: () => ["exercises", "list"] as const,
  list: (filters: ExerciseFilters) => ["exercises", "list", "standard", filters] as const,
  infiniteLists: () => ["exercises", "infinite-list"] as const,
  infiniteList: (filters: Omit<ExerciseFilters, "cursor">) => ["exercises", "infinite-list", filters] as const,
  details: () => ["exercises", "detail"] as const,
  detail: (exerciseId: string) => ["exercises", "detail", exerciseId] as const,
  taxonomy: () => ["exercises", "taxonomy"] as const,
};

export function useInfiniteExercises(filters: Omit<ExerciseFilters, "cursor"> = {}) {
  const { user } = useAuth();
  return useInfiniteQuery({
    queryKey: exerciseQueryKeys.infiniteList(filters),
    queryFn: ({ pageParam }) => {
      if (!user) throw new Error("Sign in to browse exercises.");
      return fetchExercises({ ...filters, cursor: pageParam as ExerciseCursor | null });
    },
    initialPageParam: null as ExerciseCursor | null,
    staleTime: 30_000,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(user),
  });
}

export function useExercises(filters: ExerciseFilters = {}) {
  const { user } = useAuth();
  return useQuery({
    queryKey: exerciseQueryKeys.list(filters),
    queryFn: () => {
      if (!user) throw new Error("Sign in to browse exercises.");
      return fetchExercises(filters);
    },
    enabled: Boolean(user),
  });
}

export function useExercise(exerciseId: string | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: exerciseQueryKeys.detail(exerciseId ?? "missing"),
    queryFn: () => {
      if (!user || !exerciseId) throw new Error("Sign in to view exercise details.");
      return getExerciseById(exerciseId);
    },
    enabled: Boolean(user && exerciseId),
  });
}

export function useExerciseTaxonomy() {
  const { user } = useAuth();
  return useQuery({
    queryKey: exerciseQueryKeys.taxonomy(),
    queryFn: () => {
      if (!user) throw new Error("Sign in to load exercise filters.");
      return getExerciseTaxonomy();
    },
    enabled: Boolean(user),
    staleTime: 5 * 60_000,
  });
}

export function useInvalidateExercises() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: exerciseQueryKeys.all });
}

