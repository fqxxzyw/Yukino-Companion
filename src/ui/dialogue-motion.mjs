import {Euler, MathUtils, Quaternion} from 'three';

// Restrained, lady-like dialogue gestures that layer additively over any
// outfit's standing/idle pose (including V2 outfits that only ship Idle_Breathe)
// plus runtime playback of user-saved Motion Editor (`yukino-motion-runtime`) actions.
export const BUILTIN_DIALOGUE_MOTIONS = Object.freeze([
  'nod_gentle',
  'head_tilt',
  'glance_thoughtful',
  'shake_gentle',
  'courtesy_bow',
  'hand_chest',
  'wave_soft',
  'relax_sigh',
  'lean_attentive',
]);

const BONE_ALIASES = {
  spine: ['spine', 'J_Bip_C_Spine'],
  chest: ['chest', 'J_Bip_C_Chest'],
  upperChest: ['upperChest', 'J_Bip_C_UpperChest'],
  neck: ['neck', 'J_Bip_C_Neck'],
  head: ['head', 'J_Bip_C_Head'],
  leftShoulder: ['leftShoulder', 'J_Bip_L_Shoulder'],
  leftUpperArm: ['leftUpperArm', 'J_Bip_L_UpperArm'],
  leftLowerArm: ['leftLowerArm', 'J_Bip_L_LowerArm'],
  leftHand: ['leftHand', 'J_Bip_L_Hand'],
  rightShoulder: ['rightShoulder', 'J_Bip_R_Shoulder'],
  rightUpperArm: ['rightUpperArm', 'J_Bip_R_UpperArm'],
  rightLowerArm: ['rightLowerArm', 'J_Bip_R_LowerArm'],
  rightHand: ['rightHand', 'J_Bip_R_Hand'],
};

const smooth = (a, b, x) => {
  const q = MathUtils.clamp((x - a) / Math.max(1e-6, b - a), 0, 1);
  return q * q * (3 - 2 * q);
};

function bell(progress, fadeIn = 0.24, fadeOut = 0.28) {
  return smooth(0, fadeIn, progress) * (1 - smooth(1 - fadeOut, 1, progress));
}

function findBone(scene, vrm, key) {
  const humanoid = vrm?.humanoid?.getRawBoneNode?.(key);
  if (humanoid) return humanoid;
  for (const name of BONE_ALIASES[key] || [key]) {
    const found = scene.getObjectByName(name);
    if (found?.isBone) return found;
  }
  return null;
}

function sampleBuiltinGesture(id, time) {
  const deg = MathUtils.degToRad;
  switch (id) {
    case 'nod_gentle': {
      const duration = 2.1, p = MathUtils.clamp(time / duration, 0, 1);
      const env = bell(p, 0.18, 0.26);
      const pulse = Math.sin(p * Math.PI * 2.0) * 0.65 + Math.max(0, Math.sin(p * Math.PI));
      const pitch = deg(6.8) * env * pulse;
      return {duration, rotations: {neck: [pitch * 0.35, 0, 0], head: [pitch * 0.65, 0, 0]}};
    }
    case 'head_tilt': {
      const duration = 2.8, p = MathUtils.clamp(time / duration, 0, 1);
      const env = bell(p, 0.26, 0.3);
      return {
        duration,
        rotations: {
          neck: [deg(1.4) * env, deg(-2.0) * env, deg(2.6) * env],
          head: [deg(1.8) * env, deg(-2.8) * env, deg(6.4) * env],
        },
      };
    }
    case 'glance_thoughtful': {
      const duration = 3.2, p = MathUtils.clamp(time / duration, 0, 1);
      const env = bell(p, 0.24, 0.3);
      const sway = Math.sin(p * Math.PI * 1.15);
      return {
        duration,
        rotations: {
          chest: [deg(1.2) * env, deg(-2.2) * env, 0],
          neck: [deg(2.5) * env, deg(-5.5) * env * sway, deg(1.5) * env],
          head: [deg(3.2) * env, deg(-8.5) * env * sway, deg(2.2) * env],
        },
      };
    }
    case 'shake_gentle': {
      const duration = 2.4, p = MathUtils.clamp(time / duration, 0, 1);
      const env = bell(p, 0.2, 0.28);
      const yaw = Math.sin(p * Math.PI * 3.0) * deg(6.2) * env;
      return {
        duration,
        rotations: {
          neck: [deg(1.5) * env, yaw * 0.35, 0],
          head: [deg(1.8) * env, yaw * 0.65, 0],
        },
      };
    }
    case 'courtesy_bow': {
      const duration = 3.1, p = MathUtils.clamp(time / duration, 0, 1);
      const env = bell(p, 0.28, 0.34);
      return {
        duration,
        rotations: {
          spine: [deg(4.2) * env, 0, 0],
          chest: [deg(4.6) * env, 0, 0],
          neck: [deg(3.8) * env, 0, 0],
          head: [deg(4.4) * env, 0, 0],
        },
      };
    }
    case 'hand_chest': {
      const duration = 3.2, p = MathUtils.clamp(time / duration, 0, 1);
      const env = bell(p, 0.26, 0.32);
      const micro = 1 + 0.06 * Math.sin(p * Math.PI * 2);
      return {
        duration,
        rotations: {
          chest: [deg(1.2) * env, deg(1.8) * env, 0],
          neck: [deg(1.6) * env, deg(1.5) * env, deg(-1.6) * env],
          rightUpperArm: [deg(-16) * env, deg(10) * env, deg(-11) * env],
          rightLowerArm: [deg(-38) * env * micro, deg(18) * env, deg(-18) * env],
          rightHand: [deg(-6) * env, deg(8) * env, deg(-8) * env],
        },
      };
    }
    case 'wave_soft': {
      const duration = 2.9, p = MathUtils.clamp(time / duration, 0, 1);
      const lift = bell(p, 0.24, 0.26);
      const stage = MathUtils.clamp((p - 0.2) / 0.6, 0, 1);
      const swing = Math.sin(Math.PI * 2 * 2.5 * stage) * Math.sin(Math.PI * stage);
      return {
        duration,
        rotations: {
          head: [0, deg(2.0) * lift, deg(-3.0) * lift],
          rightUpperArm: [deg(-14) * lift, 0, deg(-24) * lift],
          rightLowerArm: [deg(-26) * lift, 0, deg(-(68 * lift + swing * 8))],
          rightHand: [0, deg(-swing * 5), deg(-swing * 11)],
        },
      };
    }
    case 'relax_sigh': {
      const duration = 3.0, p = MathUtils.clamp(time / duration, 0, 1);
      const inhale = smooth(0, 0.34, p) * (1 - smooth(0.34, 0.85, p));
      const settle = smooth(0.32, 0.62, p) * (1 - smooth(0.75, 1.0, p));
      return {
        duration,
        rotations: {
          chest: [deg(-2.4 * inhale + 2.2 * settle), 0, 0],
          leftShoulder: [0, 0, deg(-2.0 * inhale + 1.6 * settle)],
          rightShoulder: [0, 0, deg(2.0 * inhale - 1.6 * settle)],
          neck: [deg(2.6 * settle), 0, 0],
          head: [deg(3.0 * settle), 0, 0],
        },
      };
    }
    case 'lean_attentive': {
      const duration = 3.0, p = MathUtils.clamp(time / duration, 0, 1);
      const env = bell(p, 0.26, 0.32);
      return {
        duration,
        rotations: {
          spine: [deg(2.6) * env, 0, 0],
          chest: [deg(2.4) * env, 0, 0],
          neck: [deg(-1.8) * env, 0, deg(2.0) * env],
          head: [deg(-2.2) * env, 0, deg(2.8) * env],
        },
      };
    }
    default:
      return null;
  }
}

function sampleKeyList(keys, time, isQuat) {
  if (!Array.isArray(keys) || !keys.length) return null;
  if (time <= keys[0].time) return keys[0].value;
  if (time >= keys[keys.length - 1].time) return keys[keys.length - 1].value;
  let lo = 0, hi = keys.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (keys[mid].time > time) hi = mid;
    else lo = mid;
  }
  const a = keys[lo], b = keys[hi];
  if (a.interpolation === 'hold') return a.value;
  const rawT = (time - a.time) / Math.max(1e-6, b.time - a.time);
  const t = a.interpolation === 'smooth' ? smooth(0, 1, rawT) : rawT;
  if (isQuat) {
    const qa = new Quaternion().fromArray(a.value);
    const qb = new Quaternion().fromArray(b.value);
    qa.slerp(qb, t);
    return [qa.x, qa.y, qa.z, qa.w];
  }
  if (Array.isArray(a.value)) return a.value.map((v, idx) => MathUtils.lerp(v, b.value[idx], t));
  return MathUtils.lerp(a.value, b.value, t);
}

function sampleCustomRuntime(runtime, elapsed) {
  if (!runtime || !Array.isArray(runtime.tracks) || !Array.isArray(runtime.modules)) return null;
  const fps = runtime.fps || 30;
  let totalDuration = 0;
  const activeClips = [];
  for (const track of runtime.tracks) {
    if (track.muted) continue;
    for (const clip of track.clips || []) {
      const mod = runtime.modules.find(m => m.id === clip.moduleId);
      if (!mod) continue;
      const startSec = (clip.start || 0) / fps;
      const span = Math.max(0.05, ((clip.sourceOut - clip.sourceIn) / Math.max(0.05, clip.speed || 1)) * (clip.loops || 1));
      const dur = Number.isFinite(clip.stretch) && clip.stretch > 0 ? clip.stretch : span;
      totalDuration = Math.max(totalDuration, startSec + dur);
      activeClips.push({clip, mod, startSec, dur});
    }
  }
  if (!totalDuration || elapsed >= totalDuration) return null;
  const rotations = {};
  for (const {clip, mod, startSec, dur} of activeClips) {
    if (elapsed < startSec || elapsed > startSec + dur) continue;
    const localProgress = MathUtils.clamp((elapsed - startSec) / dur, 0, 1);
    const weight = (clip.weight ?? 1) * bell(localProgress, Math.min(0.35, (clip.blendIn || 0.18) / dur), Math.min(0.35, (clip.blendOut || 0.22) / dur));
    if (weight <= 1e-4) continue;
    const srcSpan = Math.max(0.01, clip.sourceOut - clip.sourceIn);
    const modTime = clip.sourceIn + ((localProgress * (clip.loops || 1)) % 1) * srcSpan;
    if (mod.kind === 'keyframes') {
      for (const ch of mod.channels || []) {
        if (ch.type !== 'rotation') continue;
        const val = sampleKeyList(ch.keys, modTime, true);
        if (val) rotations[ch.key] = {quat: new Quaternion().fromArray(val), weight};
      }
    } else if (mod.kind === 'procedural') {
      const mapped = {
        nod: 'nod_gentle',
        headTilt: 'head_tilt',
        waveRight: 'wave_soft',
        waveLeft: 'wave_soft',
        idle: 'relax_sigh',
      }[mod.procedure];
      if (mapped) {
        const sample = sampleBuiltinGesture(mapped, localProgress * 2.5);
        for (const [boneKey, angles] of Object.entries(sample?.rotations || {})) {
          rotations[boneKey] = {euler: angles.map(v => v * weight)};
        }
      }
    }
  }
  return {duration: totalDuration, customRotations: rotations};
}

export function bindDialogueMotion(gltf) {
  const scene = gltf?.scene;
  if (!scene) return null;
  const vrm = gltf?.userData?.vrm;
  const bones = new Map();
  for (const key of Object.keys(BONE_ALIASES)) {
    const bone = findBone(scene, vrm, key);
    if (bone) bones.set(key, bone);
  }
  if (!bones.size) return null;

  let active = null;
  let elapsed = 0;
  let saved = [];
  const tempEuler = new Euler(0, 0, 0, 'XYZ');
  const tempQuat = new Quaternion();
  const identity = new Quaternion();

  function restore() {
    for (let i = saved.length - 1; i >= 0; i--) {
      const {bone, quaternion} = saved[i];
      bone.quaternion.copy(quaternion);
    }
    saved = [];
  }

  function cancel() {
    restore();
    active = null;
    elapsed = 0;
  }

  function play(id, {strength = 1, customRuntime = null} = {}) {
    if (!id || id === 'none') return false;
    if (!customRuntime && !BUILTIN_DIALOGUE_MOTIONS.includes(id)) return false;
    restore();
    active = {id, strength: MathUtils.clamp(Number.isFinite(strength) ? strength : 1, 0.25, 1.25), customRuntime};
    elapsed = 0;
    return true;
  }

  function update(dt) {
    if (!active) return null;
    elapsed += Math.max(0, Math.min(0.1, Number.isFinite(dt) ? dt : 0));
    if (active.customRuntime) {
      const sample = sampleCustomRuntime(active.customRuntime, elapsed);
      if (!sample) {
        cancel();
        return null;
      }
      saved = [];
      for (const [key, spec] of Object.entries(sample.customRotations)) {
        const bone = bones.get(key);
        if (!bone) continue;
        saved.push({bone, quaternion: bone.quaternion.clone()});
        if (spec.quat) {
          tempQuat.copy(identity).slerp(spec.quat, MathUtils.clamp(spec.weight * active.strength, 0, 1));
          bone.quaternion.copy(spec.quat);
        } else if (spec.euler) {
          tempEuler.set(spec.euler[0] * active.strength, spec.euler[1] * active.strength, spec.euler[2] * active.strength);
          tempQuat.setFromEuler(tempEuler);
          bone.quaternion.multiply(tempQuat);
        }
      }
      return {id: active.id, elapsed};
    }

    const sample = sampleBuiltinGesture(active.id, elapsed);
    if (!sample || elapsed >= sample.duration) {
      cancel();
      return null;
    }
    saved = [];
    for (const [key, [rx, ry, rz]] of Object.entries(sample.rotations)) {
      const bone = bones.get(key);
      if (!bone) continue;
      saved.push({bone, quaternion: bone.quaternion.clone()});
      tempEuler.set(rx * active.strength, ry * active.strength, rz * active.strength);
      tempQuat.setFromEuler(tempEuler);
      bone.quaternion.multiply(tempQuat);
    }
    return {id: active.id, elapsed};
  }

  return {
    get active() { return Boolean(active); },
    get currentId() { return active?.id || ''; },
    play,
    update,
    restore,
    cancel,
  };
}
