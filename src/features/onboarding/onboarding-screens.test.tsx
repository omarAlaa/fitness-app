import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { GoalsScreen } from "@/features/onboarding/screens/goals-screen";
import { ExperienceScreen } from "@/features/onboarding/screens/experience-screen";
import { MeasurementsScreen } from "@/features/onboarding/screens/measurements-screen";
import { PreferencesScreen } from "@/features/onboarding/screens/preferences-screen";
import { ReviewScreen } from "@/features/onboarding/screens/review-screen";
import { WelcomeScreen } from "@/features/onboarding/screens/welcome-screen";
import { ThemeProvider } from "@/shared/theme/theme-provider";

const mockRouter = { replace: jest.fn() };
const mockProfile = { data: { unit_system: "metric" } };
const mockForm = {
  current_step: "welcome" as "welcome" | "goals" | "experience" | "preferences" | "measurements" | "review",
  draft_version: 1,
  selected_goal_keys: [] as ("build_muscle" | "lose_weight" | "improve_endurance" | "get_stronger" | "stay_active")[],
  experience_level: null as "beginner" | "intermediate" | "advanced" | null,
  training_days_per_week: null as number | null,
  preferred_workout_duration_minutes: null as number | null,
  training_location: null as "home" | "gym" | null,
  available_equipment: [] as ("bodyweight" | "dumbbells" | "resistance_bands" | "barbell" | "bench" | "kettlebells" | "machines" | "cardio_equipment")[],
  height_cm: null as number | null,
  current_weight_kg: null as number | null,
  target_weight_kg: null as number | null,
};
const mockFlow = {
  form: mockForm,
  isSaving: false,
  saveError: null as string | null,
  updateForm: jest.fn((patch: Partial<typeof mockForm>) => { Object.assign(mockFlow.form, patch); }),
  goToStep: jest.fn(async () => true),
  goBack: jest.fn(async () => undefined),
  retrySave: jest.fn(async () => undefined),
  complete: jest.fn(async () => "2026-11-19T12:00:00.000Z"),
};

jest.mock("@/features/onboarding/onboarding-provider", () => ({ useOnboarding: () => mockFlow }));
jest.mock("@/features/profile/profile-queries", () => ({ useProfile: () => mockProfile }));
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

async function renderScreen(children: ReactNode) {
  return render(<ThemeProvider>{children}</ThemeProvider>);
}

function resetFlow() {
  Object.assign(mockFlow.form, {
    current_step: "welcome",
    selected_goal_keys: [],
    experience_level: null,
    training_days_per_week: null,
    preferred_workout_duration_minutes: null,
    training_location: null,
    available_equipment: [],
    height_cm: null,
    current_weight_kg: null,
    target_weight_kg: null,
  });
  mockFlow.updateForm.mockClear();
  mockFlow.goToStep.mockClear();
  mockFlow.goBack.mockClear();
  mockFlow.complete.mockClear();
  mockRouter.replace.mockClear();
}

describe("fitness onboarding screens", () => {
  beforeEach(resetFlow);

  it("renders Welcome and advances to goals", async () => {
    await renderScreen(<WelcomeScreen />);
    await fireEvent.press(screen.getByText("Get started"));
    expect(mockFlow.goToStep).toHaveBeenCalledWith("goals");
  });

  it("requires a goal, supports multiple goal selection, and shows conditional target weight", async () => {
    const view = await renderScreen(<GoalsScreen />);
    await fireEvent.press(screen.getByText("Continue"));
    expect(await screen.findByText("Choose at least one fitness goal.")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("goal-build_muscle"));
    await view.rerender(<ThemeProvider><GoalsScreen /></ThemeProvider>);
    await fireEvent.press(screen.getByTestId("goal-lose_weight"));
    await view.rerender(<ThemeProvider><GoalsScreen /></ThemeProvider>);
    expect(screen.getByText("Target weight (optional)")).toBeTruthy();
    await fireEvent.press(screen.getByText("Continue"));
    expect(mockFlow.goToStep).toHaveBeenCalledWith("experience");
  });

  it("requires and saves an experience selection", async () => {
    await renderScreen(<ExperienceScreen />);
    await fireEvent.press(screen.getByText("Continue"));
    expect(await screen.findByText("Choose an experience level.")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("experience-beginner"));
    await fireEvent.press(screen.getByText("Continue"));
    expect(mockFlow.goToStep).toHaveBeenCalledWith("preferences");
  });

  it("requires schedule, duration, and location while equipment can stay empty", async () => {
    await renderScreen(<PreferencesScreen />);
    await fireEvent.press(screen.getByText("Continue"));
    expect(await screen.findByText("Choose training days from 1 to 7.")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("training-days-3"));
    await fireEvent.press(screen.getByTestId("duration-45"));
    await fireEvent.press(screen.getByTestId("location-home"));
    await fireEvent.press(screen.getByText("Continue"));
    expect(mockFlow.goToStep).toHaveBeenCalledWith("measurements");
    expect(mockFlow.form.available_equipment).toEqual([]);
  });

  it("allows measurements to be skipped and clears the draft values", async () => {
    mockFlow.form.current_step = "measurements";
    mockFlow.form.height_cm = 170;
    mockFlow.form.current_weight_kg = 72;
    await renderScreen(<MeasurementsScreen />);
    await fireEvent.press(screen.getByText("Skip measurements"));
    expect(mockFlow.goToStep).toHaveBeenCalledWith("review", { height_cm: null, current_weight_kg: null });
  });

  it("allows empty optional measurements and advances to review", async () => {
    mockFlow.form.current_step = "measurements";
    await renderScreen(<MeasurementsScreen />);
    await fireEvent.press(screen.getByText("Review my choices"));
    expect(mockFlow.goToStep).toHaveBeenCalledWith("review");
  });

  it("keeps navigation on invalid review and completes after valid data", async () => {
    mockFlow.form.current_step = "review";
    await renderScreen(<ReviewScreen />);
    await fireEvent.press(screen.getByText("Complete setup"));
    expect(await screen.findByText("Choose at least one fitness goal.")).toBeTruthy();
    expect(mockFlow.complete).not.toHaveBeenCalled();

    Object.assign(mockFlow.form, {
      selected_goal_keys: ["stay_active"],
      experience_level: "beginner",
      training_days_per_week: 3,
      preferred_workout_duration_minutes: 30,
      training_location: "home",
    });
    await fireEvent.press(screen.getByText("Complete setup"));
    expect(mockFlow.complete).toHaveBeenCalled();
    expect(mockRouter.replace).toHaveBeenCalledWith("/today");
  });

  it("supports back navigation from experience", async () => {
    mockFlow.form.current_step = "experience";
    await renderScreen(<ExperienceScreen />);
    await fireEvent.press(screen.getByText("Back"));
    expect(mockFlow.goBack).toHaveBeenCalled();
  });
});





