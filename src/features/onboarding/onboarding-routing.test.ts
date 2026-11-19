import { getOnboardingRouteAccess } from "@/features/onboarding/onboarding-routing";

describe("onboarding route access", () => {
  it("waits for auth and profile hydration before opening protected routes", () => {
    expect(getOnboardingRouteAccess(false, true, "loading")).toEqual({ loading: true, onboarding: false, app: false });
    expect(getOnboardingRouteAccess(true, false, "loading")).toEqual({ loading: true, onboarding: false, app: false });
  });

  it("routes authenticated incomplete profiles into onboarding only", () => {
    expect(getOnboardingRouteAccess(true, false, "incomplete")).toEqual({ loading: false, onboarding: true, app: false });
  });

  it("routes completed users to the app and removes onboarding routes", () => {
    expect(getOnboardingRouteAccess(true, false, "complete")).toEqual({ loading: false, onboarding: false, app: true });
  });

  it("does not expose app or onboarding groups after profile load errors", () => {
    expect(getOnboardingRouteAccess(true, false, "error")).toEqual({ loading: false, onboarding: false, app: false });
  });
});
