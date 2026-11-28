import * as SQLite from 'expo-sqlite';

let databasePromise: Promise<SQLite.SQLiteDatabase> | undefined;
let writeQueue: Promise<void> = Promise.resolve();

function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  databasePromise ??= SQLite.openDatabaseAsync('fitness-workout-drafts.db').then(async (database) => {
    await database.execAsync(`
      CREATE TABLE IF NOT EXISTS workout_form_drafts (
        draft_key TEXT PRIMARY KEY NOT NULL,
        draft_json TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await database.runAsync("DELETE FROM workout_form_drafts WHERE updated_at < datetime('now', '-30 days')");
    return database;
  });
  return databasePromise;
}

export async function loadWorkoutDraft<T>(key: string): Promise<T | null> {
  const database = await getDatabase();
  const row = await database.getFirstAsync<{ draft_json: string }>(
    'SELECT draft_json FROM workout_form_drafts WHERE draft_key = ?', key,
  );
  if (!row) return null;
  try {
    return JSON.parse(row.draft_json) as T;
  } catch {
    await removeWorkoutDraft(key);
    return null;
  }
}

export function saveWorkoutDraft(key: string, value: unknown): Promise<void> {
  const draftJson = JSON.stringify(value);
  const operation = writeQueue.then(async () => {
    const database = await getDatabase();
    await database.runAsync(
      `INSERT INTO workout_form_drafts (draft_key, draft_json, updated_at)
       VALUES (?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(draft_key) DO UPDATE SET draft_json = excluded.draft_json, updated_at = CURRENT_TIMESTAMP`,
      key, draftJson,
    );
  });
  writeQueue = operation.catch(() => undefined);
  return operation;
}

export function removeWorkoutDraft(key: string): Promise<void> {
  const operation = writeQueue.then(async () => {
    const database = await getDatabase();
    await database.runAsync('DELETE FROM workout_form_drafts WHERE draft_key = ?', key);
  });
  writeQueue = operation.catch(() => undefined);
  return operation;
}

function removeWorkoutDraftsWithPrefix(prefix: string): Promise<void> {
  const operation = writeQueue.then(async () => {
    const database = await getDatabase();
    await database.runAsync(
      'DELETE FROM workout_form_drafts WHERE substr(draft_key, 1, ?) = ?',
      prefix.length,
      prefix,
    );
  });
  writeQueue = operation.catch(() => undefined);
  return operation;
}

export function clearWorkoutDraftsForUser(userId: string): Promise<void> {
  return removeWorkoutDraftsWithPrefix(`${userId}:`);
}

export function clearWorkoutDraftsForSession(userId: string, sessionId: string): Promise<void> {
  return removeWorkoutDraftsWithPrefix(`${userId}:workout-session:${sessionId}:`);
}
