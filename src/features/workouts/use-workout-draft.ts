import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';

import { loadWorkoutDraft, removeWorkoutDraft, saveWorkoutDraft } from '@/features/workouts/workout-draft-storage';

function mergeRestoredValue<T>(initialValue: T, storedValue: T): T {
  if (
    typeof initialValue === 'object'
    && initialValue !== null
    && !Array.isArray(initialValue)
    && typeof storedValue === 'object'
    && storedValue !== null
    && !Array.isArray(storedValue)
  ) {
    return Object.assign({}, initialValue, storedValue) as T;
  }
  return storedValue;
}

export function useWorkoutDraft<T>(key: string, initialValue: T, enabled = true) {
  const [value, setValue] = useState<T>(initialValue);
  const valueRef = useRef(value);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const ready = enabled && loadedKey === key;
  const [storageError, setStorageError] = useState('');
  const generation = useRef(0);
  const cleared = useRef(false);
  const initialJson = JSON.stringify(initialValue);

  useEffect(() => {
    const currentGeneration = ++generation.current;
    if (!enabled) {
      return () => { generation.current += 1; };
    }
    cleared.current = false;
    void loadWorkoutDraft<T>(key).then((draft) => {
      if (generation.current !== currentGeneration) return;
      const restoredValue = draft === null
        ? JSON.parse(initialJson) as T
        : mergeRestoredValue(JSON.parse(initialJson) as T, draft);
      valueRef.current = restoredValue;
      setValue(restoredValue);
      setLoadedKey(key);
    }).catch(() => {
      if (generation.current !== currentGeneration) return;
      setStorageError('This draft could not be restored. Changes in this session can still be saved.');
      const fallbackValue = JSON.parse(initialJson) as T;
      valueRef.current = fallbackValue;
      setValue(fallbackValue);
      setLoadedKey(key);
    });
    return () => { generation.current += 1; };
  }, [enabled, initialJson, key]);

  useEffect(() => {
    if (!ready || cleared.current) return;
    void saveWorkoutDraft(key, value).then(() => {
      setStorageError('');
    }).catch(() => {
      setStorageError('Draft autosave failed. Keep the app open and try again.');
    });
  }, [key, ready, value]);

  const clear = useCallback(async () => {
    cleared.current = true;
    try {
      await removeWorkoutDraft(key);
      setStorageError('');
    } catch (error) {
      setStorageError('The saved draft could not be cleared from this device.');
      throw error;
    }
  }, [key]);

  const flush = useCallback(async () => {
    if (!ready) {
      throw new Error('The saved draft is still loading. Try saving again in a moment.');
    }
    try {
      await saveWorkoutDraft(key, valueRef.current);
      setStorageError('');
    } catch (error) {
      setStorageError('The draft could not be saved on this device.');
      throw error;
    }
  }, [key, ready]);

  const setDraft: Dispatch<SetStateAction<T>> = useCallback((nextValue) => {
    const resolvedValue = typeof nextValue === 'function'
      ? (nextValue as (currentValue: T) => T)(valueRef.current)
      : nextValue;
    cleared.current = false;
    valueRef.current = resolvedValue;
    setValue(resolvedValue);
  }, []);
  const getValue = useCallback(() => valueRef.current, []);
  return { value, setValue: setDraft, getValue, ready, storageError, clear, flush };
}
