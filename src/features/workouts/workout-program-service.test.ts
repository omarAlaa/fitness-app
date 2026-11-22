/* eslint-disable import/first */
jest.mock('@/lib/supabase/client', () => ({ supabase: { from: jest.fn(), rpc: jest.fn() } }));

import { createWorkoutProgram, duplicateWorkoutProgram, fetchWorkoutProgramById } from '@/features/workouts/workout-program-service';
import { supabase } from '@/lib/supabase/client';

const mockFrom = jest.mocked(supabase!.from);
const mockRpc = jest.mocked(supabase!.rpc);
const mockSingle = jest.fn();
const mockMaybeSingle = jest.fn();
const mockInsert = jest.fn();
const mockSelect = jest.fn();
const mockEq = jest.fn();
const query = { insert: mockInsert, select: mockSelect, eq: mockEq, single: mockSingle, maybeSingle: mockMaybeSingle };

beforeEach(() => {
  jest.clearAllMocks();
  mockFrom.mockReturnValue(query as never);
  mockInsert.mockReturnValue(query);
  mockSelect.mockReturnValue(query);
  mockEq.mockReturnValue(query);
});

describe('workout program service', () => {
  it('creates a program without trusting a client-supplied owner id', async () => {
    const row = { id: 'program-1', user_id: 'user-1', name: 'Strength', description: null, created_at: 'now', updated_at: 'now' };
    mockSingle.mockResolvedValue({ data: row, error: null });

    await expect(createWorkoutProgram({ name: ' Strength ', description: ' ' })).resolves.toEqual(row);
    expect(mockFrom).toHaveBeenCalledWith('workout_plans');
    expect(mockInsert).toHaveBeenCalledWith({ name: 'Strength', description: null });
  });

  it('loads nested days, prescriptions and exercise catalog information in one request, ordered by position', async () => {
    const row = {
      id: 'program-1', user_id: 'user-1', name: 'Strength', description: null, created_at: 'now', updated_at: 'now',
      workout_days: [
        { id: 'day-2', workout_plan_id: 'program-1', name: 'Pull', position: 1, created_at: 'now', updated_at: 'now', workout_day_exercises: [] },
        { id: 'day-1', workout_plan_id: 'program-1', name: 'Push', position: 0, created_at: 'now', updated_at: 'now', workout_day_exercises: [
          { id: 'item-1', workout_day_id: 'day-1', exercise_id: 'exercise-1', position: 0, sets: 3, target_reps: 10, target_reps_min: null, target_reps_max: null, target_weight_kg: null, rest_seconds: 60, notes: null, created_at: 'now', updated_at: 'now',
            exercise: { id: 'exercise-1', name: 'Push-up', slug: 'push-up', description: 'Press', difficulty: 'beginner', category_id: 'strength' } },
        ] },
      ],
    };
    mockMaybeSingle.mockResolvedValue({ data: row, error: null });

    const detail = await fetchWorkoutProgramById('program-1');

    expect(mockFrom).toHaveBeenCalledTimes(1);
    expect(mockFrom).toHaveBeenCalledWith('workout_plans');
    expect(mockSelect.mock.calls[0]?.[0]).toContain('workout_day_exercises');
    expect(detail.workout_days.map((day) => day.name)).toEqual(['Push', 'Pull']);
    expect(detail.workout_days[0]?.workout_day_exercises[0]?.exercise?.name).toBe('Push-up');
  });

  it('duplicates through the atomic database RPC', async () => {
    mockRpc.mockResolvedValue({ data: 'copy-1', error: null } as never);
    await expect(duplicateWorkoutProgram('program-1')).resolves.toBe('copy-1');
    expect(mockRpc).toHaveBeenCalledWith('duplicate_workout_plan', { p_source_plan_id: 'program-1' });
  });
});
