import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Beer,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Dumbbell,
  Flame,
  Utensils,
} from 'lucide-react';
import type { DailyLog } from '../types';
import { calculateTotalCalories, formatDrinkSummary } from '../data/drinks';
import {
  addDays,
  buildMonthGrid,
  buildWeekDays,
  calculateCurrentStreak,
  formatKoreanFullDate,
  formatMonthTitle,
  formatWeekRangeTitle,
  getTodayKey,
  getWeekStartKey,
  parseDateKey,
} from '../utils/date';

type SummaryPeriod = 'weekly' | 'monthly';

interface SummaryViewProps {
  dailyLogs: Record<string, DailyLog>;
  dailyCalorieGoal: number;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  onToggleWorkout: (dateKey: string, completed: boolean) => void;
  onOpenDayDetail: (dateKey: string) => void;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;

export function SummaryView({
  dailyLogs,
  dailyCalorieGoal,
  selectedDate,
  onSelectDate,
  onToggleWorkout,
  onOpenDayDetail,
}: SummaryViewProps) {
  const [period, setPeriod] = useState<SummaryPeriod>('weekly');

  const initialDate = parseDateKey(selectedDate);
  const [weekStartKey, setWeekStartKey] = useState<string>(() => getWeekStartKey(selectedDate));
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  const weekDays = useMemo(() => buildWeekDays(weekStartKey), [weekStartKey]);
  const monthCells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);
  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;

  const currentStreak = useMemo(() => calculateCurrentStreak(dailyLogs), [dailyLogs]);

  const weeklyStats = useMemo(() => {
    let workoutDays = 0;
    let drinkingDays = 0;
    let calorieSum = 0;
    let calorieLoggedDays = 0;

    for (const day of weekDays) {
      const log = dailyLogs[day.dateKey];
      if (log?.workoutCompleted) workoutDays += 1;
      if (log?.alcohol?.drank) drinkingDays += 1;
      const { total } = calculateTotalCalories(log);
      if (total > 0) {
        calorieSum += total;
        calorieLoggedDays += 1;
      }
    }

    return {
      workoutDays,
      drinkingDays,
      avgCalories: calorieLoggedDays > 0 ? Math.round(calorieSum / calorieLoggedDays) : 0,
    };
  }, [dailyLogs, weekDays]);

  const monthlyStats = useMemo(() => {
    let workoutDays = 0;
    let drinkingDays = 0;
    let calorieSum = 0;
    let calorieLoggedDays = 0;

    for (const [dateKey, log] of Object.entries(dailyLogs)) {
      if (!dateKey.startsWith(monthPrefix)) continue;
      if (log.workoutCompleted) workoutDays += 1;
      if (log.alcohol?.drank) drinkingDays += 1;
      const { total } = calculateTotalCalories(log);
      if (total > 0) {
        calorieSum += total;
        calorieLoggedDays += 1;
      }
    }

    return {
      workoutDays,
      drinkingDays,
      avgCalories: calorieLoggedDays > 0 ? Math.round(calorieSum / calorieLoggedDays) : 0,
    };
  }, [dailyLogs, monthPrefix]);

  const activeStats = period === 'weekly' ? weeklyStats : monthlyStats;

  const selectedLog = dailyLogs[selectedDate];
  const selectedCalories = calculateTotalCalories(selectedLog);
  const selectedWorkoutDone = Boolean(selectedLog?.workoutCompleted);
  const selectedDrank = Boolean(selectedLog?.alcohol?.drank);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpThisWeek = () => {
    const todayKey = getTodayKey();
    setWeekStartKey(getWeekStartKey(todayKey));
    onSelectDate(todayKey);
  };

  const handleJumpThisMonth = () => {
    const todayKey = getTodayKey();
    const today = parseDateKey(todayKey);
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    onSelectDate(todayKey);
  };

  return (
    <div className="space-y-4">
      {/* 주간 / 월간 전환 세그먼트 */}
      <div
        className="grid grid-cols-2 gap-1 rounded-2xl bg-[#0F1626] p-1 ring-1 ring-white/[0.08]"
        role="tablist"
        aria-label="주간 및 월간 종합 전환"
      >
        <button
          id="summary-period-weekly"
          type="button"
          role="tab"
          aria-selected={period === 'weekly'}
          onClick={() => setPeriod('weekly')}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            period === 'weekly'
              ? 'bg-rose-500 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          주간 종합
        </button>
        <button
          id="summary-period-monthly"
          type="button"
          role="tab"
          aria-selected={period === 'monthly'}
          onClick={() => setPeriod('monthly')}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            period === 'monthly'
              ? 'bg-rose-500 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          월간 종합
        </button>
      </div>

      {/* 핵심 통계 4종 */}
      <section className="grid grid-cols-2 gap-2.5" aria-label="종합 통계">
        <div className="surface-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{period === 'weekly' ? '주간 운동' : '이번 달 운동'}</span>
            <Dumbbell className="h-4 w-4 text-emerald-400" />
          </div>
          <p id="stat-workout-days" className="mt-1.5 text-2xl font-extrabold text-white tabular-nums">
            {activeStats.workoutDays}
            <span className="ml-1 text-xs font-medium text-slate-400">
              {period === 'weekly' ? '/ 7일' : '일'}
            </span>
          </p>
        </div>

        <div className="surface-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>연속 운동 스트릭</span>
            <Flame className="h-4 w-4 text-rose-400" />
          </div>
          <p id="stat-current-streak" className="mt-1.5 text-2xl font-extrabold text-white tabular-nums">
            {currentStreak}
            <span className="ml-1 text-xs font-medium text-slate-400">일 연속</span>
          </p>
        </div>

        <div className="surface-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{period === 'weekly' ? '주간 음주' : '월간 음주'}</span>
            <Beer className="h-4 w-4 text-amber-400" />
          </div>
          <p id="stat-drinking-days" className="mt-1.5 text-2xl font-extrabold text-white tabular-nums">
            {activeStats.drinkingDays}
            <span className="ml-1 text-xs font-medium text-slate-400">일</span>
          </p>
        </div>

        <div className="surface-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{period === 'weekly' ? '주간 일평균' : '월간 일평균'}</span>
            <Utensils className="h-4 w-4 text-cyan-400" />
          </div>
          <p id="stat-avg-calories" className="mt-1.5 text-2xl font-extrabold text-white tabular-nums">
            {activeStats.avgCalories.toLocaleString()}
            <span className="ml-1 text-xs font-medium text-slate-400">kcal</span>
          </p>
        </div>
      </section>

      {/* 주간 종합 보드 */}
      {period === 'weekly' && (
        <section className="surface-card rounded-3xl p-4">
          <div className="flex items-center justify-between gap-2">
            <button
              id="weekly-prev-btn"
              type="button"
              onClick={() => setWeekStartKey((prev) => addDays(prev, -7))}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.09] hover:text-white active:scale-95"
              aria-label="이전 주"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white">{formatWeekRangeTitle(weekStartKey)}</h2>
              <button
                type="button"
                onClick={handleJumpThisWeek}
                className="rounded-lg bg-white/[0.06] px-2 py-0.5 text-[11px] font-semibold text-slate-300 transition hover:bg-white/[0.12] hover:text-white"
              >
                이번 주
              </button>
            </div>

            <button
              id="weekly-next-btn"
              type="button"
              onClick={() => setWeekStartKey((prev) => addDays(prev, 7))}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.09] hover:text-white active:scale-95"
              aria-label="다음 주"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* 7일(월~일) 바 차트 & 체크 그리드 */}
          <div className="mt-4 grid grid-cols-7 gap-1.5">
            {weekDays.map((day) => {
              const log = dailyLogs[day.dateKey];
              const workoutDone = Boolean(log?.workoutCompleted);
              const drank = Boolean(log?.alcohol?.drank);
              const { total: totalKcal } = calculateTotalCalories(log);
              const isSelected = day.dateKey === selectedDate;
              const isOverGoal = totalKcal > dailyCalorieGoal;
              const barHeightPercent = Math.min(
                100,
                Math.round((totalKcal / Math.max(1, dailyCalorieGoal)) * 100),
              );

              return (
                <button
                  key={day.dateKey}
                  id={`weekly-cell-${day.dateKey}`}
                  type="button"
                  onClick={() => onSelectDate(day.dateKey)}
                  className={`flex flex-col items-center rounded-2xl px-1 py-2 transition active:scale-95 ${
                    isSelected
                      ? 'bg-rose-500/20 ring-1 ring-rose-400/70'
                      : day.isToday
                        ? 'bg-white/[0.08] ring-1 ring-white/25'
                        : 'bg-white/[0.03] hover:bg-white/[0.06]'
                  }`}
                >
                  <span
                    className={`text-[10px] font-semibold ${
                      day.weekday === '일'
                        ? 'text-rose-400/90'
                        : day.weekday === '토'
                          ? 'text-cyan-400/90'
                          : 'text-slate-400'
                    }`}
                  >
                    {day.weekday}
                  </span>
                  <span
                    className={`mt-0.5 text-xs font-bold tabular-nums ${
                      day.isToday ? 'text-rose-300' : 'text-slate-200'
                    }`}
                  >
                    {day.dayNumber}
                  </span>

                  {/* 세로 칼로리 바 */}
                  <div className="mt-2 flex h-14 w-3 items-end overflow-hidden rounded-full bg-white/[0.07]">
                    <div
                      className={`w-full rounded-full transition-all duration-300 ${
                        totalKcal === 0
                          ? 'bg-transparent'
                          : isOverGoal
                            ? 'bg-rose-500'
                            : 'bg-cyan-400'
                      }`}
                      style={{ height: `${totalKcal > 0 ? Math.max(12, barHeightPercent) : 0}%` }}
                    />
                  </div>

                  <div className="mt-2 flex min-h-[15px] items-center justify-center gap-0.5 text-[11px] leading-none">
                    {workoutDone && <span title="운동 완료">✅</span>}
                    {drank && <span title="음주">🍺</span>}
                  </div>

                  <span
                    className={`mt-1 w-full truncate text-center text-[9px] font-semibold tabular-nums ${
                      totalKcal === 0
                        ? 'text-slate-600'
                        : isOverGoal
                          ? 'text-rose-300'
                          : 'text-slate-300'
                    }`}
                  >
                    {totalKcal > 0 ? totalKcal.toLocaleString() : '-'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 월간 종합 캘린더 */}
      {period === 'monthly' && (
        <section className="surface-card rounded-3xl p-4">
          <div className="flex items-center justify-between">
            <button
              id="calendar-prev-month-btn"
              type="button"
              onClick={handlePrevMonth}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.09] hover:text-white active:scale-95"
              aria-label="이전 달"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white">{formatMonthTitle(viewYear, viewMonth)}</h2>
              <button
                type="button"
                onClick={handleJumpThisMonth}
                className="rounded-lg bg-white/[0.06] px-2 py-0.5 text-[11px] font-semibold text-slate-300 transition hover:bg-white/[0.12] hover:text-white"
              >
                오늘
              </button>
            </div>

            <button
              id="calendar-next-month-btn"
              type="button"
              onClick={handleNextMonth}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.09] hover:text-white active:scale-95"
              aria-label="다음 달"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* 요일 헤더 */}
          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold">
            {WEEKDAYS.map((day, idx) => (
              <div
                key={day}
                className={
                  idx === 0 ? 'text-rose-400/80' : idx === 6 ? 'text-cyan-400/80' : 'text-slate-400'
                }
              >
                {day}
              </div>
            ))}
          </div>

          {/* 날짜 셀 */}
          <div className="mt-2 grid grid-cols-7 gap-1.5">
            {monthCells.map((cell) => {
              const log = dailyLogs[cell.dateKey];
              const workoutDone = Boolean(log?.workoutCompleted);
              const drank = Boolean(log?.alcohol?.drank);
              const { total: totalKcal } = calculateTotalCalories(log);
              const isSelected = cell.dateKey === selectedDate;
              const isOverGoal = totalKcal > dailyCalorieGoal;

              return (
                <button
                  key={cell.dateKey}
                  id={`calendar-cell-${cell.dateKey}`}
                  type="button"
                  onClick={() => {
                    onSelectDate(cell.dateKey);
                    if (!cell.isCurrentMonth) {
                      const parsed = parseDateKey(cell.dateKey);
                      setViewYear(parsed.getFullYear());
                      setViewMonth(parsed.getMonth());
                    }
                  }}
                  className={`flex min-h-[64px] flex-col items-center justify-between rounded-2xl p-1.5 transition active:scale-95 ${
                    isSelected
                      ? 'bg-rose-500/20 ring-1 ring-rose-400/70'
                      : cell.isToday
                        ? 'bg-white/[0.08] ring-1 ring-white/25'
                        : 'bg-white/[0.025] hover:bg-white/[0.06]'
                  } ${cell.isCurrentMonth ? '' : 'opacity-40'}`}
                >
                  <span
                    className={`text-xs font-bold tabular-nums ${
                      cell.isToday ? 'text-rose-300' : 'text-slate-200'
                    }`}
                  >
                    {cell.dayNumber}
                  </span>

                  <div className="flex min-h-[16px] items-center justify-center gap-0.5 text-[11px] leading-none">
                    {workoutDone && <span title="운동 완료">✅</span>}
                    {drank && <span title="음주">🍺</span>}
                  </div>

                  <span
                    className={`w-full truncate text-center text-[10px] font-semibold tabular-nums ${
                      totalKcal === 0
                        ? 'text-transparent'
                        : isOverGoal
                          ? 'text-rose-300'
                          : 'text-slate-300'
                    }`}
                  >
                    {totalKcal > 0 ? totalKcal.toLocaleString() : '-'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 선택한 날짜 상세 카드 */}
      <section id="calendar-selected-day-card" className="surface-card rounded-3xl p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold text-slate-400">선택한 날짜 기록</p>
            <h3 className="mt-0.5 text-base font-bold text-white">
              {formatKoreanFullDate(selectedDate)}
            </h3>
          </div>

          <button
            id="calendar-toggle-workout-btn"
            type="button"
            onClick={() => onToggleWorkout(selectedDate, !selectedWorkoutDone)}
            className={`flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-bold transition active:scale-95 ${
              selectedWorkoutDone
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                : 'bg-white/[0.07] text-slate-200 ring-1 ring-white/15 hover:bg-white/[0.12]'
            }`}
          >
            {selectedWorkoutDone ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span>운동 완료</span>
              </>
            ) : (
              <>
                <Circle className="h-4 w-4 text-slate-400" />
                <span>운동 체크</span>
              </>
            )}
          </button>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-white/[0.04] p-3 ring-1 ring-white/[0.06]">
            <p className="text-[11px] text-slate-400">총 섭취 칼로리</p>
            <p className="mt-1 text-lg font-extrabold text-white tabular-nums">
              {selectedCalories.total.toLocaleString()}{' '}
              <span className="text-xs font-normal text-slate-400">kcal</span>
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
              음식 {selectedCalories.food.toLocaleString()} + 주류 {selectedCalories.alcohol.toLocaleString()}
            </p>
          </div>

          <div className="rounded-2xl bg-white/[0.04] p-3 ring-1 ring-white/[0.06]">
            <p className="text-[11px] text-slate-400">음주 기록</p>
            <p className={`mt-1 text-sm font-bold ${selectedDrank ? 'text-amber-300' : 'text-slate-300'}`}>
              {selectedDrank ? '음주 🍺' : '금주'}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-slate-400">
              {formatDrinkSummary(selectedLog?.alcohol)}
            </p>
          </div>
        </div>

        <button
          id="calendar-open-diet-btn"
          type="button"
          onClick={() => onOpenDayDetail(selectedDate)}
          className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-white/[0.08] py-3 text-sm font-bold text-white transition hover:bg-white/[0.13] active:scale-[0.99]"
        >
          <span>이 날짜의 체크리스트 · 식단 보기</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </section>
    </div>
  );
}
