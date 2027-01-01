import type { DailyLog } from '../types';

const KOREAN_WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;

export function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayKey(): string {
  return formatDateKey(new Date());
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateKey: string, delta: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + delta);
  return formatDateKey(date);
}

export function getWeekdayLabel(dateKey: string): string {
  return KOREAN_WEEKDAYS[parseDateKey(dateKey).getDay()];
}

export function formatKoreanShortDate(dateKey: string): string {
  const date = parseDateKey(dateKey);
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const weekday = KOREAN_WEEKDAYS[date.getDay()];
  return `${month}월 ${day}일 (${weekday})`;
}

export function formatKoreanFullDate(dateKey: string): string {
  const date = parseDateKey(dateKey);
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const weekday = KOREAN_WEEKDAYS[date.getDay()];
  return `${year}.${String(month).padStart(2, '0')}.${String(day).padStart(2, '0')} (${weekday})`;
}

export function formatMonthTitle(year: number, monthIndex: number): string {
  return `${year}년 ${monthIndex + 1}월`;
}

/**
 * Returns the Monday dateKey of the week containing the given dateKey (Mon..Sun).
 */
export function getWeekStartKey(dateKey: string): string {
  const date = parseDateKey(dateKey);
  const day = date.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diffToMonday);
  return formatDateKey(date);
}

export interface WeekDayCell {
  dateKey: string;
  dayNumber: number;
  weekday: string;
  isToday: boolean;
}

export function buildWeekDays(weekStartKey: string): WeekDayCell[] {
  const todayKey = getTodayKey();
  const cells: WeekDayCell[] = [];
  for (let i = 0; i < 7; i++) {
    const dateKey = addDays(weekStartKey, i);
    const parsed = parseDateKey(dateKey);
    cells.push({
      dateKey,
      dayNumber: parsed.getDate(),
      weekday: KOREAN_WEEKDAYS[parsed.getDay()],
      isToday: dateKey === todayKey,
    });
  }
  return cells;
}

export function formatWeekRangeTitle(weekStartKey: string): string {
  const start = parseDateKey(weekStartKey);
  const end = parseDateKey(addDays(weekStartKey, 6));
  const sm = start.getMonth() + 1;
  const sd = start.getDate();
  const em = end.getMonth() + 1;
  const ed = end.getDate();
  if (sm === em) {
    return `${start.getFullYear()}년 ${sm}월 ${sd}일 ~ ${ed}일`;
  }
  return `${sm}월 ${sd}일 ~ ${em}월 ${ed}일`;
}

export interface CalendarCell {
  dateKey: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
}

export function buildMonthGrid(year: number, monthIndex: number): CalendarCell[] {
  const todayKey = getTodayKey();
  const firstDayOfMonth = new Date(year, monthIndex, 1);
  const startWeekday = firstDayOfMonth.getDay(); // 0 = Sun
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, monthIndex, 0).getDate();

  const cells: CalendarCell[] = [];

  for (let i = startWeekday - 1; i >= 0; i--) {
    const d = new Date(year, monthIndex - 1, daysInPrevMonth - i);
    const dateKey = formatDateKey(d);
    cells.push({
      dateKey,
      dayNumber: d.getDate(),
      isCurrentMonth: false,
      isToday: dateKey === todayKey,
    });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, monthIndex, day);
    const dateKey = formatDateKey(d);
    cells.push({
      dateKey,
      dayNumber: day,
      isCurrentMonth: true,
      isToday: dateKey === todayKey,
    });
  }

  const remaining = (7 - (cells.length % 7)) % 7;
  for (let day = 1; day <= remaining; day++) {
    const d = new Date(year, monthIndex + 1, day);
    const dateKey = formatDateKey(d);
    cells.push({
      dateKey,
      dayNumber: day,
      isCurrentMonth: false,
      isToday: dateKey === todayKey,
    });
  }

  return cells;
}

/**
 * Calculates current consecutive workout streak ending today (or yesterday if today isn't completed yet).
 */
export function calculateCurrentStreak(logs: Record<string, DailyLog>): number {
  const todayKey = getTodayKey();
  let cursor = logs[todayKey]?.workoutCompleted ? todayKey : addDays(todayKey, -1);

  if (!logs[cursor]?.workoutCompleted) {
    return 0;
  }

  let streak = 0;
  while (logs[cursor]?.workoutCompleted) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function formatMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
