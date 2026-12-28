import { CheckCircle2, Circle, Cloud, CloudOff, Flame, Settings, Wine } from 'lucide-react';
import type { DailyLog, SyncStatus } from '../types';
import { calculateTotalCalories } from '../data/drinks';
import { formatKoreanShortDate, getTodayKey } from '../utils/date';

interface TopSummaryBarProps {
  todayLog?: DailyLog;
  dailyCalorieGoal: number;
  syncStatus: SyncStatus;
  onOpenSettings: () => void;
}

export function TopSummaryBar({
  todayLog,
  dailyCalorieGoal,
  syncStatus,
  onOpenSettings,
}: TopSummaryBarProps) {
  const todayKey = getTodayKey();
  const workoutDone = Boolean(todayLog?.workoutCompleted);
  const { total: totalCalories } = calculateTotalCalories(todayLog);
  const drank = Boolean(todayLog?.alcohol?.drank);
  const isOverGoal = totalCalories > dailyCalorieGoal;

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#090D16]/90 backdrop-blur-xl safe-top">
      <div className="mx-auto max-w-lg px-4 pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400 ring-1 ring-rose-500/30">
              <Flame className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-sm font-bold tracking-tight text-slate-100">
                  홈핏 15분
                </h1>
                <span
                  className="inline-flex items-center gap-1 rounded-full bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-medium text-slate-400"
                  title={syncStatus === 'synced' ? 'Firebase 동기화됨' : '로컬 저장 모드'}
                >
                  {syncStatus === 'synced' ? (
                    <>
                      <Cloud className="h-2.5 w-2.5 text-emerald-400" />
                      <span className="text-emerald-300">동기화</span>
                    </>
                  ) : (
                    <>
                      <CloudOff className="h-2.5 w-2.5 text-slate-400" />
                      <span>로컬</span>
                    </>
                  )}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">{formatKoreanShortDate(todayKey)}</p>
            </div>
          </div>

          <button
            id="open-settings-btn"
            type="button"
            onClick={onOpenSettings}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.09] hover:text-white active:scale-95"
            aria-label="설정 열기"
            title="설정 (로그인 · API 키 · 백업)"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>

        {/* 오늘 상태 요약 배지 3종 */}
        <div className="mt-2.5 grid grid-cols-3 gap-1.5">
          {/* 운동 완료 여부 */}
          <div
            id="summary-workout-badge"
            className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-semibold transition ${
              workoutDone
                ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                : 'bg-white/[0.04] text-slate-400 ring-1 ring-white/[0.06]'
            }`}
          >
            {workoutDone ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            ) : (
              <Circle className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            )}
            <span className="truncate">{workoutDone ? '운동 완료' : '운동 전'}</span>
          </div>

          {/* 총 섭취 칼로리 / 목표 칼로리 */}
          <div
            id="summary-calorie-badge"
            className={`flex items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-xs font-semibold tabular-nums transition ${
              isOverGoal
                ? 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30'
                : 'bg-white/[0.04] text-slate-200 ring-1 ring-white/[0.06]'
            }`}
          >
            <span className="truncate">
              {totalCalories.toLocaleString()}
              <span className="text-[10px] font-normal text-slate-400">
                /{dailyCalorieGoal.toLocaleString()}
              </span>
            </span>
          </div>

          {/* 음주 여부 */}
          <div
            id="summary-alcohol-badge"
            className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-semibold transition ${
              drank
                ? 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30'
                : 'bg-white/[0.04] text-slate-400 ring-1 ring-white/[0.06]'
            }`}
          >
            <Wine className={`h-3.5 w-3.5 shrink-0 ${drank ? 'text-amber-400' : 'text-slate-500'}`} />
            <span className="truncate">{drank ? '음주 🍺' : '금주'}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
