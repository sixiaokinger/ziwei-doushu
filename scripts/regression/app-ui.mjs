import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';

const origin = process.env.AI_TEST_URL ?? 'http://127.0.0.1:3001';
const output = 'dist/interface-verification';
fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({
  executablePath:
    process.env.AI_TEST_BROWSER ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true,
});
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && /hydrat|didn't match/i.test(message.text()))
      errors.push(message.text());
  });
  await page.goto(`${origin}/archive`);
  await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('ziwei-archive', 2);
      request.onupgradeneeded = () => {
        for (const store of ['persons', 'meta', 'conversations']) {
          if (!request.result.objectStoreNames.contains(store)) {
            const created = request.result.createObjectStore(
              store,
              store === 'meta' ? undefined : { keyPath: 'id' },
            );
            if (store === 'conversations') created.createIndex('by-person', 'personId');
          }
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction('persons', 'readwrite');
    for (const [id, name, gender, year] of [
      ['visual-a', '林知远', 'male', '1990'],
      ['visual-b', '沈清和', 'female', '1992'],
    ]) {
      const now = new Date().toISOString();
      tx.objectStore('persons').put({
        id,
        name,
        gender,
        birth: {
          name,
          gender,
          year,
          month: '6',
          day: '15',
          clockHour: '12',
          clockMinute: '00',
          unknownTime: false,
          province: '北京市',
          city: '北京',
          longitude: 116.4,
        },
        timeSource: '出生证明',
        tags: ['家人'],
        note: '记录重要的人生节点，方便日后对照。',
        events: [],
        schemaVersion: 1,
        createdAt: now,
        updatedAt: now,
      });
    }
    await new Promise((resolve) => (tx.oncomplete = resolve));
    db.close();
    localStorage.setItem(
      'ziwei-settings',
      JSON.stringify({
        schemaVersion: 1,
        ai: {
          apiKey: '',
          baseUrl: 'https://api.deepseek.com',
          model: 'deepseek-flash',
          historyLimit: 20,
        },
        appearance: { theme: 'light' },
      }),
    );
  });

  // Editing must still submit the birth form after optional fields move below it.
  await page.goto(`${origin}/archive`);
  await page.getByRole('button', { name: '新建档案', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '新建档案' });
  await page.setViewportSize({ width: 375, height: 812 });
  // WebView keyboards can shrink visualViewport while CSS dvh remains unchanged.
  await page.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', { configurable: true, value: 420 });
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await page.waitForFunction(
    () => document.querySelector('dialog[open]')?.getBoundingClientRect().bottom <= 421,
  );
  const saveBox = await dialog.getByRole('button', { name: '保存档案', exact: true }).boundingBox();
  assert.ok(
    saveBox.y >= 0 && saveBox.y + saveBox.height <= 421,
    'dialog save action must fit above the keyboard',
  );
  await page.evaluate(() => {
    delete visualViewport.height;
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await dialog.getByLabel('姓名（可选）').fill('新档案验证');
  await dialog.getByLabel('出生年份', { exact: true }).selectOption('1993');
  await dialog.getByLabel('出生月份', { exact: true }).selectOption('3');
  await dialog.getByLabel('出生日期', { exact: true }).selectOption('18');
  await dialog.getByRole('button', { name: '保存档案', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  await page.getByRole('heading', { name: '新档案验证 · 男' }).waitFor();
  await page.getByRole('button', { name: '编辑', exact: true }).click();
  const editor = page.getByRole('dialog', { name: '编辑档案' });
  await editor.getByLabel('备注', { exact: true }).fill('保存后的补充备注');
  await editor.getByRole('button', { name: '保存档案', exact: true }).click();
  await editor.waitFor({ state: 'hidden' });
  await page.getByText('保存后的补充备注', { exact: true }).waitFor();
  await page.getByRole('textbox', { name: '搜索姓名或备注' }).fill('清和');
  assert.equal(await page.locator('.archive-person').count(), 1);
  await page.locator('.archive-person').click();
  await page.getByRole('link', { name: '与…合盘' }).click();
  await page.waitForFunction(
    () => document.querySelector('[aria-label="甲方档案"]')?.value === 'visual-b',
  );
  assert.equal(await page.locator('#heming-A').getByLabel('姓名（可选）').inputValue(), '沈清和');
  await page.getByLabel('乙方档案', { exact: true }).selectOption('visual-a');
  const requests = [];
  await page.route('https://api.deepseek.com/chat/completions', (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({
      contentType: 'text/event-stream',
      body: `data: ${JSON.stringify({ choices: [{ delta: { content: '**相处重点**\n\n沟通节奏与共同目标值得先说清楚。' } }] })}\n\ndata: [DONE]\n\n`,
    });
  });
  await page.getByRole('button', { name: '开始合盘分析' }).click();
  await page.getByRole('alert').filter({ hasText: '请先到设置填写 API Key' }).waitFor();
  assert.equal(
    await page.getByRole('link', { name: '打开设置' }).getAttribute('href'),
    '/settings/',
  );
  assert.equal(requests.length, 0);
  await page.evaluate(() => {
    const settings = JSON.parse(localStorage.getItem('ziwei-settings'));
    settings.ai.apiKey = 'sk-fake-test-only';
    localStorage.setItem('ziwei-settings', JSON.stringify(settings));
    window.dispatchEvent(new Event('ziwei-settings-changed'));
  });
  await page.getByRole('button', { name: '开始合盘分析' }).click();
  await page.getByText('沟通节奏与共同目标值得先说清楚。', { exact: true }).waitFor();
  assert.ok(requests[0].messages[1].content.includes('人物：沈清和'));
  assert.ok(requests[0].messages[1].content.includes('人物：林知远'));
  assert.equal(requests[0].model, 'deepseek-flash');
  assert.equal(requests[0].thinking.type, 'disabled');
  await page.getByLabel('继续聊聊这段关系').fill('沟通建议');
  await page.getByRole('button', { name: '追问', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('#heming-question')?.disabled === false);

  assert.equal(requests.length, 2);
  assert.equal(requests[1].messages.at(-1).content, '沟通建议');
  assert.ok(
    requests[1].messages.some((m) => m.role === 'assistant' && m.content.includes('沟通节奏')),
  );

  await page.goto(`${origin}/settings`);
  await page
    .getByRole('navigation', { name: '设置分类' })
    .getByRole('link', { name: '外观' })
    .click();
  await page.getByRole('radio', { name: '深色', exact: true }).check();
  await page.getByRole('button', { name: '保存设置', exact: true }).click();
  await page.getByRole('status').filter({ hasText: '设置已保存' }).waitFor();
  await page.goto(`${origin}/library`);
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  await page.getByRole('searchbox', { name: '搜索古籍原文' }).fill('紫微');
  await page.getByRole('button', { name: '搜索', exact: true }).click();
  await page.locator('.library-result').first().waitFor();
  await page.locator('.library-result').first().click();
  await page.locator('.library-prose').waitFor();
  const chapterRoute = new URL(page.url()).pathname;
  const bookRoute = chapterRoute.replace(/\/\d+\/?$/, '');

  const screenshots = [];
  const routes = [
    '/chart?id=visual-a',
    '/archive',
    '/archive?id=visual-a',
    '/heming?a=visual-a',
    '/settings',
    '/library',
    bookRoute,
    chapterRoute,
  ];
  for (const theme of ['light', 'dark']) {
    await page.evaluate((theme) => {
      const settings = JSON.parse(localStorage.getItem('ziwei-settings'));
      settings.appearance.theme = theme;
      localStorage.setItem('ziwei-settings', JSON.stringify(settings));
    }, theme);
    for (const [width, height] of [
      [1440, 1000],
      [1024, 768],
      [768, 1024],
      [375, 812],
      [320, 640],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      for (const [index, route] of routes.entries()) {
        await page.goto(origin + route);
        await page.locator('main h1').waitFor();
        await page.evaluate(() => document.fonts.ready);
        await page.waitForFunction(
          (theme) => document.documentElement.getAttribute('data-theme') === theme,
          theme,
        );
        await page
          .waitForFunction(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
            undefined,
            { timeout: 3000 },
          )
          .catch(async () => {
            await page.screenshot({ path: `${output}/overflow-failure.png`, fullPage: true });
            console.log(
              await page.evaluate(() =>
                [...document.querySelectorAll('body *')]
                  .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
                  .slice(0, 12)
                  .map((e) => ({
                    tag: e.tagName,
                    cls: String(e.className),
                    width: e.getBoundingClientRect().width,
                    right: e.getBoundingClientRect().right,
                  })),
              ),
            );
          });
        const layout = await page.evaluate(() => ({
          width: innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
        }));
        assert.ok(
          layout.scrollWidth <= width + 1,
          `${route} ${theme} ${width}: overflow ${layout.scrollWidth}`,
        );
        const nav = page.getByRole('navigation', {
          name: width >= 1024 ? '主导航' : '底部导航',
          exact: true,
        });
        assert.equal(await nav.getByRole('link').count(), 5);
        for (const link of await nav.getByRole('link').all()) {
          const box = await link.boundingBox();
          assert.ok(box.width >= 44 && box.height >= 44);
        }
        if (width === 375 || width === 1440) {
          const file = `${output}/${theme}-${width}-${index}.png`;
          await page.screenshot({
            path: file,
            fullPage: true,
            style: 'nextjs-portal { display: none; }',
          });
          screenshots.push(file);
        }
      }
    }
  }
  // Mobile switching preserves each person's unsaved form.
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`${origin}/heming?a=visual-a`);
  await page.locator('#heming-A').getByLabel('姓名（可选）').fill('甲方草稿');
  await page.getByRole('button', { name: '乙方信息' }).click();
  await page.locator('#heming-B').getByLabel('姓名（可选）').fill('乙方草稿');
  await page.getByRole('button', { name: '甲方信息' }).click();
  assert.equal(await page.locator('#heming-A').getByLabel('姓名（可选）').inputValue(), '甲方草稿');
  // Simulate larger text through the browser text scaling property, retaining controls.
  for (const route of ['/archive?id=visual-a', '/settings', '/heming', chapterRoute]) {
    await page.goto(origin + route);
    await page.locator('main h1').waitFor();
    await page.addStyleTag({ content: 'body { zoom: 1.3; }' });
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      `large text overflow: ${route}`,
    );
  }
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    `${output}/result.json`,
    JSON.stringify(
      {
        passed: true,
        themes: ['light', 'dark'],
        widths: [320, 375, 768, 844, 1024, 1440],
        screenshots,
      },
      null,
      2,
    ),
  );
  console.log(
    'APP UI PASS: archive create/edit/search, compatibility profile reuse/mock request, settings/theme, library search/read, 8 routes × 6 sizes × 2 themes, reduced motion, large zoom and mobile form drafts.',
  );
} finally {
  await browser.close();
}
