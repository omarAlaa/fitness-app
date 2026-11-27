/* eslint-disable import/first */
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

import * as SQLite from 'expo-sqlite';
import { loadWorkoutDraft, removeWorkoutDraft, saveWorkoutDraft } from '@/features/workouts/workout-draft-storage';

const mockExec = jest.fn();
const mockGetFirst = jest.fn();
const mockRun = jest.fn();

beforeAll(() => {
  jest.mocked(SQLite.openDatabaseAsync).mockResolvedValue({
    execAsync: mockExec,
    getFirstAsync: mockGetFirst,
    runAsync: mockRun,
  } as never);
});

beforeEach(() => jest.clearAllMocks());

describe('workout form draft storage', () => {
  it('restores JSON drafts from the persistent database', async () => {
    mockGetFirst.mockResolvedValue({ draft_json: JSON.stringify({ name: 'Strength' }) });
    await expect(loadWorkoutDraft<{ name: string }>('user:program:new')).resolves.toEqual({ name: 'Strength' });
    expect(mockGetFirst).toHaveBeenCalledWith(expect.stringContaining('SELECT draft_json'), 'user:program:new');
  });

  it('upserts edits and removes them when the form is completed or discarded', async () => {
    await saveWorkoutDraft('user:program:new', { name: 'Strength' });
    await removeWorkoutDraft('user:program:new');
    expect(mockRun).toHaveBeenNthCalledWith(1, expect.stringContaining('ON CONFLICT'), 'user:program:new', '{"name":"Strength"}');
    expect(mockRun).toHaveBeenNthCalledWith(2, 'DELETE FROM workout_form_drafts WHERE draft_key = ?', 'user:program:new');
  });
});
