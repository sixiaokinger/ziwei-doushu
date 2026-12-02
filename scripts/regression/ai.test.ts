import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { openDB, deleteDB } from 'idb';
import { chartToPrompt } from '../../lib/ai/chart-prompt';
import { buildContext } from '../../lib/ai/context';
import { retrieve, checkCitations, referenceText } from '../../lib/ai/retrieval';
import { streamChat } from '../../lib/ai/client';
import {
  newConversation,
  saveConversation,
  listConversations,
  deleteConversation,
} from '../../lib/ai/conversations';
import { createPerson } from '../../lib/archive/types';
import { get, put, remove } from '../../lib/archive/db';
import { generateSettingsChart } from '../../lib/settings/chart';
import { SCHOOL_DEFAULT_CONFIG } from '../../lib/ziwei/school-config';
import type { Message } from '../../lib/ai/types';
import index from '../../lib/ai/reference-index.json';
const birth = {
  name: '测试',
  year: '1990',
  month: '6',
  day: '15',
  clockHour: '12',
  clockMinute: '00',
  unknownTime: false,
  gender: 'male' as const,
  province: '北京',
  city: '北京',
  longitude: 116.4,
};
async function main() {
  const person = createPerson(birth);
  person.events = [{ id: 'e', year: 2020, category: '事业', text: '入职记录' }];
  const chart = generateSettingsChart(birth, { ...SCHOOL_DEFAULT_CONFIG, gengYearSihua: 'GYWFT' });
  const block = chartToPrompt(chart, '11:45:36 午时', person);
  assert.equal(block, chartToPrompt(chart, '11:45:36 午时', person));
  assert.match(block, /天府庙化科|天府\S*化科/);
  assert.doesNotMatch(block, /太阴\S*化科/);
  assert.match(block, /2020.*入职记录/);
  for (const p of chart.palaces) assert.ok(block.includes(p.name));
  assert.match(block, /借星/);
  assert.match(block, /大限/);
  const history: Message[] = Array.from({ length: 4 }, (_, i) => [
    { role: 'user' as const, content: `旧问题${i}` },
    { role: 'assistant' as const, content: `旧回答${i}` },
  ]).flat();
  const opts = {
    chart: block,
    mode: 'history' as const,
    history,
    historyLimit: 4,
    question: '事业如何',
    focus: '流年2026',
    references: retrieve('事业如何', chart),
  };
  const messages = buildContext(opts);
  assert.deepEqual(messages.slice(3, -1), history.slice(-4));
  assert.ok(!buildContext({ ...opts, mode: 'single' }).some((m) => m.content.includes('旧问题')));
  for (const budget of [0, 1, 50, 100000])
    assert.equal(buildContext({ ...opts, budget })[1].content, block);
  assert.equal(buildContext({ ...opts, budget: 0 }).length, 4);
  assert.deepEqual(
    buildContext({ ...opts, question: '婚姻如何', focus: '夫妻宫' }).slice(0, 2),
    messages.slice(0, 2),
  );
  assert.equal(buildContext({ ...opts, historyLimit: 0 }).length, 4);
  assert.deepEqual(
    buildContext({
      ...opts,
      history: [
        { role: 'assistant', content: '孤立' },
        ...history,
        { role: 'user', content: '未完成' },
      ],
    }).slice(3, -1),
    history.slice(-4),
  );
  const refs = retrieve('夫妻宫婚姻', chart);
  assert.ok(index.some((r) => r.tags.includes('紫府同宫')));
  assert.ok(refs.length);
  assert.deepEqual(refs, retrieve('夫妻宫婚姻', chart));
  assert.ok(refs.map(referenceText).join('').length <= 6000);
  assert.deepEqual(retrieve('事业', chart, 0, 0), []);
  for (const source of ['天纪', '库内整理', '康奈尔笔记', 'patterns.ts', 'heming-knowledge'])
    assert.ok(
      index.some((r) => r.source.includes(source)),
      source,
    );
  assert.deepEqual(checkCitations(`解释 [${refs[0].id}]`, refs), []);
  assert.ok(checkCitations('无引用', refs).length);
  assert.ok(checkCitations('[R999999]', refs).length);
  let answer = '',
    reasoning = '',
    calls = 0;
  const controller = new AbortController();
  const options = {
    baseUrl: 'https://mock.invalid/v1/',
    apiKey: 'mock-key',
    model: 'deepseek-flash',
    messages,
    signal: controller.signal,
    onDelta: (t: string, r: boolean) => {
      if (r) reasoning += t;
      else answer += t;
    },
  };
  const mock: typeof fetch = async (url, init) => {
    calls++;
    assert.equal(url, 'https://mock.invalid/v1/chat/completions');
    assert.equal(init?.redirect, 'error');
    assert.equal(JSON.parse(init!.body as string).model, 'deepseek-flash');
    assert.deepEqual(JSON.parse(init!.body as string).messages, messages);
    assert.ok(!JSON.stringify(messages).includes('mock-key'));
    const bytes = new TextEncoder().encode(
      ': heartbeat\r\n\r\ndata: {"choices":[{"delta":{"reasoning_content":"思考"}}]}\r\n\r\ndata: {"choices":[{"delta":{"content":"回答"}}]}\n\ndata: [DONE]\n\n',
    );
    return new Response(
      new ReadableStream({
        start(c) {
          for (let i = 0; i < bytes.length; i += 3) c.enqueue(bytes.slice(i, i + 3));
          c.close();
        },
      }),
    );
  };
  await streamChat(options, mock);
  assert.equal(answer, '回答');
  assert.equal(reasoning, '思考');
  assert.equal(calls, 1);
  await assert.rejects(streamChat({ ...options, apiKey: '' }, mock), /设置/);
  assert.equal(calls, 1);
  for (const model of ['deepseek-flash', 'deepseek-v4-pro', 'custom-model']) {
    for (const thinking of [false, true]) {
      await streamChat({ ...options, model, thinking }, async (_url, init) => {
        const body = JSON.parse(init!.body as string);
        assert.equal(body.model, model);
        assert.deepEqual(
          body.thinking,
          model === 'custom-model' ? undefined : { type: thinking ? 'enabled' : 'disabled' },
        );
        assert.deepEqual(body.messages, messages);
        return new Response('data: [DONE]\n\n');
      });
    }
  }
  for (const [status, pattern] of [
    [401, /401/],
    [429, /429/],
    [500, /500/],
  ] as const)
    await assert.rejects(
      streamChat(options, async () => new Response('', { status })),
      pattern,
    );
  await assert.rejects(
    streamChat(options, async () => {
      throw new TypeError('failed');
    }),
    /CORS/,
  );
  await assert.rejects(
    streamChat(options, async () => new Response('data: {broken}\n\n')),
    SyntaxError,
  );
  await assert.rejects(
    streamChat(options, async () => new Response('data: {"choices":[]}\n\n')),
    /提前结束/,
  );
  await streamChat(options, async () => new Response('data: [DONE]'));
  await streamChat(options, async () => new Response('data: [DONE]\r\r'));
  assert.deepEqual(retrieve('事业', chart, 0, 6000, 0), []);
  assert.ok(
    checkCitations(
      `已有引用 [${refs[0].id}]\n\n这一整段分析未提供引用编号，需要明确提示用户复核资料与论断的关系。`,
      refs,
    ).length,
  );
  const during = new AbortController();
  const inFlight = streamChat(
    { ...options, signal: during.signal },
    async () =>
      new Response(
        new ReadableStream({
          start(c) {
            during.signal.addEventListener('abort', () =>
              c.error(new DOMException('stopped', 'AbortError')),
            );
          },
        }),
      ),
  );
  during.abort();
  await assert.rejects(inFlight, { name: 'AbortError' });
  const cancelled = new AbortController();
  cancelled.abort();
  await assert.rejects(
    streamChat({ ...options, signal: cancelled.signal }, async () => {
      throw new Error('aborted');
    }),
    { name: 'AbortError' },
  );
  await deleteDB('ziwei-archive');
  const legacy = await openDB('ziwei-archive', 1, {
    upgrade(db) {
      db.createObjectStore('persons', { keyPath: 'id' });
      db.createObjectStore('meta');
    },
  });
  await legacy.put('persons', person);
  await legacy.put('meta', 'kept', 'marker');
  legacy.close();
  assert.equal((await get(person.id))?.name, person.name);
  const migrated = await openDB('ziwei-archive', 2);
  assert.equal(await migrated.get('meta', 'marker'), 'kept');
  migrated.close();
  const other = createPerson({ ...birth, name: '其他' });
  await put(other);
  const c = newConversation(person.id);
  c.turns = [{ question: '问', answer: '答', status: 'complete', references: refs, messages }];
  await saveConversation(c);
  assert.deepEqual(await listConversations(person.id), [c]);
  assert.deepEqual(await listConversations(other.id), []);
  await deleteConversation(c.id);
  assert.deepEqual(await listConversations(person.id), []);
  await saveConversation(c);
  await remove(person.id);
  assert.deepEqual(await listConversations(person.id), []);
  await assert.rejects(saveConversation(c), /已删除/);
  await deleteDB('ziwei-archive');
  console.log(
    'AI：命盘稳定/庚年替换/事件、上下文裁剪/模式、五类检索/预算/引用、mock SSE/错误/停止、DB v1迁移/隔离/删除通过',
  );
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
