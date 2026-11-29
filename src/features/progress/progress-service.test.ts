/* eslint-disable import/first */
jest.mock('@/lib/supabase/client', () => ({ supabase: { from: jest.fn(), rpc: jest.fn() } }));

import {
  createBodyMeasurement,
  getActivityByPeriod,
  getPersonalRecords,
  getProgressSummary,
} from '@/features/progress/progress-service';
import { supabase } from '@/lib/supabase/client';

const mockRpc = jest.mocked(supabase!.rpc);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('progress service', () => {
  it('creates a body measurement through an owner-derived RPC', async () => {
    mockRpc.mockResolvedValue({ data: 'measurement-1', error: null } as never);

    await expect(createBodyMeasurement({
      measurementType: 'weight',
      value: 75,
      unit: 'kg',
      measuredAt: '2026-11-29T12:00:00.000Z',
    })).resolves.toBe('measurement-1');

    expect(mockRpc).toHaveBeenCalledWith('create_body_measurement', {
      p_measurement_type: 'weight',
      p_value: 75,
      p_unit: 'kg',
      p_measured_at: '2026-11-29T12:00:00.000Z',
    });
  });

  it('maps bounded progress summary RPC fields', async () => {
    mockRpc.mockResolvedValue({
      data: {
        total_completed_workouts: 12,
        total_duration_seconds: 36000,
        average_duration_seconds: 3000,
        completed_exercise_count: 48,
        completed_set_count: 144,
        weighted_volume_kg: 12000,
        active_training_days: 10,
      },
      error: null,
    } as never);

    await expect(getProgressSummary('UTC')).resolves.toEqual({
      totalCompletedWorkouts: 12,
      totalDurationSeconds: 36000,
      averageDurationSeconds: 3000,
      completedExerciseCount: 48,
      completedSetCount: 144,
      weightedVolumeKg: 12000,
      activeTrainingDays: 10,
    });
  });

  it('maps period summaries', async () => {
    mockRpc.mockResolvedValue({
      data: [{
        period_start: '2026-11-23',
        workout_count: 3,
        duration_seconds: 5400,
        training_days: 3,
      }],
      error: null,
    } as never);

    await expect(getActivityByPeriod('week', 'UTC')).resolves.toEqual([{
      periodStart: '2026-11-23',
      workoutCount: 3,
      durationSeconds: 5400,
      trainingDays: 3,
    }]);
  });

  it('does not invent personal records for an empty result', async () => {
    mockRpc.mockResolvedValue({ data: [], error: null } as never);
    await expect(getPersonalRecords()).resolves.toEqual([]);
  });

  it('rejects invalid measurements before calling Supabase', async () => {
    await expect(createBodyMeasurement({
      measurementType: 'weight',
      value: 75,
      unit: 'cm',
    })).rejects.toThrow();
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
