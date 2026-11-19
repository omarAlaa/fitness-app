import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuth } from "@/features/auth/auth-provider";
import { profileQueryKeys } from "@/features/profile/profile-queries";
import { completeOnboarding, getOrCreateOnboardingDraft, saveOnboardingDraft } from "@/features/onboarding/onboarding-service";
import type { CompleteOnboardingInput, OnboardingDraftSave } from "@/features/onboarding/onboarding-types";

export const onboardingQueryKeys = {
  all: ["onboarding"] as const,
  draft: (userId: string) => ["onboarding", userId, "draft"] as const,
};

export function useOnboardingDraft(enabled = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: onboardingQueryKeys.draft(user?.id ?? "signed-out"),
    queryFn: () => {
      if (!user) throw new Error("Sign in to continue onboarding.");
      return getOrCreateOnboardingDraft(user.id);
    },
    enabled: Boolean(user) && enabled,
    retry: 1,
  });
}

export function useSaveOnboardingDraft() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: OnboardingDraftSave) => {
      if (!user) throw new Error("Sign in to save onboarding.");
      return saveOnboardingDraft(user.id, input);
    },
    onSuccess: (draft) => queryClient.setQueryData(onboardingQueryKeys.draft(draft.user_id), draft),
  });
}

export function useCompleteOnboarding() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CompleteOnboardingInput) => {
      if (!user) throw new Error("Sign in to complete onboarding.");
      return completeOnboarding(input);
    },
    onSuccess: async () => {
      if (!user) return;
      queryClient.removeQueries({ queryKey: onboardingQueryKeys.draft(user.id) });
      await queryClient.invalidateQueries({ queryKey: profileQueryKeys.detail(user.id) });
    },
  });
}
