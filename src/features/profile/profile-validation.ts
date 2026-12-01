import type { ProfileUpdate, UnitSystem } from "@/features/profile/profile-types";

export type ProfileFieldErrors = Partial<Record<"displayName" | "unitSystem" | "timezone", string>>;

export function getDeviceTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

function isValidTimezone(timezone: string): boolean {
  if (timezone.length === 0 || timezone.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    return true;
  } catch (error) {
    if (error instanceof RangeError) return false;
    throw error;
  }
}

export function validateProfileUpdate(
  displayName: string,
  unitSystem: string,
  timezone = "UTC",
): { value?: ProfileUpdate; errors: ProfileFieldErrors } {
  const normalizedName = displayName.trim();
  const normalizedTimezone = timezone.trim();
  const errors: ProfileFieldErrors = {};
  if (normalizedName.length > 80) errors.displayName = "Use 80 characters or fewer.";
  if (unitSystem !== "metric" && unitSystem !== "imperial") errors.unitSystem = "Choose a supported unit system.";
  if (!isValidTimezone(normalizedTimezone)) errors.timezone = "Enter a valid IANA time zone.";
  if (Object.keys(errors).length > 0) return { errors };
  return {
    value: {
      display_name: normalizedName.length === 0 ? null : normalizedName,
      unit_system: unitSystem as UnitSystem,
      timezone: normalizedTimezone,
    },
    errors,
  };
}