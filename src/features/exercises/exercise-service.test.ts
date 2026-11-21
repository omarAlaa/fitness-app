/* eslint-disable import/first */
jest.mock("@/lib/supabase/client", () => ({ supabase: { from: jest.fn(), storage: { from: jest.fn() } } }));

import { supabase } from "@/lib/supabase/client";
import { fetchExercises, getExerciseById, searchExercises } from "@/features/exercises/exercise-service";

const mockFrom = jest.mocked(supabase!.from);

function query(data: unknown, error: unknown = null) {
  const builder = {
    select: jest.fn(),
    eq: jest.fn(),
    in: jest.fn(),
    ilike: jest.fn(),
    order: jest.fn(),
    range: jest.fn(),
    maybeSingle: jest.fn(),
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve({ data, error }).then(resolve, reject),
  };
  builder.select.mockReturnValue(builder as never);
  builder.eq.mockReturnValue(builder as never);
  builder.in.mockReturnValue(builder as never);
  builder.ilike.mockReturnValue(builder as never);
  builder.order.mockReturnValue(builder as never);
  builder.range.mockReturnValue(builder as never);
  builder.maybeSingle.mockReturnValue(builder as never);
  return builder;
}

const row = (id: string, name: string) => ({
  id,
  slug: id,
  name,
  description: name,
  category_id: "category-1",
  difficulty: "beginner",
  is_active: true,
  created_at: "2026-11-20T00:00:00Z",
  updated_at: "2026-11-20T00:00:00Z",
});

describe("exercise service", () => {
  beforeEach(() => jest.clearAllMocks());

  it("combines muscle, equipment, difficulty filters and returns stable next-page offsets", async () => {
    const muscleQuery = query([{ exercise_id: "exercise-1" }, { exercise_id: "exercise-2" }]);
    const equipmentQuery = query([{ exercise_id: "exercise-2" }, { exercise_id: "exercise-3" }]);
    const listQuery = query([

      row("exercise-2", "B"),

    ]);
    mockFrom
      .mockReturnValueOnce(muscleQuery as never)
      .mockReturnValueOnce(equipmentQuery as never)
      .mockReturnValueOnce(listQuery as never).mockReturnValueOnce(query([]) as never).mockReturnValueOnce(query([]) as never);

    const page = await fetchExercises({
      muscleGroupId: "chest-id",
      equipmentId: "dumbbells-id",
      difficulty: "beginner",
      limit: 2,
    });

    expect(page.items.map((item) => item.exercise.id)).toEqual(["exercise-2"]);
    expect(page.nextOffset).toBeNull();
    expect(muscleQuery.eq).toHaveBeenCalledWith("muscle_group_id", "chest-id");
    expect(equipmentQuery.eq).toHaveBeenCalledWith("equipment_id", "dumbbells-id");
    expect(listQuery.in).toHaveBeenCalledWith("id", ["exercise-2"]);
    expect(listQuery.eq).toHaveBeenCalledWith("difficulty", "beginner");
    expect(listQuery.order.mock.calls.map(([column]) => column)).toEqual(["name", "id"]);
    expect(listQuery.range).toHaveBeenCalledWith(0, 2);
  });

  it("searches by partial name and fetches the following page without changing the offset contract", async () => {
    const first = query([row("1", "Barbell bench press"), row("2", "Dumbbell bench press"), row("3", "Bench dip")]);
    mockFrom.mockReturnValueOnce(first as never).mockReturnValueOnce(query([]) as never).mockReturnValueOnce(query([]) as never);
    const firstPage = await searchExercises("bench", { limit: 2 });
    expect(first.ilike).toHaveBeenCalledWith("name", "%bench%");
    expect(firstPage.items.map((item) => item.exercise.id)).toEqual(["1", "2"]);
    expect(firstPage.nextOffset).toBe(2);

    const second = query([row("3", "Bench dip")]);
    mockFrom.mockReturnValueOnce(second as never).mockReturnValueOnce(query([]) as never).mockReturnValueOnce(query([]) as never);
    const secondPage = await fetchExercises({ search: "bench", limit: 2, offset: firstPage.nextOffset ?? 0 });
    expect(second.range).toHaveBeenCalledWith(2, 4);
    expect(secondPage.items.map((item) => item.exercise.id)).toEqual(["3"]);
    expect(secondPage.nextOffset).toBeNull();
  });

  it("assembles exercise details with ordered instructions and related taxonomy", async () => {
    const exercise = row("exercise-1", "Push-up");
    const results = [
      query(exercise),
      query({ id: "category-1", slug: "strength", name: "Strength", sort_order: 1 }),
      query([
        { exercise_id: "exercise-1", step_number: 1, instruction: "Set up." },
        { exercise_id: "exercise-1", step_number: 2, instruction: "Press." },
      ]),
      query([{ exercise_id: "exercise-1", muscle_group_id: "chest-id", target_role: "primary" }]),
      query([{ exercise_id: "exercise-1", equipment_id: "bodyweight-id" }]),
      query([]),
      query([{ id: "chest-id", slug: "chest", name: "Chest", sort_order: 1 }]),
      query([{ id: "bodyweight-id", slug: "bodyweight", name: "Bodyweight", sort_order: 1 }]),
    ];
    for (const result of results) mockFrom.mockReturnValueOnce(result as never);

    const detail = await getExerciseById("exercise-1");
    expect(detail.exercise.id).toBe("exercise-1");
    expect(detail.instructions.map((step) => step.step_number)).toEqual([1, 2]);
    expect(detail.muscleGroups[0]).toMatchObject({ targetRole: "primary", muscleGroup: { slug: "chest" } });
    expect(detail.equipment[0]?.slug).toBe("bodyweight");
  });

  it("adds primary muscle and equipment labels to list page items", async () => {
    mockFrom
      .mockReturnValueOnce(query([row("exercise-1", "Push-up")]) as never)
      .mockReturnValueOnce(query([{ exercise_id: "exercise-1", muscle_group_id: "chest-id", target_role: "primary" }]) as never)
      .mockReturnValueOnce(query([{ exercise_id: "exercise-1", equipment_id: "bodyweight-id" }]) as never)
      .mockReturnValueOnce(query([{ id: "chest-id", slug: "chest", name: "Chest", sort_order: 1 }]) as never)
      .mockReturnValueOnce(query([{ id: "bodyweight-id", slug: "bodyweight", name: "Bodyweight", sort_order: 1 }]) as never);

    const page = await fetchExercises();
    expect(page.items[0]?.exercise.name).toBe("Push-up");
    expect(page.items[0]?.primaryMuscleGroups.map((group) => group.name)).toEqual(["Chest"]);
    expect(page.items[0]?.equipment.map((item) => item.name)).toEqual(["Bodyweight"]);
  });
  it("maps unauthenticated catalog reads to a safe service error", async () => {
    const denied = query(null, { code: "42501" });
    mockFrom.mockReturnValueOnce(denied as never);
    await expect(fetchExercises()).rejects.toMatchObject({ code: "42501" });

  });
});
