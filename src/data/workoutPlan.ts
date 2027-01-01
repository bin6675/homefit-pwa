import type { TimerPhase, WorkoutMode, WorkoutSegment } from '../types';

export const TOTAL_WORKOUT_SECONDS = 600; // 10분 (워밍업 30초 + 3동작×3세트 9분 + 쿨다운 30초)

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
  id: string;
  title: string;
  target: string;
  tip: string;
  speechCue: string;
}

/** 고정 기본 2동작: 팔굽혀펴기 + 에어 스쿼트 */
export const CORE_EXERCISES: CircuitExercise[] = [
  {
    id: 'pushup',
    title: '팔굽혀펴기',
    target: '가슴 · 어깨 · 삼두',
    tip: '몸통을 일직선으로 유지하세요. 힘들면 무릎을 바닥에 대고 동작을 끝까지 이어가세요.',
    speechCue: '팔굽혀펴기 시작. 힘들면 무릎을 대고 끝까지 이어가세요.',
  },
  {
    id: 'squat',
    title: '스쿼트',
    target: '하체 · 코어',
    tip: '발은 어깨너비, 무릎이 발끝 방향으로 향하게 천천히 앉았다가 뒤꿈치로 바닥을 밀며 일어나세요.',
    speechCue: '스쿼트 시작. 무릎 방향을 유지하며 천천히 앉아주세요.',
  },
];

/** 매일 다르게 추천되는 무소음 +1 보너스 동작 풀 */
export const DAILY_BONUS_EXERCISES: CircuitExercise[] = [
  {
    id: 'superman-w-row',
    title: '슈퍼맨 W-로우',
    target: '등 · 후면 어깨',
    tip: '엎드려 상체를 살짝 들어 올린 뒤, 팔꿈치를 등 뒤로 당겨 W 모양을 만들며 날개뼈를 조이세요.',
    speechCue: '오늘의 플러스 원, 슈퍼맨 더블유 로우 시작. 날개뼈를 모으며 당겨주세요.',
  },
  {
    id: 'slow-mountain-climber',
    title: '슬로우 마운틴 클라이머',
    target: '코어 · 무소음 유산소',
    tip: '플랭크 자세에서 점프 없이 무릎을 가슴 쪽으로 천천히 번갈아 끌어당기며 복부에 힘을 유지하세요.',
    speechCue: '오늘의 플러스 원, 슬로우 마운틴 클라이머 시작. 점프 없이 천천히 당겨주세요.',
  },
  {
    id: 'plank-shoulder-tap',
    title: '플랭크 숄더 탭',
    target: '코어 안정 · 어깨',
    tip: '하이 플랭크 자세에서 골반이 흔들리지 않게 버티며 오른손으로 왼쪽 어깨, 왼손으로 오른쪽 어깨를 번갈아 터치하세요.',
    speechCue: '오늘의 플러스 원, 플랭크 숄더 탭 시작. 골반을 고정하고 어깨를 번갈아 터치하세요.',
  },
  {
    id: 'glute-bridge',
    title: '글루트 브릿지',
    target: '둔근 · 허벅지 뒤',
    tip: '누워서 무릎을 세우고 뒤꿈치로 바닥을 밀며 엉덩이를 들어 올린 뒤, 정점에서 1초간 엉덩이에 힘을 꽉 주세요.',
    speechCue: '오늘의 플러스 원, 글루트 브릿지 시작. 정점에서 엉덩이에 힘을 주세요.',
  },
  {
    id: 'reverse-lunge',
    title: '리버스 런지',
    target: '하체 · 밸런스',
    tip: '한 발을 뒤로 크게 내딛으며 무릎을 부드럽게 낮췄다가 앞쪽 뒤꿈치 힘으로 일어나 좌우 번갈아 진행하세요.',
    speechCue: '오늘의 플러스 원, 리버스 런지 시작. 무릎에 무리 없이 좌우 번갈아 진행하세요.',
  },
  {
    id: 'bird-dog',
    title: '버드독',
    target: '척추 기립근 · 코어',
    tip: '네발기기 자세에서 오른팔과 왼다리를 수평으로 길게 뻗어 1초 버틴 뒤, 반대쪽과 천천히 교대하세요.',
    speechCue: '오늘의 플러스 원, 버드독 시작. 반대쪽 팔과 다리를 길게 뻗어주세요.',
  },
  {
    id: 'dead-bug',
    title: '데드버그',
    target: '복부 속근육 · 허리 보호',
    tip: '허리가 바닥에서 뜨지 않게 누른 상태로 반대쪽 팔과 다리를 천천히 내렸다 올리며 복부 긴장을 유지하세요.',
    speechCue: '오늘의 플러스 원, 데드버그 시작. 허리를 바닥에 붙이고 천천히 움직여주세요.',
  },
];

/**
 * 날짜(YYYY-MM-DD)를 기준으로 매일 다른 +1 추천 동작을 결정적으로 선택합니다.
 * offset을 주면 같은 날에도 사용자가 다른 동작으로 교체할 수 있습니다.
 */
export function getDailyBonusExercise(dateKey: string, offset = 0): CircuitExercise {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utcDayIndex = Math.floor(Date.UTC(y || 2027, (m || 1) - 1, d || 1) / 86_400_000);
  const len = DAILY_BONUS_EXERCISES.length;
  const idx = (((utcDayIndex + offset) % len) + len) % len;
  return DAILY_BONUS_EXERCISES[idx];
}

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
    label: '기본',
    shortLabel: '40초 / 20초',
    workSeconds: 40,
    restSeconds: 20,
    description: '40초 운동 · 20초 휴식 (총 10분)',
  },
  upgrade: {
    label: '강화',
    shortLabel: '45초 / 15초',
    workSeconds: 45,
    restSeconds: 15,
    description: '45초 운동 · 15초 휴식 (총 10분)',
  },
};

export function buildWorkoutTimeline(
  mode: WorkoutMode,
  bonusExercise: CircuitExercise,
): WorkoutSegment[] {
  const { workSeconds, restSeconds } = MODE_CONFIG[mode];
  const exercises: CircuitExercise[] = [...CORE_EXERCISES, bonusExercise];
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

  // 1. 워밍업 (30초)
  pushSegment({
    id: 'warmup-1',
    phase: 'warmup',
    title: '관절 가볍게 풀기',
    subtitle: '워밍업 · 어깨 · 손목 · 고관절',
    tip: '호흡을 고르며 어깨, 손목, 고관절을 부드럽게 돌려 운동 준비를 하세요.',
    speechText: '워밍업 시작. 어깨, 손목, 고관절을 부드럽게 돌려주세요.',
    duration: 30,
  });

  // 2. 메인 서킷 (9분 = 540초, 팔굽혀펴기 + 스쿼트 + 오늘의 +1 × 3세트)
  const totalSets = 3;
  for (let setNum = 1; setNum <= totalSets; setNum++) {
    exercises.forEach((exercise, idx) => {
      const exerciseNumber = idx + 1;
      const isBonus = idx === 2;
      pushSegment({
        id: `set${setNum}-ex${exerciseNumber}-work`,
        phase: 'work',
        title: exercise.title,
        subtitle: `세트 ${setNum}/${totalSets} · ${isBonus ? '오늘의 +1' : `기본 ${exerciseNumber}/2`}`,
        tip: exercise.tip,
        speechText: `${setNum}세트 ${exercise.speechCue}`,
        duration: workSeconds,
        setNumber: setNum,
        totalSets,
        exerciseNumber,
      });

      const isFinalCircuitRest = setNum === totalSets && exerciseNumber === exercises.length;
      const nextExercise =
        exerciseNumber < exercises.length
          ? exercises[exerciseNumber]
          : setNum < totalSets
            ? exercises[0]
            : null;

      pushSegment({
        id: `set${setNum}-ex${exerciseNumber}-rest`,
        phase: 'rest',
        title: isFinalCircuitRest ? '서킷 완료 · 마무리 준비' : '휴식 및 자세 준비',
        subtitle: nextExercise
          ? `다음 동작: ${nextExercise.title}`
          : '호흡을 가다듬고 스트레칭으로 마무리합니다',
        tip: nextExercise
          ? `코로 깊게 들이마시고 입으로 내쉬며 '${nextExercise.title}' 자세를 준비하세요.`
          : '3세트를 모두 마쳤습니다! 호흡을 고르며 스트레칭으로 마무리하세요.',
        speechText: nextExercise
          ? `휴식 ${restSeconds}초. 다음은 ${nextExercise.title}입니다.`
          : `휴식 ${restSeconds}초. 잠시 후 마무리 스트레칭을 시작합니다.`,
        duration: restSeconds,
        setNumber: setNum,
        totalSets,
        exerciseNumber,
      });
    });
  }

  // 3. 쿨다운 (30초)
  pushSegment({
    id: 'cooldown-1',
    phase: 'cooldown',
    title: '전신 마무리 스트레칭',
    subtitle: '쿨다운 · 가슴 · 등 · 하체 이완',
    tip: '가슴을 활짝 펴고 허벅지 앞뒤를 가볍게 늘려주며 깊게 호흡하세요.',
    speechText: '쿨다운 시작. 가슴과 하체를 부드럽게 늘리며 운동을 마무리합니다.',
    duration: 30,
  });

  return segments;
}
