import type { PostgrestError } from "@supabase/supabase-js";

import type {
  Equipment,
  Exercise,
  ExerciseCategory,
  ExerciseDetail,
  ExerciseFilters,
  ExerciseInstruction,
  ExerciseMediaRecord,
  ExercisePage,
  ExerciseTargetRole,
  ExerciseTaxonomy,
  MuscleGroup,
} from "@/features/exercises/exercise-types";
import { supabase } from "@/lib/supabase/client";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;
const MEDIA_SIGNED_URL_SECONDS = 7 * 24 * 60 * 60;

export class ExerciseServiceError extends Error {
  readonly code: string | undefined;

  constructor(message: string, code?: string) {
    super(message);
    this.name = "ExerciseServiceError";
    this.code = code;
  }
}

function getClient() {
  if (!supabase) {
    throw new ExerciseServiceError("Exercise library is unavailable. Check the app configuration.");
  }
  return supabase;
}

function throwSafeError(error: PostgrestError): never {
  if (error.code === "42501") {
    throw new ExerciseServiceError("Sign in to browse the exercise library.", error.code);
  }
  if (error.code === "PGRST116") {
    throw new ExerciseServiceError("The requested exercise could not be found.", error.code);
  }
  throw new ExerciseServiceError(
    "The exercise library request failed. Check your connection and try again.",
    error.code,
  );
}

function normalizePageSize(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit)) return DEFAULT_PAGE_SIZE;
  return Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(limit)));
}


function escapeLikePattern(value: string): string {
  return value.trim().replace(/[\\%_]/g, "\\$&");
}

function quotePostgrestValue(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, "\\\"")}"`;
}

type ExerciseListRow = Exercise & {
  muscle_filter?: { muscle_group_id: string }[];
  equipment_filter?: { equipment_id: string }[];
  exercise_muscle_groups: { target_role: string; muscle_groups: MuscleGroup | null }[];
  exercise_equipment: { equipment: Equipment | null }[];
  exercise_image: ExerciseMediaRecord[];
};

type ExerciseDetailRow = Exercise & {
  exercise_categories: ExerciseCategory | null;
  exercise_instructions: ExerciseInstruction[];
  exercise_muscle_groups: { target_role: string; muscle_groups: MuscleGroup | null }[];
  exercise_equipment: { equipment: Equipment | null }[];
  exercise_media: ExerciseMediaRecord[];
};

function mapExerciseColumns(row: Exercise): Exercise {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    category_id: row.category_id,
    difficulty: row.difficulty,
    performance_type: row.performance_type,
    is_active: row.is_active,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

async function signMediaPaths(paths: string[]): Promise<Map<string, string>> {
  const uniquePaths = [...new Set(paths)];
  const signedUrlsByPath = new Map<string, string>();
  if (uniquePaths.length === 0) return signedUrlsByPath;

  const { data, error } = await getClient()
    .storage
    .from("exercise-media")
    .createSignedUrls(uniquePaths, MEDIA_SIGNED_URL_SECONDS);
  if (error) {
    throw new ExerciseServiceError("Exercise media could not be loaded. Try again.", error.name);
  }

  for (const item of data ?? []) {
    if (item.path && item.signedUrl && !item.error) {
      signedUrlsByPath.set(item.path, item.signedUrl);
    }
  }
  return signedUrlsByPath;
}

export async function fetchExercises(filters: ExerciseFilters = {}): Promise<ExercisePage> {
  const client = getClient();
  const limit = normalizePageSize(filters.limit);
  const muscleFilterEmbed = filters.muscleGroupId
    ? "muscle_filter:exercise_muscle_groups!inner(muscle_group_id),"
    : "";
  const equipmentFilterEmbed = filters.equipmentId
    ? "equipment_filter:exercise_equipment!inner(equipment_id),"
    : "";

  let query = client
    .from("exercises")
    .select(
      "*, " + muscleFilterEmbed +
      "exercise_muscle_groups(target_role, muscle_groups(*)), " +
      equipmentFilterEmbed +
      "exercise_equipment(equipment(*)), " +
      "exercise_image:exercise_media(id, media_type, storage_path, external_url, alt_text, sort_order)",
    )
    .eq("is_active", true)
    .eq("exercise_image.media_type", "image")
    .order("name", { ascending: true })
    .order("id", { ascending: true })
    .order("sort_order", { referencedTable: "exercise_image" })
    .order("id", { referencedTable: "exercise_image" })
    .limit(1, { referencedTable: "exercise_image" });

  if (filters.cursor) {
    const cursorName = quotePostgrestValue(filters.cursor.name);
    query = query.or(
      `name.gt.${cursorName},and(name.eq.${cursorName},id.gt.${filters.cursor.id})`,
    );
  }
  if (filters.difficulty) query = query.eq("difficulty", filters.difficulty);
  if (filters.muscleGroupId) {
    query = query.eq("muscle_filter.muscle_group_id", filters.muscleGroupId);
  }
  if (filters.equipmentId) {
    query = query.eq("equipment_filter.equipment_id", filters.equipmentId);
  }

  const search = filters.search ? escapeLikePattern(filters.search) : "";
  if (search) query = query.ilike("name", `%${search}%`);

  const { data, error } = await query.limit(limit + 1);
  if (error) throwSafeError(error);

  const hasMore = data.length > limit;
  const rows = (hasMore ? data.slice(0, limit) : data) as unknown as ExerciseListRow[];
  const signedUrlsByPath = await signMediaPaths(
    rows.flatMap((row) => row.exercise_image.flatMap((media) =>
      media.storage_path ? [media.storage_path] : [],
    )),
  );

  return {
    items: rows.map((row) => {
      const image = row.exercise_image[0];
      const thumbnailUrl = image
        ? image.storage_path
          ? signedUrlsByPath.get(image.storage_path) ?? null
          : image.external_url
        : null;
      return {
        exercise: mapExerciseColumns(row),
        primaryMuscleGroups: row.exercise_muscle_groups.flatMap((link) =>
          link.target_role === "primary" && link.muscle_groups ? [link.muscle_groups] : [],
        ),
        equipment: row.exercise_equipment.flatMap((link) =>
          link.equipment ? [link.equipment] : [],
        ),
        thumbnailUrl,
      };
    }),
    nextCursor: hasMore && rows.length
      ? { name: rows[rows.length - 1]!.name, id: rows[rows.length - 1]!.id }
      : null,
  };
}

export async function searchExercises(
  search: string,
  filters: Omit<ExerciseFilters, "search"> = {},
): Promise<ExercisePage> {
  return fetchExercises({ ...filters, search });
}

export async function getExerciseById(exerciseId: string): Promise<ExerciseDetail> {
  const { data, error } = await getClient()
    .from("exercises")
    .select(
      "*, exercise_categories(*), " +
      "exercise_instructions(*), " +
      "exercise_muscle_groups(target_role, muscle_groups(*)), " +
      "exercise_equipment(equipment(*)), " +
      "exercise_media(*)",
    )
    .eq("id", exerciseId)
    .eq("is_active", true)
    .order("step_number", { referencedTable: "exercise_instructions" })
    .order("sort_order", { referencedTable: "exercise_media" })
    .order("id", { referencedTable: "exercise_media" })
    .maybeSingle();

  if (error) throwSafeError(error);
  if (!data) {
    throw new ExerciseServiceError("The requested exercise could not be found.", "exercise_missing");
  }

  const row = data as unknown as ExerciseDetailRow;
  if (!row.exercise_categories) {
    throw new ExerciseServiceError("The exercise category could not be found.");
  }
  const signedUrlsByPath = await signMediaPaths(
    row.exercise_media.flatMap((media) => media.storage_path ? [media.storage_path] : []),
  );

  return {
    exercise: mapExerciseColumns(row),
    category: row.exercise_categories,
    instructions: row.exercise_instructions,
    muscleGroups: row.exercise_muscle_groups.flatMap((link) =>
      link.muscle_groups
        ? [{ muscleGroup: link.muscle_groups, targetRole: link.target_role as ExerciseTargetRole }]
        : [],
    ),
    equipment: row.exercise_equipment.flatMap((link) =>
      link.equipment ? [link.equipment] : [],
    ),
    media: row.exercise_media.map((media) => ({
      ...media,
      signedUrl: media.storage_path
        ? signedUrlsByPath.get(media.storage_path) ?? null
        : media.external_url,
    })),
  };
}

export async function getExerciseTaxonomy(): Promise<ExerciseTaxonomy> {
  const client = getClient();
  const [muscleResult, equipmentResult, categoryResult] = await Promise.all([
    client.from("muscle_groups").select("*").order("sort_order").order("name"),
    client.from("equipment").select("*").order("sort_order").order("name"),
    client.from("exercise_categories").select("*").order("sort_order").order("name"),
  ]);
  if (muscleResult.error) throwSafeError(muscleResult.error);
  if (equipmentResult.error) throwSafeError(equipmentResult.error);
  if (categoryResult.error) throwSafeError(categoryResult.error);
  return {
    muscleGroups: muscleResult.data as MuscleGroup[],
    equipment: equipmentResult.data as Equipment[],
    categories: categoryResult.data as ExerciseCategory[],
  };
}

