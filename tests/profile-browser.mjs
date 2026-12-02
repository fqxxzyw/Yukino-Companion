import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {chromium} from 'playwright-core';

const base = process.env.YUKINO_LOCAL_SITE || 'http://127.0.0.1:8787';
const email = `hub-${Date.now()}@example.com`;
await mkdir('build/account-review', {recursive: true});
const browser = await chromium.launch({channel: process.platform === 'win32' ? 'msedge' : undefined, headless: true});
const context = await browser.newContext({viewport: {width: 1440, height: 900}, reducedMotion: 'no-preference'});
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
let hub;
page.on('response', async response => { if (response.url().endsWith('/api/v1/profile/hub') && response.ok()) hub = await response.json(); });
async function checkNavigation(path, width, signedIn) {
  await page.setViewportSize({width, height: 900});
  await page.goto(`${base}${path}`);
  const toggle = page.locator('#nav-toggle');
  if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
  const nav = page.locator('nav[aria-label="主导航"]');
  const archive = nav.locator('a').filter({hasText: '档案馆'});
  const home = nav.locator('a').filter({hasText: '个人主页'});
  assert.equal(await archive.count(), 1, `${path} ${width}: archive link`);
  assert.equal(await home.count(), 1, `${path} ${width}: home link`);
  assert.equal(await archive.getAttribute('href'), 'https://loveyukino.fqxxzyw.cn/');
  assert.equal(await home.getAttribute('href'), 'https://fqxxzyw.cn/');
  assert.equal(await archive.getAttribute('aria-current'), null);
  assert.equal(await home.getAttribute('aria-current'), null);
  assert.deepEqual(await nav.locator('a').allTextContents().then(items => items.slice(-3).map(x => x.trim().replace(/\s*↗$/, ''))), ['档案馆', '帮助', '个人主页']);
  await archive.waitFor({state:'visible'});
  await home.waitFor({state:'visible'});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${path} width ${width}: overflow`);
  if (width >= 861) {
    const overlap = await page.evaluate(() => {
      const nav = document.querySelector('nav[aria-label="主导航"]').getBoundingClientRect();
      const action = document.querySelector('#header-account').getBoundingClientRect();
      return nav.right > action.left && nav.left < action.right && nav.bottom > action.top && nav.top < action.bottom;
    });
    assert.equal(overlap, false, `${path} width ${width}: navigation overlaps account control`);
  }
  if (signedIn) {
    await page.locator('#header-account').click();
    await page.waitForURL('**/account');
    await page.locator('.account-center').waitFor();
  }
}
try {
  await fetch(`${base}/dev/reset-limits`, {method:'POST'});
  for (const width of [1440, 861, 390]) {
    await checkNavigation('/', width, false);
    await checkNavigation('/help/', width, false);
  }
  await page.goto(`${base}/register`);
  await page.fill('#register-email', email);
  await page.click('#register-send-code');
  await page.locator('.form-notice:visible, .form-error:visible').first().waitFor();
  assert.equal(await page.locator('.form-error').isVisible(), false, await page.locator('.form-error').textContent());
  const box = await (await fetch(`${base}/dev/mailbox.json`)).json();
  const mail = box.messages.find(item => item.to === email && item.subject.includes('注册验证码'));
  const code = /验证码：(\d{6})/.exec(mail.text)[1];
  await page.fill('#register-code', code);
  await page.fill('#register-password', 'Site-Test-Password-123!');
  await page.fill('#register-confirm', 'Site-Test-Password-123!');
  await Promise.all([page.waitForURL('**/account'), page.click('#register-submit')]);
  await page.locator('.ac-tab-viewport').waitFor();
  await page.waitForFunction(() => !!document.querySelector('[data-account-tab="skins"]'));
  assert.ok(hub?.user?.id);
  assert.equal(hub.archive, null);
  assert.equal(await page.locator('[aria-labelledby="archive-footprint-title"]').innerText().then(text => text.includes('档案数据暂不可用')), true);
  assert.equal(await page.getByRole('link', {name:/查看档案馆个人页/}).getAttribute('href'), `https://loveyukino.fqxxzyw.cn/#/members/profile/${encodeURIComponent(hub.user.id)}`);
  assert.equal(hub.reading.bookmarks.length, 0);
  assert.equal(hub.companion.skins.length, 9);
  const db = new DatabaseSync('server/.data/blog-dev.db');
  const id = hub.user.id, now = Date.now(), slug = `test-${now}`;
  db.prepare('INSERT INTO posts (id, slug, title, content_md, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(slug, slug, '联测文章', '', now, now);
  db.prepare('INSERT INTO bookmarks VALUES (?, ?, ?)').run(id, slug, now);
  db.prepare('INSERT INTO post_likes VALUES (?, ?, ?)').run(id, slug, now);
  db.prepare('INSERT INTO comments VALUES (?, ?, ?, ?, ?, ?)').run(slug, slug, id, '联测', '真实本地评论', now);
  db.close();
  await page.reload();
  await page.locator('.ac-tab-viewport').waitFor();
  await page.waitForFunction(() => document.querySelectorAll('[data-account-tab]').length === 3);
  assert.equal(hub.reading.bookmarks[0].title, '联测文章');
  for (const width of [1440, 390]) {
    await page.setViewportSize({width, height: 900});
    await page.locator('[data-account-tab="skins"]').click();
    await page.waitForTimeout(800);
    const samples = await page.evaluate(async () => {
      const viewport = document.querySelector('.ac-tab-viewport');
      const heights = [viewport.getBoundingClientRect().height];
      document.querySelector('[data-account-tab="reading"]').click();
      for (let i = 0; i < 48; i++) { await new Promise(requestAnimationFrame); heights.push(viewport.getBoundingClientRect().height); }
      return heights;
    });
    const delta = Math.abs(samples.at(-1) - samples[0]);
    const largestStep = Math.max(...samples.slice(1).map((h, i) => Math.abs(h - samples[i])));
    assert.ok(delta > 20, `width ${width}: panels need distinct heights`);
    assert.ok(largestStep < delta * .45, `width ${width}: height jumped ${largestStep}/${delta}`);
    await page.waitForFunction(() => Math.abs(document.querySelector('.ac-tab-viewport').getBoundingClientRect().height - document.querySelector('.ac-tab-content').getBoundingClientRect().height) < .3);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `width ${width}: overflow`);
    if (width < 860) assert.ok(await page.evaluate(() => document.querySelector('.ac-progress-card').getBoundingClientRect().top < document.querySelector('.ac-footprint-card').getBoundingClientRect().top), 'companion progress must precede footprints on mobile');
    assert.equal(await page.locator('a', {hasText:'联测文章'}).first().getAttribute('href'), `https://fqxxzyw.cn/blog/${slug}`);
    assert.ok(!(await page.locator('body').innerText()).match(/管理员|访客/));
    console.log('layout', await page.evaluate(() => { const v=document.querySelector('.ac-tab-viewport'),c=document.querySelector('.ac-tab-content'); return {viewport:v.getBoundingClientRect().height, content:c.getBoundingClientRect().height, scroll:v.scrollHeight}; }));
    await page.screenshot({path:`build/account-review/profile-hub-${width}.png`, fullPage:true});
    console.log(`width=${width} height-change=${delta.toFixed(1)} max-frame-step=${largestStep.toFixed(1)}`);
  }
  await page.evaluate(() => { document.querySelector('[data-account-tab="skins"]').click(); document.querySelector('[data-account-tab="footprints"]').click(); document.querySelector('[data-account-tab="reading"]').click(); });
  await page.waitForFunction(() => Math.abs(document.querySelector('.ac-tab-viewport').getBoundingClientRect().height - document.querySelector('.ac-tab-content').getBoundingClientRect().height) < .3);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.reload();
  await page.locator('.ac-tab-viewport').waitFor();
  await page.locator('[data-account-tab="footprints"]').click();
  assert.ok(await page.evaluate(() => Math.abs(document.querySelector('.ac-tab-viewport').getBoundingClientRect().height - document.querySelector('.ac-tab-content').getBoundingClientRect().height) < .3));
  await page.locator('[data-account-tab="reading"]').click();
  page.once('dialog', dialog => dialog.accept());
  await page.locator('[data-delete-comment]').click();
  await page.getByText('真实本地评论').waitFor({state:'detached'});
  // Exercise the non-null response shape without changing the local archive database.
  await page.route('**/api/v1/profile/hub', async route => {
    const response = await route.fetch();
    const data = await response.json();
    data.archive = {postCount: 2, revisionCount: 1, loginDays: 3,
      posts: [{title:'档案测试帖子', createdAt:Date.now()}],
      revisions: [{title:'档案测试修订', state:'approved', createdAt:Date.now()}]};
    await route.fulfill({response, json:data});
  });
  await page.reload();
  const archiveCard = page.locator('[aria-labelledby="archive-footprint-title"]');
  await archiveCard.getByText('公开帖子').waitFor();
  assert.match(await archiveCard.innerText(), /2[\s\S]*公开帖子[\s\S]*1[\s\S]*已通过修订[\s\S]*3[\s\S]*登录天数/);
  await archiveCard.locator('summary').click();
  await archiveCard.getByText('档案测试帖子').waitFor({state:'visible'});
  await archiveCard.getByText(/档案测试修订/).waitFor({state:'visible'});
  await page.unroute('**/api/v1/profile/hub');
  for (const width of [1440, 861, 390]) {
    await checkNavigation('/', width, true);
    await checkNavigation('/help/', width, true);
  }
  assert.deepEqual(errors, []);
  console.log('PASS local D1 data, links, deletion, responsive tabs');
} finally { await browser.close(); }
