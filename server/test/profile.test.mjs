import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {NodeD1} from '../dev/node-d1.mjs';
import {createTestApp} from './helpers.mjs';

async function setup() {
  const app = await createTestApp();
  const blog = new NodeD1(':memory:');
  blog.exec(await readFile(new URL('../dev/blog-schema.sql', import.meta.url), 'utf8'));
  app.env.BLOG_DB = blog;
  return {...app, blog};
}

test('profile hub aggregates both databases and only deletes the current user’s comments', async () => {
  const app = await setup();
  const owner = await app.register('owner@example.com');
  const other = await app.register('other@example.com');
  await app.call('/api/v1/progress/check-in', {method: 'POST', token: owner.accessToken});
  await app.blog.prepare('INSERT INTO posts(id, slug, title, category, content_md, created_at, updated_at) VALUES(?,?,?,?,?,?,?)').bind('p', 'article', '真实文章', '随笔', '内容', 100, 100).run();
  await app.blog.prepare('INSERT INTO bookmarks VALUES(?,?,?)').bind(owner.user.id, 'article', 101).run();
  await app.blog.prepare('INSERT INTO post_likes VALUES(?,?,?)').bind(owner.user.id, 'article', 102).run();
  await app.blog.prepare('INSERT INTO comments VALUES(?,?,?,?,?,?)').bind('my-comment', 'article', owner.user.id, '我', '真实评论', 103).run();
  await app.blog.prepare('INSERT INTO comments VALUES(?,?,?,?,?,?)').bind('other-comment', 'article', other.user.id, '他人', '私有评论', 104).run();
  const hub = await app.call('/api/v1/profile/hub', {token: owner.accessToken});
  assert.equal(hub.status, 200);
  assert.equal(hub.data.user.loginDays, 1);
  assert.notEqual(hub.data.user.email, owner.email);
  assert.equal(hub.data.companion.affection, 37);
  assert.equal(hub.data.companion.checkIns.length, 1);
  assert.ok(hub.data.companion.unlockedSkins.some((skin) => skin.kind === 'base'));
  assert.equal(hub.data.reading.bookmarks[0].title, '真实文章');
  assert.equal(hub.data.reading.likes[0].slug, 'article');
  assert.deepEqual(hub.data.reading.comments.map((entry) => entry.id), ['my-comment']);
  assert.deepEqual(hub.data.notes, []);
  assert.equal((await app.call('/api/v1/profile/comments/other-comment', {method: 'DELETE', token: owner.accessToken})).status, 404);
  assert.equal((await app.call('/api/v1/profile/comments/my-comment', {method: 'DELETE', token: owner.accessToken})).status, 200);
  assert.deepEqual((await app.call('/api/v1/profile/hub', {token: owner.accessToken})).data.reading.comments, []);
  assert.equal((await app.call('/api/v1/profile/hub')).status, 401);
  app.blog.close();
});

test('profile hub reports unavailable blog storage instead of pretending it is empty', async () => {
  const app = await setup();
  const owner = await app.register();
  app.env.BLOG_DB = undefined;
  const response = await app.call('/api/v1/profile/hub', {token: owner.accessToken});
  assert.equal(response.status, 503);
  assert.match(response.data.error.message, /阅读数据/);
  app.blog.close();
});

test('profile hub exposes only the authenticated user’s activity across three sites', async () => {
  const app=await setup();
  const archive=new NodeD1(':memory:');
  app.env.ARCHIVE_DB=archive;
  archive.exec(`CREATE TABLE posts (id TEXT,user_id TEXT,status TEXT,content TEXT,created_at INTEGER);
    CREATE TABLE archive_revisions (id TEXT,user_id TEXT,state TEXT,character_slug TEXT,title TEXT,created_at INTEGER);
    CREATE TABLE member_login_days (user_id TEXT,day TEXT);`);
  const owner=await app.register('archive-owner@example.com');
  const other=await app.register('archive-other@example.com');
  await archive.prepare('INSERT INTO posts VALUES (?,?,?,?,?)').bind('owner-post',owner.user.id,'published','本人公开记录',10).run();
  await archive.prepare('INSERT INTO posts VALUES (?,?,?,?,?)').bind('owner-hidden',owner.user.id,'hidden','已下架',11).run();
  await archive.prepare('INSERT INTO posts VALUES (?,?,?,?,?)').bind('other-post',other.user.id,'published','另一账号',12).run();
  await archive.prepare('INSERT INTO archive_revisions VALUES (?,?,?,?,?,?)').bind('owner-revision',owner.user.id,'approved','works','修订来源',13).run();
  await archive.prepare('INSERT INTO member_login_days VALUES (?,?)').bind(owner.user.id,'2026-11-29').run();
  const result=await app.call('/api/v1/profile/hub',{token:owner.accessToken});
  assert.equal(result.status,200);
  assert.deepEqual(result.data.archive.posts.map(item=>item.id),['owner-post']);
  assert.deepEqual(result.data.archive.revisions.map(item=>item.id),['owner-revision']);
  assert.deepEqual([result.data.archive.loginDays,result.data.archive.postCount,result.data.archive.revisionCount],[1,1,1]);
  archive.close();
  app.blog.close();
});

test('production domain cookie clears the legacy host cookie and issues a shared cookie', async () => {
  const app = await setup();
  const owner = await app.register('cookie@example.com');
  const request = new Request('https://yukino.fqxxzyw.cn/api/v1/auth/login', {
    method: 'POST', headers: {'content-type': 'application/json'},
    body: JSON.stringify({email: owner.email, password: owner.password, client: 'web'}),
  });
  const response = await app.api.handle(request);
  assert.equal(response.status, 200);
  const cookies = response.headers.getSetCookie();
  assert.equal(cookies.length, 2);
  assert.match(cookies[0], /Max-Age=0/);
  assert.doesNotMatch(cookies[0], /Domain=/);
  assert.match(cookies[1], /Domain=\.fqxxzyw\.cn/);
  assert.match(cookies[1], /HttpOnly/);
  app.blog.close();
});
