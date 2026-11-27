/* eslint-disable import/first */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const mockStoredDrafts = new Map<string, unknown>();
jest.mock('@/features/workouts/workout-draft-storage', () => ({
  loadWorkoutDraft: jest.fn(async (key: string) => mockStoredDrafts.get(key) ?? null),
  saveWorkoutDraft: jest.fn(async (key: string, value: unknown) => { mockStoredDrafts.set(key, value); }),
  removeWorkoutDraft: jest.fn(async (key: string) => { mockStoredDrafts.delete(key); }),
}));

import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useWorkoutDraft } from '@/features/workouts/use-workout-draft';

beforeEach(() => mockStoredDrafts.clear());

test('rehydrates a program draft after the form is unmounted and reopened', async () => {
  const first = await renderHook(() => useWorkoutDraft('user-1:program:new', { name: '', description: '' }));
  await waitFor(() => expect(first.result.current.ready).toBe(true));
  await act(async () => {
    first.result.current.setValue({ name: 'Upper body', description: 'Twice weekly' });
    expect(first.result.current.getValue()).toEqual({ name: 'Upper body', description: 'Twice weekly' });
  });
  await waitFor(() => expect(mockStoredDrafts.get('user-1:program:new')).toEqual({ name: 'Upper body', description: 'Twice weekly' }));
  first.unmount();

  const reopened = await renderHook(() => useWorkoutDraft('user-1:program:new', { name: '', description: '' }));
  await waitFor(() => expect(reopened.result.current.value).toEqual({ name: 'Upper body', description: 'Twice weekly' }));
});
