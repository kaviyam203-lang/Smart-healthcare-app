import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as fbSignOut,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  query,
  orderBy,
  limit,
  getDocFromServer,
  onSnapshot,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  PatientProfile,
  TriageThresholds,
  BiometricLogEntry,
  SimulatedLog,
  UserAccount,
  EmergencyContact,
} from '../types';

// Initialize Firebase App
export const app = initializeApp(firebaseConfig);

// Initialize Cloud Firestore using the provisioned database ID.
// In browser environments (including preview iframes and proxies), experimentalForceLongPolling
// prevents the WebChannel 10-second streaming handshake timeout that causes offline errors.
export const db = typeof window !== 'undefined'
  ? initializeFirestore(app, {
      experimentalForceLongPolling: true,
      ignoreUndefinedProperties: true,
    }, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app, firebaseConfig.firestoreDatabaseId);

// Initialize Firebase Auth
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function formatAuthError(error: unknown): string {
  if (!error || typeof error !== 'object') return 'Authentication failed. Please try again.';
  const fbErr = error as { code?: string; message?: string };
  const currentDomain = typeof window !== 'undefined' ? window.location.hostname : 'current domain';

  switch (fbErr.code) {
    case 'auth/unauthorized-domain':
      return `Domain unauthorized (${currentDomain}). In Firebase Console > Authentication > Settings > Authorized Domains, add "${currentDomain}".`;
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing Google authentication.';
    case 'auth/operation-not-allowed':
      return `Email/Password provider is disabled in Firebase project "${firebaseConfig.projectId}". In Firebase Console (Authentication > Sign-in method), click "Email/Password", toggle "Enable", and click Save.`;
    case 'auth/cancelled-popup-request':
      return 'Authentication request was canceled due to another concurrent popup.';
    case 'auth/network-request-failed':
      return 'Network connection error while contacting Firebase Authentication. Please check your internet connection.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method (e.g. Google Sign-In). Please sign in using that method.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return 'Invalid credentials. If this email was registered using Google Sign-In, note that Google accounts do not automatically have a password—use "Sign In with Google" below or reset your password.';
    case 'auth/user-not-found':
      return 'No registered user found with this email. Please register for a new account.';
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Please sign in or use Forgot Password.';
    case 'auth/weak-password':
      return 'Password is too weak. Please use at least 8 characters with numbers & symbols.';
    case 'auth/invalid-email':
      return 'Please enter a valid clinical email address (e.g. name@hospital.org).';
    case 'auth/missing-email':
      return 'Please enter your email address.';
    case 'auth/missing-password':
      return 'Please enter your password.';
    case 'auth/too-many-requests':
      return 'Access temporarily locked due to multiple failed login attempts. Please reset your password or try again later.';
    case 'auth/user-disabled':
      return 'This user account has been disabled. Please contact your clinical administrator.';
    default:
      return fbErr.message || 'Authentication could not be completed. Please try again.';
  }
}

// Real Firebase Authentication Functions
export async function firebaseSignIn(email: string, pass: string): Promise<FirebaseUser> {
  const trimmedEmail = email.trim();
  if (!trimmedEmail) throw new Error('Please enter your email address.');
  if (!pass) throw new Error('Please enter your password.');
  const cred = await signInWithEmailAndPassword(auth, trimmedEmail, pass);
  return cred.user;
}

export async function firebaseSignUp(
  email: string,
  pass: string,
  name: string,
  role: 'patient' | 'clinician' = 'patient'
): Promise<FirebaseUser> {
  const trimmedEmail = email.trim();
  if (!trimmedEmail) throw new Error('Please enter your email address.');
  if (!pass || pass.length < 8) throw new Error('Password must be at least 8 characters.');
  const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, pass);
  if (name.trim() && cred.user) {
    try {
      await updateProfile(cred.user, { displayName: name.trim() });
    } catch (e) {
      console.warn('Could not update displayName:', e);
    }
  }
  // Immediately persist user record with role to Firestore
  if (cred.user) {
    await firestoreService.saveUserProfile({
      id: cred.user.uid,
      email: trimmedEmail,
      name: name.trim() || 'Clinical User',
      role,
      createdAt: new Date().toISOString(),
    }).catch(e => console.warn('User profile initial save note:', e));
  }
  return cred.user;
}

export async function firebaseResetPassword(email: string): Promise<void> {
  const trimmed = email.trim();
  if (!trimmed) {
    throw new Error('Please enter your email address to receive a password reset link.');
  }
  await sendPasswordResetEmail(auth, trimmed);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map(provider => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatFriendlyFirestoreError(error: unknown): string {
  if (!error) return 'An unexpected database error occurred.';
  if (typeof error === 'object' && error !== null) {
    const e = error as any;
    if (e.code === 'permission-denied' || (typeof e.message === 'string' && e.message.includes('PERMISSION_DENIED'))) {
      return 'Firestore Permission Denied: You can only read or modify health records under your own authenticated User ID.';
    }
    if (e.code === 'unavailable' || (typeof e.message === 'string' && e.message.includes('offline'))) {
      return 'Cloud Firestore is unreachable. Please verify network connectivity.';
    }
    if (e.message) {
      try {
        const parsed = JSON.parse(e.message);
        if (parsed && parsed.error) {
          if (parsed.error.includes('PERMISSION_DENIED') || parsed.error.includes('permission-denied')) {
            return 'Firestore Permission Denied: Access restricted by security rules.';
          }
          return `Firestore: ${parsed.error}`;
        }
      } catch {}
      return e.message;
    }
  }
  return String(error);
}

// Test connectivity on initial boot
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

if (typeof window !== 'undefined') {
  testConnection();
}

export interface DiagnosticResult {
  status: 'Success' | 'Error';
  totalLatencyMs: number;
  writeLatencyMs: number;
  readLatencyMs: number;
  docId: string;
  dataReadBack?: Record<string, unknown> | null;
  errorMessage?: string;
  timestamp: string;
}

/**
 * Diagnostic tool: Attempts to write a test document to 'diagnostics' in Firestore
 * and reads it back, tracking exact round-trip latency.
 */
export async function runFirestoreDiagnostics(): Promise<DiagnosticResult> {
  const timestamp = new Date().toISOString();
  const docId = `diag-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const docRef = doc(db, 'diagnostics', docId);

  const payload = {
    id: docId,
    probe: 'latency-and-readback-verification',
    timestamp,
    epochMs: Date.now(),
    appletId: 'e5ca5e20-708e-45d2-8a5b-99d9bdf199c5',
    clientUserAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Node/Runner',
  };

  const startOverall = performance.now();
  let writeLatency = 0;
  let readLatency = 0;

  try {
    // 1. Write Phase
    const startWrite = performance.now();
    await setDoc(docRef, payload);
    writeLatency = Math.round(performance.now() - startWrite);

    // 2. Read Phase
    const startRead = performance.now();
    const snap = await getDoc(docRef);
    readLatency = Math.round(performance.now() - startRead);

    const totalLatency = Math.round(performance.now() - startOverall);

    if (!snap.exists()) {
      return {
        status: 'Error',
        totalLatencyMs: totalLatency,
        writeLatencyMs: writeLatency,
        readLatencyMs: readLatency,
        docId,
        errorMessage: 'Document was written but could not be read back (does not exist).',
        timestamp,
      };
    }

    const dataReadBack = snap.data();
    return {
      status: 'Success',
      totalLatencyMs: totalLatency,
      writeLatencyMs: writeLatency,
      readLatencyMs: readLatency,
      docId,
      dataReadBack,
      timestamp,
    };
  } catch (err) {
    const totalLatency = Math.round(performance.now() - startOverall);
    let errorMsg = 'Unknown Firestore error occurred';
    if (err instanceof Error) {
      errorMsg = err.message;
    } else if (typeof err === 'string') {
      errorMsg = err;
    }
    return {
      status: 'Error',
      totalLatencyMs: totalLatency,
      writeLatencyMs: writeLatency,
      readLatencyMs: readLatency,
      docId,
      errorMessage: errorMsg,
      timestamp,
    };
  }
}

// Firestore Operations for User Profile and Health Records
export const firestoreService = {
  async saveUserProfile(user: Partial<UserAccount> & { id: string }, contacts?: EmergencyContact[]): Promise<void> {
    if (!auth.currentUser || auth.currentUser.uid !== user.id) return;
    const path = `users/${user.id}`;
    try {
      const photo = user.photo || user.photoUrl || auth.currentUser?.photoURL || '';
      await setDoc(doc(db, 'users', user.id), {
        id: user.id,
        userId: user.id,
        email: user.email || auth.currentUser?.email || '',
        name: user.name || auth.currentUser?.displayName || 'Clinical User',
        photo: photo,
        photoUrl: photo,
        emergencyContacts: contacts || user.emergencyContacts || [],
        role: user.role || 'patient',
        createdAt: user.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async getUserProfile(userId: string): Promise<UserAccount | null> {
    if (!auth.currentUser || auth.currentUser.uid !== userId) return null;
    const path = `users/${userId}`;
    try {
      const snap = await getDoc(doc(db, 'users', userId));
      if (!snap.exists()) return null;
      return snap.data() as UserAccount;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }
  },

  async saveEmergencyContacts(userId: string, contacts: EmergencyContact[]): Promise<void> {
    if (!auth.currentUser || auth.currentUser.uid !== userId) return;
    const path = `users/${userId}`;
    try {
      await setDoc(doc(db, 'users', userId), {
        emergencyContacts: contacts,
        updatedAt: new Date().toISOString(),
      }, { merge: true });

      // Also persist to emergencyContacts subcollection for granular query capability
      for (const contact of contacts) {
        if (contact && contact.id) {
          await setDoc(doc(db, 'users', userId, 'emergencyContacts', contact.id), {
            ...contact,
            userId,
            updatedAt: new Date().toISOString(),
          }, { merge: true }).catch(() => {});
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async getEmergencyContacts(userId: string): Promise<EmergencyContact[] | null> {
    if (!auth.currentUser || auth.currentUser.uid !== userId) return null;
    const path = `users/${userId}`;
    try {
      const snap = await getDoc(doc(db, 'users', userId));
      if (snap.exists()) {
        const data = snap.data();
        if (Array.isArray(data.emergencyContacts) && data.emergencyContacts.length > 0) {
          return data.emergencyContacts as EmergencyContact[];
        }
      }
      // Fallback check subcollection
      const subSnap = await getDocs(collection(db, 'users', userId, 'emergencyContacts'));
      if (!subSnap.empty) {
        const list: EmergencyContact[] = [];
        subSnap.forEach(d => list.push(d.data() as EmergencyContact));
        return list;
      }
      return null;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }
  },

  async getClinicalProfile(userId: string): Promise<PatientProfile | null> {
    if (!auth.currentUser || auth.currentUser.uid !== userId) return null;
    const path = `profiles/${userId}`;
    try {
      const snap = await getDoc(doc(db, 'profiles', userId));
      if (!snap.exists()) return null;
      return snap.data() as PatientProfile;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }
  },

  async saveClinicalProfile(profile: PatientProfile): Promise<void> {
    if (!auth.currentUser || auth.currentUser.uid !== profile.userId) return;
    const path = `profiles/${profile.userId}`;
    try {
      await setDoc(doc(db, 'profiles', profile.userId), {
        ...profile,
        updatedAt: new Date().toISOString(),
      }, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async getThresholds(userId: string): Promise<TriageThresholds | null> {
    if (!auth.currentUser || auth.currentUser.uid !== userId) return null;
    const path = `users/${userId}/thresholds/current`;
    try {
      const snap = await getDoc(doc(db, 'users', userId, 'thresholds', 'current'));
      if (!snap.exists()) return null;
      return snap.data() as TriageThresholds;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }
  },

  async saveThresholds(thresholds: TriageThresholds): Promise<void> {
    if (!auth.currentUser || auth.currentUser.uid !== thresholds.userId) return;
    const path = `users/${thresholds.userId}/thresholds/current`;
    try {
      await setDoc(doc(db, 'users', thresholds.userId, 'thresholds', 'current'), thresholds);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async addHealthReading(reading: BiometricLogEntry): Promise<void> {
    if (!auth.currentUser) {
      throw new Error('Authentication required: You must be signed in to save health records.');
    }
    if (auth.currentUser.uid !== reading.userId) {
      throw new Error(`Unauthorized write: Target User ID (${reading.userId}) does not match authenticated UID (${auth.currentUser.uid}).`);
    }
    const path = `users/${reading.userId}/readings/${reading.id}`;
    try {
      const sanitized: Record<string, any> = {
        id: reading.id,
        userId: reading.userId,
        timestamp: reading.timestamp,
        dateStr: reading.dateStr,
        pulse: Number(reading.pulse),
        spo2: Number(reading.spo2),
        temp: Number(reading.temp),
        type: reading.type || 'routine',
        isDemo: reading.isDemo ?? false,
        source: reading.source || 'manual_entry',
        inputSource: reading.inputSource || (reading.source === 'manual_entry' ? 'MANUAL' : (reading.source === 'bluetooth_ble' ? 'BLE_SENSOR' : 'SIMULATION')),
        recordedAt: reading.recordedAt || new Date().toISOString(),
      };
      if (reading.bpSys !== undefined) sanitized.bpSys = Number(reading.bpSys);
      if (reading.bpDia !== undefined) sanitized.bpDia = Number(reading.bpDia);
      if (reading.notes !== undefined) sanitized.notes = reading.notes;

      await setDoc(doc(db, 'users', reading.userId, 'readings', reading.id), sanitized);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  async getHealthReadings(userId: string): Promise<BiometricLogEntry[]> {
    if (!auth.currentUser || auth.currentUser.uid !== userId) return [];
    const path = `users/${userId}/readings`;
    try {
      const q = query(collection(db, 'users', userId, 'readings'), limit(50));
      const querySnap = await getDocs(q);
      const items: BiometricLogEntry[] = [];
      querySnap.forEach(d => items.push(d.data() as BiometricLogEntry));
      const getEntryTime = (e: BiometricLogEntry): number => {
        if (e.recordedAt) {
          const t = new Date(e.recordedAt).getTime();
          if (!isNaN(t) && t > 0) return t;
        }
        if (e.timestamp) {
          const t = new Date(e.timestamp).getTime();
          if (!isNaN(t) && t > 0) return t;
        }
        const match = e.id.match(/\d{10,13}/);
        if (match) {
          const num = parseInt(match[0], 10);
          if (!isNaN(num) && num > 0) return num;
        }
        return 0;
      };

      items.sort((a, b) => {
        const timeA = getEntryTime(a);
        const timeB = getEntryTime(b);
        if (timeA !== timeB) return timeB - timeA;
        return b.id.localeCompare(a.id);
      });
      return items;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  async addAlertLog(alert: SimulatedLog): Promise<void> {
    if (!auth.currentUser || auth.currentUser.uid !== alert.userId) return;
    const path = `users/${alert.userId}/alerts/${alert.id}`;
    try {
      await setDoc(doc(db, 'users', alert.userId, 'alerts', alert.id), alert);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  async getAlertLogs(userId: string): Promise<SimulatedLog[]> {
    if (!auth.currentUser || auth.currentUser.uid !== userId) return [];
    const path = `users/${userId}/alerts`;
    try {
      const q = query(collection(db, 'users', userId, 'alerts'), limit(30));
      const querySnap = await getDocs(q);
      const items: SimulatedLog[] = [];
      querySnap.forEach(d => items.push(d.data() as SimulatedLog));
      items.sort((a, b) => b.id.localeCompare(a.id));
      return items;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  // Real-time Firestore Listeners
  subscribeToUserProfile(userId: string, onUpdate: (user: UserAccount | null) => void, onError?: (err: unknown) => void): () => void {
    if (!auth.currentUser || auth.currentUser.uid !== userId) {
      return () => {};
    }
    const unsub = onSnapshot(
      doc(db, 'users', userId),
      (docSnap) => {
        if (docSnap.exists()) {
          onUpdate(docSnap.data() as UserAccount);
        } else {
          onUpdate(null);
        }
      },
      (err) => {
        console.warn('Real-time user profile listener error:', err);
        onError?.(err);
      }
    );
    return unsub;
  },

  subscribeToReadings(userId: string, onUpdate: (readings: BiometricLogEntry[]) => void, onError?: (err: unknown) => void): () => void {
    if (!auth.currentUser || auth.currentUser.uid !== userId) {
      return () => {};
    }
    const q = query(collection(db, 'users', userId, 'readings'), limit(50));
    const unsub = onSnapshot(
      q,
      (querySnap) => {
        const items: BiometricLogEntry[] = [];
        querySnap.forEach(d => items.push(d.data() as BiometricLogEntry));
        items.sort((a, b) => b.id.localeCompare(a.id));
        onUpdate(items);
      },
      (err) => {
        console.warn('Real-time readings listener error:', err);
        onError?.(err);
      }
    );
    return unsub;
  },

  subscribeToAlertLogs(userId: string, onUpdate: (alerts: SimulatedLog[]) => void, onError?: (err: unknown) => void): () => void {
    if (!auth.currentUser || auth.currentUser.uid !== userId) {
      return () => {};
    }
    const q = query(collection(db, 'users', userId, 'alerts'), limit(30));
    const unsub = onSnapshot(
      q,
      (querySnap) => {
        const items: SimulatedLog[] = [];
        querySnap.forEach(d => items.push(d.data() as SimulatedLog));
        items.sort((a, b) => b.id.localeCompare(a.id));
        onUpdate(items);
      },
      (err) => {
        console.warn('Real-time alert listener error:', err);
        onError?.(err);
      }
    );
    return unsub;
  },
};
