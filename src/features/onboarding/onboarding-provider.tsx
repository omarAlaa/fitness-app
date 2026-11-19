import { ActivityIndicator, AppState, BackHandler, StyleSheet, View } from "react-native";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from "react";
import { useRouter, type Href } from "expo-router";

import { useAuth } from "@/features/auth/auth-provider";
import { useCompleteOnboarding, useOnboardingDraft, useSaveOnboardingDraft } from "@/features/onboarding/onboarding-queries";
import { onboardingDraftSchema } from "@/features/onboarding/onboarding-validation";
import type { OnboardingDraft, OnboardingForm, OnboardingStep } from "@/features/onboarding/onboarding-types";
import { useAppTheme } from "@/shared/theme/theme-provider";
import { AppButton } from "@/shared/ui/app-button";
import { AppScreen } from "@/shared/ui/app-screen";
import { AppText } from "@/shared/ui/app-text";

const stepRoutes: Record<OnboardingStep, Href> = {
  welcome: "/welcome", goals: "/goals", experience: "/experience",
  preferences: "/preferences", measurements: "/measurements", review: "/review",
};
const previousStep: Partial<Record<OnboardingStep, OnboardingStep>> = {
  goals: "welcome", experience: "goals", preferences: "experience",
  measurements: "preferences", review: "measurements",
};

type OnboardingContextValue = {
  form: OnboardingForm;
  isSaving: boolean;
  saveError: string | null;
  updateForm: (patch: Partial<OnboardingForm>) => void;
  goToStep: (step: OnboardingStep, patch?: Partial<OnboardingForm>) => Promise<boolean>;
  goBack: () => Promise<void>;
  retrySave: () => Promise<void>;
  complete: ReturnType<typeof useCompleteOnboarding>["mutateAsync"];
};

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

function toForm(draft: OnboardingDraft): OnboardingForm {
  return onboardingDraftSchema.parse({
    current_step: draft.current_step,
    draft_version: draft.draft_version,
    selected_goal_keys: draft.selected_goal_keys,
    experience_level: draft.experience_level,
    training_days_per_week: draft.training_days_per_week,
    preferred_workout_duration_minutes: draft.preferred_workout_duration_minutes,
    training_location: draft.training_location,
    available_equipment: draft.available_equipment,
    height_cm: draft.height_cm,
    current_weight_kg: draft.current_weight_kg,
    target_weight_kg: draft.target_weight_kg,
  });
}

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "We couldn’t save your progress. Check your connection and try again.";
}

export function OnboardingProvider({ children }: PropsWithChildren) {
  const { user } = useAuth();
  return <OnboardingSessionProvider key={user?.id ?? "signed-out"}>{children}</OnboardingSessionProvider>;
}

function OnboardingSessionProvider({ children }: PropsWithChildren) {
  const router = useRouter();
  const { user } = useAuth();
  const draftQuery = useOnboardingDraft();
  const saveMutation = useSaveOnboardingDraft();
  const saveDraft = saveMutation.mutateAsync;
  const completeMutation = useCompleteOnboarding();
  const { colors, spacing } = useAppTheme();
  const [form, setForm] = useState<OnboardingForm | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const pendingSavesRef = useRef(0);
  const persistedSnapshotRef = useRef<string | null>(null);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const transitionInProgressRef = useRef(false);

  useEffect(() => {
    if (!draftQuery.data || !user) return;
    const snapshot = toForm(draftQuery.data);
    setForm((current) => {
      if (current) return current;
      persistedSnapshotRef.current = JSON.stringify(snapshot);
      return snapshot;
    });
  }, [draftQuery.data, user]);

  const persist = useCallback((snapshot: OnboardingForm): Promise<boolean> => {
    if (!user) return Promise.resolve(false);
    pendingSavesRef.current += 1;
    setIsSaving(true);
    const task = queueRef.current.catch(() => undefined).then(() => saveDraft(snapshot));
    queueRef.current = task;
    return task.then(() => {
      persistedSnapshotRef.current = JSON.stringify(snapshot);
      setSaveError(null);
      return true;
    }).catch((error: unknown) => {
      setSaveError(toErrorMessage(error));
      return false;
    }).finally(() => {
      pendingSavesRef.current -= 1;
      setIsSaving(pendingSavesRef.current > 0);
    });
  }, [saveDraft, user]);

  useEffect(() => {
    if (!form || !user || isSaving || transitionInProgressRef.current || JSON.stringify(form) === persistedSnapshotRef.current) return;
    const timeout = setTimeout(() => {
      saveTimeoutRef.current = null;
      void persist(form);
    }, 700);
    saveTimeoutRef.current = timeout;
    return () => {
      clearTimeout(timeout);
      if (saveTimeoutRef.current === timeout) saveTimeoutRef.current = null;
    };
  }, [form, isSaving, persist, user]);

  useEffect(() => {
    if (!form) return;
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active" || JSON.stringify(form) === persistedSnapshotRef.current) return;
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
      void persist(form);
    });
    return () => subscription.remove();
  }, [form, persist]);

  const updateForm = useCallback((patch: Partial<OnboardingForm>) => {
    setForm((current) => current ? { ...current, ...patch } : current);
  }, []);

  const goToStep = useCallback(async (step: OnboardingStep, patch: Partial<OnboardingForm> = {}): Promise<boolean> => {
    if (!form || transitionInProgressRef.current) return false;
    transitionInProgressRef.current = true;
    const snapshot: OnboardingForm = { ...form, ...patch, current_step: step };
    setForm(snapshot);
    try {
      const saved = await persist(snapshot);
      if (saved) {
        router.replace(stepRoutes[step]);
        return true;
      }
      setForm((current) => current ? { ...current, current_step: form.current_step } : current);
      return false;
    } finally {
      transitionInProgressRef.current = false;
    }
  }, [form, persist, router]);

  const goBack = useCallback(async () => {
    if (!form) return;
    const prior = previousStep[form.current_step];
    if (prior) await goToStep(prior);
  }, [form, goToStep]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (form?.current_step === "welcome") return true;
      void goBack();
      return true;
    });
    return () => subscription.remove();
  }, [form?.current_step, goBack]);

  if (draftQuery.isPending || !form) {
    if (draftQuery.isError) {
      return (
        <AppScreen>
          <View style={[styles.center, { gap: spacing.md }]}>
            <AppText variant="title">We couldn’t load your progress</AppText>
            <AppText accessibilityRole="alert">{toErrorMessage(draftQuery.error)}</AppText>
            <AppButton label="Try again" onPress={() => void draftQuery.refetch()} />
          </View>
        </AppScreen>
      );
    }
    return (
      <AppScreen>
        <View style={[styles.center, { gap: spacing.md }]}>
          <ActivityIndicator color={colors.primary} accessibilityLabel="Loading onboarding progress" />
          <AppText>Loading your saved progress…</AppText>
        </View>
      </AppScreen>
    );
  }

  return (
    <OnboardingContext.Provider value={{
      form,
      isSaving,
      saveError,
      updateForm,
      goToStep,
      goBack,
      retrySave: async () => { await persist(form); },
      complete: completeMutation.mutateAsync,
    }}>
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding(): OnboardingContextValue {
  const value = useContext(OnboardingContext);
  if (!value) throw new Error("useOnboarding must be used within OnboardingProvider.");
  return value;
}

const styles = StyleSheet.create({ center: { flex: 1, justifyContent: "center", alignItems: "center" } });

