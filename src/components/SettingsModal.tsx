import { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Cloud,
  CloudOff,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  LogOut,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { SyncStatus } from '../types';
import { DEFAULT_GEMINI_MODEL } from '../services/storage';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  isFirebaseConfigured: boolean;
  syncStatus: SyncStatus;
  syncError: string | null;
  dailyCalorieGoal: number;
  geminiApiKey: string;
  geminiModel: string;
  totalLogDays: number;
  onSignIn: () => Promise<unknown>;
  onSignOut: () => Promise<void>;
  onSaveGeminiKey: (key: string) => void;
  onSaveGeminiModel: (model: string) => void;
  onUpdateCalorieGoal: (goal: number) => void;
  onExportJson: () => void;
  onImportJson: (jsonText: string) => Promise<number>;
  onNotify: (message: string) => void;
}

const GEMINI_MODELS = [
  { id: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite (권장 · 초고속/저비용)' },
  { id: 'gemini-3.6-flash', label: 'gemini-3.6-flash (균형형)' },
  { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash (고성능)' },
];

export function SettingsModal({
  open,
  onClose,
  user,
  isFirebaseConfigured,
  syncStatus,
  syncError,
  dailyCalorieGoal,
  geminiApiKey,
  geminiModel,
  totalLogDays,
  onSignIn,
  onSignOut,
  onSaveGeminiKey,
  onSaveGeminiModel,
  onUpdateCalorieGoal,
  onExportJson,
  onImportJson,
  onNotify,
}: SettingsModalProps) {
  const [keyInput, setKeyInput] = useState(geminiApiKey);
  const [showKey, setShowKey] = useState(false);
  const [goalInput, setGoalInput] = useState(String(dailyCalorieGoal));
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await onSignIn();
      onNotify('Google 계정으로 로그인되어 클라우드 동기화가 시작되었습니다.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google 로그인에 실패했습니다.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleLogout = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await onSignOut();
      onNotify('로그아웃되었습니다. 로컬 모드로 전환됩니다.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : '로그아웃에 실패했습니다.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveApiKey = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveGeminiKey(keyInput);
    onNotify(keyInput.trim() ? 'Gemini API 키가 이 브라우저에 저장되었습니다.' : 'Gemini API 키가 삭제되었습니다.');
  };

  const handleSaveGoal = () => {
    const num = Math.round(Number(goalInput));
    if (Number.isFinite(num) && num >= 500 && num <= 10000) {
      onUpdateCalorieGoal(num);
      onNotify(`일일 목표 칼로리가 ${num.toLocaleString()} kcal로 변경되었습니다.`);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupError(null);
    try {
      const text = await file.text();
      const importedCount = await onImportJson(text);
      onNotify(`백업 파일에서 ${importedCount}일치 기록을 불러왔습니다.`);
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : '백업 불러오기에 실패했습니다.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div
      id="settings-modal-backdrop"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="thin-scrollbar max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-white/10 bg-[#0E1525] p-5 shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <h2 id="settings-modal-title" className="text-base font-bold text-white">
            설정 · 동기화 · 백업
          </h2>
          <button
            id="close-settings-btn"
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white"
            aria-label="설정 닫기"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          {/* 1. Firebase Google 로그인 & 클라우드 동기화 */}
          <section className="rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/[0.07]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {user ? (
                  <Cloud className="h-4 w-4 text-emerald-400" />
                ) : (
                  <CloudOff className="h-4 w-4 text-slate-400" />
                )}
                <h3 className="text-sm font-bold text-white">클라우드 동기화 (Firebase)</h3>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  syncStatus === 'synced'
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : syncStatus === 'error'
                      ? 'bg-rose-500/15 text-rose-300'
                      : 'bg-white/[0.06] text-slate-300'
                }`}
              >
                {syncStatus === 'synced'
                  ? '실시간 동기화'
                  : syncStatus === 'connecting'
                    ? '연결 중...'
                    : syncStatus === 'error'
                      ? '동기화 오류'
                      : '로컬 모드'}
              </span>
            </div>

            {user ? (
              <div className="mt-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">
                    {user.displayName || 'Google 사용자'}
                  </p>
                  <p className="truncate text-xs text-slate-400">{user.email}</p>
                </div>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={handleGoogleLogout}
                  className="flex shrink-0 items-center gap-1.5 rounded-xl bg-white/[0.08] px-3 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/[0.15] active:scale-95 disabled:opacity-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>로그아웃</span>
                </button>
              </div>
            ) : (
              <div className="mt-3 space-y-2.5">
                <p className="text-xs leading-relaxed text-slate-400">
                  로그인하지 않아도 현재 기기(<code className="text-slate-300">localStorage</code>)에 즉시 저장됩니다.
                  Google 로그인 시 Firestore와 실시간 동기화되며 오프라인 영속성이 자동 활성화됩니다.
                </p>
                <button
                  id="google-signin-btn"
                  type="button"
                  disabled={authLoading || !isFirebaseConfigured}
                  onClick={handleGoogleLogin}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-white py-2.5 text-xs font-bold text-slate-900 transition hover:bg-slate-100 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <LogIn className="h-4 w-4" />
                  <span>{authLoading ? '로그인 중...' : 'Google 계정으로 로그인'}</span>
                </button>
                {!isFirebaseConfigured && (
                  <p className="text-[11px] text-amber-300/90">
                    Firebase 환경변수(<code>VITE_FIREBASE_*</code>)가 아직 설정되지 않아 로컬 모드로 실행 중입니다.
                  </p>
                )}
              </div>
            )}

            {(authError || syncError) && (
              <p className="mt-2 rounded-xl bg-rose-500/10 p-2 text-xs text-rose-300">
                {authError || syncError}
              </p>
            )}
          </section>

          {/* 2. Gemini API 키 설정 */}
          <section className="rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/[0.07]">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-white">Gemini AI 식단 분석 API 키</h3>
            </div>
            <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>
                보안을 위해 API 키는 GitHub 코드나 Firestore에 저장되지 않고, 오직 현재 브라우저의{' '}
                <code className="text-slate-300">localStorage</code>에만 보관됩니다.
              </span>
            </p>

            <form onSubmit={handleSaveApiKey} className="mt-3 space-y-2.5">
              <div className="relative">
                <input
                  id="settings-gemini-key-input"
                  type={showKey ? 'text' : 'password'}
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder="AIzaSy... (Google AI Studio에서 발급)"
                  autoComplete="off"
                  className="w-full rounded-xl border border-white/10 bg-[#090D16] py-2.5 pr-10 pl-3 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-400/70"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-white"
                  aria-label={showKey ? '키 숨기기' : '키 보기'}
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Gemini 모델 선택"
                  value={geminiModel || DEFAULT_GEMINI_MODEL}
                  onChange={(e) => onSaveGeminiModel(e.target.value)}
                  className="flex-1 rounded-xl border border-white/10 bg-[#090D16] px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyan-400/70"
                >
                  {GEMINI_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>

                <button
                  id="settings-save-key-btn"
                  type="submit"
                  className="flex items-center gap-1 rounded-xl bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400 active:scale-95"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>저장</span>
                </button>

                {geminiApiKey && (
                  <button
                    type="button"
                    onClick={() => {
                      setKeyInput('');
                      onSaveGeminiKey('');
                      onNotify('저장된 Gemini API 키를 삭제했습니다.');
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
                    aria-label="API 키 삭제"
                    title="API 키 삭제"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </form>
          </section>

          {/* 3. 일일 목표 칼로리 */}
          <section className="rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/[0.07]">
            <h3 className="text-sm font-bold text-white">일일 목표 칼로리</h3>
            <div className="mt-2.5 flex items-center gap-2">
              <input
                type="number"
                min={500}
                max={10000}
                step={50}
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                className="flex-1 rounded-xl border border-white/10 bg-[#090D16] px-3 py-2 text-sm font-bold text-white outline-none focus:border-cyan-400/70 tabular-nums"
              />
              <span className="text-xs font-semibold text-slate-400">kcal</span>
              <button
                type="button"
                onClick={handleSaveGoal}
                className="rounded-xl bg-white/[0.1] px-3.5 py-2 text-xs font-bold text-white hover:bg-white/[0.16] active:scale-95"
              >
                적용
              </button>
            </div>
          </section>

          {/* 4. 전체 기록 JSON 내보내기 / 불러오기 */}
          <section className="rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/[0.07]">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">데이터 백업 (JSON)</h3>
              <span className="text-[11px] text-slate-400 tabular-nums">저장된 날짜 {totalLogDays}일</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              운동, 식단, 음주 기록 전체를 JSON 파일로 내보내거나 다른 기기에서 복원할 수 있습니다.
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                id="export-backup-btn"
                type="button"
                onClick={() => {
                  onExportJson();
                  onNotify('전체 기록 JSON 백업 파일을 다운로드했습니다.');
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-white/[0.08] py-2.5 text-xs font-bold text-white transition hover:bg-white/[0.14] active:scale-95"
              >
                <Download className="h-4 w-4 text-cyan-400" />
                <span>JSON 내보내기</span>
              </button>

              <button
                id="import-backup-btn"
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-white/[0.08] py-2.5 text-xs font-bold text-white transition hover:bg-white/[0.14] active:scale-95"
              >
                <Upload className="h-4 w-4 text-emerald-400" />
                <span>JSON 불러오기</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {backupError && (
              <p className="mt-2 rounded-xl bg-rose-500/10 p-2 text-xs text-rose-300">{backupError}</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
