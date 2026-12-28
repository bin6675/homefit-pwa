import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  initializeFirestore,
  getFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  writeBatch,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import type { DailyLog, UserSettings } from '../types';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '',
};

const firestoreDatabaseId = import.meta.env.VITE_FIREBASE_DATABASE_ID?.trim() || '(default)';

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId,
);

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

function ensureFirebase(): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  if (!isFirebaseConfigured) return null;

  if (!appInstance) {
    const existing = getApps();
    if (existing.length > 0) {
      appInstance = existing[0];
      dbInstance = getFirestore(appInstance, firestoreDatabaseId);
    } else {
      appInstance = initializeApp(firebaseConfig);
      try {
        dbInstance = initializeFirestore(
          appInstance,
          {
            localCache: persistentLocalCache({
              tabManager: persistentMultipleTabManager(),
            }),
          },
          firestoreDatabaseId,
        );
      } catch {
        dbInstance = getFirestore(appInstance, firestoreDatabaseId);
      }
    }
    authInstance = getAuth(appInstance);
  }

  return {
    app: appInstance,
    auth: authInstance!,
    db: dbInstance!,
  };
}

function logStructuredFirestoreError(error: unknown, operationType: string, path: string): Error {
  const u = authInstance?.currentUser;
  const message = error instanceof Error ? error.message : String(error);
  const info = {
    error: message,
    operationType,
    path,
    authInfo: {
      userId: u?.uid ?? null,
      email: u?.email ?? null,
      emailVerified: u?.emailVerified ?? null,
      isAnonymous: u?.isAnonymous ?? null,
      tenantId: u?.tenantId ?? null,
      providerInfo: u?.providerData?.map((p) => ({ providerId: p.providerId, email: p.email })) ?? [],
    },
  };
  console.error('Firestore Error:', JSON.stringify(info));
  return error instanceof Error ? error : new Error(message);
}

export function subscribeAuthState(callback: (user: User | null) => void): Unsubscribe {
  const fb = ensureFirebase();
  if (!fb) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(fb.auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  const fb = ensureFirebase();
  if (!fb) {
    throw new Error('Firebase 환경변수(.env)가 설정되지 않았습니다. README 안내를 참고해 주세요.');
  }

  // Firebase Auth authorizes localhost rather than numeric 127.0.0.1
  if (typeof window !== 'undefined' && window.location.hostname === '127.0.0.1') {
    const normalized = new URL(window.location.href);
    normalized.hostname = 'localhost';
    window.location.replace(normalized.toString());
    throw new Error('localhost 주소로 이동 중입니다. 다시 로그인 버튼을 눌러주세요.');
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(fb.auth, provider);
  return result.user;
}

export async function signOutGoogle(): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  await signOut(fb.auth);
}

export function subscribeUserDailyLogs(
  uid: string,
  onData: (logs: Record<string, DailyLog>) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const fb = ensureFirebase();
  if (!fb) return () => {};

  const path = `users/${uid}/dailyLogs`;
  const logsRef = collection(fb.db, 'users', uid, 'dailyLogs');
  return onSnapshot(
    logsRef,
    (snapshot) => {
      const nextLogs: Record<string, DailyLog> = {};
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as DailyLog;
        nextLogs[docSnap.id] = {
          date: docSnap.id,
          workoutCompleted: Boolean(data.workoutCompleted),
          workoutMode: data.workoutMode,
          workoutCompletedAt: data.workoutCompletedAt,
          meals: Array.isArray(data.meals) ? data.meals : [],
          alcohol: {
            drank: Boolean(data.alcohol?.drank),
            drinks: data.alcohol?.drinks ?? {},
          },
          updatedAt: data.updatedAt || new Date().toISOString(),
        };
      });
      onData(nextLogs);
    },
    (error) => onError(logStructuredFirestoreError(error, 'list', path)),
  );
}

export function subscribeUserSettings(
  uid: string,
  onData: (settings: Partial<UserSettings> | null) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const fb = ensureFirebase();
  if (!fb) return () => {};

  const path = `users/${uid}/settings/profile`;
  const profileRef = doc(fb.db, 'users', uid, 'settings', 'profile');
  return onSnapshot(
    profileRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData(snapshot.data() as Partial<UserSettings>);
    },
    (error) => onError(logStructuredFirestoreError(error, 'get', path)),
  );
}

export async function saveDailyLogToCloud(uid: string, log: DailyLog): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  const path = `users/${uid}/dailyLogs/${log.date}`;
  try {
    const ref = doc(fb.db, 'users', uid, 'dailyLogs', log.date);
    await setDoc(ref, stripUndefined(log), { merge: true });
  } catch (err) {
    throw logStructuredFirestoreError(err, 'write', path);
  }
}

export async function saveSettingsToCloud(uid: string, settings: UserSettings): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  const path = `users/${uid}/settings/profile`;
  try {
    const ref = doc(fb.db, 'users', uid, 'settings', 'profile');
    await setDoc(ref, stripUndefined(settings), { merge: true });
  } catch (err) {
    throw logStructuredFirestoreError(err, 'write', path);
  }
}

export async function batchUploadLogsToCloud(
  uid: string,
  logs: Record<string, DailyLog>,
  settings?: UserSettings,
): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;

  const entries = Object.values(logs);
  const CHUNK_SIZE = 400;

  try {
    for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
      const batch = writeBatch(fb.db);
      const slice = entries.slice(i, i + CHUNK_SIZE);
      for (const log of slice) {
        const ref = doc(fb.db, 'users', uid, 'dailyLogs', log.date);
        batch.set(ref, stripUndefined(log), { merge: true });
      }
      if (i === 0 && settings) {
        const settingsRef = doc(fb.db, 'users', uid, 'settings', 'profile');
        batch.set(settingsRef, stripUndefined(settings), { merge: true });
      }
      await batch.commit();
    }

    if (entries.length === 0 && settings) {
      await saveSettingsToCloud(uid, settings);
    }
  } catch (err) {
    throw logStructuredFirestoreError(err, 'write', `users/${uid}/dailyLogs`);
  }
}

function stripUndefined<T extends object>(obj: T): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      result[key] = value;
    }
  }
  return result;
}
