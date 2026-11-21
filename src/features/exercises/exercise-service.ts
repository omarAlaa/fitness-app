import type { PostgrestError } from "@supabase/supabase-js";

import type {
  Equipment,
  Exercise,
  ExerciseCategory,
  ExerciseDetail,
  ExerciseFilters,
  ExerciseInstruction,
  ExerciseListItem,
  ExerciseMediaRecord,
  ExercisePage,
  ExerciseTargetRole,
  ExerciseTaxonomy,
  MuscleGroup,
} from "@/features/exercises/exercise-types";
import { supabase } from "@/lib/supabase/client";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;
const MEDIA_SIGNED_URL_SECONDS = 60 * 60;

export class ExerciseServiceError extends Error {
  readonly code: string | undefined;

  constructor(message: string, code?: string) {
    super(message);
    this.name = "ExerciseServiceError";
    this.code = code;
  }
}

function getClient() {
  if (!supabase) throw new ExerciseServiceError("Exercise library is unavailable. Check the app configuration.");
  return supabase;
}

function throwSafeError(error: PostgrestError): never {
  if (error.code === "42501") throw new ExerciseServiceError("Sign in to browse the exercise library.", error.code);
  if (error.code === "PGRST116") throw new ExerciseServiceError("The requested exercise could not be found.", error.code);
  throw new ExerciseServiceError("The exercise library request failed. Check your connection and try again.", error.code);
}

function normalizePageSize(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit)) return DEFAULT_PAGE_SIZE;
  return Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(limit)));
}

function normalizeOffset(offset: number | undefined): number {
  if (offset === undefined || !Number.isFinite(offset)) return 0;
  return Math.max(0, Math.floor(offset));
}

function escapeLikePattern(value: string): string {
  return value.trim().replace(/[\\%_]/g, "\\$&");
}

async function loadExerciseIdsByMuscleGroup(muscleGroupId: string): Promise<string[]> {
  const { data, error } = await getClient()
    .from("exercise_muscle_groups")
    .select("exercise_id")
    .eq("muscle_group_id", muscleGroupId);
  if (error) throwSafeError(error);
  return data.map((row) => row.exercise_id);
}

async function loadExerciseIdsByEquipment(equipmentId: string): Promise<string[]> {
  const { data, error } = await getClient()
    .from("exercise_equipment")
    .select("exercise_id")
    .eq("equipment_id", equipmentId);
  if (error) throwSafeError(error);
  return data.map((row) => row.exercise_id);
}

export async function fetchExercises(filters: ExerciseFilters = {}): Promise<ExercisePage> {
  const client = getClient();
  const limit = normalizePageSize(filters.limit);
  const offset = normalizeOffset(filters.offset);

  const [muscleExerciseIds, equipmentExerciseIds] = await Promise.all([
    filters.muscleGroupId ? loadExerciseIdsByMuscleGroup(filters.muscleGroupId) : Promise.resolve(null),
    filters.equipmentId ? loadExerciseIdsByEquipment(filters.equipmentId) : Promise.resolve(null),
  ]);

  let allowedIds: Set<string> | null = muscleExerciseIds ? new Set(muscleExerciseIds) : null;
  if (equipmentExerciseIds) {
    const equipmentIds = new Set(equipmentExerciseIds);
    allowedIds = allowedIds ? new Set([...allowedIds].filter((id) => equipmentIds.has(id))) : equipmentIds;
  }
  if (allowedIds?.size === 0) return { items: [], nextOffset: null };

  let query = client
    .from("exercises")
    .select("*")
    .eq("is_active", true)
    .order("name", { ascending: true })
    .order("id", { ascending: true });

  if (filters.difficulty) query = query.eq("difficulty", filters.difficulty);
  if (allowedIds) query = query.in("id", [...allowedIds]);

  const search = filters.search ? escapeLikePattern(filters.search) : "";
  if (search) query = query.ilike("name", `%${search}%`);

  // Fetch one extra row to report whether another stable offset page exists.
  const { data, error } = await query.range(offset, offset + limit);
  if (error) throwSafeError(error);

  const hasMore = data.length > limit;
  const exercises = (hasMore ? data.slice(0, limit) : data) as Exercise[];
  const ids = exercises.map((exercise) => exercise.id);
  const [muscleLinks, equipmentLinks] = ids.length ? await Promise.all([
    client.from("exercise_muscle_groups").select("exercise_id,muscle_group_id,target_role").in("exercise_id", ids),
    client.from("exercise_equipment").select("exercise_id,equipment_id").in("exercise_id", ids),
  ]) : [{ data: [], error: null }, { data: [], error: null }];
  if (muscleLinks.error) throwSafeError(muscleLinks.error);
  if (equipmentLinks.error) throwSafeError(equipmentLinks.error);
  const muscleIds = [...new Set(muscleLinks.data.map((link) => link.muscle_group_id))];
  const equipmentIds = [...new Set(equipmentLinks.data.map((link) => link.equipment_id))];
  const [muscleResult, equipmentResult] = await Promise.all([
    muscleIds.length ? client.from("muscle_groups").select("*").in("id", muscleIds) : Promise.resolve({ data: [] as MuscleGroup[], error: null }),
    equipmentIds.length ? client.from("equipment").select("*").in("id", equipmentIds) : Promise.resolve({ data: [] as Equipment[], error: null }),
  ]);
  if (muscleResult.error) throwSafeError(muscleResult.error);
  if (equipmentResult.error) throwSafeError(equipmentResult.error);
  const musclesById = new Map(muscleResult.data.map((muscle) => [muscle.id, muscle]));
  const equipmentById = new Map(equipmentResult.data.map((item) => [item.id, item]));
  const items: ExerciseListItem[] = exercises.map((exercise) => ({
    exercise,
    primaryMuscleGroups: muscleLinks.data.flatMap((link) => link.exercise_id === exercise.id && link.target_role === "primary" && musclesById.has(link.muscle_group_id) ? [musclesById.get(link.muscle_group_id)!] : []),
    equipment: equipmentLinks.data.flatMap((link) => link.exercise_id === exercise.id && equipmentById.has(link.equipment_id) ? [equipmentById.get(link.equipment_id)!] : []),
  }));
  return { items, nextOffset: hasMore ? offset + limit : null };
}

export async function searchExercises(
  search: string,
  filters: Omit<ExerciseFilters, "search"> = {},
): Promise<ExercisePage> {
  return fetchExercises({ ...filters, search });
}

export async function getExerciseById(exerciseId: string): Promise<ExerciseDetail> {
  const client = getClient();
  const { data: exerciseData, error: exerciseError } = await client
    .from("exercises")
    .select("*")
    .eq("id", exerciseId)
    .maybeSingle();
  if (exerciseError) throwSafeError(exerciseError);
  if (!exerciseData) throw new ExerciseServiceError("The requested exercise could not be found.", "exercise_missing");
  const exercise = exerciseData as Exercise;

  const [categoryResult, instructionsResult, muscleLinksResult, equipmentLinksResult, mediaResult] = await Promise.all([
    client.from("exercise_categories").select("*").eq("id", exercise.category_id).maybeSingle(),
    client.from("exercise_instructions").select("*").eq("exercise_id", exercise.id).order("step_number"),
    client.from("exercise_muscle_groups").select("*").eq("exercise_id", exercise.id),
    client.from("exercise_equipment").select("*").eq("exercise_id", exercise.id),
    client.from("exercise_media").select("*").eq("exercise_id", exercise.id).order("sort_order"),
  ]);

  if (categoryResult.error) throwSafeError(categoryResult.error);
  if (instructionsResult.error) throwSafeError(instructionsResult.error);
  if (muscleLinksResult.error) throwSafeError(muscleLinksResult.error);
  if (equipmentLinksResult.error) throwSafeError(equipmentLinksResult.error);
  if (mediaResult.error) throwSafeError(mediaResult.error);
  if (!categoryResult.data) throw new ExerciseServiceError("The exercise category could not be found.");

  const muscleIds = muscleLinksResult.data.map((link) => link.muscle_group_id);
  const equipmentIds = equipmentLinksResult.data.map((link) => link.equipment_id);
  const [muscleResult, equipmentResult] = await Promise.all([
    muscleIds.length
      ? client.from("muscle_groups").select("*").in("id", muscleIds)
      : Promise.resolve({ data: [] as MuscleGroup[], error: null }),
    equipmentIds.length
      ? client.from("equipment").select("*").in("id", equipmentIds)
      : Promise.resolve({ data: [] as Equipment[], error: null }),
  ]);
  if (muscleResult.error) throwSafeError(muscleResult.error);
  if (equipmentResult.error) throwSafeError(equipmentResult.error);

  const musclesById = new Map(muscleResult.data.map((muscle) => [muscle.id, muscle]));
  const media = await Promise.all(mediaResult.data.map(async (row) => {
    let signedUrl: string | null = row.external_url;
    if (row.storage_path) {
      const { data, error } = await client.storage
        .from("exercise-media")
        .createSignedUrl(row.storage_path, MEDIA_SIGNED_URL_SECONDS);
      if (error) throw new ExerciseServiceError("Exercise media could not be loaded. Try again.", error.name);
      signedUrl = data.signedUrl;
    }
    return { ...(row as ExerciseMediaRecord), signedUrl };
  }));

  return {
    exercise,
    category: categoryResult.data as ExerciseCategory,
    instructions: instructionsResult.data as ExerciseInstruction[],
    muscleGroups: muscleLinksResult.data.flatMap((link) => {
      const muscleGroup = musclesById.get(link.muscle_group_id);
      return muscleGroup ? [{ muscleGroup, targetRole: link.target_role as ExerciseTargetRole }] : [];
    }),
    equipment: equipmentResult.data as Equipment[],
    media,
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
