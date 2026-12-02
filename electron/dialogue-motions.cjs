'use strict';

const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {writeAtomicJson} = require('./atomic-json.cjs');

const MAX_MOTIONS = 50;
const MAX_RUNTIME_BYTES = 512 * 1024;
const VALID_ID = /^[a-z0-9][a-z0-9_-]{1,63}$/i;

function sanitizeText(value, maxLength, fallback = '') {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return cleaned ? Array.from(cleaned).slice(0, maxLength).join('') : fallback;
}

function validateRuntimePayload(raw) {
  const text = typeof raw === 'string' ? raw : JSON.stringify(raw);
  if (!text || Buffer.byteLength(text, 'utf8') > MAX_RUNTIME_BYTES) {
    throw Error('动作数据为空或超过 512 KB 上限。');
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw Error('动作运行时 JSON 格式无效。');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw Error('动作数据结构无效。');
  if (parsed.format !== 'yukino-motion-runtime' || parsed.version !== 1) {
    throw Error('仅支持动作编辑器导出的 yukino-motion-runtime v1 格式。');
  }
  if (!Array.isArray(parsed.tracks) || !Array.isArray(parsed.modules) || !parsed.modules.length) {
    throw Error('当前时间线还没有可播放的动作片段，请先在时间线添加动作后再同步。');
  }
  const hasClips = parsed.tracks.some(track => !track?.muted && Array.isArray(track?.clips) && track.clips.length > 0);
  if (!hasClips) {
    throw Error('当前时间线轨道没有未静音的动作片段。');
  }
  return parsed;
}

class DialogueMotionStore {
  constructor({fs, root, now = () => Date.now()}) {
    this.fs = fs;
    this.root = root;
    this.now = now;
    this.queue = Promise.resolve();
  }

  catalogPath() {
    return path.join(this.root, 'catalog.json');
  }

  motionPath(id) {
    if (!VALID_ID.test(id)) throw Error('动作 ID 无效。');
    return path.join(this.root, `${id}.runtime.json`);
  }

  async readCatalog() {
    try {
      const raw = await this.fs.readFile(this.catalogPath(), 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed?.schemaVersion !== 1 || !Array.isArray(parsed.items)) return [];
      return parsed.items.filter(item => item && VALID_ID.test(item.id) && typeof item.name === 'string');
    } catch (error) {
      if (error?.code === 'ENOENT') return [];
      return [];
    }
  }

  async list({includeRuntime = false} = {}) {
    const items = await this.readCatalog();
    if (!includeRuntime) return items;
    const enriched = [];
    for (const item of items) {
      try {
        const raw = await this.fs.readFile(this.motionPath(item.id), 'utf8');
        enriched.push({...item, runtime: JSON.parse(raw)});
      } catch {
        // Skip unreadable orphan entries gracefully.
      }
    }
    return enriched;
  }

  async save({id, name, triggerHint = '', runtimeJson} = {}) {
    const runtime = validateRuntimePayload(runtimeJson);
    const cleanName = sanitizeText(name || runtime.name, 40, '自定义对话动作');
    const cleanHint = sanitizeText(triggerHint, 80, '日常交流自然触发');
    const targetId = (typeof id === 'string' && VALID_ID.test(id))
      ? id
      : 'm-' + randomUUID().slice(0, 12);

    const job = this.queue.then(async () => {
      await this.fs.mkdir(this.root, {recursive: true});
      const current = await this.readCatalog();
      const existingIndex = current.findIndex(item => item.id === targetId || item.name === cleanName);
      if (existingIndex < 0 && current.length >= MAX_MOTIONS) {
        throw Error(`自定义对话动作最多保存 ${MAX_MOTIONS} 个，请先清理旧动作。`);
      }
      const finalId = existingIndex >= 0 ? current[existingIndex].id : targetId;
      const entry = {
        id: finalId,
        actionId: `custom:${finalId}`,
        name: cleanName,
        triggerHint: cleanHint,
        modelId: sanitizeText(runtime.modelId, 80, ''),
        fps: runtime.fps || 30,
        updatedAt: this.now(),
      };
      await writeAtomicJson(this.fs, this.motionPath(finalId), JSON.stringify(runtime));
      const next = existingIndex >= 0
        ? current.map((item, idx) => (idx === existingIndex ? entry : item))
        : [entry, ...current];
      await writeAtomicJson(this.fs, this.catalogPath(), JSON.stringify({schemaVersion: 1, items: next}, null, 2));
      return entry;
    });
    this.queue = job.catch(() => {});
    return job;
  }

  remove(id) {
    const cleanId = String(id || '').replace(/^custom:/, '');
    if (!VALID_ID.test(cleanId)) throw Error('动作标识无效。');
    const job = this.queue.then(async () => {
      const current = await this.readCatalog();
      const next = current.filter(item => item.id !== cleanId);
      await this.fs.mkdir(this.root, {recursive: true});
      await writeAtomicJson(this.fs, this.catalogPath(), JSON.stringify({schemaVersion: 1, items: next}, null, 2));
      await this.fs.rm(this.motionPath(cleanId), {force: true}).catch(() => {});
      return {removed: current.length !== next.length, items: next};
    });
    this.queue = job.catch(() => {});
    return job;
  }
}

module.exports = {DialogueMotionStore, validateRuntimePayload};
