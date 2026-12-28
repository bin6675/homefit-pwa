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
  buildMonthGrid,
  calculateCurrentStreak,
  formatKoreanFullDate,
  formatMonthTitle,
  getTodayKey,
  parseDateKey,
} from '../utils/date';

interface CalendarViewProps {
  dailyLogs: Record<string, DailyLog>;
  dailyCalorieGoal: number;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  onToggleWorkout: (dateKey: string, completed: boolean) => void;
  onOpenDietForDate: (dateKey: string) => void;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;

export function CalendarView({
  dailyLogs,
  dailyCalorieGoal,
  selectedDate,
  onSelectDate,
  onToggleWorkout,
  onOpenDietForDate,
}: CalendarViewProps) {
  const initialDate = parseDateKey(selectedDate);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth()); // 0..11

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const cells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const stats = useMemo(() => {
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

    const avgCalories = calorieLoggedDays > 0 ? Math.round(calorieSum / calorieLoggedDays) : 0;
    const currentStreak = calculateCurrentStreak(dailyLogs);

    return {
      workoutDays,
      currentStreak,
      drinkingDays,
      avgCalories,
    };
  }, [dailyLogs, monthPrefix]);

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

  const handleJumpToday = () => {
    const todayKey = getTodayKey();
    const today = parseDateKey(todayKey);
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    onSelectDate(todayKey);
  };

  return (
    <div className="space-y-4">
      {/* 월간 통계 4종 */}
      <section className="grid grid-cols-2 gap-2.5" aria-label="월간 운동 및 식단 통계">
        <div className="surface-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>이번 달 운동</span>
            <Dumbbell className="h-4 w-4 text-emerald-400" />
          </div>
          <p id="stat-workout-days" className="mt-1.5 text-2xl font-extrabold text-white tabular-nums">
            {stats.workoutDays}
            <span className="ml-1 text-xs font-medium text-slate-400">일</span>
          </p>
        </div>

        <div className="surface-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>연속 운동 스트릭</span>
            <Flame className="h-4 w-4 text-rose-400" />
          </div>
          <p id="stat-current-streak" className="mt-1.5 text-2xl font-extrabold text-white tabular-nums">
            {stats.currentStreak}
            <span className="ml-1 text-xs font-medium text-slate-400">일 연속</span>
          </p>
        </div>

        <div className="surface-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>월간 음주 일수</span>
            <Beer className="h-4 w-4 text-amber-400" />
          </div>
          <p id="stat-drinking-days" className="mt-1.5 text-2xl font-extrabold text-white tabular-nums">
            {stats.drinkingDays}
            <span className="ml-1 text-xs font-medium text-slate-400">일</span>
          </p>
        </div>

        <div className="surface-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>일평균 섭취</span>
            <Utensils className="h-4 w-4 text-cyan-400" />
          </div>
          <p id="stat-avg-calories" className="mt-1.5 text-2xl font-extrabold text-white tabular-nums">
            {stats.avgCalories.toLocaleString()}
            <span className="ml-1 text-xs font-medium text-slate-400">kcal</span>
          </p>
        </div>
      </section>

      {/* 월간 캘린더 그리드 */}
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
              onClick={handleJumpToday}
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
          {cells.map((cell) => {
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
                className={`flex min-h-[66px] flex-col items-center justify-between rounded-2xl p-1.5 transition active:scale-95 ${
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
          onClick={() => onOpenDietForDate(selectedDate)}
          className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-white/[0.08] py-3 text-sm font-bold text-white transition hover:bg-white/[0.13] active:scale-[0.99]"
        >
          <span>이 날짜의 식단 · 음주 기록 보기 / 수정</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </section>
    </div>
  );
}
