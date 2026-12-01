import { parseLegacy } from '../archive/db';
import { EVENT_CATEGORIES, TIME_SOURCES, type Person, type LifeEvent } from '../archive/types';
function person(value: unknown): Person {
  if (!value || typeof value !== 'object') throw new Error('无效档案');
  const p = value as Person;
  if (
    p.schemaVersion !== 1 ||
    !['id', 'name', 'note', 'createdAt', 'updatedAt'].every(
      (k) => typeof (p as unknown as Record<string, unknown>)[k] === 'string',
    ) ||
    !p.id.trim() ||
    !p.name.trim() ||
    !Number.isFinite(Date.parse(p.createdAt)) ||
    !Number.isFinite(Date.parse(p.updatedAt)) ||
    !TIME_SOURCES.includes(p.timeSource) ||
    !Array.isArray(p.tags) ||
    !p.tags.every((t) => typeof t === 'string') ||
    !Array.isArray(p.events)
  )
    throw new Error('无效档案');
  const b = parseLegacy(JSON.stringify(p.birth));
  if (b.gender !== p.gender || !Number.isFinite(b.longitude) || Math.abs(b.longitude) > 180)
    throw new Error('无效出生信息');
  const ids = new Set<string>();
  const events = p.events.map((e): LifeEvent => {
    if (
      !e ||
      typeof e.id !== 'string' ||
      !e.id.trim() ||
      ids.has(e.id) ||
      typeof e.text !== 'string' ||
      !EVENT_CATEGORIES.includes(e.category) ||
      !Number.isInteger(e.year) ||
      e.year < 1 ||
      e.year > 9999 ||
      (e.month !== undefined && (!Number.isInteger(e.month) || e.month < 1 || e.month > 12)) ||
      (e.day !== undefined &&
        (e.month === undefined ||
          !Number.isInteger(e.day) ||
          e.day < 1 ||
          new Date(Date.UTC(e.year, e.month - 1, e.day)).getUTCMonth() !== e.month - 1))
    )
      throw new Error('无效事件');
    ids.add(e.id);
    return {
      id: e.id,
      year: e.year,
      ...(e.month !== undefined ? { month: e.month } : {}),
      ...(e.day !== undefined ? { day: e.day } : {}),
      category: e.category,
      text: e.text,
    };
  });
  return {
    id: p.id,
    name: p.name,
    gender: p.gender,
    birth: {
      name: b.name,
      year: b.year,
      month: b.month,
      day: b.day,
      clockHour: b.clockHour,
      clockMinute: b.clockMinute,
      unknownTime: b.unknownTime,
      province: b.province,
      city: b.city,
      longitude: b.longitude,
      gender: b.gender,
    },
    timeSource: p.timeSource,
    tags: [...p.tags],
    note: p.note,
    events,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    schemaVersion: 1,
  };
}
export function exportArchive(persons: Person[]): string {
  return JSON.stringify(
    {
      app: 'ziwei-selfuse',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      persons: persons.map(person),
    },
    null,
    2,
  );
}
export function previewImport(raw: string, existing: Pick<Person, 'id'>[]) {
  const data = JSON.parse(raw);
  if (
    !data ||
    data.app !== 'ziwei-selfuse' ||
    data.schemaVersion !== 1 ||
    typeof data.exportedAt !== 'string' ||
    !Number.isFinite(Date.parse(data.exportedAt)) ||
    !Array.isArray(data.persons)
  )
    throw new Error('文件不是受支持的紫微档案备份（版本 1）。');
  const valid = new Map<string, Person>();
  let invalid = 0;
  for (const row of data.persons) {
    try {
      const p = person(row);
      valid.set(p.id, p);
    } catch {
      invalid++;
    }
  }
  const persons = [...valid.values()];
  const ids = new Set(existing.map((p) => p.id));
  const overwrite = persons.filter((p) => ids.has(p.id)).length;
  return {
    persons,
    added: persons.length - overwrite,
    overwrite,
    invalid,
    duplicates: data.persons.length - invalid - persons.length,
  };
}
