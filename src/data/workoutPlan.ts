import type { TimerPhase, WorkoutMode, WorkoutSegment } from '../types';

export const TOTAL_WORKOUT_SECONDS = 900; // 15분 정확히 900초

export interface PhaseTheme {
  label: string;
  accentHex: string;
  trackHex: string;
  badgeClass: string;
  textClass: string;
  bgSoftClass: string;
  barClass: string;
}

export const PHASE_THEMES: Record<TimerPhase, PhaseTheme> = {
  warmup: {
    label: '워밍업',
    accentHex: '#F59E0B',
    trackHex: 'rgba(245, 158, 11, 0.16)',
    badgeClass: 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/30',
    textClass: 'text-amber-400',
    bgSoftClass: 'bg-amber-500/10',
    barClass: 'bg-amber-400',
  },
  work: {
    label: '운동',
    accentHex: '#F43F5E',
    trackHex: 'rgba(244, 63, 94, 0.16)',
    badgeClass: 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/30',
    textClass: 'text-rose-400',
    bgSoftClass: 'bg-rose-500/10',
    barClass: 'bg-rose-500',
  },
  rest: {
    label: '휴식',
    accentHex: '#06B6D4',
    trackHex: 'rgba(6, 182, 212, 0.16)',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/30',
    textClass: 'text-cyan-400',
    bgSoftClass: 'bg-cyan-500/10',
    barClass: 'bg-cyan-400',
  },
  cooldown: {
    label: '쿨다운',
    accentHex: '#A855F7',
    trackHex: 'rgba(168, 85, 247, 0.16)',
    badgeClass: 'bg-purple-500/15 text-purple-300 ring-1 ring-purple-400/30',
    textClass: 'text-purple-400',
    bgSoftClass: 'bg-purple-500/10',
    barClass: 'bg-purple-400',
  },
};

export interface CircuitExercise {
  title: string;
  subtitle: string;
  tip: string;
  speechCue: string;
}

const CIRCUIT_EXERCISES: CircuitExercise[] = [
  {
    title: '에어 스쿼트',
    subtitle: '하체 · 코어 전신 활성',
    tip: '발은 어깨너비, 무릎이 발끝 방향으로 향하게 천천히 앉았다가 뒤꿈치로 바닥을 밀며 일어나세요.',
    speechCue: '에어 스쿼트 시작. 무릎 방향을 유지하며 천천히 앉아주세요.',
  },
  {
    title: '팔굽혀펴기',
    subtitle: '가슴 · 어깨 · 삼두근',
    tip: '몸통을 일직선으로 유지하세요. 힘들면 무릎을 바닥에 대고 동작을 끊기지 않게 이어가세요.',
    speechCue: '팔굽혀펴기 시작. 힘들면 무릎을 대고 끝까지 이어가세요.',
  },
  {
    title: '슈퍼맨 W-로우',
    subtitle: '등 · 척추기립근 · 후면 어깨',
    tip: '엎드려 상체와 다리를 살짝 들어 올린 뒤, 팔꿈치를 등 뒤로 당겨 W 모양을 만들며 날개뼈를 조이세요.',
    speechCue: '슈퍼맨 더블유 로우 시작. 날개뼈를 모으며 천천히 당겨주세요.',
  },
  {
    title: '슬로우 마운틴 클라이머',
    subtitle: '코어 · 유산소 (무소음)',
    tip: '플랭크 자세에서 점프 없이 무릎을 가슴 쪽으로 천천히 끌어당기며 복부에 힘을 유지하세요.',
    speechCue: '슬로우 마운틴 클라이머 시작. 점프 없이 천천히 무릎을 당겨주세요.',
  },
];

export const MODE_CONFIG: Record<
  WorkoutMode,
  {
    label: string;
    shortLabel: string;
    workSeconds: number;
    restSeconds: number;
    description: string;
  }
> = {
  standard: {
    label: '기본 모드',
    shortLabel: '40초 / 20초',
    workSeconds: 40,
    restSeconds: 20,
    description: '40초 운동 · 20초 휴식 (총 15분)',
  },
  upgrade: {
    label: '업그레이드',
    shortLabel: '45초 / 15초',
    workSeconds: 45,
    restSeconds: 15,
    description: '45초 운동 · 15초 휴식 (총 15분)',
  },
};

export function buildWorkoutTimeline(mode: WorkoutMode): WorkoutSegment[] {
  const { workSeconds, restSeconds } = MODE_CONFIG[mode];
  const segments: WorkoutSegment[] = [];
  let offset = 0;

  const pushSegment = (segment: Omit<WorkoutSegment, 'index' | 'startOffset'>) => {
    segments.push({
      ...segment,
      index: segments.length,
      startOffset: offset,
    });
    offset += segment.duration;
  };

  // 1. 워밍업 (1분 30초 = 90초)
  pushSegment({
    id: 'warmup-1',
    phase: 'warmup',
    title: '목·어깨·손목·고관절 돌리기',
    subtitle: '워밍업 1/2 · 관절 가동성 풀기',
    tip: '호흡을 길게 내쉬며 목, 어깨, 손목, 고관절 순서로 부드럽게 크게 원을 그려 관절을 깨워주세요.',
    speechText: '워밍업 시작. 목, 어깨, 손목, 고관절을 천천히 돌려주세요.',
    duration: 45,
  });

  pushSegment({
    id: 'warmup-2',
    phase: 'warmup',
    title: '제자리 무릎 높이 들기',
    subtitle: '워밍업 2/2 · 무소음 체온 상승',
    tip: '뛰지 말고 뒤꿈치를 부드럽게 내딛으며 무릎을 골반 높이까지 번갈아 들어 올려 심박수를 올리세요.',
    speechText: '제자리 무릎 높이 들기. 소음 없이 부드럽게 무릎을 올려주세요.',
    duration: 45,
  });

  // 2. 메인 전신 서킷 (12분 = 720초, 4동작 × 3세트, 라운드 간 추가 휴식 없음)
  const totalSets = 3;
  for (let setNum = 1; setNum <= totalSets; setNum++) {
    CIRCUIT_EXERCISES.forEach((exercise, idx) => {
      const exerciseNumber = idx + 1;
      pushSegment({
        id: `set${setNum}-ex${exerciseNumber}-work`,
        phase: 'work',
        title: exercise.title,
        subtitle: `세트 ${setNum}/${totalSets} · 동작 ${exerciseNumber}/4`,
        tip: exercise.tip,
        speechText: `${setNum}세트 ${exercise.speechCue}`,
        duration: workSeconds,
        setNumber: setNum,
        totalSets,
        exerciseNumber,
      });

      const isFinalCircuitRest = setNum === totalSets && exerciseNumber === CIRCUIT_EXERCISES.length;
      const nextExercise =
        exerciseNumber < CIRCUIT_EXERCISES.length
          ? CIRCUIT_EXERCISES[exerciseNumber]
          : setNum < totalSets
            ? CIRCUIT_EXERCISES[0]
            : null;

      pushSegment({
        id: `set${setNum}-ex${exerciseNumber}-rest`,
        phase: 'rest',
        title: isFinalCircuitRest ? '서킷 완료 · 쿨다운 준비' : '휴식 및 자세 준비',
        subtitle: nextExercise
          ? `다음 동작: ${nextExercise.title}`
          : '호흡을 가다듬고 스트레칭을 준비하세요',
        tip: nextExercise
          ? `코로 깊게 들이마시고 입으로 내쉬며 '${nextExercise.title}' 자세를 미리 준비하세요.`
          : '모든 메인 서킷을 마쳤습니다! 호흡을 천천히 고르며 쿨다운 스트레칭으로 넘어갑니다.',
        speechText: nextExercise
          ? `휴식 ${restSeconds}초. 다음 동작은 ${nextExercise.title}입니다.`
          : `휴식 ${restSeconds}초. 잠시 후 쿨다운 스트레칭을 시작합니다.`,
        duration: restSeconds,
        setNumber: setNum,
        totalSets,
        exerciseNumber,
      });
    });
  }

  // 3. 쿨다운 (1분 30초 = 90초)
  pushSegment({
    id: 'cooldown-1',
    phase: 'cooldown',
    title: '가슴·어깨 펴기',
    subtitle: '쿨다운 1/3 · 상체 이완',
    tip: '등 뒤에서 깍지를 끼고 가슴을 활짝 열어 쇄골과 어깨 앞쪽 근육을 부드럽게 늘려주세요.',
    speechText: '쿨다운 시작. 가슴과 어깨를 활짝 펴며 깊게 호흡하세요.',
    duration: 30,
  });

  pushSegment({
    id: 'cooldown-2',
    phase: 'cooldown',
    title: '아기 자세',
    subtitle: '쿨다운 2/3 · 허리·등 이완',
    tip: '무릎을 꿇고 엉덩이를 뒤꿈치에 붙인 채 양팔을 앞으로 길게 뻗어 허리와 어깨 긴장을 풀어주세요.',
    speechText: '아기 자세. 양팔을 앞으로 뻗고 허리의 긴장을 풀어주세요.',
    duration: 30,
  });

  pushSegment({
    id: 'cooldown-3',
    phase: 'cooldown',
    title: '허벅지 앞·뒤 스트레칭',
    subtitle: '쿨다운 3/3 · 하체 이완',
    tip: '15초씩 앞 허벅지와 뒤 허벅지(햄스트링)를 부드럽게 늘려 하체 피로를 마무리하세요.',
    speechText: '마지막 동작, 허벅지 앞뒤 스트레칭으로 운동을 마무리합니다.',
    duration: 30,
  });

  return segments;
}
