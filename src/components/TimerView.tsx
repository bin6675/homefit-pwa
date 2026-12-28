import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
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
} from 'lucide-react';
import type { WorkoutMode } from '../types';
import {
  buildWorkoutTimeline,
  MODE_CONFIG,
  PHASE_THEMES,
  TOTAL_WORKOUT_SECONDS,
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

interface TimerViewProps {
  mode: WorkoutMode;
  voiceEnabled: boolean;
  soundEnabled: boolean;
  todayWorkoutCompleted: boolean;
  onChangeMode: (mode: WorkoutMode) => void;
  onToggleVoice: (enabled: boolean) => void;
  onToggleSound: (enabled: boolean) => void;
  onWorkoutComplete: (mode: WorkoutMode) => void;
}

const RING_SIZE = 248;
const STROKE_WIDTH = 12;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function TimerView({
  mode,
  voiceEnabled,
  soundEnabled,
  todayWorkoutCompleted,
  onChangeMode,
  onToggleVoice,
  onToggleSound,
  onWorkoutComplete,
}: TimerViewProps) {
  const segments = useMemo(() => buildWorkoutTimeline(mode), [mode]);

  const [segmentIndex, setSegmentIndex] = useState(0);
  const [remainingMs, setRemainingMs] = useState<number>(() => segments[0].duration * 1000);
  const [isRunning, setIsRunning] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);

  const wakeLockRef = useRef<ScreenWakeLockController | null>(null);
  const lastTickRef = useRef<number | null>(null);
  const lastBeepSecRef = useRef<number | null>(null);
  const hasStartedOnceRef = useRef(false);

  // Refs to avoid stale closures inside interval tick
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

  const isPristine = !isRunning && !isFinished && segmentIndex === 0 && remainingMs === segments[0].duration * 1000;

  // Initialize WakeLock controller once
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

  // Acquire / release WakeLock when running state changes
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

  // Main drift-free timer loop
  useEffect(() => {
    if (!isRunning) {
      lastTickRef.current = null;
      return;
    }

    lastTickRef.current = performance.now();

    const intervalId = window.setInterval(() => {
      const now = performance.now();
      const prev = lastTickRef.current ?? now;
      const delta = Math.min(now - prev, 1000); // cap large jump if device slept deeply
      lastTickRef.current = now;

      setRemainingMs((prevMs) => {
        const nextMs = prevMs - delta;
        const nextSec = Math.ceil(nextMs / 1000);

        // 3, 2, 1 countdown beep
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
            // Workout Completed!
            setIsRunning(false);
            setIsFinished(true);
            if (soundEnabledRef.current) {
              playWorkoutComplete();
            }
            if (voiceEnabledRef.current) {
              speakKorean('15분 전신 홈트레이닝을 완주했습니다! 오늘 운동 기록이 자동 저장되었습니다.');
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
    if (nextMode === mode) return;
    if (isRunning) return;
    const nextTimeline = buildWorkoutTimeline(nextMode);
    onChangeMode(nextMode);
    setSegmentIndex(0);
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

    // Unlock Web Audio inside user gesture for mobile Safari / Chrome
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

  const phaseLegend = [
    { phase: 'warmup' as const, duration: '1분 30초' },
    { phase: 'work' as const, duration: '서킷 운동' },
    { phase: 'rest' as const, duration: '서킷 휴식' },
    { phase: 'cooldown' as const, duration: '1분 30초' },
  ];

  return (
    <div className="space-y-4">
      {/* 모드 선택 + 오디오/음성 컨트롤 바 */}
      <section className="surface-card rounded-3xl p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="inline-flex rounded-2xl bg-[#0B101B] p-1 ring-1 ring-white/[0.07]"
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
                    active
                      ? 'bg-rose-500 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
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
              className={`flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-medium transition active:scale-95 ${
                voiceEnabled
                  ? 'bg-white/[0.08] text-slate-100 ring-1 ring-white/15'
                  : 'bg-white/[0.03] text-slate-500 ring-1 ring-white/[0.06]'
              }`}
              title={isSpeechSupported() ? '한국어 음성 안내 ON/OFF' : '이 브라우저는 음성 안내를 지원하지 않습니다'}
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
              className={`flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-medium transition active:scale-95 ${
                soundEnabled
                  ? 'bg-white/[0.08] text-slate-100 ring-1 ring-white/15'
                  : 'bg-white/[0.03] text-slate-500 ring-1 ring-white/[0.06]'
              }`}
              title="카운트다운 비프음 및 전환음 ON/OFF"
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-amber-400" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span>효과음</span>
            </button>
          </div>
        </div>

        {/* 전체 15분 진행률 바 */}
        <div className="mt-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
            <span>
              전체 진행 {formatMmSs(totalElapsedSeconds)} / {formatMmSs(TOTAL_WORKOUT_SECONDS)}
            </span>
            <span className="flex items-center gap-1.5">
              {wakeLockActive && (
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <Smartphone className="h-3 w-3" />
                  화면 켜짐 유지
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
      </section>

      {/* 완주 축하 배너 */}
      {isFinished && (
        <section
          id="workout-finished-banner"
          className="rounded-3xl border border-emerald-500/30 bg-emerald-500/12 p-4 text-center"
        >
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="mt-2 text-lg font-bold text-emerald-200">15분 전신 홈트 완주!</h2>
          <p className="mt-1 text-xs text-emerald-300/80">
            오늘 날짜의 운동 완료 기록이 자동으로 저장되었습니다.
          </p>
        </section>
      )}

      {/* 메인 원형 프로그레스 링 & 현재 동작 카드 */}
      <section className="surface-card relative overflow-hidden rounded-3xl px-5 pt-5 pb-6">
        <div className="flex items-center justify-between">
          <span
            id="timer-phase-badge"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${theme.badgeClass}`}
          >
            {theme.label}
          </span>
          <span className="text-xs font-medium text-slate-400 tabular-nums">
            구간 {segmentIndex + 1} / {segments.length}
          </span>
        </div>

        {/* SVG 원형 프로그레스 링 */}
        <div className="relative mx-auto my-4 flex items-center justify-center" style={{ width: RING_SIZE, height: RING_SIZE }}>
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

          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <span className="text-xs font-medium text-slate-400">{currentSegment.subtitle}</span>
            <div
              id="timer-countdown-value"
              className="mt-1 text-6xl font-extrabold tracking-tight text-white tabular-nums"
            >
              {isFinished ? '00' : String(remainingSeconds).padStart(2, '0')}
            </div>
            <span className={`mt-1 text-xs font-semibold ${theme.textClass}`}>
              {isFinished ? '완주 완료' : `${currentSegment.duration}초 구간`}
            </span>
          </div>
        </div>

        {/* 현재 동작 제목 및 자세 팁 */}
        <div className="text-center">
          <h2 id="timer-current-title" className="text-xl font-bold tracking-tight text-white">
            {currentSegment.title}
          </h2>
          <p className="mt-2 rounded-2xl bg-white/[0.04] px-3.5 py-2.5 text-left text-xs leading-relaxed text-slate-300 ring-1 ring-white/[0.06]">
            <span className={`mr-1.5 font-bold ${theme.textClass}`}>자세 팁</span>
            {currentSegment.tip}
          </p>
        </div>

        {/* 컨트롤 버튼 */}
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            id="timer-reset-btn"
            type="button"
            onClick={handleReset}
            disabled={isPristine}
            className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.09] hover:text-white active:scale-95 disabled:opacity-35"
            aria-label="타이머 초기화"
            title="처음으로 초기화"
          >
            <RotateCcw className="h-5 w-5" />
          </button>

          <button
            id="timer-prev-btn"
            type="button"
            onClick={() => handleJumpToSegment(segmentIndex - 1)}
            disabled={segmentIndex === 0}
            className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.09] hover:text-white active:scale-95 disabled:opacity-35"
            aria-label="이전 구간"
            title="이전 구간"
          >
            <SkipBack className="h-5 w-5" />
          </button>

          <button
            id="timer-play-pause-btn"
            type="button"
            onClick={handleTogglePlay}
            className="flex h-14 min-w-[136px] items-center justify-center gap-2 rounded-2xl px-6 text-base font-bold text-white shadow-lg transition active:scale-95"
            style={{ backgroundColor: theme.accentHex }}
          >
            {isRunning ? (
              <>
                <Pause className="h-5 w-5 fill-current" />
                <span>일시정지</span>
              </>
            ) : (
              <>
                <Play className="h-5 w-5 fill-current" />
                <span>{isFinished ? '다시 시작' : isPristine ? '운동 시작' : '이어하기'}</span>
              </>
            )}
          </button>

          <button
            id="timer-next-btn"
            type="button"
            onClick={() => handleJumpToSegment(segmentIndex + 1)}
            disabled={segmentIndex >= segments.length - 1}
            className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.09] hover:text-white active:scale-95 disabled:opacity-35"
            aria-label="다음 구간"
            title="다음 구간"
          >
            <SkipForward className="h-5 w-5" />
          </button>
        </div>

        {/* 오늘 이미 완료 표시 */}
        {todayWorkoutCompleted && !isFinished && (
          <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>오늘 운동 이미 완료됨 · 추가 세션 진행 가능</span>
          </div>
        )}
      </section>

      {/* 다음 동작 미리보기 카드 */}
      <section className="surface-card rounded-2xl p-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              다음 동작 미리보기
            </p>
            {nextSegment ? (
              <>
                <p className="mt-0.5 truncate text-sm font-bold text-slate-100">
                  {nextSegment.title}
                </p>
                <p className="truncate text-xs text-slate-400">
                  {PHASE_THEMES[nextSegment.phase].label} · {nextSegment.duration}초 · {nextSegment.subtitle}
                </p>
              </>
            ) : (
              <p className="mt-0.5 text-sm font-semibold text-purple-300">
                마지막 구간입니다 · 완료 시 자동 저장
              </p>
            )}
          </div>
          {nextSegment && (
            <button
              type="button"
              onClick={() => handleJumpToSegment(nextSegment.index)}
              className="flex shrink-0 items-center gap-1 rounded-xl bg-white/[0.06] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/[0.12] active:scale-95"
            >
              <span>이동</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </section>

      {/* 전체 타임라인 (클릭하여 구간 이동) */}
      <section className="surface-card rounded-3xl p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-100">전체 15분 타임라인</h3>
          <span className="text-[11px] text-slate-400">구간 터치로 바로 이동</span>
        </div>

        {/* 색상 범례 */}
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {phaseLegend.map(({ phase, duration }) => (
            <span
              key={phase}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.04] px-2 py-1 text-[11px] text-slate-300"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: PHASE_THEMES[phase].accentHex }}
              />
              {PHASE_THEMES[phase].label} ({duration})
            </span>
          ))}
        </div>

        <div className="thin-scrollbar mt-3 max-h-72 space-y-1.5 overflow-y-auto pr-1">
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
                className={`flex w-full items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-left transition active:scale-[0.99] ${
                  isCurrent
                    ? 'bg-white/[0.11] ring-1 ring-white/25'
                    : isDone
                      ? 'bg-white/[0.02] opacity-60 hover:opacity-90'
                      : 'bg-white/[0.03] hover:bg-white/[0.07]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: segTheme.accentHex }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-slate-100">
                        {seg.title}
                      </span>
                      {seg.setNumber && seg.phase === 'work' && (
                        <span className="shrink-0 rounded bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                          {seg.setNumber}세트
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[11px] text-slate-400">
                      {formatMmSs(seg.startOffset)} · {seg.subtitle}
                    </p>
                  </div>
                </div>
                <span className={`shrink-0 text-xs font-bold tabular-nums ${segTheme.textClass}`}>
                  {seg.duration}초
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
