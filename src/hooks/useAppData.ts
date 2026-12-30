import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import type {
  DailyLog,
  DrinkType,
  MealCategory,
  MealItem,
  SyncStatus,
  UserSettings,
  WorkoutMode,
} from '../types';
import {
  batchUploadLogsToCloud,
  isFirebaseConfigured,
  saveDailyLogToCloud,
  saveSettingsToCloud,
  signInWithGoogle,
  signOutGoogle,
  subscribeAuthState,
  subscribeUserDailyLogs,
  subscribeUserSettings,
} from '../services/firebase';
import {
  createBackupPayload,
  createEmptyDailyLog,
  DEFAULT_SETTINGS,
  loadGeminiApiKey,
  loadGeminiModel,
  loadLocalLogs,
  loadLocalSettings,
  parseBackupPayload,
  saveGeminiApiKey,
  saveGeminiModel,
  saveLocalLogs,
  saveLocalSettings,
} from '../services/storage';
import { getTodayKey } from '../utils/date';

function mergeLogsSafely(
  localLogs: Record<string, DailyLog>,
  cloudLogs: Record<string, DailyLog>,
): { merged: Record<string, DailyLog>; localOnlyOrNewer: Record<string, DailyLog> } {
  const merged: Record<string, DailyLog> = { ...cloudLogs };
  const localOnlyOrNewer: Record<string, DailyLog> = {};

  for (const [dateKey, localLog] of Object.entries(localLogs)) {
    const cloudLog = cloudLogs[dateKey];
    if (!cloudLog) {
      merged[dateKey] = localLog;
      localOnlyOrNewer[dateKey] = localLog;
      continue;
    }

    const localTime = Date.parse(localLog.updatedAt || '') || 0;
    const cloudTime = Date.parse(cloudLog.updatedAt || '') || 0;
    if (localTime > cloudTime) {
      merged[dateKey] = localLog;
      localOnlyOrNewer[dateKey] = localLog;
    }
  }

  return { merged, localOnlyOrNewer };
}

export function useAppData() {
  const [user, setUser] = useState<User | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [syncError, setSyncError] = useState<string | null>(null);

  const [dailyLogs, setDailyLogs] = useState<Record<string, DailyLog>>(() => loadLocalLogs());
  const [settings, setSettings] = useState<UserSettings>(() => loadLocalSettings());

  const [geminiApiKey, setGeminiApiKeyState] = useState<string>(() => loadGeminiApiKey());
  const [geminiModel, setGeminiModelState] = useState<string>(() => loadGeminiModel());

  const initialCloudMergeDoneRef = useRef<string | null>(null);

  // Ask the browser for persistent storage so mobile browsers avoid evicting localStorage
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => {});
    }
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = subscribeAuthState((nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        initialCloudMergeDoneRef.current = null;
        setSyncStatus('local');
        setSyncError(null);
        setDailyLogs(loadLocalLogs());
        setSettings(loadLocalSettings());
      } else {
        setSyncStatus('connecting');
      }
    });
    return unsubscribe;
  }, []);

  // Firestore real-time listeners when logged in
  useEffect(() => {
    if (!user) return;

    let logsReady = false;
    let settingsReady = false;

    const markSynced = () => {
      if (logsReady && settingsReady) {
        setSyncStatus('synced');
        setSyncError(null);
      }
    };

    const unsubLogs = subscribeUserDailyLogs(
      user.uid,
      (cloudLogs) => {
        logsReady = true;

        // On first snapshot for this signed-in session, safely merge any existing local logs
        // so an empty cloud snapshot can NEVER wipe locally recorded days.
        if (initialCloudMergeDoneRef.current !== user.uid) {
          initialCloudMergeDoneRef.current = user.uid;
          const localLogs = loadLocalLogs();
          const { merged, localOnlyOrNewer } = mergeLogsSafely(localLogs, cloudLogs);
          setDailyLogs(merged);
          saveLocalLogs(merged);

          if (Object.keys(localOnlyOrNewer).length > 0) {
            void batchUploadLogsToCloud(user.uid, localOnlyOrNewer, loadLocalSettings()).catch((err) => {
              setSyncStatus('error');
              setSyncError(err instanceof Error ? err.message : '로컬 기록 병합 실패');
            });
          }
        } else {
          setDailyLogs(cloudLogs);
          saveLocalLogs(cloudLogs);
        }

        markSynced();
      },
      (err) => {
        setSyncStatus('error');
        setSyncError(err.message);
      },
    );

    const unsubSettings = subscribeUserSettings(
      user.uid,
      (cloudSettings) => {
        settingsReady = true;
        if (cloudSettings) {
          const merged: UserSettings = {
            ...DEFAULT_SETTINGS,
            ...cloudSettings,
          };
          setSettings(merged);
          saveLocalSettings(merged);
        }
        markSynced();
      },
      (err) => {
        setSyncStatus('error');
        setSyncError(err.message);
      },
    );

    return () => {
      unsubLogs();
      unsubSettings();
    };
  }, [user]);

  const mutateDailyLog = useCallback(
    (dateKey: string, updater: (prev: DailyLog) => DailyLog) => {
      setDailyLogs((prevLogs) => {
        const existing = prevLogs[dateKey] ?? createEmptyDailyLog(dateKey);
        const updated: DailyLog = {
          ...updater(existing),
          date: dateKey,
          updatedAt: new Date().toISOString(),
        };
        const nextLogs = {
          ...prevLogs,
          [dateKey]: updated,
        };
        saveLocalLogs(nextLogs);

        if (user) {
          void saveDailyLogToCloud(user.uid, updated).catch((err) => {
            setSyncStatus('error');
            setSyncError(err instanceof Error ? err.message : '클라우드 저장 실패');
          });
        }
        return nextLogs;
      });
    },
    [user],
  );

  const updateSettings = useCallback(
    (patch: Partial<UserSettings>) => {
      setSettings((prev) => {
        const next: UserSettings = {
          ...prev,
          ...patch,
          updatedAt: new Date().toISOString(),
        };
        saveLocalSettings(next);
        if (user) {
          void saveSettingsToCloud(user.uid, next).catch((err) => {
            setSyncStatus('error');
            setSyncError(err instanceof Error ? err.message : '설정 동기화 실패');
          });
        }
        return next;
      });
    },
    [user],
  );

  const markWorkoutCompleted = useCallback(
    (dateKey: string, completed: boolean, mode?: WorkoutMode) => {
      mutateDailyLog(dateKey, (log) => ({
        ...log,
        workoutCompleted: completed,
        workoutMode: completed ? (mode ?? log.workoutMode ?? settings.defaultWorkoutMode) : log.workoutMode,
        workoutCompletedAt: completed ? new Date().toISOString() : undefined,
      }));
    },
    [mutateDailyLog, settings.defaultWorkoutMode],
  );

  const addMeals = useCallback(
    (
      dateKey: string,
      category: MealCategory,
      items: Array<{ name: string; calories: number; comment?: string; source: 'ai' | 'manual' }>,
    ) => {
      const now = new Date().toISOString();
      const created: MealItem[] = items.map((item, idx) => ({
        id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        category,
        name: item.name.trim(),
        calories: Math.max(0, Math.round(item.calories)),
        comment: item.comment?.trim() || undefined,
        source: item.source,
        createdAt: now,
      }));

      mutateDailyLog(dateKey, (log) => ({
        ...log,
        meals: [...log.meals, ...created],
      }));
    },
    [mutateDailyLog],
  );

  const removeMeal = useCallback(
    (dateKey: string, mealId: string) => {
      mutateDailyLog(dateKey, (log) => ({
        ...log,
        meals: log.meals.filter((m) => m.id !== mealId),
      }));
    },
    [mutateDailyLog],
  );

  const toggleAlcohol = useCallback(
    (dateKey: string, drank: boolean) => {
      mutateDailyLog(dateKey, (log) => ({
        ...log,
        alcohol: {
          drank,
          drinks: drank ? log.alcohol.drinks : {},
        },
      }));
    },
    [mutateDailyLog],
  );

  const updateDrinkCount = useCallback(
    (dateKey: string, drinkType: DrinkType, delta: number) => {
      mutateDailyLog(dateKey, (log) => {
        const current = log.alcohol.drinks[drinkType] ?? 0;
        const nextCount = Math.max(0, current + delta);
        const nextDrinks = { ...log.alcohol.drinks };
        if (nextCount === 0) {
          delete nextDrinks[drinkType];
        } else {
          nextDrinks[drinkType] = nextCount;
        }
        const totalDrinks = Object.values(nextDrinks).reduce((sum, n) => sum + (n ?? 0), 0);
        return {
          ...log,
          alcohol: {
            drank: totalDrinks > 0 ? true : log.alcohol.drank,
            drinks: nextDrinks,
          },
        };
      });
    },
    [mutateDailyLog],
  );

  const setGeminiApiKey = useCallback((key: string) => {
    saveGeminiApiKey(key);
    setGeminiApiKeyState(key.trim());
  }, []);

  const setGeminiModel = useCallback((model: string) => {
    saveGeminiModel(model);
    setGeminiModelState(model.trim());
  }, []);

  const handleSignIn = useCallback(async () => {
    const localSnapshotLogs = loadLocalLogs();
    const localSnapshotSettings = loadLocalSettings();
    const signedInUser = await signInWithGoogle();
    // If user had local records created before signing in, merge them safely into cloud
    if (Object.keys(localSnapshotLogs).length > 0) {
      await batchUploadLogsToCloud(signedInUser.uid, localSnapshotLogs, localSnapshotSettings);
    }
    return signedInUser;
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutGoogle();
  }, []);

  const exportBackupJson = useCallback(() => {
    const payload = createBackupPayload(settings, dailyLogs);
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `homefit-backup-${getTodayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [dailyLogs, settings]);

  const importBackupJson = useCallback(
    async (jsonText: string) => {
      const payload = parseBackupPayload(jsonText);
      const mergedLogs: Record<string, DailyLog> = {
        ...dailyLogs,
        ...payload.dailyLogs,
      };
      setDailyLogs(mergedLogs);
      setSettings(payload.settings);
      saveLocalLogs(mergedLogs);
      saveLocalSettings(payload.settings);

      if (user) {
        await batchUploadLogsToCloud(user.uid, mergedLogs, payload.settings);
      }

      return Object.keys(payload.dailyLogs).length;
    },
    [dailyLogs, user],
  );

  return {
    user,
    isFirebaseConfigured,
    syncStatus,
    syncError,
    dailyLogs,
    settings,
    geminiApiKey,
    geminiModel,
    updateSettings,
    markWorkoutCompleted,
    addMeals,
    removeMeal,
    toggleAlcohol,
    updateDrinkCount,
    setGeminiApiKey,
    setGeminiModel,
    handleSignIn,
    handleSignOut,
    exportBackupJson,
    importBackupJson,
  };
}
