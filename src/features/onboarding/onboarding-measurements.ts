export type UnitSystem = "metric" | "imperial";

export function heightToCentimeters(value: number, unitSystem: UnitSystem): number {
  return round(unitSystem === "imperial" ? value * 2.54 : value, 2);
}

export function centimetersToHeight(value: number, unitSystem: UnitSystem): number {
  return round(unitSystem === "imperial" ? value / 2.54 : value, 1);
}

export function weightToKilograms(value: number, unitSystem: UnitSystem): number {
  return round(unitSystem === "imperial" ? value / 2.2046226218 : value, 2);
}

export function kilogramsToWeight(value: number, unitSystem: UnitSystem): number {
  return round(unitSystem === "imperial" ? value * 2.2046226218 : value, 1);
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}
