import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { generateChart } from '../../lib/ziwei/algorithm';
import { interpKeyFor, loadInterpretation, INTERP_TOPICS } from '../../lib/interp/dataset';
import { parseInterpSections } from '../../lib/interp/sections';
import type { BirthInfo } from '../../lib/ziwei/types';

const birth: BirthInfo = { year: 1950, month: 1, day: 1, hour: 0, gender: 'male' };
const key = (overrides: Partial<BirthInfo>) => interpKeyFor({ birthInfo: { ...birth, ...overrides } });
assert.deepEqual(key({}), { year: 1950, index: 0, key: '1950-01-01-0-male' });
assert.equal(key({ gender: 'female' })?.index, 1);
assert.equal(key({ year: 2000, month: 12, day: 31, hour: 11, gender: 'female' })?.index, 366 * 24 - 1);
assert.equal(key({ year: 2026, month: 12, day: 31, hour: 11, gender: 'female' })?.index, 365 * 24 - 1);
for (const bad of [{ year: 1949 }, { year: 2027 }, { month: 2, day: 30 }, { hour: 12 }, { hour: -1 }, { month: 0 }, { day: 0 }]) assert.equal(key(bad), null);
assert.equal(key({ origInput: { year: 1949, month: 12, day: 31, clockHour: 23, clockMinute: 30 } })?.key, '1950-01-01-0-male');
const originalFetch = globalThis.fetch;
const sample = new URL('../../public/interp-v4/1991.json.zst', import.meta.url);
async function main() {
  try {
    let calls = 0;
    globalThis.fetch = async () => { calls++; return new Response(null, { status: 404 }); };
    const chart = generateChart({ year: 1991, month: 12, day: 1, hour: 0, gender: 'male' });
    assert.equal(await loadInterpretation({ birthInfo: { ...birth, year: 1949 } }), null);
    assert.equal(calls, 0);
    await assert.rejects(loadInterpretation(chart), /HTTP 404/);
    globalThis.fetch = async () => { calls++; return new Response(new Uint8Array([1, 2, 3])); };
    await assert.rejects(loadInterpretation(chart));
    if (existsSync(sample)) {
      globalThis.fetch = async (input) => {
        calls++;
        assert.equal(input, '/interp-v4/1991.json.zst');
        return new Response(readFileSync(sample));
      };
      const before = calls;
      const [data, same] = await Promise.all([loadInterpretation(chart), loadInterpretation(chart)]);
      assert.ok(data);
      assert.deepEqual(same, data);
      assert.equal(calls - before, 1, 'concurrent loads share one request');
      assert.deepEqual(Object.keys(data), INTERP_TOPICS);
      assert.ok(INTERP_TOPICS.every(t => data[t].length > 0));
      assert.ok(data.overview.startsWith('**【命格总览】**'));
      assert.match(data.overview, /天相/);
      assert.ok(chart.palaces.find(p => p.isMingGong)?.stars.some(s => s.name === '天相'));
      for (const topic of ['overview', 'personality', 'career'] as const) {
        const sections = parseInterpSections(data[topic]);
        assert.ok(sections.length >= 3);
        assert.ok(sections.some(s => s.title === '一句话定调' && s.primary));
        assert.ok(sections.some(s => s.title === '核心论断' && s.primary));
        const positions: number[] = sections.map((s): number => data[topic].indexOf(s.title));
        assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
      }
      await loadInterpretation(chart);
      assert.equal(calls - before, 1, 'completed year is cached');
      if ([1950, 1951].every(year => existsSync(new URL(`../../public/interp-v4/${year}.json.zst`, import.meta.url)))) {
        const requests: number[] = [];
        globalThis.fetch = async input => {
          const year = Number(String(input).match(/(\d{4})\.json\.zst$/)?.[1]);
          requests.push(year);
          return new Response(readFileSync(new URL(`../../public/interp-v4/${year}.json.zst`, import.meta.url)));
        };
        for (const year of [1950, 1951, 1950, 1991, 1951]) await loadInterpretation({ birthInfo: { ...birth, year } });
        assert.deepEqual(requests, [1950, 1951, 1991, 1951], 'only the two most recently used years stay cached');
      }
      console.log('1991-12-01 子时男：13 dimensions, 天相, real section order and cache passed');
    } else console.log('SKIP real dataset checks: public/interp-v4/1991.json.zst missing; run build:interp first');
    const unknown = parseInterpSections('前言\n\n**【一句话定调】**\n正文\n未识别内容\n\n## 次级标题\n尾文');
    assert.deepEqual(unknown.map(s => s.title), ['其他', '一句话定调', '次级标题']);
    assert.match(unknown[1].body, /未识别内容/);
    assert.equal(unknown[1].primary, true);
    assert.equal(unknown[2].primary, false);
    assert.deepEqual(parseInterpSections(''), []);
    console.log('Interpretation keys, invalid dates, missing/corrupt shards and section fallback passed');
  } finally { globalThis.fetch = originalFetch; }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
