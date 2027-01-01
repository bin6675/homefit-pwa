import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { WorkoutMode } from '../types';
import {
  buildWorkoutTimeline,
  MODE_CONFIG,
  PHASE_THEMES,
  TOTAL_WORKOUT_SECONDS,
  type CircuitExercise,
} from '../data/workoutPlan';
import {
  cancelSpeech,
  isSpeechSupported,
  playCountdownBeep,
  playPhaseTransition,
  playWorkoutComplete,
  speakKorean,
  unlockAudio,
} from '../utils/audio';
import { isWakeLockSupported, ScreenWakeLockController } from '../utils/wakeLock';
import { formatMmSs } from '../utils/date';

interface WorkoutTimerModalProps {
  bonusExercise: CircuitExercise;
  mode: WorkoutMode;
  voiceEnabled: boolean;
  soundEnabled: boolean;
  workoutCompleted: boolean;
  onChangeMode: (mode: WorkoutMode) => void;
  onToggleVoice: (enabled: boolean) => void;
  onToggleSound: (enabled: boolean) => void;
  onWorkoutComplete: (mode: WorkoutMode) => void;
  onClose: () => void;
}

const RING_SIZE = 216;
const STROKE_WIDTH = 11;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function WorkoutTimerModal({
  bonusExercise,
  mode,
  voiceEnabled,
  soundEnabled,
  workoutCompleted,
  onChangeMode,
  onToggleVoice,
  onToggleSound,
  onWorkoutComplete,
  onClose,
}: WorkoutTimerModalProps) {
  const segments = useMemo(
    () => buildWorkoutTimeline(mode, bonusExercise),
    [mode, bonusExercise],
  );

  const [segmentIndex, setSegmentIndex] = useState(0);
  const [remainingMs, setRemainingMs] = useState<number>(() => segments[0].duration * 1000);
  const [isRunning, setIsRunning] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [showTimeline, setShowTimeline] = useState(false);

  const wakeLockRef = useRef<ScreenWakeLockController | null>(null);
  const lastTickRef = useRef<number | null>(null);
  const lastBeepSecRef = useRef<number | null>(null);
  const hasStartedOnceRef = useRef(false);

  const soundEnabledRef = useRef(soundEnabled);
  const voiceEnabledRef = useRef(voiceEnabled);
  const modeRef = useRef(mode);
  const segmentsRef = useRef(segments);
  const segmentIndexRef = useRef(segmentIndex);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    voiceEnabledRef.current = voiceEnabled;
    modeRef.current = mode;
    segmentsRef.current = segments;
    segmentIndexRef.current = segmentIndex;
  }, [soundEnabled, voiceEnabled, mode, segments, segmentIndex]);

  const currentSegment = segments[segmentIndex] ?? segments[0];
  const nextSegment = segments[segmentIndex + 1] ?? null;
  const theme = PHASE_THEMES[currentSegment.phase];

  const remainingSeconds = Math.ceil(remainingMs / 1000);
  const segmentProgress = Math.min(
    1,
    Math.max(0, 1 - remainingMs / (currentSegment.duration * 1000)),
  );
  const strokeDashoffset = CIRCUMFERENCE * (1 - segmentProgress);

  const totalElapsedSeconds = isFinished
    ? TOTAL_WORKOUT_SECONDS
    : currentSegment.startOffset + (currentSegment.duration - remainingMs / 1000);
  const totalRemainingSeconds = Math.max(0, TOTAL_WORKOUT_SECONDS - totalElapsedSeconds);
  const totalProgressPercent = Math.min(100, (totalElapsedSeconds / TOTAL_WORKOUT_SECONDS) * 100);

  const isPristine =
    !isRunning && !isFinished && segmentIndex === 0 && remainingMs === segments[0].duration * 1000;

  useEffect(() => {
    const controller = new ScreenWakeLockController();
    wakeLockRef.current = controller;

    const handleVisibility = () => {
      void controller.handleVisibilityChange().then((acquired) => {
        if (acquired) setWakeLockActive(true);
      });
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      void controller.release();
      cancelSpeech();
    };
  }, []);

  useEffect(() => {
    const controller = wakeLockRef.current;
    if (!controller) return;
    if (isRunning) {
      void controller.acquire().then((acquired) => setWakeLockActive(acquired));
    } else {
      void controller.release().then(() => setWakeLockActive(false));
    }
  }, [isRunning]);

  const announceSegment = useCallback((index: number, withTransitionTone: boolean) => {
    const seg = segmentsRef.current[index];
    if (!seg) return;
    if (withTransitionTone && soundEnabledRef.current) {
      playPhaseTransition(seg.phase);
    }
    if (voiceEnabledRef.current) {
      speakKorean(seg.speechText);
    }
  }, []);

  useEffect(() => {
    if (!isRunning) {
      lastTickRef.current = null;
      return;
    }

    lastTickRef.current = performance.now();

    const intervalId = window.setInterval(() => {
      const now = performance.now();
      const prev = lastTickRef.current ?? now;
      const delta = Math.min(now - prev, 1000);
      lastTickRef.current = now;

      setRemainingMs((prevMs) => {
        const nextMs = prevMs - delta;
        const nextSec = Math.ceil(nextMs / 1000);

        if (nextSec >= 1 && nextSec <= 3 && lastBeepSecRef.current !== nextSec) {
          lastBeepSecRef.current = nextSec;
          if (soundEnabledRef.current) {
            playCountdownBeep(nextSec);
          }
        }

        if (nextMs <= 0) {
          lastBeepSecRef.current = null;
          const nextIdx = segmentIndexRef.current + 1;
          const allSegments = segmentsRef.current;

          if (nextIdx < allSegments.length) {
            segmentIndexRef.current = nextIdx;
            setSegmentIndex(nextIdx);
            announceSegment(nextIdx, true);
            return allSegments[nextIdx].duration * 1000;
          } else {
            setIsRunning(false);
            setIsFinished(true);
            if (soundEnabledRef.current) {
              playWorkoutComplete();
            }
            if (voiceEnabledRef.current) {
              speakKorean('오늘의 3동작 홈트레이닝을 완주했습니다! 운동 완료가 자동 기록되었습니다.');
            }
            onWorkoutComplete(modeRef.current);
            return 0;
          }
        }

        return nextMs;
      });
    }, 100);

    return () => window.clearInterval(intervalId);
  }, [announceSegment, isRunning, onWorkoutComplete]);

  const handleSelectMode = (nextMode: WorkoutMode) => {
    if (nextMode === mode || isRunning) return;
    const nextTimeline = buildWorkoutTimeline(nextMode, bonusExercise);
    onChangeMode(nextMode);
    setSegmentIndex(0);
    segmentIndexRef.current = 0;
    setRemainingMs(nextTimeline[0].duration * 1000);
    setIsFinished(false);
    hasStartedOnceRef.current = false;
    lastBeepSecRef.current = null;
  };

  const handleTogglePlay = () => {
    if (isRunning) {
      setIsRunning(false);
      cancelSpeech();
      return;
    }

    unlockAudio();

    if (isFinished) {
      setSegmentIndex(0);
      segmentIndexRef.current = 0;
      setRemainingMs(segments[0].duration * 1000);
      setIsFinished(false);
      hasStartedOnceRef.current = true;
      lastBeepSecRef.current = null;
      announceSegment(0, true);
      setIsRunning(true);
      return;
    }

    if (!hasStartedOnceRef.current) {
      hasStartedOnceRef.current = true;
      announceSegment(segmentIndex, true);
    }
    setIsRunning(true);
  };

  const handleReset = () => {
    setIsRunning(false);
    setIsFinished(false);
    setSegmentIndex(0);
    segmentIndexRef.current = 0;
    setRemainingMs(segments[0].duration * 1000);
    hasStartedOnceRef.current = false;
    lastBeepSecRef.current = null;
    cancelSpeech();
  };

  const handleJumpToSegment = (targetIndex: number) => {
    if (targetIndex < 0 || targetIndex >= segments.length) return;
    unlockAudio();
    const target = segments[targetIndex];
    setSegmentIndex(targetIndex);
    segmentIndexRef.current = targetIndex;
    setRemainingMs(target.duration * 1000);
    setIsFinished(false);
    lastBeepSecRef.current = null;

    if (isRunning) {
      announceSegment(targetIndex, true);
    } else {
      hasStartedOnceRef.current = false;
    }
  };

  const handleClose = () => {
    setIsRunning(false);
    cancelSpeech();
    void wakeLockRef.current?.release();
    onClose();
  };

  return (
    <div
      id="workout-timer-modal-backdrop"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workout-timer-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isRunning) handleClose();
      }}
    >
      <div className="thin-scrollbar max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-white/10 bg-[#0E1525] p-5 shadow-2xl sm:rounded-3xl">
        {/* 헤더 */}
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3">
          <div className="min-w-0">
            <h2 id="workout-timer-modal-title" className="text-base font-bold text-white">
              오늘의 홈트 타이머
            </h2>
            <p className="mt-0.5 truncate text-xs text-slate-400">
              팔굽혀펴기 · 스쿼트 · +1 {bonusExercise.title} (3세트 · 10분)
            </p>
          </div>
          <button
            id="close-timer-modal-btn"
            type="button"
            onClick={handleClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white"
            aria-label="타이머 닫기"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 모드 & 오디오 컨트롤 */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
          <div
            className="inline-flex rounded-2xl bg-[#090D16] p-1 ring-1 ring-white/[0.07]"
            role="group"
            aria-label="운동 모드 선택"
          >
            {(['standard', 'upgrade'] as WorkoutMode[]).map((m) => {
              const cfg = MODE_CONFIG[m];
              const active = mode === m;
              return (
                <button
                  key={m}
                  id={`mode-btn-${m}`}
                  type="button"
                  disabled={isRunning}
                  onClick={() => handleSelectMode(m)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    active ? 'bg-rose-500 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
                  } ${isRunning ? 'cursor-not-allowed opacity-60' : 'active:scale-95'}`}
                >
                  {cfg.label} <span className="opacity-85">{cfg.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              id="toggle-voice-btn"
              type="button"
              onClick={() => onToggleVoice(!voiceEnabled)}
              className={`flex h-8 items-center gap-1 rounded-xl px-2.5 text-xs font-medium transition active:scale-95 ${
                voiceEnabled
                  ? 'bg-white/[0.08] text-slate-100 ring-1 ring-white/15'
                  : 'bg-white/[0.03] text-slate-500 ring-1 ring-white/[0.06]'
              }`}
              title={isSpeechSupported() ? '한국어 음성 안내' : '음성 안내 미지원'}
            >
              {voiceEnabled ? <Mic className="h-3.5 w-3.5 text-cyan-400" /> : <MicOff className="h-3.5 w-3.5" />}
              <span>음성</span>
            </button>

            <button
              id="toggle-sound-btn"
              type="button"
              onClick={() => {
                unlockAudio();
                onToggleSound(!soundEnabled);
              }}
              className={`flex h-8 items-center gap-1 rounded-xl px-2.5 text-xs font-medium transition active:scale-95 ${
                soundEnabled
                  ? 'bg-white/[0.08] text-slate-100 ring-1 ring-white/15'
                  : 'bg-white/[0.03] text-slate-500 ring-1 ring-white/[0.06]'
              }`}
              title="카운트다운 비프음 및 전환음"
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-amber-400" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span>효과음</span>
            </button>
          </div>
        </div>

        {/* 전체 진행률 바 */}
        <div className="mt-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
            <span>
              진행 {formatMmSs(totalElapsedSeconds)} / {formatMmSs(TOTAL_WORKOUT_SECONDS)}
            </span>
            <span className="flex items-center gap-1.5">
              {wakeLockActive && (
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <Smartphone className="h-3 w-3" />
                  화면유지
                </span>
              )}
              {!wakeLockActive && isRunning && !isWakeLockSupported() && (
                <span className="text-slate-500">화면유지 미지원</span>
              )}
              <span className="font-semibold text-slate-300">
                남은 {formatMmSs(totalRemainingSeconds)}
              </span>
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
            <div
              className={`h-full rounded-full transition-all duration-200 ${theme.barClass}`}
              style={{ width: `${totalProgressPercent}%` }}
            />
          </div>
        </div>

        {/* 완주 배너 */}
        {isFinished && (
          <div
            id="workout-finished-banner"
            className="mt-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/12 p-3.5 text-center"
          >
            <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
              <Sparkles className="h-5 w-5" />
            </div>
            <p className="mt-1.5 text-sm font-bold text-emerald-200">오늘의 홈트 완주 완료!</p>
            <p className="mt-0.5 text-xs text-emerald-300/80">
              체크리스트와 기록에 자동 저장되었습니다.
            </p>
          </div>
        )}

        {/* 원형 타이머 & 현재 동작 */}
        <div className="mt-4 flex flex-col items-center">
          <div className="flex w-full items-center justify-between">
            <span
              id="timer-phase-badge"
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${theme.badgeClass}`}
            >
              {theme.label}
            </span>
            <span className="text-xs font-medium text-slate-400 tabular-nums">
              구간 {segmentIndex + 1} / {segments.length}
            </span>
          </div>

          <div
            className="relative my-3 flex items-center justify-center"
            style={{ width: RING_SIZE, height: RING_SIZE }}
          >
            <svg
              width={RING_SIZE}
              height={RING_SIZE}
              viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
              className="-rotate-90"
              aria-hidden="true"
            >
              <circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RADIUS}
                fill="none"
                stroke={theme.trackHex}
                strokeWidth={STROKE_WIDTH}
              />
              <circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RADIUS}
                fill="none"
                stroke={theme.accentHex}
                strokeWidth={STROKE_WIDTH}
                strokeLinecap="round"
                strokeDasharray={CIRCUMFERENCE}
                strokeDashoffset={strokeDashoffset}
                className="transition-[stroke-dashoffset,stroke] duration-150 ease-linear"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
              <span className="text-[11px] font-medium text-slate-400">{currentSegment.subtitle}</span>
              <div
                id="timer-countdown-value"
                className="mt-0.5 text-5xl font-extrabold tracking-tight text-white tabular-nums"
              >
                {isFinished ? '00' : String(remainingSeconds).padStart(2, '0')}
              </div>
              <span className={`mt-1 text-xs font-semibold ${theme.textClass}`}>
                {isFinished ? '완주 완료' : `${currentSegment.duration}초`}
              </span>
            </div>
          </div>

          <h3 id="timer-current-title" className="text-lg font-bold tracking-tight text-white">
            {currentSegment.title}
          </h3>
          <p className="mt-2 w-full rounded-2xl bg-white/[0.04] px-3.5 py-2.5 text-xs leading-relaxed text-slate-300 ring-1 ring-white/[0.06]">
            <span className={`mr-1.5 font-bold ${theme.textClass}`}>팁</span>
            {currentSegment.tip}
          </p>
        </div>

        {/* 재생 컨트롤 */}
        <div className="mt-4 flex items-center justify-center gap-2.5">
          <button
            id="timer-reset-btn"
            type="button"
            onClick={handleReset}
            disabled={isPristine}
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.09] hover:text-white active:scale-95 disabled:opacity-35"
            aria-label="타이머 초기화"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            id="timer-prev-btn"
            type="button"
            onClick={() => handleJumpToSegment(segmentIndex - 1)}
            disabled={segmentIndex === 0}
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.09] hover:text-white active:scale-95 disabled:opacity-35"
            aria-label="이전 구간"
          >
            <SkipBack className="h-4 w-4" />
          </button>

          <button
            id="timer-play-pause-btn"
            type="button"
            onClick={handleTogglePlay}
            className="flex h-13 min-w-[132px] items-center justify-center gap-2 rounded-2xl px-6 text-sm font-bold text-white shadow-lg transition active:scale-95"
            style={{ backgroundColor: theme.accentHex }}
          >
            {isRunning ? (
              <>
                <Pause className="h-4 w-4 fill-current" />
                <span>일시정지</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                <span>{isFinished ? '다시 시작' : isPristine ? '시작' : '이어하기'}</span>
              </>
            )}
          </button>

          <button
            id="timer-next-btn"
            type="button"
            onClick={() => handleJumpToSegment(segmentIndex + 1)}
            disabled={segmentIndex >= segments.length - 1}
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.09] hover:text-white active:scale-95 disabled:opacity-35"
            aria-label="다음 구간"
          >
            <SkipForward className="h-4 w-4" />
          </button>
        </div>

        {/* 다음 동작 미리보기 + 즉시 완료 버튼 */}
        <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl bg-white/[0.03] px-3.5 py-2.5 ring-1 ring-white/[0.06]">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold text-slate-400">다음 동작</p>
            <p className="truncate text-xs font-bold text-slate-100">
              {nextSegment ? `${nextSegment.title} (${nextSegment.duration}초)` : '마지막 구간 · 완료 시 자동 저장'}
            </p>
          </div>
          {!workoutCompleted && !isFinished && (
            <button
              id="timer-mark-done-btn"
              type="button"
              onClick={() => {
                onWorkoutComplete(mode);
                handleClose();
              }}
              className="flex shrink-0 items-center gap-1 rounded-xl bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 ring-1 ring-emerald-500/30 transition hover:bg-emerald-500/25 active:scale-95"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>완료 체크</span>
            </button>
          )}
        </div>

        {/* 접이식 전체 구간 목록 */}
        <div className="mt-3">
          <button
            id="toggle-timeline-btn"
            type="button"
            onClick={() => setShowTimeline((v) => !v)}
            className="flex w-full items-center justify-between rounded-xl bg-white/[0.03] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-white/[0.06]"
          >
            <span>전체 구간 목록 ({segments.length}구간)</span>
            {showTimeline ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {showTimeline && (
            <div className="thin-scrollbar mt-2 max-h-52 space-y-1 overflow-y-auto pr-1">
              {segments.map((seg) => {
                const segTheme = PHASE_THEMES[seg.phase];
                const isCurrent = seg.index === segmentIndex && !isFinished;
                const isDone = isFinished || seg.index < segmentIndex;
                return (
                  <button
                    key={seg.id}
                    id={`timeline-item-${seg.index}`}
                    type="button"
                    onClick={() => handleJumpToSegment(seg.index)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition ${
                      isCurrent
                        ? 'bg-white/[0.11] ring-1 ring-white/25'
                        : isDone
                          ? 'bg-white/[0.02] opacity-55 hover:opacity-90'
                          : 'bg-white/[0.03] hover:bg-white/[0.07]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: segTheme.accentHex }}
                      />
                      <span className="truncate text-xs font-semibold text-slate-100">
                        {seg.title}
                      </span>
                      {seg.setNumber && seg.phase === 'work' && (
                        <span className="shrink-0 rounded bg-white/[0.08] px-1.5 py-0.5 text-[10px] text-slate-300">
                          {seg.setNumber}세트
                        </span>
                      )}
                    </div>
                    <span className={`shrink-0 text-xs font-bold tabular-nums ${segTheme.textClass}`}>
                      {seg.duration}초
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
