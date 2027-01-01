import { useCallback, useEffect, useMemo, useState } from 'react';
import type { TabId, WorkoutMode } from './types';
import { useAppData } from './hooks/useAppData';
import { getDailyBonusExercise } from './data/workoutPlan';
import { getTodayKey } from './utils/date';
import { TopSummaryBar } from './components/TopSummaryBar';
import { BottomNav } from './components/BottomNav';
import { TodayView } from './components/TodayView';
import { SummaryView } from './components/SummaryView';
import { WorkoutTimerModal } from './components/WorkoutTimerModal';
import { SettingsModal } from './components/SettingsModal';

export default function App() {
  const {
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
  } = useAppData();

  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayKey());
  const [bonusOffsets, setBonusOffsets] = useState<Record<string, number>>({});
  const [timerModalOpen, setTimerModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const todayKey = getTodayKey();
  const todayLog = dailyLogs[todayKey];

  const bonusExercise = useMemo(
    () => getDailyBonusExercise(selectedDate, bonusOffsets[selectedDate] ?? 0),
    [selectedDate, bonusOffsets],
  );

  const handleCycleBonusExercise = useCallback(() => {
    setBonusOffsets((prev) => ({
      ...prev,
      [selectedDate]: (prev[selectedDate] ?? 0) + 1,
    }));
  }, [selectedDate]);

  const handleWorkoutComplete = useCallback(
    (mode: WorkoutMode) => {
      markWorkoutCompleted(selectedDate, true, mode);
      notify('오늘의 홈트 완료! 체크리스트에 기록되었습니다.');
    },
    [markWorkoutCompleted, notify, selectedDate],
  );

  const handleOpenDayDetail = useCallback((dateKey: string) => {
    setSelectedDate(dateKey);
    setActiveTab('today');
  }, []);

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100">
      <TopSummaryBar
        todayLog={todayLog}
        dailyCalorieGoal={settings.dailyCalorieGoal}
        syncStatus={syncStatus}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="mx-auto max-w-lg px-4 pt-4 pb-28">
        {activeTab === 'today' && (
          <TodayView
            selectedDate={selectedDate}
            dailyLog={dailyLogs[selectedDate]}
            dailyCalorieGoal={settings.dailyCalorieGoal}
            bonusExercise={bonusExercise}
            geminiApiKey={geminiApiKey}
            geminiModel={geminiModel}
            onSelectDate={setSelectedDate}
            onToggleWorkout={(dateKey, completed) => {
              markWorkoutCompleted(dateKey, completed);
              notify(completed ? '운동 완료로 체크했습니다!' : '운동 체크를 해제했습니다.');
            }}
            onOpenWorkoutTimer={() => setTimerModalOpen(true)}
            onCycleBonusExercise={handleCycleBonusExercise}
            onUpdateCalorieGoal={(dailyCalorieGoal) => updateSettings({ dailyCalorieGoal })}
            onAddMeals={addMeals}
            onRemoveMeal={removeMeal}
            onToggleAlcohol={toggleAlcohol}
            onUpdateDrinkCount={updateDrinkCount}
            onOpenSettings={() => setSettingsOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === 'summary' && (
          <SummaryView
            dailyLogs={dailyLogs}
            dailyCalorieGoal={settings.dailyCalorieGoal}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            onToggleWorkout={(dateKey, completed) => {
              markWorkoutCompleted(dateKey, completed);
              notify(completed ? `${dateKey} 운동 완료로 표시했습니다.` : `${dateKey} 운동 체크를 해제했습니다.`);
            }}
            onOpenDayDetail={handleOpenDayDetail}
          />
        )}
      </main>

      <BottomNav activeTab={activeTab} onChangeTab={setActiveTab} />

      {timerModalOpen && (
        <WorkoutTimerModal
          bonusExercise={bonusExercise}
          mode={settings.defaultWorkoutMode}
          voiceEnabled={settings.voiceEnabled}
          soundEnabled={settings.soundEnabled}
          workoutCompleted={Boolean(dailyLogs[selectedDate]?.workoutCompleted)}
          onChangeMode={(defaultWorkoutMode) => updateSettings({ defaultWorkoutMode })}
          onToggleVoice={(voiceEnabled) => updateSettings({ voiceEnabled })}
          onToggleSound={(soundEnabled) => updateSettings({ soundEnabled })}
          onWorkoutComplete={handleWorkoutComplete}
          onClose={() => setTimerModalOpen(false)}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          user={user}
          isFirebaseConfigured={isFirebaseConfigured}
          syncStatus={syncStatus}
          syncError={syncError}
          dailyCalorieGoal={settings.dailyCalorieGoal}
          geminiApiKey={geminiApiKey}
          geminiModel={geminiModel}
          totalLogDays={Object.keys(dailyLogs).length}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onSaveGeminiKey={setGeminiApiKey}
          onSaveGeminiModel={setGeminiModel}
          onUpdateCalorieGoal={(dailyCalorieGoal) => updateSettings({ dailyCalorieGoal })}
          onExportJson={exportBackupJson}
          onImportJson={importBackupJson}
          onNotify={notify}
        />
      )}

      {/* Toast 알림 */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-24 left-4 z-40 mx-auto max-w-md rounded-2xl border border-white/15 bg-[#151F33]/95 px-4 py-3 text-center text-xs font-semibold text-white shadow-xl backdrop-blur-md"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
