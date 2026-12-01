import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { deleteDB } from 'idb';
import { get, list, put, remove, migrateLegacy, LEGACY_KEY } from '../../lib/archive/db';
import { createPerson, sortEvents, type LifeEvent } from '../../lib/archive/types';
import { formToBirthInfo } from '../../lib/ziwei/share';
import { generateChart } from '../../lib/ziwei/algorithm';
import type { BirthFormState } from '../../components/BirthForm';

const birth: BirthFormState = {
  name: '',
  year: '1991',
  month: '8',
  day: '24',
  clockHour: '23',
  clockMinute: '35',
  unknownTime: false,
  province: '浙江',
  city: '杭州',
  longitude: 120.15,
  gender: 'female',
};
async function main() {
  await deleteDB('ziwei-archive');
  const person = createPerson(birth);
  assert.equal(person.name, '未命名');
  assert.equal(person.schemaVersion, 1);
  assert.equal((await list()).length, 0);
  await put(person);
  const restored = await get(person.id);
  assert.deepEqual(restored?.birth, birth);
  assert.deepEqual(restored?.birth, person.birth);
  assert.deepEqual(
    generateChart(formToBirthInfo(restored!.birth)),
    generateChart(formToBirthInfo(person.birth)),
  );
  for (const variant of [
    { ...birth, unknownTime: true },
    { ...birth, clockHour: '0', province: '', city: '', longitude: 120 },
    { ...birth, year: '1990', month: '7', day: '1', clockHour: '1' },
  ]) {
    const row = createPerson(variant);
    await put(row);
    assert.deepEqual(
      generateChart(formToBirthInfo((await get(row.id))!.birth)),
      generateChart(formToBirthInfo(row.birth)),
    );
    await remove(row.id);
  }
  const events: LifeEvent[] = [
    { id: 'a', year: 2024, month: 6, day: 9, category: '居住', text: '搬家' },
    { id: 'b', year: 2014, category: '学业', text: '毕业' },
    { id: 'c', year: 2024, month: 6, category: '事业', text: '工作' },
  ];
  assert.deepEqual(
    sortEvents(events).map((e) => e.id),
    ['b', 'c', 'a'],
  );
  assert.equal(events[0].id, 'a');
  await put({ ...person, note: '已编辑', tags: ['家人'], events });
  assert.equal((await get(person.id))?.note, '已编辑');
  assert.deepEqual(
    (await get(person.id))?.events.map((e) => e.id),
    ['b', 'c', 'a'],
  );
  await put({ ...person, events: [{ ...events[0], text: '新内容' }] });
  assert.equal((await get(person.id))?.events[0].text, '新内容');
  await remove(person.id);
  assert.equal(await get(person.id), undefined);
  await remove('absent');
  const data = new Map([[LEGACY_KEY, JSON.stringify(birth)]]);
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
  data.set(LEGACY_KEY, '{bad');
  await assert.rejects(migrateLegacy(storage));
  assert.equal(data.get(LEGACY_KEY), '{bad');
  assert.equal((await list()).length, 0);
  data.set(LEGACY_KEY, JSON.stringify({ ...birth, day: '32' }));
  await assert.rejects(migrateLegacy(storage));
  assert.ok(data.has(LEGACY_KEY));
  data.set(LEGACY_KEY, JSON.stringify(birth));
  await assert.rejects(
    migrateLegacy({
      ...storage,
      removeItem: () => {
        throw new Error('cleanup denied');
      },
    }),
    /cleanup denied/,
  );
  assert.ok(data.has(LEGACY_KEY));
  assert.equal((await list()).length, 1);
  await Promise.all([migrateLegacy(storage), migrateLegacy(storage)]);
  assert.equal((await list()).length, 1);
  assert.equal(data.has(LEGACY_KEY), false);
  await migrateLegacy(storage);
  assert.equal((await list()).length, 1);
  // Simulate a committed import whose localStorage cleanup was denied.
  data.set(LEGACY_KEY, JSON.stringify(birth));
  await migrateLegacy(storage);
  assert.equal((await list()).length, 1);
  assert.equal(data.has(LEGACY_KEY), false);
  const imported = (await list())[0];
  await remove(imported.id);
  data.set(LEGACY_KEY, JSON.stringify(birth));
  await migrateLegacy(storage);
  assert.equal((await list()).length, 0);
  await deleteDB('ziwei-archive');
  data.set(LEGACY_KEY, JSON.stringify(birth));
  await Promise.all([migrateLegacy(storage), migrateLegacy(storage), migrateLegacy(storage)]);
  assert.equal((await list()).length, 1);
  await deleteDB('ziwei-archive');
  console.log(
    'Archive: CRUD, event order/update/delete, form/chart round trips, invalid migration retention, concurrent and once-only migration passed.',
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
