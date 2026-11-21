import type { Database } from "@/lib/supabase/database.types";

export type ExerciseDifficulty = "beginner" | "intermediate" | "advanced";
export type ExerciseTargetRole = "primary" | "secondary";
export type ExerciseMediaType = "image" | "video";

export type Exercise = Database["public"]["Tables"]["exercises"]["Row"] & {
  difficulty: ExerciseDifficulty;
};
export type ExerciseInstruction = Database["public"]["Tables"]["exercise_instructions"]["Row"];
export type ExerciseMediaRecord = Database["public"]["Tables"]["exercise_media"]["Row"] & {
  media_type: ExerciseMediaType;
};
export type MuscleGroup = Database["public"]["Tables"]["muscle_groups"]["Row"];
export type Equipment = Database["public"]["Tables"]["equipment"]["Row"];
export type ExerciseCategory = Database["public"]["Tables"]["exercise_categories"]["Row"];

export interface ExerciseFilters {
  search?: string;
  muscleGroupId?: string;
  equipmentId?: string;
  difficulty?: ExerciseDifficulty;
  limit?: number;
  offset?: number;
}

export interface ExercisePage {
  items: ExerciseListItem[];
  nextOffset: number | null;
}

export interface ExerciseListItem {
  exercise: Exercise;
  primaryMuscleGroups: MuscleGroup[];
  equipment: Equipment[];
}
export interface ExerciseDetail {
  exercise: Exercise;
  category: ExerciseCategory;
  instructions: ExerciseInstruction[];
  muscleGroups: { muscleGroup: MuscleGroup; targetRole: ExerciseTargetRole }[];
  equipment: Equipment[];
  media: (ExerciseMediaRecord & { signedUrl: string | null })[];
}

export interface ExerciseTaxonomy {
  muscleGroups: MuscleGroup[];
  equipment: Equipment[];
  categories: ExerciseCategory[];
}
