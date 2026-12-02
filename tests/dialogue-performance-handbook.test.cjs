'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {
  dialogueSkillPrompt,
  resolveDialoguePerformance,
} = require('../electron/dialogue-performance.cjs');
const {DialogueMotionStore} = require('../electron/dialogue-motions.cjs');
const {CharacterHandbookStore, sanitizeDraftEntry} = require('../electron/character-handbook.cjs');
const {mainHarness} = require('./helpers/main-harness.cjs');

const ONE_PIXEL_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

test('dialogue performance skill parses LLM motion/expression and avoids immediate motion repetition', () => {
  const prompt = dialogueSkillPrompt({
    customMotions: [{actionId: 'custom:m-wave01', name: '轻挥手', triggerHint: '打招呼时触发'}],
  });
  assert.match(prompt, /custom:m-wave01/);
  assert.match(prompt, /"shy_talking"/);
  assert.match(prompt, /"handbook"/);

  const first = resolveDialoguePerformance({
    raw: JSON.stringify({
      zh: '既然你都准备好了，那就祝你开题顺利。',
      ja: '準備ができたなら、うまくいくよう願っているわ。',
      motion: 'nod_gentle',
      expression: 'happy',
      handbook: null,
    }),
    zh: '既然你都准备好了，那就祝你开题顺利。',
    userText: '明天我要开题答辩了',
    recentMotions: [],
    random: () => 0.1,
  });
  assert.equal(first.expression, 'happy');
  assert.equal(first.motion, 'nod_gentle');

  const second = resolveDialoguePerformance({
    raw: JSON.stringify({
      zh: '不用太紧张，喝口热茶休息一下吧。',
      ja: '緊張しすぎないで、温かいお茶でも飲んで休んで。',
      motion: 'nod_gentle',
      expression: 'happy',
    }),
    zh: '不用太紧张，喝口热茶休息一下吧。',
    userText: '还是有点紧张',
    recentMotions: ['nod_gentle'],
    random: () => 0.1,
  });
  assert.notEqual(second.motion, 'nod_gentle');
});

test('Motion Studio custom runtime motions persist atomically and validate structure', async t => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'yukino-dialogue-motions-'));
  t.after(() => fs.rm(tmp, {recursive: true, force: true}));

  const store = new DialogueMotionStore({fs, root: tmp});
  const validRuntime = {
    format: 'yukino-motion-runtime',
    version: 1,
    projectId: 'proj-1',
    name: '轻轻歪头示意',
    modelId: 'summer-uniform-v2',
    fps: 30,
    tracks: [
      {
        id: 't1',
        name: '头部',
        region: 'head',
        muted: false,
        solo: false,
        clips: [
          {
            id: 'c1',
            moduleId: 'headTilt',
            start: 0,
            sourceIn: 0,
            sourceOut: 2,
            speed: 1,
            loops: 1,
            stretch: null,
            blendIn: 0.2,
            blendOut: 0.2,
            weight: 1,
            mode: 'override',
            parameters: {},
          },
        ],
      },
    ],
    modules: [
      {
        id: 'headTilt',
        procedure: 'headTilt',
        kind: 'procedural',
        version: 1,
        name: '歪头',
        region: 'head',
        duration: 2,
        parameters: [],
      },
    ],
  };

  const saved = await store.save({name: '轻轻歪头示意', runtimeJson: JSON.stringify(validRuntime)});
  assert.match(saved.actionId, /^custom:/);
  const listed = await store.list({includeRuntime: true});
  assert.equal(listed.length, 1);
  assert.equal(listed[0].name, '轻轻歪头示意');
  assert.equal(listed[0].runtime.format, 'yukino-motion-runtime');

  await assert.rejects(() => store.save({runtimeJson: '{"format":"wrong"}'}), /yukino-motion-runtime/);
});

test('CharacterHandbookStore records real turns, stores photos separately, and curates via character persona', async t => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'yukino-handbook-'));
  t.after(() => fs.rm(tmp, {recursive: true, force: true}));

  const store = new CharacterHandbookStore({fs, resolveRoot: () => tmp, now: () => Date.UTC(2026, 11, 2)});
  const photoRef = await store.savePhotoFromDataUrl(ONE_PIXEL_PNG, '生日蛋糕');
  const entry = sanitizeDraftEntry(
    {
      title: '你的生日微光',
      tag: '纪念日',
      mood: 'happy',
      monologue: '今天听你说起生日，顺手把这张照片留在了书页里。新的一岁，也请继续保重身体。',
    },
    {
      userText: '今天是我的生日，给你看我拍的蛋糕！',
      assistantText: '生日快乐。愿望不必贪多，能脚踏实地实现就好。',
      messageId: 'msg-bday-1',
      conversationId: 'conv-1',
      photoRef,
      now: Date.UTC(2026, 11, 2),
    },
  );
  await store.appendEntry('yukino', entry);
  // Duplicate messageId must be ignored
  assert.equal(await store.appendEntry('yukino', entry), null);

  const book = await store.getBook('yukino');
  assert.equal(book.total, 1);
  assert.equal(book.pages[0].title, '你的生日微光');
  assert.equal(book.pages[0].dateLabel, '2026-12-02');
  assert.match(book.pages[0].photoDataUrl, /^data:image\/png;base64,/);

  const counts = await store.getCounts(['yukino', 'other']);
  assert.deepEqual(counts, {yukino: 1, other: 0});
});

test('main chat pipeline returns API performance cues and records important handbook entries without extra chat calls', async () => {
  const profile = {id: 'provider', base: 'https://example.test/v1', model: 'provider-model'};
  const state = {
    profiles: [profile],
    activeProfile: profile.id,
    activeCharacter: 'yukino',
    activeConversation: 'conv-bday',
    conversations: [],
    persona: '',
    translationMode: 'api',
    autoMemory: false,
  };
  const app = await mainHarness({
    state,
    reply: {
      zh: '生日快乐。既然特意提起了，今天就不催你赶进度了。',
      ja: 'お誕生日おめでとう。せっかくの日だから、今日は急かさないでおくわ。',
      motion: 'courtesy_bow',
      expression: 'happy',
      handbook: {
        title: '冬日里的生日祝愿',
        tag: '纪念日',
        mood: 'happy',
        monologue: '他今天提起了自己的生日。虽然平时总说些冷淡的话，但这一天还是值得认真记下一笔。',
      },
    },
  });

  const result = await app.invoke('chat', {
    id: 'turn-bday-1',
    profileId: profile.id,
    messages: [{role: 'user', content: '雪乃，今天是我的生日！'}],
  });
  assert.equal(result.ok, true);
  assert.equal(result.performance.motion, 'courtesy_bow');
  assert.equal(result.performance.expression, 'happy');
  assert.equal(app.transport.length, 1);

  for (let i = 0; i < 20 && !app.sent.some(e => e.channel === 'handbook-updated'); i++) {
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  const book = await app.invoke('handbook-get', 'yukino');
  assert.equal(book.total, 1);
  assert.equal(book.pages[0].title, '冬日里的生日祝愿');
  assert.equal(book.pages[0].quoteUser, '雪乃，今天是我的生日！');
});

test('all 9 approved V2 Yukino outfits bind Blender anime reactions cleanly', async () => {
  const {ANIME_REACTION_IDS} = await import('../src/ui/anime-reactions/index.mjs');
  const anchorSrc = await fs.readFile(path.join(__dirname, '../src/ui/anime-reactions/anchor.mjs'), 'utf8');
  const morphsSrc = await fs.readFile(path.join(__dirname, '../src/ui/anime-reactions/morphs.mjs'), 'utf8');
  const indexSrc = await fs.readFile(path.join(__dirname, '../src/ui/anime-reactions/index.mjs'), 'utf8');
  const catalog = require('../resources/character-models.json');
  const v2Models = catalog.models.filter(m => m.approvedV2 && m.ready);
  assert.equal(v2Models.length, 9);
  assert.equal(ANIME_REACTION_IDS.length, 10);

  for (const entry of v2Models) {
    assert.ok(indexSrc.includes(entry.sha256), `index.mjs must register V2 sha256 for ${entry.id}`);
    assert.ok(morphsSrc.includes(`'${entry.faceChannel}'`), `morphs.mjs must map V2 faceChannel ${entry.faceChannel}`);
    assert.ok(anchorSrc.includes(`'${entry.faceChannel}'`), `anchor.mjs must map V2 skin material for ${entry.faceChannel}`);
  }
});
