import { openDB, type DBSchema } from 'idb';
import type { BirthFormState } from '@/components/BirthForm';
import { formToBirthInfo } from '@/lib/ziwei/share';
import { createPerson, sortEvents, type Person } from './types';
import type { Conversation } from '../ai/types';

interface ArchiveDB extends DBSchema {
  persons: { key: string; value: Person };
  meta: { key: string; value: string };
  conversations: { key: string; value: Conversation; indexes: { 'by-person': string } };
}
export const LEGACY_KEY = 'ziwei-last-birth';
export const LAST_PERSON_KEY = 'lastPersonId';
function database() {
  return openDB<ArchiveDB>('ziwei-archive', 2, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        db.createObjectStore('persons', { keyPath: 'id' });
        db.createObjectStore('meta');
      }
      if (oldVersion < 2)
        db.createObjectStore('conversations', { keyPath: 'id' }).createIndex(
          'by-person',
          'personId',
        );
    },
  });
}
export async function usingDB<T>(action: (db: Awaited<ReturnType<typeof database>>) => Promise<T>) {
  const db = await database();
  try {
    return await action(db);
  } finally {
    db.close();
  }
}
export const list = () =>
  usingDB(async (db) =>
    (await db.getAll('persons')).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  );
export const get = (id: string) => usingDB((db) => db.get('persons', id));
export async function put(person: Person) {
  const next = {
    ...person,
    events: sortEvents(person.events),
    updatedAt: new Date().toISOString(),
  };
  await usingDB(async (db) => {
    await db.put('persons', next);
  });
  return next;
}
export const remove = (id: string) =>
  usingDB(async (db) => {
    const tx = db.transaction(['persons', 'conversations'], 'readwrite');
    for (const key of await tx.objectStore('conversations').index('by-person').getAllKeys(id))
      await tx.objectStore('conversations').delete(key);
    await tx.objectStore('persons').delete(id);
    await tx.done;
  });

export function parseLegacy(raw: string): BirthFormState {
  const value = JSON.parse(raw);
  if (
    !value ||
    !['name', 'year', 'month', 'day', 'clockHour', 'clockMinute', 'province', 'city'].every(
      (key) => typeof value[key] === 'string',
    ) ||
    typeof value.unknownTime !== 'boolean' ||
    !Number.isFinite(value.longitude) ||
    !['male', 'female'].includes(value.gender)
  )
    throw new Error('旧输入格式无效，已保留原数据。');
  const info = formToBirthInfo(value);
  const date = new Date(Number(value.year), Number(value.month) - 1, Number(value.day));
  if (
    date.getFullYear() !== Number(value.year) ||
    date.getMonth() + 1 !== Number(value.month) ||
    date.getDate() !== Number(value.day) ||
    info.year < 1900 ||
    (!value.unknownTime &&
      (!/^\d+$/.test(value.clockHour) ||
        !/^\d+$/.test(value.clockMinute) ||
        Number(value.clockHour) > 23 ||
        Number(value.clockMinute) > 59))
  ) {
    throw new Error('旧输入日期或时间无效，已保留原数据。');
  }
  return value;
}
// The marker and imported person commit atomically, including across tabs and Strict Mode.
export async function migrateLegacy(storage: Pick<Storage, 'getItem' | 'removeItem'>) {
  const raw = storage.getItem(LEGACY_KEY);
  if (!raw) return;
  await usingDB(async (db) => {
    if (await db.get('meta', 'legacy-imported')) return;
    const person = createPerson(parseLegacy(raw));
    const tx = db.transaction(['persons', 'meta'], 'readwrite');
    if (!(await tx.objectStore('meta').get('legacy-imported'))) {
      await tx.objectStore('persons').put(person);
      await tx.objectStore('meta').put(person.id, 'legacy-imported');
    }
    await tx.done;
  });
  storage.removeItem(LEGACY_KEY);
}

// Import commits all selected records together; the preview never writes.
export async function importPersons(persons: Person[]) {
  await usingDB(async (db) => {
    const tx = db.transaction('persons', 'readwrite');
    const completed = tx.done;
    void completed.catch(() => {});
    try {
      for (const p of persons) await tx.store.put({ ...p, events: sortEvents(p.events) });
      await completed;
    } catch (error) {
      try {
        tx.abort();
      } catch {
        /* A request failure may already have aborted it. */
      }
      await completed.catch(() => {});
      throw error;
    }
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('ziwei-archive-changed'));
    const channel =
      typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('ziwei-archive') : null;
    channel?.postMessage('changed');
    channel?.close();
  }
}
