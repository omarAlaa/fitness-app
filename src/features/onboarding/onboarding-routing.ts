export type OnboardingCompletionState = "loading" | "error" | "incomplete" | "complete";

export type OnboardingRouteAccess = {
  loading: boolean;
  onboarding: boolean;
  app: boolean;
};

export function getOnboardingRouteAccess(
  authenticated: boolean,
  authInitializing: boolean,
  completion: OnboardingCompletionState,
): OnboardingRouteAccess {
  return {
    loading: authInitializing || (authenticated && completion === "loading"),
    onboarding: authenticated && completion === "incomplete",
    app: authenticated && completion === "complete",
  };
}
