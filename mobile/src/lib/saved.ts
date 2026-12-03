import AsyncStorage from '@react-native-async-storage/async-storage';

export const STORAGE_KEY = 'learn-catalog:local:v3';
export const MAX_NOTE = 120;

export type SavedData = {
  version: 1;
  favorites: Record<number, true>;
  notes: Record<number, string>;
};

export function emptySaved(): SavedData {
  return { version: 1, favorites: {}, notes: {} };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// JSON зберігає ключі рядками: приймаємо лише канонічні додатні цілі
// ("1", "12"), відхиляємо "1.5", "abc", "01", "-3", "1e2".
function parseId(key: string): number {
  if (!/^[1-9][0-9]*$/.test(key)) {
    throw new Error('Некоректний id у збережених даних: «' + key + '».');
  }
  const id = Number(key);
  if (!Number.isSafeInteger(id)) {
    throw new Error('Занадто великий id: «' + key + '».');
  }
  return id;
}

export function parseSaved(value: unknown): SavedData {
  if (!isPlainObject(value)) {
    throw new Error('Збережений запис має бути об’єктом.');
  }
  if (value.version !== 1) {
    throw new Error('Непідтримувана версія запису.');
  }
  if (!isPlainObject(value.favorites)) {
    throw new Error('Поле favorites має бути об’єктом.');
  }
  if (!isPlainObject(value.notes)) {
    throw new Error('Поле notes має бути об’єктом.');
  }

  const favorites: Record<number, true> = {};
  for (const [key, flag] of Object.entries(value.favorites)) {
    const id = parseId(key);
    if (flag !== true) {
      throw new Error('У favorites дозволено лише true (id ' + id + ').');
    }
    favorites[id] = true;
  }

  const notes: Record<number, string> = {};
  for (const [key, text] of Object.entries(value.notes)) {
    const id = parseId(key);
    if (typeof text !== 'string') {
      throw new Error('Примітка має бути рядком (id ' + id + ').');
    }
    const cleaned = text.trim();
    if (cleaned.length < 1 || cleaned.length > MAX_NOTE) {
      throw new Error(
        'Довжина примітки має бути 1–' + MAX_NOTE + ' символів (id ' + id + ').'
      );
    }
    notes[id] = cleaned;
  }

  return { version: 1, favorites, notes };
}

// null -> перший запуск (порожні словники). Помилки не гасимо:
// App покаже їх і дозволить повторити читання.
export async function readSaved(): Promise<SavedData> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    return emptySaved();
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Збережений запис — не коректний JSON.');
  }
  return parseSaved(parsed);
}

export async function writeSaved(next: SavedData): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

// Скидання лише власного ключа, тільки після явної дії користувача.
export async function resetSaved(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY);
}

// Чисті функції: повертають НОВИЙ об’єкт, попередній не мутують.
export function withFavorite(
  data: SavedData,
  id: number,
  on: boolean
): SavedData {
  const favorites = { ...data.favorites };
  if (on) {
    favorites[id] = true;
  } else {
    delete favorites[id];
  }
  return { ...data, favorites };
}

export function withNote(data: SavedData, id: number, text: string): SavedData {
  const notes = { ...data.notes };
  const cleaned = text.trim();
  if (cleaned === '') {
    delete notes[id];
  } else {
    notes[id] = cleaned;
  }
  return { ...data, notes };
}
