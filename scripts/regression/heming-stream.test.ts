import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { streamChat } from '../../lib/ai/client';
import { buildHemingMessages } from '../../lib/ai/heming-prompt';
import { generateChart } from '../../lib/ziwei/algorithm';
import { DEFAULT_SETTINGS } from '../../lib/settings/store';

// Feed real byte chunks through the page's original reader callback.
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
  gender: 'male',
  clockHour: '8',
  clockMinute: '0',
};
async function consume(
  chunks: Uint8Array[],
  expectedError = '',
  status = 200,
  apiKey = 'sk-fake-test-only',
) {
  let text = '';
  let failed = '';
  const chart = generateChart({ year: 1990, month: 1, day: 1, hour: 4, gender: 'male' });
  await moduleExports.makeRun({
    chartA: {},
    chartB: {},
    formA: form,
    formB: form,
    generateChart: async () => chart,
    formToBirthInfo: () => ({}),
    setChartA: noop,
    setChartB: noop,
    setFormError: noop,
    setAnalyzing: noop,
    setAnalysis: (value: string) => {
      text = value;
    },
    setAnalysisError: (value: string) => {
      failed = value;
    },
    settings: { ai: { ...DEFAULT_SETTINGS.ai, apiKey } },
    abort: { current: undefined },
    previous: { current: undefined },
    buildHemingMessages,
    analysisRef: { current: null },
    streamChat: (options: Parameters<typeof streamChat>[0]) =>
      streamChat(
        options,
        async () =>
          new Response(
            new ReadableStream({
              start(controller) {
                for (const chunk of chunks) controller.enqueue(chunk);
                controller.close();
              },
            }),
            { status },
          ),
      ),
  })();
  assert.equal(failed, expectedError);
  return text;
}
async function main() {
  await consume([], '请先到设置填写 API Key。', 200, '');
  await consume([], '401：API Key 无效或已过期，请检查设置。', 401);
  await consume([], '429：请求过于频繁或余额不足，请稍后再试。', 429);
  await consume([new TextEncoder().encode('data: [DONE]\n\n')], '模型未返回回答，请重试。');
  await consume([], '响应流提前结束，请重试。');
  for (const ending of ['\n', '\r\n']) {
    const bytes = new TextEncoder().encode(
      `data: {"choices":[{"delta":{"reasoning_content":"推理不显示"}}]}${ending}${ending}` +
        `data: {"choices":[{"delta":{"content":"你好"}}]}${ending}${ending}` +
        `data: {"choices":[{"delta":{"content":"世界"}}]}${ending}${ending}data: [DONE]${ending}${ending}`,
    );
    assert.equal(await consume([bytes]), '你好世界');
    for (let cut = 1; cut < bytes.length; cut++) {
      assert.equal(
        await consume([bytes.slice(0, cut), bytes.slice(cut)]),
        '你好世界',
        `byte split ${cut}`,
      );
    }
    assert.equal(await consume(Array.from(bytes, (byte) => Uint8Array.of(byte))), '你好世界');
  }
  console.log('Heming SSE byte-fragment regressions passed');
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
