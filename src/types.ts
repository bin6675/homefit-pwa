export type TabId = 'timer' | 'calendar' | 'diet';

export type WorkoutMode = 'standard' | 'upgrade';

export type TimerPhase = 'warmup' | 'work' | 'rest' | 'cooldown';

export interface WorkoutSegment {
  id: string;
  index: number;
  phase: TimerPhase;
  title: string;
  subtitle: string;
  tip: string;
  speechText: string;
  duration: number; // seconds
  startOffset: number; // cumulative seconds from 0
  setNumber?: number; // 1..3 for main circuit
  totalSets?: number;
  exerciseNumber?: number; // 1..4 for main circuit
}

export type MealCategory = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface MealItem {
  id: string;
  category: MealCategory;
  name: string;
  calories: number;
  comment?: string;
  source: 'ai' | 'manual';
  createdAt: string;
}

export type DrinkType =
  | 'soju_glass'
  | 'soju_bottle'
  | 'beer_can'
  | 'beer_draft'
  | 'highball'
  | 'whisky'
  | 'wine'
  | 'makgeolli';

export type DrinkCounts = Partial<Record<DrinkType, number>>;

export interface AlcoholLog {
  drank: boolean;
  drinks: DrinkCounts;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  workoutCompleted: boolean;
  workoutMode?: WorkoutMode;
  workoutCompletedAt?: string;
  meals: MealItem[];
  alcohol: AlcoholLog;
  updatedAt: string;
}

export interface UserSettings {
  dailyCalorieGoal: number;
  defaultWorkoutMode: WorkoutMode;
  voiceEnabled: boolean;
  soundEnabled: boolean;
  updatedAt: string;
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  settings: UserSettings;
  dailyLogs: Record<string, DailyLog>;
}

export type SyncStatus = 'local' | 'connecting' | 'synced' | 'error';
