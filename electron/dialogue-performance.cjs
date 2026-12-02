'use strict';

const {readFileSync} = require('node:fs');
const path = require('node:path');

const SKILL_TEMPLATE = readFileSync(
  path.join(__dirname, 'skills', 'dialogue-performance', 'SKILL.md'),
  'utf8',
)
  .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '')
  .trim();

const EXPRESSIONS = new Set([
  'none',
  'happy',
  'surprise',
  'confused',
  'shy_talking',
  'flustered',
  'embarrassed',
  'pout',
  'angry',
  'heart',
  'broken_heart',
]);

const BUILTIN_MOTIONS = [
  ['nod_gentle', '轻缓点头：表示认可、理解、答应或温和回应'],
  ['head_tilt', '微歪头：带着好奇、倾听或轻声反问'],
  ['glance_thoughtful', '侧目凝思后回望：思考问题、回忆细节或斟酌措辞'],
  ['shake_gentle', '克制轻摇头：温和否定、纠正偏差或表示不必勉强'],
  ['courtesy_bow', '优雅微欠身：礼貌问候、致谢、道别或郑重回应'],
  ['hand_chest', '右手轻置胸前：认真说明观点、表达关切或诚恳陈述'],
  ['wave_soft', '轻柔抬手示意：打招呼、告别或轻快回应'],
  ['relax_sigh', '轻舒一口气：放松下来、无奈轻叹或安慰对方别紧张'],
  ['lean_attentive', '微倾身倾听：专注听对方倾诉或深入讨论'],
];

const BUILTIN_MOTION_IDS = new Set(['none', ...BUILTIN_MOTIONS.map(([id]) => id)]);

function buildMotionListText(customMotions = []) {
  const lines = BUILTIN_MOTIONS.map(([id, desc]) => `   - "${id}"：${desc}`);
  for (const item of customMotions) {
    if (item?.actionId && item?.name) {
      lines.push(`   - "${item.actionId}"：自定义动作「${item.name}」（${item.triggerHint || '动作编辑器录制'}）`);
    }
  }
  lines.push('   - "none"：保持自然呼吸站姿');
  return lines.join('\n');
}

function dialogueSkillPrompt({customMotions = [], includeBlackboard = false} = {}) {
  const skillBody = SKILL_TEMPLATE.replace('{{MOTION_OPTIONS}}', buildMotionListText(customMotions));
  if (includeBlackboard) {
    return skillBody + '\n\n请在返回的同一个 JSON 对象中同时保留上述 `motion`、`expression`、`handbook` 字段（置于 `zh`、`ja` 之后）。';
  }
  return (
    skillBody +
    '\n\n输出要求：只返回一个 JSON 对象，格式为 {"zh":"完整的简体中文回答","ja":"语义一致、自然的日语回答","motion":"动作ID","expression":"表情ID","handbook":null}，不要 Markdown 代码围栏。两个版本都使用上述角色的语气；日文是可直接朗读的自然日语，适当使用假名。'
  );
}

function cleanJsonObject(raw) {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/<(think|thinking|reasoning|analysis)>[\s\S]*?<\/\1>/gi, '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  if (!cleaned.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function inferExpressionFromText(zh = '', userText = '') {
  const text = String(zh || '').trim();
  const ask = String(userText || '').trim();
  if (!text) return 'none';
  if (/心碎|心痛|难过|遗憾|可惜|胸が痛/u.test(text)) return 'broken_heart';
  if (/(?:喜欢你|很珍惜|最重要|生日快乐|おめでとう|happy birthday)/iu.test(text) || /生日|纪念日/u.test(ask)) return 'happy';
  if (/(?:害羞|不好意思|别这么夸|照れる|恥ずかしい)/u.test(text)) return 'shy_talking';
  if (/(?:慌|手忙脚乱|糟了|しまった|焦っ)/u.test(text)) return 'flustered';
  if (/(?:尴尬|无奈|真是拿你没办法|気まずい)/u.test(text)) return 'embarrassed';
  if (/^(?:哼|真是的|もう)[，、,…。！!\s]/u.test(text) || /(?:不许熬夜|太勉强|别偷懒)/u.test(text)) return 'pout';
  if (/(?:生气|不可理喻|太过分|严肃批评)/u.test(text)) return 'angry';
  if (/^(?:诶|欸|咦|哎呀|居然|竟然|没想到|えっ|まさか)/u.test(text)) return 'surprise';
  if (/[？?][”’」』\s]*$/u.test(text) || /(?:为什么|怎么会|难道|どういうこと)/u.test(text)) return 'confused';
  if (/(?:谢谢|感谢|太好了|不错|做得好|恭喜|欢迎|辛苦了|喝杯茶)/u.test(text)) return 'happy';
  return 'none';
}

function chooseVariedMotion({expression = 'none', zh = '', userText = '', validMotions, recentMotions = [], random = Math.random}) {
  const candidates = [];
  const add = (...ids) => {
    for (const id of ids) {
      if (validMotions.has(id) && !candidates.includes(id)) candidates.push(id);
    }
  };
  const combined = `${userText}\n${zh}`;
  if (/^(?:你好|早安|早上好|晚上好|午安|初次见面|谢谢|感谢|辛苦了|再见|晚安)/u.test(combined)) {
    add('courtesy_bow', 'wave_soft', 'nod_gentle');
  }
  if (expression === 'confused' || /[？?][”’」』\s]*$/u.test(zh)) {
    add('head_tilt', 'glance_thoughtful', 'lean_attentive');
  } else if (expression === 'pout' || expression === 'angry' || /(?:不行|不要|不是这样|未必|并非)/u.test(zh)) {
    add('shake_gentle', 'relax_sigh', 'hand_chest');
  } else if (expression === 'shy_talking' || expression === 'embarrassed' || expression === 'flustered') {
    add('glance_thoughtful', 'relax_sigh', 'head_tilt');
  } else if (expression === 'happy' || expression === 'heart') {
    add('nod_gentle', 'hand_chest', 'wave_soft');
  } else if (expression === 'surprise') {
    add('lean_attentive', 'head_tilt', 'hand_chest');
  }
  // General conversational pool so every dialogue turn can naturally vary posture.
  add('nod_gentle', 'glance_thoughtful', 'hand_chest', 'head_tilt', 'lean_attentive', 'relax_sigh');
  for (const id of validMotions) {
    if (id.startsWith('custom:')) candidates.unshift(id);
  }
  const recentSet = new Set(recentMotions.slice(-2));
  const fresh = candidates.filter(id => !recentSet.has(id));
  const pool = fresh.length ? fresh : candidates;
  if (!pool.length) return 'none';
  // Pick among top 3 fitting candidates with weighted randomness for organic variety.
  const top = pool.slice(0, Math.min(3, pool.length));
  return top[Math.floor(random() * top.length)] || top[0];
}

function resolveDialoguePerformance({raw = '', zh = '', userText = '', customMotions = [], recentMotions = [], random = Math.random} = {}) {
  const validMotions = new Set([...BUILTIN_MOTION_IDS, ...customMotions.map(item => item?.actionId).filter(Boolean)]);
  const parsed = cleanJsonObject(raw);

  let expression = typeof parsed?.expression === 'string' && EXPRESSIONS.has(parsed.expression)
    ? parsed.expression
    : '';
  let motion = typeof parsed?.motion === 'string' && validMotions.has(parsed.motion)
    ? parsed.motion
    : '';

  if (!expression) {
    expression = inferExpressionFromText(zh, userText);
  }

  // Avoid repeating the exact same motion back-to-back even if the LLM picked the same favourite.
  const lastMotion = recentMotions.at(-1);
  if (!motion || (motion !== 'none' && motion === lastMotion && validMotions.size > 2 && random() < 0.7)) {
    motion = chooseVariedMotion({expression, zh, userText, validMotions, recentMotions, random});
  } else if (motion === 'none' && zh.trim().length >= 8 && random() < 0.65) {
    motion = chooseVariedMotion({expression, zh, userText, validMotions, recentMotions, random});
  }

  const rawStrength = Number(parsed?.motionStrength);
  const motionStrength = Number.isFinite(rawStrength)
    ? Math.max(0.6, Math.min(1.15, rawStrength))
    : (['surprise', 'happy', 'heart', 'pout', 'angry'].includes(expression) ? 1.0 : 0.85);

  return {
    motion: motion || 'none',
    motionStrength,
    expression: expression || 'none',
    handbookDraft: parsed?.handbook && typeof parsed.handbook === 'object' && !Array.isArray(parsed.handbook)
      ? parsed.handbook
      : null,
  };
}

module.exports = {
  EXPRESSIONS,
  BUILTIN_MOTIONS,
  BUILTIN_MOTION_IDS,
  dialogueSkillPrompt,
  resolveDialoguePerformance,
  inferExpressionFromText,
};
