import { validateProfileUpdate } from "@/features/profile/profile-validation";

describe("profile validation", () => {
  it("trims display names and permits an empty name", () => {
    expect(validateProfileUpdate("  Omar  ", "metric", " America/New_York ").value).toEqual({
      display_name: "Omar",
      unit_system: "metric",
      timezone: "America/New_York",
    });
    expect(validateProfileUpdate("  ", "imperial").value).toMatchObject({
      display_name: null,
      unit_system: "imperial",
      timezone: "UTC",
    });
  });

  it("rejects display names over the database limit and unsupported units", () => {
    expect(validateProfileUpdate("x".repeat(81), "metric").errors.displayName).toBe("Use 80 characters or fewer.");
    expect(validateProfileUpdate("Name", "other").errors.unitSystem).toBe("Choose a supported unit system.");
    expect(validateProfileUpdate("Name", "metric", "Not/A_Timezone").errors.timezone).toBe("Enter a valid IANA time zone.");
  });
});