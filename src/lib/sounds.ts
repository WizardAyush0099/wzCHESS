let audioCtx: AudioContext | null = null;

function ctx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!audioCtx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    return audioCtx;
  } catch {
    return null;
  }
}

type Tone = { freq: number; to?: number; dur: number; type?: OscillatorType; gain?: number; delay?: number };

function playTones(tones: Tone[], volume: number) {
  const ac = ctx();
  if (!ac) return;
  const master = ac.createGain();
  master.gain.value = Math.max(0, Math.min(1, volume)) * 0.55;
  master.connect(ac.destination);
  for (const t of tones) {
    const start = ac.currentTime + (t.delay ?? 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = t.type ?? 'sine';
    osc.frequency.setValueAtTime(t.freq, start);
    if (t.to) osc.frequency.exponentialRampToValueAtTime(Math.max(40, t.to), start + t.dur);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(t.gain ?? 0.25, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + t.dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + t.dur + 0.02);
  }
}

export type SoundKind = 'move' | 'capture' | 'check' | 'castle' | 'end' | 'illegal' | 'notify' | 'success' | 'fail';

export function playSound(kind: SoundKind, enabled: boolean, volume = 0.6) {
  if (!enabled) return;
  switch (kind) {
    case 'move':
      playTones([{ freq: 330, to: 220, dur: 0.075, type: 'triangle', gain: 0.32 }], volume);
      break;
    case 'capture':
      playTones([{ freq: 190, to: 95, dur: 0.12, type: 'square', gain: 0.18 }, { freq: 140, to: 70, dur: 0.14, type: 'triangle', gain: 0.34, delay: 0.015 }], volume);
      break;
    case 'check':
      playTones([{ freq: 660, dur: 0.11, type: 'triangle', gain: 0.28 }, { freq: 880, dur: 0.16, type: 'triangle', gain: 0.24, delay: 0.1 }], volume);
      break;
    case 'castle':
      playTones([{ freq: 300, to: 260, dur: 0.07, type: 'triangle', gain: 0.3 }, { freq: 260, to: 220, dur: 0.07, type: 'triangle', gain: 0.28, delay: 0.09 }], volume);
      break;
    case 'end':
      playTones([{ freq: 392, dur: 0.16, type: 'triangle', gain: 0.26 }, { freq: 523, dur: 0.18, type: 'triangle', gain: 0.25, delay: 0.14 }, { freq: 659, dur: 0.28, type: 'triangle', gain: 0.22, delay: 0.28 }], volume);
      break;
    case 'illegal':
      playTones([{ freq: 150, to: 120, dur: 0.12, type: 'sawtooth', gain: 0.1 }], volume);
      break;
    case 'notify':
      playTones([{ freq: 740, dur: 0.1, type: 'sine', gain: 0.2 }, { freq: 988, dur: 0.15, type: 'sine', gain: 0.18, delay: 0.09 }], volume);
      break;
    case 'success':
      playTones([{ freq: 523, dur: 0.11, type: 'triangle', gain: 0.26 }, { freq: 784, dur: 0.2, type: 'triangle', gain: 0.24, delay: 0.1 }], volume);
      break;
    case 'fail':
      playTones([{ freq: 240, to: 180, dur: 0.2, type: 'triangle', gain: 0.24 }], volume);
      break;
  }
}

export function haptic(pattern: number | number[], enabled: boolean) {
  if (!enabled) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // not supported
  }
}
