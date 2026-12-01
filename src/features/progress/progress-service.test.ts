/* eslint-disable import/first */
jest.mock('@/lib/supabase/client', () => ({ supabase: { from: jest.fn(), rpc: jest.fn() } }));

import {
  createBodyMeasurement,
  fetchFitnessGoals,
  fetchBodyMeasurementHistory,
  getBodyMeasurement,
  getActivityByPeriod,
  getGoalsProgress,
  getPersonalRecords,
  getProgressSummary,
} from '@/features/progress/progress-service';
import { supabase } from '@/lib/supabase/client';

const mockRpc = jest.mocked(supabase!.rpc);
const mockFrom = jest.mocked(supabase!.from);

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

  it('loads one measurement by id through the RLS-protected table query', async () => {
    const measurement = {
      id: 'measurement-1',
      user_id: 'user-1',
      measurement_type: 'weight',
      value: 75,
      unit: 'kg',
      measured_at: '2026-11-29T12:00:00.000Z',
      created_at: '2026-11-29T12:00:00.000Z',
    };
    const maybeSingle = jest.fn().mockResolvedValue({ data: measurement, error: null });
    const eq = jest.fn(() => ({ maybeSingle }));
    const select = jest.fn(() => ({ eq }));
    mockFrom.mockReturnValue({ select } as never);

    await expect(getBodyMeasurement('measurement-1')).resolves.toEqual(measurement);
    expect(mockFrom).toHaveBeenCalledWith('body_measurements');
    expect(eq).toHaveBeenCalledWith('id', 'measurement-1');
  });

  it('excludes legacy onboarding goals from progress goal lists', async () => {
    const order = jest.fn().mockResolvedValue({ data: [], error: null });
    const not = jest.fn(() => ({ order }));
    const select = jest.fn(() => ({ not }));
    mockFrom.mockReturnValue({ select } as never);

    await expect(fetchFitnessGoals()).resolves.toEqual([]);
    expect(not).toHaveBeenCalledWith('goal_type', 'is', null);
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

  it('uses the single goal-progress RPC and preserves missing measurements as unknown', async () => {
    mockRpc.mockResolvedValue({
      data: [{
        goal_id: 'goal-1',
        goal_type: 'weight_target',
        status: 'active',
        target_value: 70,
        target_unit: 'kg',
        current_value: null,
        progress_ratio: null,
        reached: false,
        overdue: false,
        start_date: '2026-01-01',
        target_date: null,
        completed_at: null,
      }],
      error: null,
    } as never);

    await expect(getGoalsProgress()).resolves.toMatchObject([{
      goalId: 'goal-1',
      currentValue: null,
      progressRatio: null,
      reached: false,
      overdue: false,
    }]);
    expect(mockRpc).toHaveBeenCalledWith('get_goals_progress');
  });

  it('uses the clamped page size when deciding whether a next cursor exists', async () => {
    mockRpc.mockResolvedValue({
      data: Array.from({ length: 100 }, (_, index) => ({
        id: `measurement-${index}`,
        user_id: 'user-1',
        measurement_type: 'weight',
        value: 75,
        unit: 'kg',
        measured_at: `2026-11-${String(29 - (index % 28)).padStart(2, '0')}T12:00:00.000Z`,
      })),
      error: null,
    } as never);

    const page = await fetchBodyMeasurementHistory('weight', null, 150);
    expect(mockRpc).toHaveBeenCalledWith('get_body_measurement_history', expect.objectContaining({
      p_limit: 100,
    }));
    expect(page.nextCursor).toEqual({
      measuredAt: page.items[99]?.measured_at,
      id: 'measurement-99',
    });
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
