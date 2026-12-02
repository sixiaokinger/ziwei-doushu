import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
fs.mkdirSync('.next/ai-verification', { recursive: true });
(async () => {
  const browser = await chromium.launch({
    executablePath:
      process.env.AI_TEST_BROWSER ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
  });
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${process.env.AI_TEST_URL ?? 'http://127.0.0.1:3001'}/chart`);
  await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open('ziwei-archive', 2);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('persons'))
          db.createObjectStore('persons', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
        if (!db.objectStoreNames.contains('conversations'))
          db.createObjectStore('conversations', { keyPath: 'id' }).createIndex(
            'by-person',
            'personId',
          );
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const now = new Date().toISOString();
    const birth = {
      name: '示例',
      year: '1990',
      month: '6',
      day: '15',
      clockHour: '12',
      clockMinute: '00',
      unknownTime: false,
      gender: 'male',
      province: '北京',
      city: '北京',
      longitude: 116.4,
    };
    const tx = db.transaction('persons', 'readwrite');
    tx.objectStore('persons').put({
      id: 'ui-test',
      name: '示例',
      gender: 'male',
      birth,
      timeSource: '其他',
      tags: [],
      note: '',
      events: [],
      schemaVersion: 1,
      createdAt: now,
      updatedAt: now,
    });
    await new Promise((r) => (tx.oncomplete = r));
    db.close();
    localStorage.setItem(
      'ziwei-settings',
      JSON.stringify({
        schemaVersion: 1,
        ai: {
          apiKey: 'mock-ui-only',
          baseUrl: 'https://api.deepseek.com',
          model: 'deepseek-chat',
          historyLimit: 20,
        },
        chart: { gengYearSihua: 'GYWFT' },
        appearance: { theme: 'light' },
      }),
    );
  });
  const sent = [];
  await page.route('**/chat/completions', async (route) => {
    const body = route.request().postDataJSON();
    sent.push(body);
    const ref = body.messages[2].content.match(/\[(R\d+)\]/)?.[1];
    await route.fulfill({
      contentType: 'text/event-stream',
      body: `data: ${JSON.stringify({ choices: [{ delta: { reasoning_content: '这是模拟思考' } }] })}\n\ndata: ${JSON.stringify({ choices: [{ delta: { content: `**先稳住主业，再选择值得投入的机会。**\n\n从当前命盘看，事业宜发挥已有积累，不必同时铺开太多方向。[${ref}]\n\n### 重点看两件事\n\n- **做深专长**：把精力放在能体现判断力和经验的工作上。\n- **看清条件**：遇到新机会，先核实职责、资源与合作边界，再决定投入。[${ref}]\n\n建议先选一件能在三个月内交付成果的事，做完再扩展。` } }] })}\n\ndata: [DONE]\n\n`,
    });
  });
  await page.goto(`${process.env.AI_TEST_URL ?? 'http://127.0.0.1:3001'}/settings`);
  await page.getByRole('combobox', { name: '模型', exact: true }).waitFor();
  assert.equal(
    await page.getByRole('combobox', { name: '模型', exact: true }).inputValue(),
    'deepseek-flash',
  );
  assert.deepEqual(
    await page
      .getByRole('combobox', { name: '模型', exact: true })
      .locator('option')
      .allTextContents(),
    ['deepseek-flash', 'deepseek-v4-pro', '自定义模型'],
  );
  await page.getByRole('button', { name: '保存设置', exact: true }).click();
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem('ziwei-settings')).ai.model),
    'deepseek-flash',
  );
  await page.goto(`${process.env.AI_TEST_URL ?? 'http://127.0.0.1:3001'}/chart?id=ui-test`);
  await page.getByRole('tab', { name: 'AI', exact: true }).click();
  assert.equal(
    await page.getByRole('combobox', { name: '模型', exact: true }).inputValue(),
    'deepseek-flash',
  );
  assert.deepEqual(
    await page
      .getByRole('combobox', { name: '模型', exact: true })
      .locator('option')
      .allTextContents(),
    ['DeepSeek Flash', 'DeepSeek Pro'],
  );
  await page.getByRole('textbox', { name: '当前问题' }).fill('今年事业如何');
  await page.getByRole('button', { name: '发送问题' }).click();
  await page.getByText('先稳住主业，再选择值得投入的机会。', { exact: true }).waitFor();
  assert.equal(sent[0].model, 'deepseek-flash');
  assert.equal(sent[0].thinking.type, 'disabled');
  assert.match(sent[0].messages[0].content, /紫微斗数大师/);
  await page.getByRole('button', { name: '查看资料 1', exact: true }).first().click();
  await page.getByRole('dialog', { name: '参考资料', exact: true }).waitFor();
  await page.getByText('高级 · 实际上下文', { exact: true }).click();
  await page.getByRole('button', { name: '查看本次实际上下文' }).click();
  await page.getByRole('dialog').waitFor();
  assert.ok(
    await page
      .getByRole('dialog')
      .textContent()
      .then((t) => t.includes('天府庙化科')),
  );
  await page.getByRole('button', { name: '关闭面板', exact: true }).click();
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: '复制回答', exact: true }).click();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /先稳住主业/);
  await page.screenshot({ path: '.next/ai-verification/D1-ai-light.png' });
  await page.getByRole('combobox', { name: '模型', exact: true }).selectOption('deepseek-v4-pro');
  await page.getByRole('button', { name: '深度思考', exact: true }).click();
  await page.getByRole('textbox', { name: '当前问题' }).fill('再看夫妻宫');
  await page.getByRole('button', { name: '发送问题' }).click();
  await page.waitForFunction(
    () =>
      document.querySelectorAll('.ai-turn').length === 2 &&
      !document.querySelector('.ai-messages[aria-busy="true"]'),
  );
  assert.deepEqual(sent[0].messages.slice(0, 2), sent[1].messages.slice(0, 2));
  assert.equal(sent[1].model, 'deepseek-v4-pro');
  assert.equal(sent[1].thinking.type, 'enabled');
  assert.equal(sent[1].messages.length, 6);
  assert.ok(!sent[1].messages.some((m) => m.content.includes('这是模拟思考')));
  await page.getByRole('button', { name: '对话设置', exact: true }).click();
  await page.getByRole('button', { name: '单次提问', exact: true }).click();
  await page.getByRole('button', { name: '关闭面板', exact: true }).click();
  await page.getByRole('textbox', { name: '当前问题' }).fill('空宫如何看');
  await page.getByRole('button', { name: '发送问题' }).click();
  await page.waitForFunction(
    () =>
      document.querySelectorAll('.ai-turn').length === 3 &&
      !document.querySelector('.ai-messages[aria-busy="true"]'),
  );
  assert.equal(sent[2].messages.length, 4);
  await page.getByRole('button', { name: '重新回答', exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('.ai-messages[aria-busy="true"]'));
  assert.equal(await page.locator('.ai-turn').count(), 3);
  assert.equal(sent[3].messages.length, 4);
  assert.equal(sent[3].messages.at(-1).content, sent[2].messages.at(-1).content);
  await page.evaluate(() => {
    document.documentElement.setAttribute('data-theme', 'dark');
  });
  await page.screenshot({ path: '.next/ai-verification/D1-ai-dark.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: '打开 AI 对话' }).click();
  await page.waitForURL(/\/ai\/?\?id=ui-test/);
  await page.locator('.ai-turn').first().waitFor();
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
  assert.equal(await page.locator('.shell-bottom-nav').isVisible(), false);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.screenshot({ path: '.next/ai-verification/M2-ai-light.png' });
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await page.screenshot({ path: '.next/ai-verification/M2-ai-dark.png' });
  for (const viewport of [
    { width: 375, height: 812 },
    { width: 320, height: 640 },
    { width: 844, height: 390 },
    { width: 768, height: 1024 },
    { width: 390, height: 400 },
  ]) {
    await page.setViewportSize(viewport);
    await page.waitForFunction(
      () =>
        Math.abs(
          document.querySelector('.ai-page').getBoundingClientRect().height - visualViewport.height,
        ) < 2,
    );
    const metrics = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      viewport: innerWidth,
      pageHeight: document.documentElement.scrollHeight,
      height: innerHeight,
      composer: document.querySelector('.ai-composer').getBoundingClientRect().toJSON(),
      reading: document.querySelector('.ai-messages').getBoundingClientRect().toJSON(),
    }));
    assert.ok(metrics.width <= metrics.viewport, JSON.stringify(metrics));
    assert.ok(metrics.pageHeight <= metrics.height + 1, JSON.stringify(metrics));
    assert.ok(
      metrics.composer.bottom <= metrics.height && metrics.reading.height >= 120,
      JSON.stringify(metrics),
    );
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
  await page.screenshot({ path: '.next/ai-verification/desktop-full-chat.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: '新建对话', exact: true }).click();
  await page.screenshot({ path: '.next/ai-verification/M2-ai-empty.png' });
  await page.getByRole('textbox', { name: '当前问题' }).fill('新对话');
  await page.getByRole('button', { name: '发送问题' }).click();
  await page.locator('.ai-turn').waitFor();
  await page.waitForFunction(() => !document.querySelector('.ai-messages[aria-busy="true"]'));
  await page.reload();
  await page.locator('.ai-turn').waitFor();
  assert.equal(await page.locator('.ai-turn').count(), 1);
  await page.getByRole('button', { name: '对话记录', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^今年事业如何/ })
    .click();
  assert.equal(await page.locator('.ai-turn').count(), 3);
  page.on('dialog', (d) => d.accept());
  await page.getByRole('button', { name: '对话记录', exact: true }).click();
  await page.getByRole('button', { name: '删除当前对话', exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll('.ai-turn').length === 1);
  const countBefore = sent.length;
  await page.evaluate(() => {
    const settings = JSON.parse(localStorage.getItem('ziwei-settings'));
    settings.ai.apiKey = '';
    localStorage.setItem('ziwei-settings', JSON.stringify(settings));
    dispatchEvent(new Event('ziwei-settings-changed'));
  });
  await page.getByRole('textbox', { name: '当前问题' }).fill('没有 Key');
  await page.getByRole('button', { name: '发送问题' }).click();
  await page.getByRole('alert').filter({ hasText: '请先到设置填写 API Key' }).waitFor();
  assert.equal(sent.length, countBefore);
  await page.evaluate(() => {
    const settings = JSON.parse(localStorage.getItem('ziwei-settings'));
    settings.ai.apiKey = 'mock-ui-only';
    localStorage.setItem('ziwei-settings', JSON.stringify(settings));
    dispatchEvent(new Event('ziwei-settings-changed'));
  });
  await page.evaluate(() => {
    window.originalFetch = window.fetch;
    window.fetch = async (url, init) => {
      if (!String(url).endsWith('/chat/completions')) return window.originalFetch(url, init);
      return new Response(
        new ReadableStream({
          start(controller) {
            window.pushAiChunk = (text) =>
              controller.enqueue(
                new TextEncoder().encode(
                  `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`,
                ),
              );
            init.signal.addEventListener('abort', () =>
              controller.error(new DOMException('Stopped', 'AbortError')),
            );
          },
        }),
        { headers: { 'Content-Type': 'text/event-stream' } },
      );
    };
  });
  await page.getByRole('textbox', { name: '当前问题' }).fill('停止测试');
  await page.getByRole('button', { name: '发送问题' }).click();
  await page.getByRole('button', { name: '停止生成', exact: true }).waitFor();
  await page.waitForFunction(() => typeof window.pushAiChunk === 'function');
  await page.evaluate(() => window.pushAiChunk('用于验证阅读滚动的部分回答。\n\n'.repeat(45)));
  await page.waitForFunction(() => document.querySelector('.ai-messages').scrollHeight > 1500);
  await page.locator('.ai-messages').evaluate((el) => {
    el.scrollTop = 0;
  });
  await page.getByRole('button', { name: '回到最新消息' }).waitFor();
  await page.evaluate(() => window.pushAiChunk('继续生成时，不应该打断阅读上面的回答。\n\n'));
  await page.waitForFunction(() =>
    document.querySelector('.ai-turn:last-child').textContent.includes('不应该打断阅读'),
  );
  assert.equal(await page.locator('.ai-messages').evaluate((el) => el.scrollTop), 0);
  await page.getByRole('button', { name: '回到最新消息' }).click();
  assert.ok(
    await page
      .locator('.ai-messages')
      .evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight < 5),
  );
  await page.getByRole('textbox', { name: '当前问题' }).fill('下一问草稿');
  await page.getByRole('button', { name: '停止生成', exact: true }).click();
  await page.getByRole('status').filter({ hasText: '已停止' }).waitFor();
  assert.equal(await page.getByRole('textbox', { name: '当前问题' }).inputValue(), '下一问草稿');
  await page.evaluate(() => {
    window.fetch = window.originalFetch;
  });
  await page.getByRole('button', { name: '发送问题' }).click();
  await page.waitForFunction(() => !document.querySelector('.ai-messages[aria-busy="true"]'));
  assert.ok(!sent.at(-1).messages.some((m) => m.content.includes('用于验证阅读滚动')));
  assert.ok(!sent.at(-1).messages.some((m) => m.content.includes('停止测试')));

  const mobileContext = await browser.newContext({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
    storageState: await context.storageState({ indexedDB: true }),
  });
  let mobileRequests = 0;
  await mobileContext.route('**/chat/completions', (route) => {
    mobileRequests++;
    return route.abort();
  });
  const mobile = await mobileContext.newPage();
  await mobile.goto(`${process.env.AI_TEST_URL ?? 'http://127.0.0.1:3001'}/ai?id=ui-test`);
  await mobile.getByRole('textbox', { name: '当前问题' }).fill('第一行');
  await mobile.getByRole('textbox', { name: '当前问题' }).press('Enter');
  assert.equal(await mobile.getByRole('textbox', { name: '当前问题' }).inputValue(), '第一行\n');
  assert.equal(mobileRequests, 0);
  await mobile.getByRole('textbox', { name: '当前问题' }).fill('多行问题\n'.repeat(15));
  assert.ok((await mobile.getByRole('textbox', { name: '当前问题' }).boundingBox()).height <= 160);
  await mobileContext.close();
  assert.deepEqual(errors, []);
  console.log(
    'UI PASS: 桌面/手机/横屏/平板、浅深色、模型与思考开关、复制/引用/上下文、重新回答、历史管理、滚动不抢读、生成中草稿、停止回填隔离、触屏Enter换行、无溢出/控制台异常。',
  );
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
