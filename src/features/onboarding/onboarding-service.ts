import type { PostgrestError } from "@supabase/supabase-js";

import { onboardingDraftSchema } from "@/features/onboarding/onboarding-validation";
import type { CompleteOnboardingInput, OnboardingDraft, OnboardingDraftSave } from "@/features/onboarding/onboarding-types";
import { supabase } from "@/lib/supabase/client";

export class OnboardingServiceError extends Error {
  readonly code: string | undefined;

  constructor(message: string, code?: string) {
    super(message);
    this.name = "OnboardingServiceError";
    this.code = code;
  }
}

function getClient() {
  if (!supabase) throw new OnboardingServiceError("Onboarding is unavailable. Check the app configuration.");
  return supabase;
}

function throwSafeError(error: PostgrestError): never {
  if (error.code === "42501") throw new OnboardingServiceError("You don’t have permission to save this onboarding data.", error.code);
  if (error.code === "23514" || error.code === "22023") throw new OnboardingServiceError("Some onboarding details are invalid. Review your answers and try again.", error.code);
  if (error.code === "PGRST116") throw new OnboardingServiceError("Your onboarding data could not be found. Try again.", error.code);
  throw new OnboardingServiceError("We couldn’t save your onboarding details. Check your connection and try again.", error.code);
}

async function findDraft(userId: string): Promise<OnboardingDraft | null> {
  const { data, error } = await getClient().from("onboarding_drafts").select("*").eq("user_id", userId).maybeSingle();
  if (error) throwSafeError(error);
  return data;
}

export async function getOrCreateOnboardingDraft(userId: string): Promise<OnboardingDraft> {
  const existing = await findDraft(userId);
  if (existing) return existing;

  const { data, error } = await getClient().from("onboarding_drafts").insert({ user_id: userId }).select("*").single();
  if (!error) return data;
  if (error.code === "23505") {
    const racedDraft = await findDraft(userId);
    if (racedDraft) return racedDraft;
  }
  throwSafeError(error);
}

export async function saveOnboardingDraft(userId: string, input: OnboardingDraftSave): Promise<OnboardingDraft> {
  const parsed = onboardingDraftSchema.safeParse(input);
  if (!parsed.success) throw new OnboardingServiceError("Some saved onboarding details are invalid. Review your answers.");

  const client = getClient();
  const updateDraft = async () => {
    const { data, error } = await client
      .from("onboarding_drafts")
      .update(parsed.data)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle();
    if (error) throwSafeError(error);
    return data;
  };

  const updated = await updateDraft();
  if (updated) return updated;

  const { data, error } = await client
    .from("onboarding_drafts")
    .insert({ ...parsed.data, user_id: userId })
    .select("*")
    .single();
  if (!error) return data;

  // Another app instance may have created this user's draft after our UPDATE.
  if (error.code === "23505") {
    const racedDraft = await updateDraft();
    if (racedDraft) return racedDraft;
  }
  throwSafeError(error);
}

export async function completeOnboarding(input: CompleteOnboardingInput): Promise<string> {
  const { data, error } = await getClient().rpc("complete_fitness_onboarding", input);
  if (error) throwSafeError(error);
  if (!data) throw new OnboardingServiceError("Your onboarding was not confirmed. Please try again.");
  return data;
}
