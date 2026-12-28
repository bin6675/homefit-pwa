import type { TimerPhase } from '../types';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  return audioCtx;
}

/**
 * Must be called synchronously inside a user gesture (e.g. Start button click)
 * so iOS Safari and Android Chrome unlock Web Audio playback.
 */
export function unlockAudio(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    // Silent tiny pulse to fully unlock iOS WebKit audio session
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Ignore audio initialization restrictions gracefully
  }
}

function playTone(
  frequency: number,
  durationSec: number,
  volume: number,
  delaySec = 0,
  type: OscillatorType = 'sine',
): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const startTime = ctx.currentTime + delaySec;
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startTime);

    gainNode.gain.setValueAtTime(0.0001, startTime);
    gainNode.gain.exponentialRampToValueAtTime(volume, startTime + 0.015);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.start(startTime);
    oscillator.stop(startTime + durationSec + 0.02);
  } catch {
    // Ignore errors when audio output is unavailable
  }
}

export function playCountdownBeep(secondsLeft: number): void {
  if (secondsLeft === 3 || secondsLeft === 2) {
    playTone(660, 0.11, 0.18, 0, 'sine');
  } else if (secondsLeft === 1) {
    playTone(880, 0.14, 0.22, 0, 'sine');
  }
}

export function playPhaseTransition(phase: TimerPhase): void {
  switch (phase) {
    case 'work':
      // Energetic rising double chime
      playTone(784, 0.12, 0.22, 0, 'triangle');
      playTone(1046.5, 0.22, 0.25, 0.11, 'triangle');
      break;
    case 'rest':
      // Calm descending tone
      playTone(659.25, 0.14, 0.18, 0, 'sine');
      playTone(523.25, 0.2, 0.16, 0.12, 'sine');
      break;
    case 'warmup':
      playTone(587.33, 0.16, 0.18, 0, 'sine');
      playTone(784, 0.2, 0.18, 0.13, 'sine');
      break;
    case 'cooldown':
      playTone(523.25, 0.18, 0.16, 0, 'sine');
      playTone(659.25, 0.26, 0.16, 0.15, 'sine');
      break;
  }
}

export function playWorkoutComplete(): void {
  playTone(523.25, 0.14, 0.22, 0, 'triangle');
  playTone(659.25, 0.14, 0.22, 0.12, 'triangle');
  playTone(783.99, 0.16, 0.24, 0.24, 'triangle');
  playTone(1046.5, 0.38, 0.28, 0.36, 'triangle');
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function speakKorean(text: string): void {
  if (!isSpeechSupported() || !text.trim()) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ko-KR';
    utterance.rate = 1.05;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const koreanVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ko'));
    if (koreanVoice) {
      utterance.voice = koreanVoice;
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    // Gracefully ignore speech synthesis failures on restricted devices
  }
}

export function cancelSpeech(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}
