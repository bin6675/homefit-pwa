import type { BackupPayload, DailyLog, UserSettings } from '../types';

const STORAGE_KEYS = {
  DAILY_LOGS: 'homefit_daily_logs_v1',
  SETTINGS: 'homefit_settings_v1',
  GEMINI_API_KEY: 'homefit_gemini_api_key',
  GEMINI_MODEL: 'homefit_gemini_model',
} as const;

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

const DEPRECATED_GEMINI_MODELS = new Set([
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-3.5-flash',
  'gemini-3.7-flash',
]);

export function normalizeGeminiModel(model?: string | null): string {
  const trimmed = (model ?? '').trim();
  if (!trimmed || DEPRECATED_GEMINI_MODELS.has(trimmed)) {
    return DEFAULT_GEMINI_MODEL;
  }
  return trimmed;
}

export const DEFAULT_SETTINGS: UserSettings = {
  dailyCalorieGoal: 2000,
  defaultWorkoutMode: 'standard',
  voiceEnabled: true,
  soundEnabled: true,
  updatedAt: new Date(0).toISOString(),
};

export function createEmptyDailyLog(date: string): DailyLog {
  return {
    date,
    workoutCompleted: false,
    meals: [],
    alcohol: {
      drank: false,
      drinks: {},
    },
    updatedAt: new Date().toISOString(),
  };
}

export function loadLocalLogs(): Record<string, DailyLog> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DAILY_LOGS);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, DailyLog>;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed;
  } catch {
    return {};
  }
}

export function saveLocalLogs(logs: Record<string, DailyLog>): void {
  try {
    localStorage.setItem(STORAGE_KEYS.DAILY_LOGS, JSON.stringify(logs));
  } catch {
    // Ignore quota errors
  }
}

export function loadLocalSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      dailyCalorieGoal:
        typeof parsed.dailyCalorieGoal === 'number' && parsed.dailyCalorieGoal >= 500
          ? Math.round(parsed.dailyCalorieGoal)
          : DEFAULT_SETTINGS.dailyCalorieGoal,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveLocalSettings(settings: UserSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore quota errors
  }
}

export function loadGeminiApiKey(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.GEMINI_API_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveGeminiApiKey(apiKey: string): void {
  try {
    const trimmed = apiKey.trim();
    if (!trimmed) {
      localStorage.removeItem(STORAGE_KEYS.GEMINI_API_KEY);
    } else {
      localStorage.setItem(STORAGE_KEYS.GEMINI_API_KEY, trimmed);
    }
  } catch {
    // Ignore
  }
}

export function loadGeminiModel(): string {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.GEMINI_MODEL);
    const normalized = normalizeGeminiModel(stored);
    if (stored && stored !== normalized) {
      localStorage.setItem(STORAGE_KEYS.GEMINI_MODEL, normalized);
    }
    return normalized;
  } catch {
    return DEFAULT_GEMINI_MODEL;
  }
}

export function saveGeminiModel(model: string): void {
  try {
    const normalized = normalizeGeminiModel(model);
    localStorage.setItem(STORAGE_KEYS.GEMINI_MODEL, normalized);
  } catch {
    // Ignore
  }
}

export function createBackupPayload(
  settings: UserSettings,
  dailyLogs: Record<string, DailyLog>,
): BackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    dailyLogs,
  };
}

export function parseBackupPayload(jsonText: string): BackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('올바른 JSON 파일 형식이 아닙니다.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('백업 데이터 구조가 올바르지 않습니다.');
  }

  const candidate = parsed as Partial<BackupPayload>;
  if (!candidate.dailyLogs || typeof candidate.dailyLogs !== 'object') {
    throw new Error('백업 파일에 dailyLogs 데이터가 없습니다.');
  }

  const sanitizedLogs: Record<string, DailyLog> = {};
  for (const [dateKey, rawLog] of Object.entries(candidate.dailyLogs)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !rawLog || typeof rawLog !== 'object') {
      continue;
    }
    const base = createEmptyDailyLog(dateKey);
    sanitizedLogs[dateKey] = {
      ...base,
      ...rawLog,
      date: dateKey,
      workoutCompleted: Boolean(rawLog.workoutCompleted),
      meals: Array.isArray(rawLog.meals) ? rawLog.meals : [],
      alcohol: {
        drank: Boolean(rawLog.alcohol?.drank),
        drinks: rawLog.alcohol?.drinks && typeof rawLog.alcohol.drinks === 'object' ? rawLog.alcohol.drinks : {},
      },
      updatedAt: typeof rawLog.updatedAt === 'string' ? rawLog.updatedAt : new Date().toISOString(),
    };
  }

  const mergedSettings: UserSettings = {
    ...DEFAULT_SETTINGS,
    ...(candidate.settings && typeof candidate.settings === 'object' ? candidate.settings : {}),
    updatedAt: new Date().toISOString(),
  };

  return {
    version: 1,
    exportedAt: candidate.exportedAt || new Date().toISOString(),
    settings: mergedSettings,
    dailyLogs: sanitizedLogs,
  };
}
