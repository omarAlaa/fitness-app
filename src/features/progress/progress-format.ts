import type { BodyMeasurementType } from '@/features/progress/progress-types';

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const remaining = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`;
  }
  return `${minutes}:${String(remaining).padStart(2, '0')}`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return 'Not set';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'Invalid date';
  return date.toLocaleDateString();
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return 'Not set';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'Invalid date';
  return date.toLocaleString();
}

export function formatNumber(value: number, maximumFractionDigits = 1): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits }).format(value);
}

export function getMeasurementLabel(type: BodyMeasurementType): string {
  const labels: Record<BodyMeasurementType, string> = {
    height: 'Height',
    weight: 'Weight',
    body_fat: 'Body fat',
    chest: 'Chest',
    waist: 'Waist',
    hips: 'Hips',
    arms: 'Arms',
    thighs: 'Thighs',
  };
  return labels[type];
}

export function getAllowedUnits(type: BodyMeasurementType): string[] {
  if (type === 'height') return ['cm', 'in'];
  if (type === 'weight') return ['kg', 'lb'];
  if (type === 'body_fat') return ['%'];
  return ['cm', 'in'];
}

export function getDefaultUnit(type: BodyMeasurementType, unitSystem: 'metric' | 'imperial'): string {
  if (type === 'body_fat') return '%';
  return unitSystem === 'imperial' ? 'in' : 'cm';
}
