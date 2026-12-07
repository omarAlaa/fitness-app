/* eslint-disable import/first */
jest.mock("@/lib/supabase/client", () => ({
  supabase: { from: jest.fn(), storage: { from: jest.fn() } },
}));

import { fetchExercises, getExerciseById } from "@/features/exercises/exercise-service";
import { supabase } from "@/lib/supabase/client";

const mockFrom = jest.mocked(supabase!.from);

type QueryMock = {
  select: jest.Mock;
  eq: jest.Mock;
  in: jest.Mock;
  ilike: jest.Mock;
  order: jest.Mock;
  or: jest.Mock;
  limit: jest.Mock;
  maybeSingle: jest.Mock;
  then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => Promise<unknown>;
};

function makeQuery(data: unknown, singleData: unknown = null): QueryMock {
  const builder = {
    select: jest.fn(),
    eq: jest.fn(),
    in: jest.fn(),
    ilike: jest.fn(),
    order: jest.fn(),
    or: jest.fn(),
    limit: jest.fn(),
    maybeSingle: jest.fn().mockResolvedValue({ data: singleData, error: null }),
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve({ data, error: null }).then(resolve, reject),
  };
  for (const method of [
    builder.select, builder.eq, builder.in, builder.ilike,
    builder.order, builder.or, builder.limit,
  ]) {
    method.mockReturnValue(builder as never);
  }
  return builder;
}

const exercise = (id: string, name = id) => ({
  id,
  slug: id,
  name,
  description: name,
  category_id: "cat",
  difficulty: "beginner",
  is_active: true,
  created_at: "",
  updated_at: "",
});

const listRow = (id: string, name = id) => ({
  ...exercise(id, name),
  exercise_muscle_groups: [],
  exercise_equipment: [],
  exercise_image: [],
});

beforeEach(() => jest.clearAllMocks());

describe("exercise catalog filtering and pagination", () => {
  it.each([
    ["search only", { search: "press" }, [["ilike", "name", "%press%"]]],
    ["muscle group only", { muscleGroupId: "chest" }, [["eq", "muscle_filter.muscle_group_id", "chest"]]],
    ["equipment only", { equipmentId: "dumbbells" }, [["eq", "equipment_filter.equipment_id", "dumbbells"]]],
    ["difficulty only", { difficulty: "advanced" }, [["eq", "difficulty", "advanced"]]],
    ["search with multiple filters", {
      search: "press", muscleGroupId: "chest", equipmentId: "barbell", difficulty: "intermediate",
    }, [
      ["ilike", "name", "%press%"],
      ["eq", "muscle_filter.muscle_group_id", "chest"],
      ["eq", "equipment_filter.equipment_id", "barbell"],
      ["eq", "difficulty", "intermediate"],
    ]],
    ["cleared muscle filter", { equipmentId: "barbell", difficulty: "beginner" }, [
      ["eq", "equipment_filter.equipment_id", "barbell"],
      ["eq", "difficulty", "beginner"],
    ]],
    ["cleared all filters", {}, []],
  ] as const)("builds one database request for %s", async (_case, filters, expected) => {
    const request = makeQuery([listRow("e1")]);
    mockFrom.mockReturnValueOnce(request as never);
    await fetchExercises(filters as import("@/features/exercises/exercise-types").ExerciseFilters);
    expect(mockFrom).toHaveBeenCalledTimes(1);
    const calls = [
      ...request.ilike.mock.calls.map((args) => ["ilike", ...args]),
      ...request.eq.mock.calls
        .filter(([column]) => column !== "is_active" && column !== "exercise_image.media_type")
        .map((args) => ["eq", ...args]),
    ];
    expect(calls).toEqual(expect.arrayContaining([...expected] as unknown[]));
    expect(calls).toHaveLength(expected.length);
  });

  it("uses stable cursor pages and limits embedded media to one image", async () => {
    const request = makeQuery([
      listRow("e3", "C"), listRow("e4", "D"), listRow("e5", "E"),
    ]);
    mockFrom.mockReturnValueOnce(request as never);
    const page = await fetchExercises({ limit: 2, cursor: { name: "B", id: "e2" }, search: "e" });
    expect(request.order.mock.calls.slice(0, 2).map(([column]) => column)).toEqual(["name", "id"]);
    expect(request.order).toHaveBeenCalledWith("sort_order", { referencedTable: "exercise_image" });
    expect(request.limit).toHaveBeenCalledWith(1, { referencedTable: "exercise_image" });
    expect(request.or).toHaveBeenCalledWith('name.gt."B",and(name.eq."B",id.gt.e2)');
    expect(request.limit).toHaveBeenCalledWith(3);
    expect(page.items.map((item) => item.exercise.id)).toEqual(["e3", "e4"]);
    expect(page.nextCursor).toEqual({ name: "D", id: "e4" });
  });

  it("ends pagination when the extra row is absent", async () => {
    const request = makeQuery([listRow("e1"), listRow("e2")]);
    mockFrom.mockReturnValueOnce(request as never);
    const page = await fetchExercises({ limit: 2 });
    expect(page.items.map((item) => item.exercise.id)).toEqual(["e1", "e2"]);
    expect(page.nextCursor).toBeNull();
  });

  it("maps joined muscles, equipment, and the selected thumbnail", async () => {
    const row = {
      ...exercise("push-up", "Push-up"),
      exercise_muscle_groups: [{ target_role: "primary", muscle_groups: { id: "chest", name: "Chest", slug: "chest", sort_order: 1 } }],
      exercise_equipment: [{ equipment: { id: "bodyweight", name: "Bodyweight", slug: "bodyweight", sort_order: 1 } }],
      exercise_image: [{ id: "m1", media_type: "image", storage_path: null, external_url: "https://example.test/pushup.jpg", alt_text: null, sort_order: 0 }],
    };
    mockFrom.mockReturnValueOnce(makeQuery([row]) as never);
    const page = await fetchExercises();
    expect(page.items[0]).toMatchObject({
      primaryMuscleGroups: [{ name: "Chest" }],
      equipment: [{ name: "Bodyweight" }],
      thumbnailUrl: "https://example.test/pushup.jpg",
      exercise: { id: "push-up", name: "Push-up" },
    });
    expect(page.items[0]?.exercise).not.toHaveProperty("exercise_image");
  });

  it("batch-signs only the selected storage-backed page thumbnails", async () => {
    const row = {
      ...exercise("push-up", "Push-up"),
      exercise_muscle_groups: [],
      exercise_equipment: [],
      exercise_image: [{ id: "m1", media_type: "image", storage_path: "push-up.jpg", external_url: null, alt_text: null, sort_order: 0 }],
    };
    mockFrom.mockReturnValueOnce(makeQuery([row]) as never);
    const createSignedUrls = jest.fn().mockResolvedValue({
      data: [{ path: "push-up.jpg", signedUrl: "https://signed.test/push-up.jpg", error: null }],
      error: null,
    });
    jest.mocked(supabase!.storage.from).mockReturnValueOnce({ createSignedUrls } as never);
    const page = await fetchExercises();
    expect(createSignedUrls).toHaveBeenCalledWith(["push-up.jpg"], 604800);
    expect(page.items[0]?.thumbnailUrl).toBe("https://signed.test/push-up.jpg");
  });
});

describe("exercise detail retrieval", () => {
  it("loads active exercise details and relations in one database request", async () => {
    const row = {
      ...exercise("push-up", "Push-up"),
      exercise_categories: { id: "cat", slug: "strength", name: "Strength", sort_order: 1 },
      exercise_instructions: [{ exercise_id: "push-up", step_number: 1, instruction: "Start in a plank." }],
      exercise_muscle_groups: [{ target_role: "primary", muscle_groups: { id: "chest", name: "Chest", slug: "chest", sort_order: 1 } }],
      exercise_equipment: [{ equipment: { id: "bodyweight", name: "Bodyweight", slug: "bodyweight", sort_order: 1 } }],
      exercise_media: [{
        id: "media-1",
        exercise_id: "push-up",
        media_type: "image",
        storage_path: null,
        external_url: "https://media.test/push-up.png",
        alt_text: "Push-up demonstration",
        sort_order: 0,
        created_at: "",
        attribution_text: "Image by a wger contributor.",
        source_url: "https://wger.de",
        license_url: "https://creativecommons.org/licenses/by-sa/4.0/",
      }],
    };
    const request = makeQuery([], row);
    mockFrom.mockReturnValueOnce(request as never);

    const detail = await getExerciseById("push-up");

    expect(mockFrom).toHaveBeenCalledTimes(1);
    expect(request.eq).toHaveBeenCalledWith("id", "push-up");
    expect(request.eq).toHaveBeenCalledWith("is_active", true);
    expect(detail.category.name).toBe("Strength");
    expect(detail.instructions).toHaveLength(1);
    expect(detail.muscleGroups[0]?.targetRole).toBe("primary");
    expect(detail.equipment[0]?.name).toBe("Bodyweight");
    expect(detail.media[0]).toMatchObject({
      signedUrl: "https://media.test/push-up.png",
      attribution_text: "Image by a wger contributor.",
      license_url: "https://creativecommons.org/licenses/by-sa/4.0/",
    });
  });
});
