'use strict';

const {readFileSync} = require('node:fs');
const path = require('node:path');
const {createHash, randomUUID} = require('node:crypto');
const {writeAtomicJson} = require('./atomic-json.cjs');

const HANDBOOK_SKILL = readFileSync(
  path.join(__dirname, 'skills', 'character-handbook', 'SKILL.md'),
  'utf8',
)
  .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '')
  .trim();

const VALID_CHAR_ID = /^[a-zA-Z0-9_-]{1,80}$/;
const VALID_TAGS = new Set(['纪念日', '日常拾遗', '光影插页', '约定', '随想']);
const VALID_MOODS = new Set(['warm', 'happy', 'surprise', 'thoughtful', 'shy_talking']);
const VALID_LAYOUTS = new Set(['photo-top', 'photo-side', 'milestone', 'letter']);
const VALID_ACCENTS = new Set(['ice', 'warm', 'rose', 'sage', 'ink']);
const MAX_PAGES_PER_CHARACTER = 200;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

function cleanString(value, maxLength, fallback = '') {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
  return trimmed ? Array.from(trimmed).slice(0, maxLength).join('') : fallback;
}

function detectImageMime(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 16) return null;
  if (bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) {
    return {mime: 'image/png', ext: 'png'};
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return {mime: 'image/jpeg', ext: 'jpg'};
  }
  if (bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP') {
    return {mime: 'image/webp', ext: 'webp'};
  }
  return null;
}

function parseDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') throw Error('图片数据格式无效。');
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/i.exec(dataUrl.trim());
  if (!match) throw Error('仅支持 PNG、JPEG 或 WebP 格式的照片。');
  const bytes = Buffer.from(match[2], 'base64');
  if (!bytes.length || bytes.length > MAX_PHOTO_BYTES) {
    throw Error('照片大小不能超过 5 MiB。');
  }
  const detected = detectImageMime(bytes);
  if (!detected) throw Error('照片文件头校验未通过，请选择有效的图片文件。');
  return {bytes, mime: detected.mime, ext: detected.ext};
}

function shouldAutoDetectImportantTurn(userText = '', hasImage = false) {
  if (hasImage) return true;
  const text = String(userText || '');
  return /(?:生日|纪念日|周年|答辩|开题|毕业|录取|上岸|完赛|半马|全马|马拉松|获奖|拿到\s*offer|旅行|出发|约定|答应我|第一次|跨年|除夕|中秋|元旦)/iu.test(text);
}

function sanitizeDraftEntry(draft, {userText = '', assistantText = '', messageId = '', conversationId = '', photoRef = null, now = Date.now()} = {}) {
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) return null;
  const monologue = cleanString(draft.monologue, 320, '');
  if (monologue.length < 8) return null;
  const title = cleanString(draft.title, 24, photoRef ? '光影留痕' : '日常拾遗');
  const rawTag = cleanString(draft.tag, 12, '');
  const tag = VALID_TAGS.has(rawTag) ? rawTag : (photoRef ? '光影插页' : '日常拾遗');
  const rawMood = cleanString(draft.mood, 20, '');
  const mood = VALID_MOODS.has(rawMood) ? rawMood : 'warm';
  const rawLayout = cleanString(draft.layout, 20, '');
  const defaultLayout = photoRef ? 'photo-top' : (tag === '纪念日' ? 'milestone' : 'letter');
  const layout = VALID_LAYOUTS.has(rawLayout) ? rawLayout : defaultLayout;
  const rawAccent = cleanString(draft.accentColor, 16, '');
  const accentColor = VALID_ACCENTS.has(rawAccent) ? rawAccent : (tag === '纪念日' ? 'warm' : 'ice');
  const photoCaption = cleanString(draft.photoCaption, 24, '');
  return {
    id: 'page-' + randomUUID(),
    createdAt: now,
    dateLabel: new Date(now).toISOString().slice(0, 10),
    title,
    tag,
    mood,
    layout,
    accentColor,
    photoCaption,
    monologue,
    quoteUser: cleanString(userText, 180, ''),
    quoteAssistant: cleanString(assistantText, 220, ''),
    conversationId: cleanString(conversationId, 80, ''),
    messageId: cleanString(messageId, 80, ''),
    photo: photoRef || null,
  };
}

function parseJsonArrayFromModel(raw) {
  if (typeof raw !== 'string') return [];
  const cleaned = raw
    .replace(/<(think|thinking|reasoning|analysis)>[\s\S]*?<\/\1>/gi, '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  const match = cleaned.match(/\[[\s\S]*\]/);
  if (!match) return [];
  try {
    const arr = JSON.parse(match[0]);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

class CharacterHandbookStore {
  constructor({fs, resolveRoot, now = () => Date.now()}) {
    this.fs = fs;
    this.resolveRoot = resolveRoot;
    this.now = now;
    this.queue = Promise.resolve();
  }

  baseDir() {
    return this.resolveRoot();
  }

  bookPath(characterId) {
    if (!VALID_CHAR_ID.test(characterId || '')) throw Error('角色标识无效。');
    return path.join(this.baseDir(), `${characterId}.json`);
  }

  photoDir() {
    return path.join(this.baseDir(), 'photos');
  }

  async readRawBook(characterId) {
    try {
      const raw = await this.fs.readFile(this.bookPath(characterId), 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed?.schemaVersion !== 1 || !Array.isArray(parsed.pages)) return {schemaVersion: 1, characterId, pages: []};
      return {schemaVersion: 1, characterId, pages: parsed.pages};
    } catch (error) {
      if (error?.code === 'ENOENT') return {schemaVersion: 1, characterId, pages: []};
      return {schemaVersion: 1, characterId, pages: []};
    }
  }

  async savePhotoFromDataUrl(dataUrl, caption = '') {
    const {bytes, mime, ext} = parseDataUrl(dataUrl);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const filename = `${sha256}.${ext}`;
    const dir = this.photoDir();
    await this.fs.mkdir(dir, {recursive: true});
    const target = path.join(dir, filename);
    try {
      await this.fs.access(target);
    } catch {
      await this.fs.writeFile(target, bytes);
    }
    return {
      filename,
      sha256,
      mime,
      bytes: bytes.length,
      caption: cleanString(caption, 80, ''),
    };
  }

  async savePhotoFromFile(filePath, caption = '') {
    if (typeof filePath !== 'string' || !path.isAbsolute(filePath)) throw Error('请选择有效的本地图片文件。');
    const bytes = await this.fs.readFile(filePath);
    if (!bytes.length || bytes.length > MAX_PHOTO_BYTES) {
      throw Error('照片大小需在 5 MiB 以内。');
    }
    const detected = detectImageMime(bytes);
    if (!detected) throw Error('仅支持 PNG、JPEG 或 WebP 格式的照片。');
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const filename = `${sha256}.${detected.ext}`;
    const dir = this.photoDir();
    await this.fs.mkdir(dir, {recursive: true});
    const target = path.join(dir, filename);
    try {
      await this.fs.access(target);
    } catch {
      await this.fs.writeFile(target, bytes);
    }
    return {
      filename,
      sha256,
      mime: detected.mime,
      bytes: bytes.length,
      caption: cleanString(caption, 80, ''),
      dataUrl: `data:${detected.mime};base64,${bytes.toString('base64')}`,
    };
  }

  async hydratePage(page) {
    if (!page?.photo?.filename || !/^[a-f0-9]{64}\.(?:png|jpg|webp)$/i.test(page.photo.filename)) {
      return {...page, photoDataUrl: null};
    }
    try {
      const bytes = await this.fs.readFile(path.join(this.photoDir(), page.photo.filename));
      const detected = detectImageMime(bytes);
      if (!detected) return {...page, photoDataUrl: null};
      return {
        ...page,
        photoDataUrl: `data:${detected.mime};base64,${bytes.toString('base64')}`,
      };
    } catch {
      return {...page, photoDataUrl: null};
    }
  }

  async getBook(characterId) {
    const book = await this.readRawBook(characterId);
    const pages = await Promise.all(book.pages.map(page => this.hydratePage(page)));
    return {
      characterId,
      total: pages.length,
      pages,
    };
  }

  async getCounts(characterIds = []) {
    const counts = {};
    for (const id of characterIds) {
      if (!VALID_CHAR_ID.test(id || '')) continue;
      const book = await this.readRawBook(id);
      counts[id] = book.pages.length;
    }
    return counts;
  }

  appendEntry(characterId, entry) {
    if (!entry) return Promise.resolve(null);
    const job = this.queue.then(async () => {
      await this.fs.mkdir(this.baseDir(), {recursive: true});
      const book = await this.readRawBook(characterId);
      if (entry.messageId && book.pages.some(item => item.messageId && item.messageId === entry.messageId)) {
        return null;
      }
      const pages = [...book.pages, entry].slice(-MAX_PAGES_PER_CHARACTER);
      await writeAtomicJson(
        this.fs,
        this.bookPath(characterId),
        JSON.stringify({schemaVersion: 1, characterId, pages}, null, 2),
      );
      return this.hydratePage(entry);
    });
    this.queue = job.catch(() => {});
    return job;
  }

  appendEntries(characterId, entries = []) {
    const valid = entries.filter(Boolean);
    if (!valid.length) return Promise.resolve([]);
    const job = this.queue.then(async () => {
      await this.fs.mkdir(this.baseDir(), {recursive: true});
      const book = await this.readRawBook(characterId);
      const existingMsgIds = new Set(book.pages.map(p => p.messageId).filter(Boolean));
      const existingQuotes = new Set(book.pages.map(p => `${p.quoteUser}|${p.title}`));
      const added = [];
      for (const item of valid) {
        if (item.messageId && existingMsgIds.has(item.messageId)) continue;
        const sig = `${item.quoteUser}|${item.title}`;
        if (item.quoteUser && existingQuotes.has(sig)) continue;
        if (item.messageId) existingMsgIds.add(item.messageId);
        existingQuotes.add(sig);
        added.push(item);
      }
      if (!added.length) return [];
      const pages = [...book.pages, ...added].slice(-MAX_PAGES_PER_CHARACTER);
      await writeAtomicJson(
        this.fs,
        this.bookPath(characterId),
        JSON.stringify({schemaVersion: 1, characterId, pages}, null, 2),
      );
      return Promise.all(added.map(page => this.hydratePage(page)));
    });
    this.queue = job.catch(() => {});
    return job;
  }

  deletePage(characterId, pageId) {
    const cleanPageId = cleanString(pageId, 80, '');
    if (!cleanPageId) throw Error('书页标识无效。');
    const job = this.queue.then(async () => {
      await this.fs.mkdir(this.baseDir(), {recursive: true});
      const book = await this.readRawBook(characterId);
      const next = book.pages.filter(item => item.id !== cleanPageId);
      await writeAtomicJson(
        this.fs,
        this.bookPath(characterId),
        JSON.stringify({schemaVersion: 1, characterId, pages: next}, null, 2),
      );
      return {removed: next.length !== book.pages.length, total: next.length};
    });
    this.queue = job.catch(() => {});
    return job;
  }

  async curateConversation({characterId, personaPrompt, conversation, transport, settings, signal}) {
    if (!conversation || !Array.isArray(conversation.messages) || !conversation.messages.length) {
      throw Error('当前还没有可整理的真实对话内容，先和角色聊几句吧。');
    }
    const turns = [];
    const msgs = conversation.messages.filter(m => m && (m.content || m.zh) && m.status !== 'error');
    for (let i = 0; i < msgs.length; i++) {
      if (msgs[i].role === 'user') {
        const nextAssistant = msgs[i + 1]?.role === 'assistant' ? msgs[i + 1] : null;
        if (nextAssistant) {
          turns.push({
            turnIndex: turns.length,
            messageId: nextAssistant.id || msgs[i].id || '',
            userText: String(msgs[i].zh || msgs[i].content || '').slice(0, 500),
            assistantText: String(nextAssistant.zh || nextAssistant.content || '').slice(0, 600),
            image: typeof msgs[i].image === 'string' ? msgs[i].image : null,
          });
        }
      }
    }
    if (!turns.length) {
      throw Error('当前对话还没有完整的问答回合可供收录。');
    }
    const book = await this.readRawBook(characterId);
    const recordedIds = new Set(book.pages.map(p => p.messageId).filter(Boolean));
    const unrecorded = turns.filter(t => !t.messageId || !recordedIds.has(t.messageId)).slice(-20);
    if (!unrecorded.length) {
      return {added: [], total: book.pages.length, message: '这段对话中的重要片段已经收录在手账里了。'};
    }

    const digestPayload = unrecorded.map((t, idx) => ({
      turnIndex: idx,
      hasPhoto: Boolean(t.image),
      user: t.userText,
      character: t.assistantText,
    }));

    let raw = '';
    await transport({
      ...settings,
      signal,
      messages: [
        {
          role: 'system',
          content: `${personaPrompt}\n\n${HANDBOOK_SKILL}\n\n如果用户在本次手动请求整理，即使对话偏日常，也请从中挑选最值得留念的 1 至 3 个真实片段写入书页；但绝不编造对话之外的事实。`,
        },
        {
          role: 'user',
          content: `以下是我们真实发生的对话记录 JSON：\n${JSON.stringify(digestPayload)}`,
        },
      ],
      onToken: token => {
        raw += token;
        if (raw.length > 16000) throw Error('手账整理输出过长。');
      },
    });

    const items = parseJsonArrayFromModel(raw).slice(0, 3);
    const created = [];
    for (const item of items) {
      const idx = Number.isInteger(item?.turnIndex) && unrecorded[item.turnIndex] ? item.turnIndex : 0;
      const sourceTurn = unrecorded[idx];
      if (!sourceTurn) continue;
      let photoRef = null;
      if (sourceTurn.image) {
        try {
          photoRef = await this.savePhotoFromDataUrl(sourceTurn.image, item?.title || '');
        } catch {
          photoRef = null;
        }
      }
      const entry = sanitizeDraftEntry(item, {
        userText: sourceTurn.userText,
        assistantText: sourceTurn.assistantText,
        messageId: sourceTurn.messageId,
        conversationId: conversation.id || '',
        photoRef,
        now: this.now(),
      });
      if (entry) created.push(entry);
    }
    const added = await this.appendEntries(characterId, created);
    const latestBook = await this.readRawBook(characterId);
    return {
      added,
      total: latestBook.pages.length,
      message: added.length ? `已将 ${added.length} 页新记忆写入手账。` : '暂未提取到新的手账页。',
    };
  }

  async createPhotoInsertPage({characterId, filePath, dataUrl, note = '', conversation, personaPrompt, transport, settings, visionEnabled = false, signal}) {
    const savedPhoto = filePath
      ? await this.savePhotoFromFile(filePath, note)
      : {...await this.savePhotoFromDataUrl(dataUrl, note), dataUrl};

    const cleanNote = cleanString(note, 300, '');
    const recentContext = Array.isArray(conversation?.messages)
      ? conversation.messages
          .filter(m => m && (m.zh || m.content))
          .slice(-6)
          .map(m => `${m.role === 'user' ? '用户' : '我'}：${String(m.zh || m.content).slice(0, 180)}`)
          .join('\n')
      : '';

    const systemContent =
      `${personaPrompt}\n\n` +
      `用户把一张纪念照片贴进了你的实体角色手账，请以你的第一人称视角（“我”），为这页照片插页写一段 60 至 160 字的手账旁注随感。保持你原本的性格与克制细腻的笔触，只根据真实可见的照片或用户附言与近期真实对话来写，不要编造虚假事实。\n` +
      `只返回一个 JSON 对象：{"title":"不超过16字的插页标题","tag":"光影插页","mood":"warm","monologue":"你的第一人称插页随感"}`;

    const userPromptText = [
      cleanNote ? `用户附言：${cleanNote}` : '用户贴入了一张纪念照片。',
      recentContext ? `近期真实对话参考：\n${recentContext}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    let raw = '';
    const userMessageContent = visionEnabled && savedPhoto.dataUrl
      ? [
          {type: 'text', text: userPromptText},
          {type: 'image_url', image_url: {url: savedPhoto.dataUrl, detail: 'auto'}},
        ]
      : userPromptText;

    await transport({
      ...settings,
      signal,
      messages: [
        {role: 'system', content: systemContent},
        {role: 'user', content: userMessageContent},
      ],
      onToken: token => {
        raw += token;
        if (raw.length > 8000) throw Error('插页题字返回过长。');
      },
    });

    let draft = null;
    const cleaned = raw
      .replace(/<(think|thinking|reasoning|analysis)>[\s\S]*?<\/\1>/gi, '')
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '');
    try {
      draft = JSON.parse(cleaned);
    } catch {
      draft = {
        title: cleanNote ? cleanString(cleanNote, 14, '光影插页') : '光影留痕',
        tag: '光影插页',
        mood: 'warm',
        monologue: cleanString(cleaned, 240, '把这一刻的画面夹进书页里，留待日后翻阅。'),
      };
    }

    const {dataUrl: _omitDataUrl, ...photoMeta} = savedPhoto;
    const entry = sanitizeDraftEntry(
      {...draft, tag: VALID_TAGS.has(draft?.tag) ? draft.tag : '光影插页'},
      {
        userText: cleanNote || '（贴入了一张纪念照片）',
        assistantText: '',
        conversationId: conversation?.id || '',
        photoRef: photoMeta,
        now: this.now(),
      },
    );
    if (!entry) throw Error('角色未能完成插页题写，请重试。');
    const hydrated = await this.appendEntry(characterId, entry);
    return hydrated;
  }
}

module.exports = {
  HANDBOOK_SKILL,
  CharacterHandbookStore,
  sanitizeDraftEntry,
  shouldAutoDetectImportantTurn,
  parseDataUrl,
};
