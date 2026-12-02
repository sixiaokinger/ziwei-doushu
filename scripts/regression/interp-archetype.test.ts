import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { generateChart } from '../../lib/ziwei/algorithm';
import { generateArchetype } from '../../lib/interp/archetype';
import { DEFAULT_SETTINGS } from '../../lib/settings/store';

const valid = { gist: '一诺千金，一丝不苟', chartNote: '你做事稳重，适合慢慢积累。', advantage: '你做事认真而且愿意负责，遇到复杂的事情也能耐心梳理清楚。', relation: '你与人相处看重信任，愿意照顾对方的感受，也希望得到坦诚回应。', growth: '你可以试着先说出自己的需要，再与对方一起商量能做到的小目标。' };
const chart = generateChart({ year: 1991, month: 12, day: 1, hour: 0, gender: 'male' });
const original = globalThis.fetch;
async function main() {
  let calls = 0;
  let output: unknown = valid;
  let sequence: unknown[] = [];
  let lastBody: Record<string, unknown> = {};
  globalThis.fetch = async (_url, init) => { calls++; lastBody = JSON.parse(String(init?.body)); const next = sequence.length ? sequence.shift() : output; return new Response(JSON.stringify({ choices: [{ message: { content: typeof next === 'string' ? next : JSON.stringify(next) } }] })); };
  const settings = { ...DEFAULT_SETTINGS.ai, apiKey: 'test-key' };
  const args = { chart, overviewText: '本盘命格总览资料', settings };
  await assert.rejects(generateArchetype({ ...args, settings: DEFAULT_SETTINGS.ai }));
  assert.equal(calls, 0);
  await assert.rejects(generateArchetype({ ...args, chart: { ...chart, birthInfo: { ...chart.birthInfo, year: 1949 } } }));
  assert.equal(calls, 0);
  const testChart = (day: number) => ({ ...chart, birthInfo: { ...chart.birthInfo, day } });
  for (const [i, invalid] of [{ ...valid, growth: undefined }, { ...valid, chartNote: '你' + '很'.repeat(40) }, { ...valid, advantage: '你紫微' }, { ...valid, gist: '无效标题' }, { ...valid, chartNote: '你注定成功' }, 'not-json'].entries()) {
    output = invalid;
    const before: number = calls;
    await assert.rejects(generateArchetype({ ...args, chart: testChart(i + 2) }));
    assert.equal(calls - before, 2, 'invalid output gets exactly one retry');
  }
  output = valid;
  const before = calls;
  assert.deepEqual(await generateArchetype(args), valid);
  assert.equal(calls - before, 1);
  assert.deepEqual(lastBody.response_format, { type: 'json_object' });
  assert.deepEqual(lastBody.thinking, { type: 'disabled' });
  assert.deepEqual(await generateArchetype(args), valid);
  assert.equal(calls - before, 1, 'persistent cache prevents repeat requests');
  await generateArchetype({ ...args, chart: testChart(15), settings: { ...settings, model: 'other-model' } });
  assert.equal(lastBody.response_format, undefined);
  assert.equal(lastBody.thinking, undefined);
  sequence = [{ ...valid, growth: '太短' }, valid];
  const retryBefore = calls;
  assert.deepEqual(await generateArchetype({ ...args, chart: testChart(16) }), valid);
  assert.equal(calls - retryBefore, 2, 'a corrected retry succeeds');
  const controller = new AbortController(); controller.abort();
  const count = calls;
  await assert.rejects(generateArchetype({ ...args, signal: controller.signal }), /abort/i);
  assert.equal(calls, count);
  console.log('Archetype: JSON, validation retry/failure, cache, no key, unsupported date, model options and abort passed');
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => { globalThis.fetch = original; });
