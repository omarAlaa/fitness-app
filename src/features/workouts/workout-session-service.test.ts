/* eslint-disable import/first */
jest.mock('@/lib/supabase/client', () => ({ supabase: { from: jest.fn(), rpc: jest.fn() } }));

import {
  finishWorkoutSessionWithNotes,
  getCompletedWorkoutHistoryCounts,
  logWorkoutSet,
  pauseRestTimer,
  resumeRestTimer,
  startWorkoutSession,
} from '@/features/workouts/workout-session-service';
import { supabase } from '@/lib/supabase/client';

const mockRpc = jest.mocked(supabase!.rpc);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('workout session service', () => {
  it('counts performed exercises and completed sets without counting skipped or untouched exercises', () => {
    expect(getCompletedWorkoutHistoryCounts([
      { set_logs: [{ is_completed: true }, { is_completed: true }, { is_completed: false }] },
      { set_logs: [{ is_completed: false }] },
      { set_logs: [] },
    ])).toEqual({ exerciseCount: 1, completedSetCount: 2 });
  });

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

  it('finishes with trimmed notes through the atomic notes RPC', async () => {
    mockRpc.mockResolvedValue({ data: 'session-1', error: null } as never);

    await finishWorkoutSessionWithNotes('40000000-0000-4000-8000-000000000001', '  Great session  ');

    expect(mockRpc).toHaveBeenCalledWith('finish_workout_session_with_notes', {
      p_session_id: '40000000-0000-4000-8000-000000000001',
      p_notes: 'Great session',
    });
  });

  it('persists rest timer pause and resume through their database RPCs', async () => {
    mockRpc.mockResolvedValue({ data: 'session-1', error: null } as never);
    const sessionId = '40000000-0000-4000-8000-000000000001';

    await pauseRestTimer(sessionId);
    await resumeRestTimer(sessionId);

    expect(mockRpc).toHaveBeenNthCalledWith(1, 'pause_rest_timer', { p_session_id: sessionId });
    expect(mockRpc).toHaveBeenNthCalledWith(2, 'resume_rest_timer', { p_session_id: sessionId });
  });

  it('surfaces invalid input before making a database request', async () => {
    await expect(startWorkoutSession({
      workoutPlanId: 'invalid',
      workoutDayId: '40000000-0000-4000-8000-000000000002',
    })).rejects.toThrow();
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
