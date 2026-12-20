export type SfxKind = 'hotspot' | 'quarter_complete' | 'tier_up';

export const SFX_MUTE_STORAGE_KEY = 'z2e_sfx_muted';

type AudioContextCtor = new () => AudioContext;

let memoryMuted: boolean | null = null;
let cachedCtor: AudioContextCtor | null = null;
let cachedCtx: AudioContext | null = null;

export function isSfxMuted(): boolean {
  try {
    const raw = globalThis.localStorage?.getItem(SFX_MUTE_STORAGE_KEY);
    if (raw === '1') {
      memoryMuted = true;
      return true;
    }
    if (raw === '0') {
      memoryMuted = false;
      return false;
    }
  } catch {
    // Ignore storage access errors (Node, private mode, sandboxed iframe).
  }
  return memoryMuted ?? false;
}

export function setSfxMuted(muted: boolean): boolean {
  memoryMuted = muted;
  try {
    globalThis.localStorage?.setItem(SFX_MUTE_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage write errors and keep the in-memory preference.
  }
  return muted;
}

function getAudioContext(): AudioContext | null {
  try {
    const g = globalThis as typeof globalThis & {
      webkitAudioContext?: AudioContextCtor;
    };
    const Ctor = g.AudioContext ?? g.webkitAudioContext;
    if (typeof Ctor !== 'function') return null;

    if (cachedCtor !== Ctor || !cachedCtx) {
      cachedCtx = new Ctor();
      cachedCtor = Ctor;
    }
    if (cachedCtx.state === 'suspended') {
      void cachedCtx.resume().catch(() => {});
    }
    return cachedCtx;
  } catch {
    return null;
  }
}

function scheduleNote(
  ctx: AudioContext,
  frequency: number,
  startOffset: number,
  duration: number,
  peakGain: number,
  type: OscillatorType,
): void {
  const startAt = ctx.currentTime + startOffset;
  const endAt = startAt + duration;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, startAt);

  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(peakGain, startAt + Math.min(0.012, duration * 0.25));
  gain.gain.linearRampToValueAtTime(0.0001, endAt);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(endAt + 0.01);
}

export function playSfx(kind: SfxKind): boolean {
  if (isSfxMuted()) return false;
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;

    switch (kind) {
      case 'hotspot':
        scheduleNote(ctx, 660, 0, 0.055, 0.035, 'triangle');
        return true;
      case 'quarter_complete':
        scheduleNote(ctx, 523.25, 0, 0.09, 0.04, 'sine');
        scheduleNote(ctx, 659.25, 0.075, 0.11, 0.04, 'sine');
        return true;
      case 'tier_up':
        // Offset slightly so it separates cleanly right after quarter_complete.
        scheduleNote(ctx, 523.25, 0.12, 0.11, 0.045, 'triangle');
        scheduleNote(ctx, 659.25, 0.22, 0.11, 0.045, 'triangle');
        scheduleNote(ctx, 783.99, 0.32, 0.18, 0.045, 'triangle');
        return true;
    }
  } catch {
    return false;
  }
}
