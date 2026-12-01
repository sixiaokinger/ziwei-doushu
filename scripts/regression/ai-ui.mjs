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
          baseUrl: 'https://mock.invalid',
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
      body: `data: ${JSON.stringify({ choices: [{ delta: { reasoning_content: '这是模拟思考' } }] })}\n\ndata: ${JSON.stringify({ choices: [{ delta: { content: `命宫参考 **测试回答** [${ref}]\n\n- 三方四正可查看下方入口。` } }] })}\n\ndata: [DONE]\n\n`,
    });
  });
  await page.goto(`${process.env.AI_TEST_URL ?? 'http://127.0.0.1:3001'}/chart?id=ui-test`);
  await page.getByRole('tab', { name: 'AI', exact: true }).click();
  await page.getByRole('textbox', { name: '当前问题' }).fill('今年事业如何');
  await page.getByRole('button', { name: '发送问题' }).click();
  await page.getByText('测试回答', { exact: true }).waitFor();
  await page.getByRole('button', { name: '查看本次实际上下文' }).click();
  await page.getByRole('dialog').waitFor();
  assert.ok(
    await page
      .getByRole('dialog')
      .textContent()
      .then((t) => t.includes('天府庙化科')),
  );
  await page.getByRole('button', { name: '关闭', exact: true }).click();
  await page.screenshot({ path: '.next/ai-verification/D1-ai-light.png' });
  await page.getByRole('textbox', { name: '当前问题' }).fill('再看夫妻宫');
  await page.getByRole('button', { name: '发送问题' }).click();
  await page.waitForFunction(
    () =>
      document.querySelectorAll('.ai-turn').length === 2 &&
      !document.querySelector('.ai-messages[aria-busy="true"]'),
  );
  assert.deepEqual(sent[0].messages.slice(0, 2), sent[1].messages.slice(0, 2));
  assert.equal(sent[1].messages.length, 6);
  assert.ok(!sent[1].messages.some((m) => m.content.includes('这是模拟思考')));
  await page.getByRole('button', { name: '单问', exact: true }).click();
  await page.getByRole('textbox', { name: '当前问题' }).fill('空宫如何看');
  await page.getByRole('button', { name: '发送问题' }).click();
  await page.waitForFunction(
    () =>
      document.querySelectorAll('.ai-turn').length === 3 &&
      !document.querySelector('.ai-messages[aria-busy="true"]'),
  );
  assert.equal(sent[2].messages.length, 4);
  await page.evaluate(() => {
    document.documentElement.setAttribute('data-theme', 'dark');
  });
  await page.screenshot({ path: '.next/ai-verification/D1-ai-dark.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: '打开 AI 对话' }).click();
  await page.waitForURL(/\/ai\/?\?id=ui-test/);
  await page.locator('.ai-turn').first().waitFor();
  assert.equal(await page.locator('.shell-bottom-nav').isVisible(), false);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.screenshot({ path: '.next/ai-verification/M2-ai-light.png' });
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await page.screenshot({ path: '.next/ai-verification/M2-ai-dark.png' });
  await page.getByRole('button', { name: '新建', exact: true }).click();
  await page.getByRole('textbox', { name: '当前问题' }).fill('新对话');
  await page.getByRole('button', { name: '发送问题' }).click();
  await page.locator('.ai-turn').waitFor();
  await page.waitForFunction(() => !document.querySelector('.ai-messages[aria-busy="true"]'));
  await page.reload();
  await page.locator('.ai-turn').waitFor();
  assert.equal(await page.locator('.ai-turn').count(), 1);
  await page.getByLabel('切换对话').selectOption({ label: '今年事业如何' });
  assert.equal(await page.locator('.ai-turn').count(), 3);
  page.on('dialog', (d) => d.accept());
  await page.getByRole('button', { name: '删除', exact: true }).click();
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
  await page.unroute('**/chat/completions');
  await page.route('**/chat/completions', async (route) => {
    await new Promise((r) => setTimeout(r, 500));
    await route
      .fulfill({ contentType: 'text/event-stream', body: 'data: [DONE]\n\n' })
      .catch(() => {});
  });
  await page.getByRole('textbox', { name: '当前问题' }).fill('停止测试');
  await page.getByRole('button', { name: '发送问题' }).click();
  await page.getByRole('button', { name: '停止', exact: true }).click();
  await page.getByRole('status').filter({ hasText: '已停止' }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    'UI PASS: 桌面/手机、浅深色、mock发送、前缀稳定、历史/单问、reasoning不回填、实际上下文、持久化/切换/删除、无Key/停止、无横向溢出/控制台异常；4张截图。',
  );
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
