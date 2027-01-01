import { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Loader2,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Timer,
  Trash2,
  Wine,
} from 'lucide-react';
import type { DailyLog, DrinkType, MealCategory } from '../types';
import { calculateTotalCalories, DRINK_PRESETS } from '../data/drinks';
import { CORE_EXERCISES, type CircuitExercise } from '../data/workoutPlan';
import { analyzeMealWithGemini } from '../services/gemini';
import { addDays, formatKoreanFullDate, getTodayKey } from '../utils/date';

interface TodayViewProps {
  selectedDate: string;
  dailyLog?: DailyLog;
  dailyCalorieGoal: number;
  bonusExercise: CircuitExercise;
  geminiApiKey: string;
  geminiModel: string;
  onSelectDate: (dateKey: string) => void;
  onToggleWorkout: (dateKey: string, completed: boolean) => void;
  onOpenWorkoutTimer: () => void;
  onCycleBonusExercise: () => void;
  onUpdateCalorieGoal: (goal: number) => void;
  onAddMeals: (
    dateKey: string,
    category: MealCategory,
    items: Array<{ name: string; calories: number; comment?: string; source: 'ai' | 'manual' }>,
  ) => void;
  onRemoveMeal: (dateKey: string, mealId: string) => void;
  onToggleAlcohol: (dateKey: string, drank: boolean) => void;
  onUpdateDrinkCount: (dateKey: string, drinkType: DrinkType, delta: number) => void;
  onOpenSettings: () => void;
  onNotify: (message: string) => void;
}

const MEAL_TABS: Array<{ id: MealCategory; label: string }> = [
  { id: 'breakfast', label: '아침' },
  { id: 'lunch', label: '점심' },
  { id: 'dinner', label: '저녁' },
  { id: 'snack', label: '간식' },
];

export function TodayView({
  selectedDate,
  dailyLog,
  dailyCalorieGoal,
  bonusExercise,
  geminiApiKey,
  geminiModel,
  onSelectDate,
  onToggleWorkout,
  onOpenWorkoutTimer,
  onCycleBonusExercise,
  onUpdateCalorieGoal,
  onAddMeals,
  onRemoveMeal,
  onToggleAlcohol,
  onUpdateDrinkCount,
  onOpenSettings,
  onNotify,
}: TodayViewProps) {
  const [activeMealTab, setActiveMealTab] = useState<MealCategory>('lunch');
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(dailyCalorieGoal));

  // AI meal analyzer state
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Manual meal input state
  const [manualName, setManualName] = useState('');
  const [manualCalories, setManualCalories] = useState('');
  const [manualComment, setManualComment] = useState('');

  const { food: foodKcal, alcohol: alcoholKcal, total: totalKcal } = calculateTotalCalories(dailyLog);
  const remainingKcal = dailyCalorieGoal - totalKcal;
  const isOver = remainingKcal < 0;

  const foodPercent = Math.min(100, (foodKcal / Math.max(1, dailyCalorieGoal)) * 100);
  const alcoholPercent = Math.min(
    Math.max(0, 100 - foodPercent),
    (alcoholKcal / Math.max(1, dailyCalorieGoal)) * 100,
  );

  const workoutDone = Boolean(dailyLog?.workoutCompleted);
  const meals = dailyLog?.meals ?? [];
  const filteredMeals = meals.filter((m) => m.category === activeMealTab);
  const hasMeals = meals.length > 0;
  const calorieGoalMet = hasMeals && !isOver;

  const drank = Boolean(dailyLog?.alcohol?.drank);
  const drinkCounts = dailyLog?.alcohol?.drinks ?? {};
  const todayKey = getTodayKey();

  const checklistDoneCount =
    (workoutDone ? 1 : 0) + (calorieGoalMet ? 1 : 0) + (!drank ? 1 : 0);

  const handleSaveGoal = () => {
    const parsed = Math.round(Number(goalDraft));
    if (Number.isFinite(parsed) && parsed >= 500 && parsed <= 10000) {
      onUpdateCalorieGoal(parsed);
      setEditingGoal(false);
      onNotify(`목표 칼로리가 ${parsed.toLocaleString()} kcal로 저장되었습니다.`);
    }
  };

  const handleAiAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim() || aiLoading) return;
    setAiError(null);
    setAiLoading(true);
    try {
      const results = await analyzeMealWithGemini(aiPrompt, geminiApiKey, geminiModel);
      onAddMeals(
        selectedDate,
        activeMealTab,
        results.map((item) => ({ ...item, source: 'ai' as const })),
      );
      setAiPrompt('');
      onNotify(`AI가 ${results.length}개 항목을 계산해 추가했습니다.`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI 칼로리 분석 중 오류가 발생했습니다.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const name = manualName.trim();
    const calories = Math.round(Number(manualCalories));
    if (!name || !Number.isFinite(calories) || calories < 0) return;

    onAddMeals(selectedDate, activeMealTab, [
      {
        name,
        calories,
        comment: manualComment.trim() || undefined,
        source: 'manual',
      },
    ]);
    setManualName('');
    setManualCalories('');
    setManualComment('');
    onNotify(`'${name}' (${calories.toLocaleString()} kcal) 추가됨`);
  };

  return (
    <div className="space-y-4">
      {/* 날짜 선택기 */}
      <section className="surface-card rounded-3xl p-3">
        <div className="flex items-center justify-between gap-2">
          <button
            id="today-prev-day-btn"
            type="button"
            onClick={() => onSelectDate(addDays(selectedDate, -1))}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.09] hover:text-white active:scale-95"
            aria-label="이전 날짜"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
            <label className="relative flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/[0.04] px-3 py-1.5 text-sm font-bold text-white ring-1 ring-white/[0.08] hover:bg-white/[0.08]">
              <span>{formatKoreanFullDate(selectedDate)}</span>
              <input
                id="today-date-input"
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) onSelectDate(e.target.value);
                }}
                className="absolute inset-0 cursor-pointer opacity-0"
                aria-label="날짜 선택"
              />
            </label>

            {selectedDate !== todayKey && (
              <button
                id="today-jump-btn"
                type="button"
                onClick={() => onSelectDate(todayKey)}
                className="shrink-0 rounded-xl bg-rose-500/20 px-2.5 py-1.5 text-xs font-bold text-rose-300 ring-1 ring-rose-500/30 transition hover:bg-rose-500/30 active:scale-95"
              >
                오늘
              </button>
            )}
          </div>

          <button
            id="today-next-day-btn"
            type="button"
            onClick={() => onSelectDate(addDays(selectedDate, 1))}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.09] hover:text-white active:scale-95"
            aria-label="다음 날짜"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* 오늘의 체크리스트 & 운동 카드 */}
      <section className="surface-card rounded-3xl p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-white">오늘의 체크리스트</h2>
            <p className="mt-0.5 text-[11px] text-slate-400">
              운동 항목을 누르면 타이머 팝업이 열립니다
            </p>
          </div>
          <span
            id="checklist-progress-badge"
            className={`rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
              checklistDoneCount === 3
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/35'
                : 'bg-white/[0.06] text-slate-300 ring-1 ring-white/10'
            }`}
          >
            {checklistDoneCount} / 3 완료
          </span>
        </div>

        <div className="mt-3 space-y-2">
          {/* 1. 오늘의 운동 (팔굽혀펴기 + 스쿼트 + 매일 다른 1동작) */}
          <div
            className={`rounded-2xl p-3 transition ${
              workoutDone
                ? 'bg-emerald-500/10 ring-1 ring-emerald-500/30'
                : 'bg-white/[0.04] ring-1 ring-white/[0.08]'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <button
                id="checklist-workout-toggle"
                type="button"
                onClick={() => onToggleWorkout(selectedDate, !workoutDone)}
                className="mt-0.5 shrink-0 text-slate-400 transition hover:text-emerald-300 active:scale-90"
                aria-label={workoutDone ? '운동 완료 해제' : '운동 완료 체크'}
              >
                {workoutDone ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                ) : (
                  <Circle className="h-5 w-5 text-slate-500" />
                )}
              </button>

              <button
                id="open-workout-timer-card"
                type="button"
                onClick={onOpenWorkoutTimer}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-sm font-bold ${
                      workoutDone ? 'text-emerald-200 line-through decoration-emerald-400/60' : 'text-white'
                    }`}
                  >
                    오늘의 홈트 (3동작)
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-rose-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
                    <Timer className="h-3 w-3" />
                    <span>타이머</span>
                  </span>
                </div>

                {/* 팔굽혀펴기 + 스쿼트 + 오늘의 +1 */}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {CORE_EXERCISES.map((ex) => (
                    <span
                      key={ex.id}
                      className="rounded-lg bg-white/[0.07] px-2 py-0.5 text-[11px] font-semibold text-slate-200"
                    >
                      {ex.title}
                    </span>
                  ))}
                  <span
                    id="daily-bonus-exercise-chip"
                    className="rounded-lg bg-amber-500/18 px-2 py-0.5 text-[11px] font-bold text-amber-300 ring-1 ring-amber-400/30"
                  >
                    +1 {bonusExercise.title}
                  </span>
                </div>
              </button>
            </div>

            {/* +1 추천 동작 설명 & 다른 추천 버튼 */}
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2 pl-7">
              <p className="truncate text-[11px] text-slate-400">
                오늘 추천: <strong className="text-slate-200">{bonusExercise.title}</strong> ({bonusExercise.target})
              </p>
              <button
                id="cycle-bonus-exercise-btn"
                type="button"
                onClick={onCycleBonusExercise}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/[0.06] px-2 py-1 text-[10px] font-semibold text-slate-300 transition hover:bg-white/[0.12] hover:text-white active:scale-95"
              >
                <RefreshCw className="h-3 w-3" />
                <span>다른 +1</span>
              </button>
            </div>
          </div>

          {/* 2. 오늘 식단 목표 이내 */}
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl px-3 py-2.5 ${
              calorieGoalMet
                ? 'bg-emerald-500/10 ring-1 ring-emerald-500/30'
                : isOver
                  ? 'bg-rose-500/10 ring-1 ring-rose-500/25'
                  : 'bg-white/[0.03] ring-1 ring-white/[0.06]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {calorieGoalMet ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
              ) : (
                <Circle className={`h-5 w-5 shrink-0 ${isOver ? 'text-rose-400' : 'text-slate-500'}`} />
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-100">목표 칼로리 이내 식단</p>
                <p className="text-[11px] text-slate-400 tabular-nums">
                  {hasMeals
                    ? isOver
                      ? `${Math.abs(remainingKcal).toLocaleString()} kcal 초과`
                      : `${totalKcal.toLocaleString()} / ${dailyCalorieGoal.toLocaleString()} kcal`
                    : '아래에서 오늘 식단을 기록해 주세요'}
                </p>
              </div>
            </div>
            <span
              className={`shrink-0 text-[11px] font-bold tabular-nums ${
                calorieGoalMet ? 'text-emerald-300' : isOver ? 'text-rose-300' : 'text-slate-400'
              }`}
            >
              {hasMeals ? `${meals.length}건` : '기록 전'}
            </span>
          </div>

          {/* 3. 금주 체크 */}
          <button
            id="checklist-alcohol-toggle"
            type="button"
            onClick={() => onToggleAlcohol(selectedDate, !drank)}
            className={`flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition active:scale-[0.99] ${
              !drank
                ? 'bg-emerald-500/10 ring-1 ring-emerald-500/30'
                : 'bg-amber-500/10 ring-1 ring-amber-500/30'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {!drank ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
              ) : (
                <Wine className="h-5 w-5 shrink-0 text-amber-400" />
              )}
              <div>
                <p className="text-xs font-bold text-slate-100">{!drank ? '오늘 금주 유지 중' : '오늘 음주 기록됨 🍺'}</p>
                <p className="text-[11px] text-slate-400">
                  {!drank
                    ? '술을 마셨다면 눌러서 주종을 기록하세요'
                    : `주류 ${alcoholKcal.toLocaleString()} kcal 합산 중 (누르면 금주로 전환)`}
                </p>
              </div>
            </div>
            <span className={`shrink-0 text-[11px] font-bold ${!drank ? 'text-emerald-300' : 'text-amber-300'}`}>
              {!drank ? '금주' : '음주'}
            </span>
          </button>
        </div>
      </section>

      {/* 오늘의 칼로리 & 식단 섹션 */}
      <section className="surface-card rounded-3xl p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-400">오늘 섭취 칼로리</p>
            <div className="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
              <span id="diet-total-calories" className="text-3xl font-extrabold tracking-tight text-white">
                {totalKcal.toLocaleString()}
              </span>
              <span className="text-sm font-semibold text-slate-400">
                / {dailyCalorieGoal.toLocaleString()} kcal
              </span>
            </div>
          </div>

          {editingGoal ? (
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={500}
                max={10000}
                step={50}
                value={goalDraft}
                onChange={(e) => setGoalDraft(e.target.value)}
                className="w-20 rounded-xl border border-white/15 bg-[#090D16] px-2 py-1.5 text-right text-xs font-bold text-white outline-none focus:border-cyan-400"
                aria-label="일일 목표 칼로리"
              />
              <button
                type="button"
                onClick={handleSaveGoal}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500 text-white active:scale-95"
                aria-label="목표 저장"
              >
                <Check className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              id="edit-calorie-goal-btn"
              type="button"
              onClick={() => {
                setGoalDraft(String(dailyCalorieGoal));
                setEditingGoal(true);
              }}
              className="flex items-center gap-1 rounded-xl bg-white/[0.05] px-2.5 py-1.5 text-xs font-semibold text-slate-300 ring-1 ring-white/[0.08] transition hover:bg-white/[0.1] hover:text-white"
            >
              <Pencil className="h-3 w-3" />
              <span>목표</span>
            </button>
          )}
        </div>

        {/* 이중 프로그레스 바 */}
        <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
          <div
            className={`h-full transition-all duration-300 ${isOver ? 'bg-rose-500' : 'bg-cyan-400'}`}
            style={{ width: `${foodPercent}%` }}
            title={`음식 ${foodKcal.toLocaleString()} kcal`}
          />
          <div
            className="h-full bg-amber-400 transition-all duration-300"
            style={{ width: `${alcoholPercent}%` }}
            title={`주류 ${alcoholKcal.toLocaleString()} kcal`}
          />
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
          <div className="flex items-center gap-3 text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${isOver ? 'bg-rose-500' : 'bg-cyan-400'}`} />
              음식 <strong className="text-white">{foodKcal.toLocaleString()}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              주류 <strong className="text-amber-300">{alcoholKcal.toLocaleString()}</strong>
            </span>
          </div>

          <span className={`font-bold ${isOver ? 'text-rose-400' : 'text-emerald-400'}`}>
            {isOver
              ? `+${Math.abs(remainingKcal).toLocaleString()} kcal 초과`
              : `${remainingKcal.toLocaleString()} kcal 남음`}
          </span>
        </div>

        {/* 아침 / 점심 / 저녁 / 간식 탭 */}
        <div className="mt-4 grid grid-cols-4 gap-1.5 rounded-2xl bg-[#0B101B] p-1 ring-1 ring-white/[0.06]">
          {MEAL_TABS.map((tab) => {
            const tabKcal = meals
              .filter((m) => m.category === tab.id)
              .reduce((sum, m) => sum + m.calories, 0);
            const active = activeMealTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`meal-tab-${tab.id}`}
                type="button"
                onClick={() => setActiveMealTab(tab.id)}
                className={`flex flex-col items-center rounded-xl py-2 transition ${
                  active ? 'bg-white/[0.12] text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className="text-xs font-bold">{tab.label}</span>
                <span className="mt-0.5 text-[10px] text-slate-400 tabular-nums">
                  {tabKcal > 0 ? tabKcal.toLocaleString() : '-'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Gemini AI 자연어 입력 폼 */}
        <form onSubmit={handleAiAnalyze} className="mt-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="ai-meal-input" className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI 자연어 칼로리 계산</span>
            </label>
            {!geminiApiKey && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="text-[11px] font-semibold text-amber-300 underline underline-offset-2 hover:text-amber-200"
              >
                API 키 등록
              </button>
            )}
          </div>

          <textarea
            id="ai-meal-input"
            rows={2}
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="예: 닭가슴살 150g, 현미밥 반공기, 계란 2알"
            className="w-full resize-none rounded-2xl border border-white/10 bg-[#0B101B] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-cyan-400/70"
          />

          <button
            id="ai-calculate-btn"
            type="submit"
            disabled={aiLoading || !aiPrompt.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-cyan-500 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-cyan-400 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {aiLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>AI 칼로리 계산 중...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>AI 칼로리 계산 & 추가</span>
              </>
            )}
          </button>

          {aiError && (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{aiError}</span>
            </div>
          )}
        </form>

        {/* 수동 입력 */}
        <form onSubmit={handleManualAdd} className="mt-3.5 border-t border-white/[0.07] pt-3">
          <div className="grid grid-cols-12 gap-2">
            <input
              id="manual-food-name"
              type="text"
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              placeholder="직접 입력 (예: 프로틴 쉐이크)"
              className="col-span-7 rounded-xl border border-white/10 bg-[#0B101B] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-white/30"
              required
            />
            <input
              id="manual-food-kcal"
              type="number"
              min={0}
              max={9999}
              value={manualCalories}
              onChange={(e) => setManualCalories(e.target.value)}
              placeholder="kcal"
              className="col-span-3 rounded-xl border border-white/10 bg-[#0B101B] px-2.5 py-2 text-right text-xs text-white placeholder-slate-500 outline-none focus:border-white/30 tabular-nums"
              required
            />
            <button
              id="manual-food-add-btn"
              type="submit"
              className="col-span-2 flex items-center justify-center rounded-xl bg-white/[0.12] text-white transition hover:bg-white/[0.2] active:scale-95"
              aria-label="수동 식단 추가"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <input
            id="manual-food-comment"
            type="text"
            value={manualComment}
            onChange={(e) => setManualComment(e.target.value)}
            placeholder="선택: 한 줄 메모"
            className="mt-2 w-full rounded-xl border border-white/[0.07] bg-[#0B101B]/70 px-3 py-1.5 text-[11px] text-slate-200 placeholder-slate-500 outline-none focus:border-white/25"
          />
        </form>

        {/* 현재 끼니 식단 리스트 */}
        <div className="mt-3.5 space-y-2">
          {filteredMeals.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 py-5 text-center text-xs text-slate-500">
              기록된 {MEAL_TABS.find((t) => t.id === activeMealTab)?.label} 식단이 없습니다.
            </div>
          ) : (
            filteredMeals.map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-2.5 rounded-2xl bg-white/[0.04] p-3 ring-1 ring-white/[0.06]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-semibold text-white">{item.name}</span>
                    {item.source === 'ai' && (
                      <span className="shrink-0 rounded-md bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-bold text-cyan-300">
                        AI
                      </span>
                    )}
                  </div>
                  {item.comment && (
                    <p className="mt-0.5 text-xs leading-snug text-slate-400">{item.comment}</p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-sm font-bold text-slate-100 tabular-nums">
                    {item.calories.toLocaleString()}{' '}
                    <span className="text-[11px] font-normal text-slate-400">kcal</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveMeal(selectedDate, item.id)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-400 active:scale-95"
                    aria-label={`${item.name} 삭제`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* 음주 주종별 카운터 (음주 ON일 때 자동 확장) */}
      {drank && (
        <section id="alcohol-counter-section" className="surface-card rounded-3xl p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wine className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-bold text-white">주종별 음주량</h2>
            </div>
            <span className="text-xs font-bold text-amber-300 tabular-nums">
              +{alcoholKcal.toLocaleString()} kcal
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            {DRINK_PRESETS.map((preset) => {
              const count = drinkCounts[preset.id] ?? 0;
              return (
                <div
                  key={preset.id}
                  className={`flex flex-col justify-between rounded-2xl p-3 transition ${
                    count > 0
                      ? 'bg-amber-500/12 ring-1 ring-amber-400/35'
                      : 'bg-white/[0.03] ring-1 ring-white/[0.06]'
                  }`}
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="text-xs font-bold text-white">
                        {preset.label} ({preset.unit})
                      </span>
                      <span className="text-[11px] font-semibold text-amber-300 tabular-nums">
                        {preset.calories}kcal
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] text-slate-400">{preset.detail}</p>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between">
                    <button
                      id={`drink-dec-${preset.id}`}
                      type="button"
                      disabled={count === 0}
                      onClick={() => onUpdateDrinkCount(selectedDate, preset.id, -1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/[0.07] text-slate-200 transition hover:bg-white/[0.15] active:scale-95 disabled:opacity-30"
                      aria-label={`${preset.label} ${preset.unit} 감소`}
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>

                    <span
                      id={`drink-count-${preset.id}`}
                      className="text-sm font-extrabold text-white tabular-nums"
                    >
                      {count}
                      <span className="ml-0.5 text-[11px] font-normal text-slate-400">{preset.unit}</span>
                    </span>

                    <button
                      id={`drink-inc-${preset.id}`}
                      type="button"
                      onClick={() => onUpdateDrinkCount(selectedDate, preset.id, 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/20 text-amber-300 transition hover:bg-amber-500/30 active:scale-95"
                      aria-label={`${preset.label} ${preset.unit} 추가`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
