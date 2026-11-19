import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { OnboardingProvider, useOnboarding } from "@/features/onboarding/onboarding-provider";
import type { OnboardingDraft } from "@/features/onboarding/onboarding-types";
import { ThemeProvider } from "@/shared/theme/theme-provider";
import { AppButton } from "@/shared/ui/app-button";
import { AppText } from "@/shared/ui/app-text";
import { useAuth } from "@/features/auth/auth-provider";

const mockRouter = { replace: jest.fn() };
const mockDraft: OnboardingDraft = {
  user_id: "user-a",
  current_step: "preferences" as const,
  draft_version: 1,
  selected_goal_keys: ["build_muscle"],
  experience_level: "intermediate",
  training_days_per_week: 4,
  preferred_workout_duration_minutes: 45,
  training_location: "gym",
  available_equipment: ["dumbbells"],
  height_cm: null,
  current_weight_kg: null,
  target_weight_kg: null,
  created_at: "2026-11-19T12:00:00.000Z",
  updated_at: "2026-11-19T12:00:00.000Z",
};
const mockDraftQuery = { data: mockDraft, isPending: false, isError: false, error: null, refetch: jest.fn() };
const mockSaveDraft = jest.fn(async () => mockDraft);
const mockComplete = jest.fn(async () => "2026-11-19T12:00:00.000Z");

jest.mock("@/features/auth/auth-provider", () => ({ useAuth: jest.fn() }));
jest.mock("@/features/onboarding/onboarding-queries", () => ({
  useOnboardingDraft: () => mockDraftQuery,
  useSaveOnboardingDraft: () => ({ mutateAsync: mockSaveDraft }),
  useCompleteOnboarding: () => ({ mutateAsync: mockComplete }),
}));
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

function OnboardingProbe() {
  const flow = useOnboarding();
  return (
    <>
      <AppText testID="current-step">{flow.form.current_step}</AppText>
      {flow.saveError ? <AppText accessibilityRole="alert">{flow.saveError}</AppText> : null}
      <AppButton label="Continue probe" onPress={() => { void flow.goToStep("goals"); }} />
      <AppButton label="Retry probe" onPress={() => { void flow.retrySave(); }} />
    </>
  );
}

async function renderProvider(children: ReactNode = <OnboardingProbe />) {
  return render(<ThemeProvider><OnboardingProvider>{children}</OnboardingProvider></ThemeProvider>);
}

describe("OnboardingProvider", () => {
  beforeEach(() => {
    jest.mocked(useAuth).mockReturnValue({ user: { id: 'user-a' }, status: 'signed-in', completeRecovery: jest.fn() } as unknown as ReturnType<typeof useAuth>);
    mockSaveDraft.mockReset();
    mockSaveDraft.mockImplementation(async () => mockDraft);
    mockRouter.replace.mockReset();
    mockDraftQuery.refetch.mockReset();
    mockDraftQuery.data = mockDraft;
    mockDraftQuery.isPending = false;
    mockDraftQuery.isError = false;
  });

  it("hydrates a saved step after a fresh provider mount", async () => {
    const firstRun = await renderProvider();
    expect(await screen.findByText("preferences")).toBeTruthy();
    await firstRun.unmount();

    mockDraftQuery.data = { ...mockDraft, current_step: "experience" };
    await renderProvider();
    expect(await screen.findByText("experience")).toBeTruthy();
  });

  it("saves the full draft before navigating to the next step", async () => {
    await renderProvider();
    expect(await screen.findByText("preferences")).toBeTruthy();
    await fireEvent.press(screen.getByText("Continue probe"));

    expect(mockSaveDraft).toHaveBeenCalledWith(expect.objectContaining({
      current_step: "goals",
      selected_goal_keys: ["build_muscle"],
      training_days_per_week: 4,
    }));
    expect(mockRouter.replace).toHaveBeenCalledWith("/goals");
  });

  it("reinitializes draft state when the authenticated account changes", async () => {
    const view = await renderProvider();
    expect(await screen.findByText("preferences")).toBeTruthy();

    mockDraftQuery.data = { ...mockDraft, user_id: "user-b", current_step: "goals" };
    jest.mocked(useAuth).mockReturnValue({ user: { id: "user-b" }, status: "signed-in", completeRecovery: jest.fn() } as unknown as ReturnType<typeof useAuth>);
    view.rerender(<ThemeProvider><OnboardingProvider><OnboardingProbe /></OnboardingProvider></ThemeProvider>);

    expect(await screen.findByText("goals")).toBeTruthy();
  });
  it("keeps the current step and displays a retry action when network saving fails", async () => {
    mockSaveDraft.mockRejectedValueOnce(new Error("Network unavailable"));
    await renderProvider();
    expect(await screen.findByText("preferences")).toBeTruthy();
    await fireEvent.press(screen.getByText("Continue probe"));

    expect(await screen.findByText("Network unavailable")).toBeTruthy();
    expect(screen.getByText("preferences")).toBeTruthy();
    expect(mockRouter.replace).not.toHaveBeenCalledWith("/goals");

    await fireEvent.press(screen.getByText("Retry probe"));
    expect(await screen.findByText("preferences")).toBeTruthy();
  });
});

