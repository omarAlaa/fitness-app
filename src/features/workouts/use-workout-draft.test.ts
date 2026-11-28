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
  await first.unmount();

  const reopened = await renderHook(() => useWorkoutDraft('user-1:program:new', { name: '', description: '' }));
  await waitFor(() => expect(reopened.result.current.value).toEqual({ name: 'Upper body', description: 'Twice weekly' }));
  await reopened.unmount();
});

test('flushes active workout drafts before a network save and restores them after restart', async () => {
  const first = await renderHook(() => useWorkoutDraft(
    'user-1:workout-session:session-1:set:1',
    { reps: '10', weight: '', dirty: false },
  ));
  await waitFor(() => expect(first.result.current.ready).toBe(true));

  await act(async () => {
    first.result.current.setValue({ reps: '7', weight: '25', dirty: true });
    await first.result.current.flush();
  });
  expect(mockStoredDrafts.get('user-1:workout-session:session-1:set:1')).toEqual({
    reps: '7',
    weight: '25',
    dirty: true,
  });
  await first.unmount();

  const reopened = await renderHook(() => useWorkoutDraft(
    'user-1:workout-session:session-1:set:1',
    { reps: '10', weight: '', dirty: false },
  ));
  await waitFor(() => expect(reopened.result.current.value).toEqual({
    reps: '7',
    weight: '25',
    dirty: true,
  }));
});

test('allows future edits to persist after a saved draft is cleared', async () => {
  const draft = await renderHook(() => useWorkoutDraft('user-1:active-exercise', 'exercise-1'));
  await waitFor(() => expect(draft.result.current.ready).toBe(true));
  await act(async () => {
    draft.result.current.setValue('exercise-2');
    await draft.result.current.flush();
    await draft.result.current.clear();
  });
  await act(async () => {
    draft.result.current.setValue('exercise-3');
  });
  await waitFor(() => expect(mockStoredDrafts.get('user-1:active-exercise')).toBe('exercise-3'));
});
