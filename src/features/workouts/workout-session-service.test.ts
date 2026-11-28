/* eslint-disable import/first */
jest.mock('@/lib/supabase/client', () => ({ supabase: { from: jest.fn(), rpc: jest.fn() } }));

import { logWorkoutSet, startWorkoutSession } from '@/features/workouts/workout-session-service';
import { supabase } from '@/lib/supabase/client';

const mockRpc = jest.mocked(supabase!.rpc);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('workout session service', () => {
  it('starts a workout through the atomic database operation with normalized notes', async () => {
    mockRpc.mockResolvedValue({ data: 'session-1', error: null } as never);

    await expect(startWorkoutSession({
      workoutPlanId: '40000000-0000-4000-8000-000000000001',
      workoutDayId: '40000000-0000-4000-8000-000000000002',
      notes: '  Strength  ',
    })).resolves.toBe('session-1');
    expect(mockRpc).toHaveBeenCalledWith('start_workout_session', {
      p_workout_plan_id: '40000000-0000-4000-8000-000000000001',
      p_workout_day_id: '40000000-0000-4000-8000-000000000002',
      p_notes: 'Strength',
    });
  });

  it('identifies a set by exercise and set number so network retries upsert one record', async () => {
    mockRpc.mockResolvedValue({ data: 'set-1', error: null } as never);
    const input = {
      sessionExerciseId: '40000000-0000-4000-8000-000000000003',
      setNumber: 2,
      actualReps: 8,
      actualWeightKg: 32.5,
      rpe: 8,
      notes: null,
      isCompleted: true,
    };

    await logWorkoutSet(input);
    await logWorkoutSet(input);

    expect(mockRpc).toHaveBeenNthCalledWith(1, 'log_workout_set', {
      p_session_exercise_id: input.sessionExerciseId,
      p_set_number: input.setNumber,
      p_actual_reps: input.actualReps,
      p_actual_weight_kg: input.actualWeightKg,
      p_rpe: input.rpe,
      p_notes: null,
      p_is_completed: true,
    });
    expect(mockRpc).toHaveBeenCalledTimes(2);
  });

  it('surfaces invalid input before making a database request', async () => {
    await expect(startWorkoutSession({
      workoutPlanId: 'invalid',
      workoutDayId: '40000000-0000-4000-8000-000000000002',
    })).rejects.toThrow();
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
