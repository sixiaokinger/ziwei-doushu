import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { streamChat } from '../../lib/ai/client';
import { buildHemingMessages } from '../../lib/ai/heming-prompt';
import { generateChart } from '../../lib/ziwei/algorithm';
import { DEFAULT_SETTINGS } from '../../lib/settings/store';
import { formToBirthInfo } from '../../lib/ziwei/share';
import type { BirthInfo } from '../../lib/ziwei/types';

// Exercise the actual request callback across two renders, without a private backend.
const source = readFileSync(new URL('../../app/heming/page.tsx', import.meta.url), 'utf8');
const start = source.indexOf('  // 表单是否填齐');
const end = source.indexOf('  // Presentation', start);
assert.ok(start >= 0 && end > start);
const body = `export function makeRun(ctx) {
  const {chartA,chartB,formA,formB,generateChart,formToBirthInfo,setFormError,
    setAnalyzing,setAnalysis,setAnalysisError,setChartA,setChartB,settings,
    streamChat,buildHemingMessages,abort,previous,analysisRef} = ctx;
  const useCallback = (fn) => fn;
  ${source.slice(start, end)}
  return runAnalysis;
}`;
const moduleExports: Record<string, (ctx: object) => () => Promise<void>> = {};
new Function(
  'exports',
  'setTimeout',
  ts.transpileModule(body, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText,
)(moduleExports, () => {});
const noop = () => {};
const form = {
  year: '1990',
  month: '1',
  day: '1',
  clockHour: '8',
  clockMinute: '0',
  gender: 'male' as const,
  unknownTime: false,
  name: 'A',
  province: '',
  city: '',
  longitude: 120,
};
let chartA: unknown = null;
let chartB: unknown = null;
let currentForm = { ...form };
const requests: { messages: { role: string; content: string }[] }[] = [];
const context = () => ({
  chartA,
  chartB,
  formA: currentForm,
  formB: { ...form, name: 'B' },
  formToBirthInfo,
  generateChart: async (birthInfo: BirthInfo) => generateChart(birthInfo),
  setChartA: (value: unknown) => {
    chartA = value;
  },
  setChartB: (value: unknown) => {
    chartB = value;
  },
  setFormError: noop,
  setAnalyzing: noop,
  setAnalysis: noop,
  setAnalysisError: noop,
  settings: { ai: { ...DEFAULT_SETTINGS.ai, apiKey: 'sk-fake-test-only' } },
  abort: { current: undefined },
  previous: { current: undefined },
  buildHemingMessages,
  analysisRef: { current: null },
  streamChat: (options: Parameters<typeof streamChat>[0]) =>
    streamChat(options, async (_url, init) => {
      requests.push(JSON.parse(init!.body as string));
      return new Response('data: {"choices":[{"delta":{"content":"分析"}}]}\n\ndata: [DONE]\n\n');
    }),
});
async function main() {
  await moduleExports.makeRun(context())();
  currentForm = { ...form, year: '1991' };
  await moduleExports.makeRun(context())();
  assert.equal(requests.length, 2);
  assert.ok(requests[0].messages[1].content.includes('1990'));
  assert.ok(
    requests[1].messages[1].content.includes('1991'),
    'the second request must use edited birth data',
  );
  assert.ok(requests[1].messages[1].content.includes('人物：B'));
  const c = generateChart(formToBirthInfo(form));
  const initial = buildHemingMessages({ chartA: c, chartB: c, nameA: 'Alice', nameB: 'Bob' });
  assert.ok(initial[0].content.includes('合盘分析要求'));
  assert.ok(initial[1].content.includes('【甲方】姓名：Alice'));
  assert.ok(initial[1].content.includes('【乙方】姓名：Bob'));
  assert.equal(initial.at(-1)?.content, '请做整体合盘分析');
  assert.ok(initial[2].content.includes('本次参考资料'));
  const followup = buildHemingMessages({
    chartA: c,
    chartB: c,
    question: '合作如何',
    previousAnalysis: '之前的分析',
  });
  assert.deepEqual(followup.slice(-3), [
    { role: 'user', content: '请做整体合盘分析' },
    { role: 'assistant', content: '之前的分析' },
    { role: 'user', content: '合作如何' },
  ]);
  assert.ok(
    !buildHemingMessages({ chartA: c, chartB: c, previousAnalysis: 'old' }).some(
      (m) => m.role === 'assistant',
    ),
  );
  console.log('Heming edited-form request regression passed');
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
