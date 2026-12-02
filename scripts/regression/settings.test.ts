import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  SETTINGS_KEY,
  loadSettings,
  saveSettings,
  normalizeSettings,
  subscribeSettings,
} from '../../lib/settings/store';
import { generateSettingsChart } from '../../lib/settings/chart';
import { SCHOOL_DEFAULT_CONFIG } from '../../lib/ziwei/school-config';
import { generateChart } from '../../lib/ziwei/algorithm';
import { formToBirthInfo } from '../../lib/ziwei/share';
import { createPerson } from '../../lib/archive/types';
import { importPersons, list } from '../../lib/archive/db';
import { previewImport, exportArchive } from '../../lib/settings/transfer';
import { apiUrl, testConnection } from '../../lib/ai/test-connection';
import { deleteDB } from 'idb';
const birth = {
  name: '测试',
  year: '1991',
  month: '8',
  day: '24',
  clockHour: '23',
  clockMinute: '35',
  unknownTime: false,
  province: '',
  city: '',
  longitude: 120,
  gender: 'female' as const,
};
async function main() {
  let raw: string | null = null;
  const storage = {
    getItem: (key: string) => {
      assert.equal(key, SETTINGS_KEY);
      return raw;
    },
    setItem: (key: string, value: string) => {
      assert.equal(key, SETTINGS_KEY);
      raw = value;
    },
  };
  assert.deepEqual(loadSettings(storage), DEFAULT_SETTINGS);
  assert.equal(loadSettings(storage).ai.model, 'deepseek-flash');
  for (const model of [
    'deepseek-chat',
    'deepseek-reasoner',
    'deepseek-v4-flash',
    'deepseek-v4-flash-vision-exp',
  ]) {
    for (const baseUrl of ['https://api.deepseek.com', 'https://api.deepseek.com/v1/']) {
      raw = JSON.stringify({
        schemaVersion: 1,
        ai: { apiKey: 'secret', baseUrl, model, historyLimit: 8 },
      });
      const migrated = loadSettings(storage);
      assert.deepEqual(migrated.ai, {
        apiKey: 'secret',
        baseUrl,
        model: 'deepseek-flash',
        historyLimit: 8,
      });
      assert.equal(saveSettings(migrated, storage).ai.model, 'deepseek-flash');
      assert.equal(JSON.parse(raw!).ai.model, 'deepseek-flash');
    }
    for (const baseUrl of [
      'https://proxy.example/v1',
      'https://api.deepseek.com.example/v1',
      'invalid-url',
    ])
      assert.equal(normalizeSettings({ ai: { baseUrl, model } }).ai.model, model);
  }
  for (const model of ['deepseek-flash', 'deepseek-v4-pro', 'custom-model'])
    assert.equal(normalizeSettings({ ai: { model } }).ai.model, model);
  raw = JSON.stringify({
    schemaVersion: 1,
    ai: { apiKey: 'secret' },
    chart: { brightnessSchool: 'XD2' },
    appearance: { theme: 'system' },
  });
  const merged = loadSettings(storage);
  assert.equal(merged.ai.historyLimit, 20);
  assert.equal(merged.ai.apiKey, 'secret');
  assert.equal(merged.chart.leapMonth, 'split');
  assert.deepEqual(saveSettings(merged, storage), loadSettings(storage));
  raw = '{';
  assert.deepEqual(loadSettings(storage), DEFAULT_SETTINGS);
  assert.deepEqual(
    loadSettings({
      getItem: () => {
        throw Error('denied');
      },
    }),
    DEFAULT_SETTINGS,
  );
  assert.throws(
    () =>
      saveSettings(merged, {
        setItem: () => {
          throw Error('quota');
        },
      }),
    /quota/,
  );
  assert.equal(
    normalizeSettings({ chart: { brightnessSchool: 'invalid' }, ai: { historyLimit: -1 } }).chart
      .brightnessSchool,
    'default',
  );
  assert.equal(normalizeSettings({ appearance: { theme: 'invalid' } }).appearance.theme, 'light');
  assert.deepEqual(normalizeSettings({ schemaVersion: 2 }), DEFAULT_SETTINGS);
  const target = new EventTarget();
  Object.assign(globalThis, { window: target });
  let updates = 0;
  const unsubscribe = subscribeSettings(() => updates++);
  saveSettings(merged, storage);
  assert.equal(updates, 1);
  unsubscribe();
  saveSettings(merged, storage);
  assert.equal(updates, 1);
  Reflect.deleteProperty(globalThis, 'window');
  const p = createPerson(birth);
  const encoded = exportArchive([
    Object.assign({}, p, {
      apiKey: 'secret',
      settings: merged,
      birth: { ...birth, apiKey: 'secret' },
    }),
  ]);
  assert.ok(!encoded.includes('secret'));
  assert.ok(!encoded.includes('settings'));
  assert.ok(!encoded.includes('apiKey'));
  assert.deepEqual(Object.keys(JSON.parse(encoded)), [
    'app',
    'schemaVersion',
    'exportedAt',
    'persons',
  ]);
  const preview = previewImport(encoded, []);
  assert.equal(preview.added, 1);
  assert.equal(preview.overwrite, 0);
  assert.equal(previewImport(encoded, [p]).overwrite, 1);
  const envelope = JSON.parse(encoded);
  envelope.persons.push(
    { ...p, id: 'bad', birth: { ...birth, day: '32' } },
    {
      ...p,
      id: 'event',
      events: [{ id: 'e', year: 2023, month: 2, day: 30, category: '其他', text: 'bad' }],
    },
    null,
  );
  assert.equal(previewImport(JSON.stringify(envelope), []).invalid, 3);
  envelope.persons.push({ ...p, note: 'last valid' });
  const dup = previewImport(JSON.stringify(envelope), []);
  assert.equal(dup.duplicates, 1);
  assert.equal(dup.persons[0].note, 'last valid');
  assert.throws(() => previewImport('{}', []));
  assert.throws(() => previewImport('bad', []));
  await deleteDB('ziwei-archive');
  assert.equal((await list()).length, 0); // Preview does not write.
  await importPersons(preview.persons);
  assert.equal((await list()).length, 1);
  await assert.rejects(() =>
    importPersons([
      { ...p, id: 'rollback-probe' },
      { ...p, id: undefined as unknown as string },
    ]),
  );
  assert.equal((await list()).length, 1);
  await importPersons(dup.persons);
  assert.equal((await list())[0].note, 'last valid');
  assert.equal((await list()).length, 1);
  const config = { ...SCHOOL_DEFAULT_CONFIG };
  const baseline = generateSettingsChart(birth, config);
  const expected = generateChart(formToBirthInfo(birth));
  assert.deepEqual(baseline.palaces, expected.palaces);
  assert.deepEqual(baseline.lunarInfo, expected.lunarInfo);
  const alternate = generateSettingsChart(birth, { ...config, brightnessSchool: 'XD2' });
  const differences = baseline.palaces.flatMap((p) =>
    p.stars
      .filter(
        (s) =>
          alternate.palaces.find((a) => a.branch === p.branch)?.stars.find((a) => a.name === s.name)
            ?.brightnessRaw !== s.brightnessRaw,
      )
      .map((s) => s.name),
  );
  assert.ok(differences.length > 0);
  console.log('亮度切换影响星曜：' + differences.join('、'));
  assert.deepEqual(generateSettingsChart(birth, config), baseline); // No global brightness leak.
  const today = generateSettingsChart(birth, { ...config, lateZishi: 'current-day' });
  assert.equal(today.birthInfo.day, 24);
  assert.equal(baseline.birthInfo.day, 25);
  for (const lateZishi of ['all-current', 'day-cur-time-next'] as const)
    assert.deepEqual(generateSettingsChart(birth, { ...config, lateZishi }), today);
  const leap = { ...birth, year: '2023', month: '4', day: '10', clockHour: '12' };
  assert.notDeepEqual(
    generateSettingsChart(leap, { ...config, leapMonth: 'prev-month' }).palaces,
    generateSettingsChart(leap, { ...config, leapMonth: 'next-month' }).palaces,
  );
  assert.deepEqual(
    generateSettingsChart(birth, { ...config, tianmaSchool: 'month-branch' }),
    baseline,
  );
  assert.equal(
    apiUrl('https://api.deepseek.com/v1/', '/models'),
    'https://api.deepseek.com/v1/models',
  );
  assert.throws(() => apiUrl('file:///tmp', 'models'));
  assert.throws(() => apiUrl('https://user:pass@example.com', 'models'));
  let calls = 0;
  const mock: typeof fetch = async (url, options) => {
    calls++;
    assert.equal(url, 'https://api.deepseek.com/models');
    assert.equal(options?.method, 'GET');
    assert.equal((options?.headers as Record<string, string>).Authorization, 'Bearer secret');
    assert.equal(options?.redirect, 'error');
    return new Response('{}');
  };
  assert.equal(calls, 0);
  assert.equal(await testConnection(DEFAULT_SETTINGS.ai.baseUrl, 'secret', mock), '连接成功');
  assert.equal(calls, 1);
  await assert.rejects(() => testConnection(DEFAULT_SETTINGS.ai.baseUrl, '', mock), /Key/);
  assert.equal(calls, 1);
  await assert.rejects(
    () =>
      testConnection(
        DEFAULT_SETTINGS.ai.baseUrl,
        'secret',
        async () => new Response('', { status: 401 }),
      ),
    /401/,
  );
  await assert.rejects(
    () =>
      testConnection(DEFAULT_SETTINGS.ai.baseUrl, 'secret', async () => {
        throw new TypeError('Failed to fetch');
      }),
    /CORS/,
  );
  await deleteDB('ziwei-archive');
  console.log(
    'settings: storage/defaults/broadcast, import validation/preview/atomic overwrite, export allowlist, chart brightness/leap/late-Zi, explicit connection errors passed',
  );
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
