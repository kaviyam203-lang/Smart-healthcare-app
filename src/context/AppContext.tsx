import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  ScreenId,
  VitalsData,
  PatientProfile,
  TriageThresholds,
  EmergencyContact,
  SimulatedLog,
  BiometricLogEntry,
  UserAccount,
  BleSensorInfo,
  SymptomLogEntry,
} from '../types';
import { playHeartbeatBeep, playAlertChime, triggerHaptic } from '../utils/audio';
import { dbService } from '../services/db';
import { sensorService } from '../services/sensorService';
import { computeClinicalStatus, checkThresholdViolations } from '../services/alertEngine';
import {
  auth,
  googleProvider,
  firestoreService,
  testConnection,
  formatAuthError,
  formatFriendlyFirestoreError,
  firebaseSignIn,
  firebaseSignUp,
  firebaseResetPassword,
} from '../services/firebase';
import { signInWithPopup, signOut as fbSignOut, onAuthStateChanged } from 'firebase/auth';

const initialEmergencyContacts: EmergencyContact[] = [
  {
    id: 'contact-1',
    name: 'Dr. Michael Chen',
    role: 'Cardiologist - St. Jude Medical',
    phone: '(555) 019-2831',
    type: 'primary',
    avatarUrl: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCtigfGSyyypBh5rMyESzWOrWit87hUYEoW_Mxsn2ffCvfoMp28_8pTuMPc2thpMqVgyAlDDJ6yvU7FwGwPvGCBNruspjRnneuxGSodfHSPVdvAYxUnCVvR2nmlB4nspgDfs_4GTh6YA8CzLkwRg4DmKPtA49mfiIC8hQNfeZMY_Vsyk3GHHoAnUhr5EeQLxOLl1baDE8qLVliMUMzRAuZFJjtD2BnDXlKE0I8ebBvDxPR_ofn8Pjrx',
    photoAlt: 'Male cardiologist Dr. Michael Chen',
  },
  {
    id: 'contact-2',
    name: 'David Jenkins',
    role: 'Spouse - Full Care Proxy',
    phone: '(555) 014-9923',
    type: 'next-of-kin',
    avatarUrl: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCtjzrp9hJE1lbPoB709e4NNsBI9p8DpFKF6bUnKdtdDt322-wVKKMs1DVtFUGJYhh9iotb_jaNTLFkM3mp03N5OOO0VpwtLM0jOnuu2KQ6vACPUlNmKCAZk_YDPFmYYzbe7X9eKk18ubcrUU-gBFn848Pj53Rzr7znWH77NMIk8NeuCZpj9oFQXLc_B55jeJl90Hr751j7WP0vQBbOwjv8ABhVCUa6NAcAmfNNZ__xj_PDyD4Unz9V',
    photoAlt: 'David Jenkins, spouse',
  },
  {
    id: 'contact-3',
    name: 'Emergency Dispatch',
    role: 'Paramedic & Regional Trauma Center',
    phone: '911 / EMS Dispatch Line',
    type: 'immediate',
    avatarUrl: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDvGWtexxPFocNhmAa7cA7c-x5UForXtX6MYhr8SKNpU_aro0VGIVNjb2Bfe6be_1jdMpJlUB9r1CLEfhdm0oLHSzB0tYrQMjguEgJPTk_H7O16YfQ8H6JNgPOZ6Dzl6z37RmNqpIz_cMXw3TkchOSICbquvqJfXgh3zxDM6ugwJOe7MLWrots51B6Re6jtKQVjSCCA4uLcwoSjwFi91LrGyqUnscu021wczFFzK6l8zn9_7PAVq9Vh',
    photoAlt: 'Emergency ambulance dispatch vehicle',
  },
];

const initialDisconnectedVitals: VitalsData = {
  pulseRate: null,
  spo2: null,
  temperatureF: null,
  temperatureC: null,
  bloodPressureSys: null,
  bloodPressureDia: null,
  respiration: null,
  hrv: null,
  perfusionIndex: null,
  clinicalStatus: 'No data',
  hasData: false,
  source: 'disconnected',
  timestamp: null,
  lastSyncAt: null,
};

interface ToastInfo {
  message: string;
  icon?: string;
  type?: 'info' | 'success' | 'warning' | 'error';
}

interface AppContextType {
  currentScreen: ScreenId;
  setCurrentScreen: (screen: ScreenId) => void;
  
  // Auth state & User isolation
  currentUser: UserAccount | null;
  isAuthenticated: boolean;
  isGuest: boolean;
  login: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  signup: (email: string, pass: string, name: string, role?: 'patient' | 'clinician') => Promise<{ success: boolean; error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ success: boolean; error?: string }>;
  loginWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  guestLogin: () => void;
  logout: () => void;
  isFirebaseConnected: boolean;
  
  // Vitals & Health Data
  vitals: VitalsData;
  setVitals: React.Dispatch<React.SetStateAction<VitalsData>>;
  profile: PatientProfile;
  updateProfile: (updated: Partial<PatientProfile>) => Promise<void>;
  thresholds: TriageThresholds;
  updateThresholds: (updated: Partial<TriageThresholds>) => Promise<void>;
  emergencyContacts: EmergencyContact[];
  setEmergencyContacts: React.Dispatch<React.SetStateAction<EmergencyContact[]>>;
  updateEmergencyContacts: (contacts: EmergencyContact[]) => Promise<void>;
  simulatedLogs: SimulatedLog[];
  timeline: BiometricLogEntry[];
  
  // Bluetooth Sensor integration
  bleSensor: BleSensorInfo;
  connectBleSensor: () => Promise<boolean>;
  disconnectBleSensor: () => Promise<void>;

  // Simulator controls
  isPaused: boolean;
  setIsPaused: (val: boolean) => void;
  streamSpeed: string;
  setStreamSpeed: (val: string) => void;
  sensorDisconnected: boolean;
  setSensorDisconnected: (val: boolean) => void;
  pushAlertsEnabled: boolean;
  setPushAlertsEnabled: (val: boolean) => void;
  biometricLockEnabled: boolean;
  setBiometricLockEnabled: (val: boolean) => void;
  soundEnabled: boolean;
  setSoundEnabled: (val: boolean) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  
  // Actions
  simulatePulse: () => void;
  triggerSosAlert: () => void;
  recordSymptom: (symptoms: string[], severity: 'Mild' | 'Moderate' | 'Severe', notes: string) => Promise<void>;
  addManualHealthRecord: (entry: {
    pulse: number;
    temp: number;
    spo2: number;
    bpSys?: number;
    bpDia?: number;
    type?: 'routine' | 'nocturnal' | 'activity' | 'checkin' | 'alert';
    notes?: string;
  }) => Promise<void>;
  resetToDefault: () => Promise<void>;
  showToast: (msg: string, icon?: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  activeToast: ToastInfo | null;
  
  // Modals & Sub-screens
  callingContact: EmergencyContact | null;
  setCallingContact: (c: EmergencyContact | null) => void;
  showSymptomsModal: boolean;
  setShowSymptomsModal: (val: boolean) => void;
  showManualRecordModal: boolean;
  setShowManualRecordModal: (val: boolean) => void;
  showThresholdsModal: boolean;
  setShowThresholdsModal: (val: boolean) => void;
  showPdfModal: boolean;
  setShowPdfModal: (val: boolean) => void;
  showEditProfileModal: boolean;
  setShowEditProfileModal: (val: boolean) => void;
  showEmergencyContactsModal: boolean;
  setShowEmergencyContactsModal: (val: boolean) => void;
  showNotificationsModal: boolean;
  setShowNotificationsModal: (val: boolean) => void;
  showDisclosureModal: boolean;
  setShowDisclosureModal: (val: boolean) => void;
  showDiagnosticModal: boolean;
  setShowDiagnosticModal: (val: boolean) => void;
  unreadNotifications: number;
  setUnreadNotifications: React.Dispatch<React.SetStateAction<number>>;
  
  // View mode
  viewMode: 'mobile' | 'expanded';
  setViewMode: (val: 'mobile' | 'expanded') => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentScreen, setCurrentScreen] = useState<ScreenId>('welcome');
  
  // Authentication & session
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [isFirebaseConnected, setIsFirebaseConnected] = useState(false);
  const isAuthenticated = !!currentUser || isGuest;

  const [vitals, setVitals] = useState<VitalsData>(initialDisconnectedVitals);
  const [profile, setProfile] = useState<PatientProfile>({
    userId: 'usr-demo-sarah-jenkins',
    name: 'Sarah Jenkins',
    id: '#SH-89420-DEMO',
    age: 42,
    bloodType: 'Type O+',
    patchModel: 'Shield Patch v3: Streaming',
    batteryPercent: 94,
    primaryPhysician: {
      name: 'Dr. Elena Vance, MD',
      phone: '(555) 019-8421',
    },
    restingHrBaseline: 68,
    allergies: 'Penicillin',
    allergiesSeverity: 'Severe / Anaphylaxis',
    documentedConditions: 'Mild Asthma',
    conditionsStatus: 'Controlled',
    fitnessLevel: 'intermediate',
  });

  const [thresholds, setThresholds] = useState<TriageThresholds>({
    userId: 'usr-demo-sarah-jenkins',
    tachycardia: 120,
    bradycardia: 50,
    hypoxia: 90,
    highFever: 101.5,
  });

  const [emergencyContacts, setEmergencyContacts] = useState<EmergencyContact[]>(initialEmergencyContacts);
  const [simulatedLogs, setSimulatedLogs] = useState<SimulatedLog[]>([]);
  const [timeline, setTimeline] = useState<BiometricLogEntry[]>([]);

  // BLE Sensor State
  const [bleSensor, setBleSensor] = useState<BleSensorInfo>(sensorService.getStatus());

  // Simulator Settings
  const [isPaused, setIsPaused] = useState(false);
  const [streamSpeed, setStreamSpeed] = useState('1.0x');
  const [sensorDisconnected, setSensorDisconnected] = useState(false);
  const [pushAlertsEnabled, setPushAlertsEnabled] = useState(true);
  const [biometricLockEnabled, setBiometricLockEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [viewMode, setViewMode] = useState<'mobile' | 'expanded'>('mobile');

  // Dark Mode
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('sh_dark_mode');
      if (saved !== null) return saved === 'true';
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  const [activeToast, setActiveToast] = useState<ToastInfo | null>(null);
  const [callingContact, setCallingContact] = useState<EmergencyContact | null>(null);

  // Modals
  const [showSymptomsModal, setShowSymptomsModal] = useState(false);
  const [showManualRecordModal, setShowManualRecordModal] = useState(false);
  const [showThresholdsModal, setShowThresholdsModal] = useState(false);
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [showEmergencyContactsModal, setShowEmergencyContactsModal] = useState(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [showDisclosureModal, setShowDisclosureModal] = useState(false);
  const [showDiagnosticModal, setShowDiagnosticModal] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(2);

  const showToast = useCallback((message: string, icon = 'info', type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
    setActiveToast({ message, icon, type });
    triggerHaptic(25);
    setTimeout(() => {
      setActiveToast(null);
    }, 3200);
  }, []);

  // Sync dark mode class on <html>
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('sh_dark_mode', 'true');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('sh_dark_mode', 'false');
    }
  }, [darkMode]);

  const toggleDarkMode = () => {
    setDarkMode(prev => !prev);
    triggerHaptic(20);
  };

  // Initialize DB and load user data
  const loadUserData = useCallback(async (userId: string) => {
    try {
      // Only query Cloud Firestore if user is authenticated with Firebase matching this UID
      const isFirebaseUser = !!(auth.currentUser && auth.currentUser.uid === userId);
      const currentFbUser = auth.currentUser;
      const currentGoogleName = currentFbUser?.displayName;
      const currentGooglePhoto = currentFbUser?.photoURL;

      if (isFirebaseUser) {
        try {
          // 1. Load User Profile from Cloud Firestore under user ID
          const remoteUser = await firestoreService.getUserProfile(userId);
          let loadedContacts: EmergencyContact[] = initialEmergencyContacts;

          if (remoteUser) {
            const resolvedName = remoteUser.name || currentGoogleName || (currentFbUser?.email ? currentFbUser.email.split('@')[0] : 'Clinical User');
            const resolvedPhoto = (remoteUser.photo || remoteUser.photoUrl || currentGooglePhoto) || undefined;

            if (remoteUser.emergencyContacts && Array.isArray(remoteUser.emergencyContacts) && remoteUser.emergencyContacts.length > 0) {
              loadedContacts = remoteUser.emergencyContacts;
              setEmergencyContacts(remoteUser.emergencyContacts);
            } else {
              // Try subcollection
              const subContacts = await firestoreService.getEmergencyContacts(userId);
              if (subContacts && subContacts.length > 0) {
                loadedContacts = subContacts;
                setEmergencyContacts(subContacts);
              }
            }

            setCurrentUser(prev => prev ? {
              ...prev,
              name: resolvedName,
              photo: resolvedPhoto,
              photoUrl: resolvedPhoto,
              emergencyContacts: loadedContacts,
            } : {
              id: userId,
              email: currentFbUser?.email || '',
              name: resolvedName,
              photo: resolvedPhoto,
              photoUrl: resolvedPhoto,
              emergencyContacts: loadedContacts,
              passwordHash: '',
              salt: '',
              role: 'patient',
              createdAt: remoteUser.createdAt || new Date().toISOString(),
            });
          } else {
            // First time login: create user profile document in Firestore under user ID
            const initialUserDoc: UserAccount = {
              id: userId,
              email: currentFbUser?.email || '',
              name: currentGoogleName || (currentFbUser?.email ? currentFbUser.email.split('@')[0] : 'Clinical User'),
              photo: currentGooglePhoto || '',
              photoUrl: currentGooglePhoto || '',
              emergencyContacts: initialEmergencyContacts,
              passwordHash: '',
              salt: '',
              role: 'patient',
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
            await firestoreService.saveUserProfile(initialUserDoc, initialEmergencyContacts).catch(() => {});
            setEmergencyContacts(initialEmergencyContacts);
          }

          // 2. Load Clinical Profile
          const remoteProfile = await firestoreService.getClinicalProfile(userId);
          if (remoteProfile) {
            const updatedProfile: PatientProfile = {
              ...remoteProfile,
              name: remoteUser?.name || currentGoogleName || remoteProfile.name || (currentFbUser?.email ? currentFbUser.email.split('@')[0] : 'Clinical User'),
              photo: remoteUser?.photo || currentGooglePhoto || remoteProfile.photo || remoteProfile.photoUrl || remoteProfile.avatarUrl,
              photoUrl: remoteUser?.photoUrl || currentGooglePhoto || remoteProfile.photoUrl || remoteProfile.avatarUrl,
              emergencyContacts: loadedContacts,
            };
            setProfile(updatedProfile);
            dbService.saveProfile(updatedProfile).catch(() => {});
            firestoreService.saveClinicalProfile(updatedProfile).catch(() => {});
          } else {
            const p = await dbService.getProfile(userId);
            if (p) {
              const updatedProfile: PatientProfile = {
                ...p,
                name: remoteUser?.name || currentGoogleName || p.name || (currentFbUser?.email ? currentFbUser.email.split('@')[0] : 'Clinical User'),
                photoUrl: remoteUser?.photoUrl || currentGooglePhoto || p.photoUrl || p.avatarUrl,
                photo: remoteUser?.photo || currentGooglePhoto || p.photo || p.photoUrl,
                emergencyContacts: loadedContacts,
              };
              setProfile(updatedProfile);
              firestoreService.saveClinicalProfile(updatedProfile).catch(() => {});
              dbService.saveProfile(updatedProfile).catch(() => {});
            } else {
              // Brand new clinical profile for this authenticated user
              const newProfile: PatientProfile = {
                userId,
                name: remoteUser?.name || currentGoogleName || (currentFbUser?.email ? currentFbUser.email.split('@')[0] : 'Clinical User'),
                id: `#SH-${userId.slice(0, 5).toUpperCase()}`,
                photo: remoteUser?.photo || currentGooglePhoto || undefined,
                photoUrl: remoteUser?.photoUrl || currentGooglePhoto || undefined,
                emergencyContacts: loadedContacts,
                age: 38,
                bloodType: 'Type O+',
                patchModel: 'Shield Patch v3: Streaming',
                batteryPercent: 96,
                primaryPhysician: {
                  name: 'Dr. Elena Vance, MD',
                  phone: '(555) 019-8421',
                },
                restingHrBaseline: 70,
                allergies: 'No Known Drug Allergies',
                allergiesSeverity: 'None Documented',
                documentedConditions: 'Continuous Ambulatory Observation',
                conditionsStatus: 'Active',
              };
              setProfile(newProfile);
              firestoreService.saveClinicalProfile(newProfile).catch(() => {});
              dbService.saveProfile(newProfile).catch(() => {});
            }
          }

          // 3. Load Thresholds
          const remoteThresholds = await firestoreService.getThresholds(userId);
          if (remoteThresholds) {
            setThresholds(remoteThresholds);
            dbService.saveThresholds(remoteThresholds).catch(() => {});
          } else {
            const t = await dbService.getThresholds(userId);
            if (t) {
              setThresholds(t);
              firestoreService.saveThresholds(t).catch(() => {});
            }
          }

          // 4. Load Health Readings History from Cloud Firestore under user ID
          const remoteReadings = await firestoreService.getHealthReadings(userId);
          if (remoteReadings && remoteReadings.length > 0) {
            setTimeline(remoteReadings);
          } else {
            const localReadings = await dbService.getReadings(userId);
            if (localReadings && localReadings.length > 0) {
              setTimeline(localReadings);
            } else {
              setTimeline([]);
            }
          }

          // 5. Load Alert Logs
          const remoteAlerts = await firestoreService.getAlertLogs(userId);
          if (remoteAlerts && remoteAlerts.length > 0) {
            setSimulatedLogs(remoteAlerts);
          } else {
            const al = await dbService.getAlertLogs(userId);
            setSimulatedLogs(al);
          }
        } catch (cloudErr) {
          console.warn('Cloud sync error, falling back to local database:', cloudErr);
          const p = await dbService.getProfile(userId);
          if (p) {
            const updatedProfile: PatientProfile = {
              ...p,
              name: currentGoogleName || p.name || 'Clinical User',
              photoUrl: currentGooglePhoto || p.photoUrl || p.avatarUrl,
            };
            setProfile(updatedProfile);
          }

          const t = await dbService.getThresholds(userId);
          if (t) setThresholds(t);

          const rd = await dbService.getReadings(userId);
          setTimeline(rd);

          const al = await dbService.getAlertLogs(userId);
          setSimulatedLogs(al);
        }
      } else {
        // Unauthenticated or local demo profile: load directly from local IndexedDB
        const p = await dbService.getProfile(userId);
        if (p) setProfile(p);

        const t = await dbService.getThresholds(userId);
        if (t) setThresholds(t);

        const rd = await dbService.getReadings(userId);
        setTimeline(rd);

        const al = await dbService.getAlertLogs(userId);
        setSimulatedLogs(al);
      }
    } catch (e) {
      console.warn('Failed to load user data:', e);
    }
  }, []);

  // Initialize DB on mount and monitor session / Firebase auth state
  useEffect(() => {
    let isMounted = true;

    // Verify Firebase connection
    testConnection().then(ok => {
      if (isMounted) setIsFirebaseConnected(ok);
    });

    (async () => {
      try {
        await dbService.seedDefaultUserIfEmpty();
        const savedSession = localStorage.getItem('sh_active_session');
        if (savedSession) {
          try {
            const user = JSON.parse(savedSession) as UserAccount;
            if (isMounted) {
              if (auth.currentUser && auth.currentUser.uid === user.id) {
                user.name = auth.currentUser.displayName || user.name;
                user.photoUrl = auth.currentUser.photoURL || user.photoUrl;
              }
              setCurrentUser(user);
              await loadUserData(user.id);
            }
          } catch {
            if (isMounted) await loadUserData('usr-demo-sarah-jenkins');
          }
        } else {
          // Default unauthenticated starts on welcome screen with demo sandbox
          if (isMounted) await loadUserData('usr-demo-sarah-jenkins');
        }
      } catch (err) {
        console.warn('Error during DB bootstrap:', err);
      }
    })();

    // Listen to Firebase Auth state transitions
    let unsubscribeReadings: (() => void) | null = null;
    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (!isMounted) return;
      if (fbUser) {
        const userAccount: UserAccount = {
          id: fbUser.uid,
          email: fbUser.email || '',
          name: fbUser.displayName || (fbUser.email ? fbUser.email.split('@')[0] : 'Clinical User'),
          photoUrl: fbUser.photoURL || undefined,
          passwordHash: '',
          salt: '',
          role: 'patient',
          createdAt: new Date().toISOString(),
        };
        setCurrentUser(userAccount);
        setIsGuest(false);
        localStorage.setItem('sh_active_session', JSON.stringify(userAccount));
        await loadUserData(userAccount.id);

        // Attach real-time listener to Firestore health readings
        if (unsubscribeReadings) unsubscribeReadings();
        unsubscribeReadings = firestoreService.subscribeToReadings(
          fbUser.uid,
          (liveReadings) => {
            if (isMounted && liveReadings && liveReadings.length > 0) {
              setTimeline(liveReadings);
            }
          },
          (err) => console.warn('Real-time readings sync warning:', err)
        );

        // Attach real-time listener to user profile & emergency contacts
        if (unsubscribeProfile) unsubscribeProfile();
        unsubscribeProfile = firestoreService.subscribeToUserProfile(
          fbUser.uid,
          (liveUser) => {
            if (isMounted && liveUser) {
              if (Array.isArray(liveUser.emergencyContacts) && liveUser.emergencyContacts.length > 0) {
                setEmergencyContacts(liveUser.emergencyContacts);
              }
            }
          },
          (err) => console.warn('Real-time profile sync warning:', err)
        );
      } else {
        if (unsubscribeReadings) {
          unsubscribeReadings();
          unsubscribeReadings = null;
        }
        if (unsubscribeProfile) {
          unsubscribeProfile();
          unsubscribeProfile = null;
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribeAuth();
      if (unsubscribeReadings) unsubscribeReadings();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, [loadUserData]);

  // Connect BLE callback listeners with Heart Rate, SpO2, Temperature
  useEffect(() => {
    sensorService.registerCallbacks(
      (bpm, hrvMs) => {
        // Real Bluetooth Heart Rate Arrived
        const now = new Date();
        const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const dateStr = now.toLocaleDateString([], { month: 'short', day: 'numeric' });

        setVitals(prev => {
          const nextClinicalStatus = computeClinicalStatus({ ...prev, pulseRate: bpm });
          const updated: VitalsData = {
            ...prev,
            pulseRate: bpm,
            hrv: hrvMs ?? prev.hrv,
            hasData: true,
            source: 'bluetooth_ble',
            deviceName: bleSensor.deviceName || 'Clinical Biometric Sensor',
            timestamp: timeStr,
            lastSyncAt: now.toISOString(),
            clinicalStatus: nextClinicalStatus,
          };

          // Check real threshold violation
          if (currentUser) {
            const violation = checkThresholdViolations(updated, thresholds, currentUser.id);
            if (violation) {
              if (soundEnabled) playAlertChime(true);
              dbService.addAlertLog(violation).then(() => {
                setSimulatedLogs(l => [violation, ...l]);
              });
              if (auth.currentUser && auth.currentUser.uid === currentUser.id) {
                firestoreService.addAlertLog(violation).catch(e => console.warn('Firestore alert save note:', e));
              }
              showToast(violation.title, 'crisis_alert', 'error');
            }
          }

          return updated;
        });
      },
      (spo2Val) => {
        // Real Bluetooth SpO2 Arrived
        const now = new Date();
        const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

        setVitals(prev => {
          const nextClinicalStatus = computeClinicalStatus({ ...prev, spo2: spo2Val });
          const updated: VitalsData = {
            ...prev,
            spo2: spo2Val,
            hasData: true,
            source: 'bluetooth_ble',
            timestamp: timeStr,
            lastSyncAt: now.toISOString(),
            clinicalStatus: nextClinicalStatus,
          };

          if (currentUser) {
            const violation = checkThresholdViolations(updated, thresholds, currentUser.id);
            if (violation) {
              if (soundEnabled) playAlertChime(true);
              showToast(violation.title, 'crisis_alert', 'error');
            }
          }

          return updated;
        });
      },
      (status) => {
        setBleSensor(status);
        if (status.state === 'connected') {
          showToast(`Sensor Connected & Streaming: ${status.deviceName || 'BLE Device'}`, 'bluetooth_connected', 'success');
        } else if (status.state === 'paired_waiting_data') {
          showToast(`Paired with ${status.deviceName || 'BLE Device'}. Waiting for telemetry stream...`, 'bluetooth_searching', 'info');
        } else if (status.state === 'disconnected') {
          // Sensor disconnected: immediately show empty/disconnected states, never invent fake numbers
          setVitals(initialDisconnectedVitals);
          showToast('Sensor disconnected. Telemetry stopped.', 'sensors_off', 'warning');
        } else if (status.state === 'error' && status.errorMessage) {
          showToast(status.errorMessage, 'bluetooth_disabled', 'warning');
        }
      },
      (tempCVal) => {
        // Real Bluetooth Temperature Arrived
        const now = new Date();
        const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const tempFVal = Math.round(((tempCVal * 9) / 5 + 32) * 10) / 10;

        setVitals(prev => {
          const nextClinicalStatus = computeClinicalStatus({ ...prev, temperatureF: tempFVal, temperatureC: tempCVal });
          const updated: VitalsData = {
            ...prev,
            temperatureC: tempCVal,
            temperatureF: tempFVal,
            hasData: true,
            source: 'bluetooth_ble',
            timestamp: timeStr,
            lastSyncAt: now.toISOString(),
            clinicalStatus: nextClinicalStatus,
          };

          if (currentUser) {
            const violation = checkThresholdViolations(updated, thresholds, currentUser.id);
            if (violation) {
              if (soundEnabled) playAlertChime(true);
              showToast(violation.title, 'crisis_alert', 'error');
            }
          }

          return updated;
        });
      }
    );
  }, [bleSensor.deviceName, currentUser, thresholds, soundEnabled, showToast]);

  // Periodic Firestore Averaging: every 15 seconds, save active real sensor reading to users/{uid}/readings
  useEffect(() => {
    if (!currentUser || !auth.currentUser || auth.currentUser.uid !== currentUser.id) return;
    if (!vitals.hasData || vitals.pulseRate == null || vitals.source !== 'bluetooth_ble') return;

    const interval15s = setInterval(() => {
      if (vitals.hasData && vitals.pulseRate != null && vitals.source === 'bluetooth_ble') {
        const now = new Date();
        const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const dateStr = now.toLocaleDateString([], { month: 'short', day: 'numeric' });

        const periodicEntry: BiometricLogEntry = {
          id: `rd-ble-${Date.now()}`,
          userId: currentUser.id,
          timestamp: `${dateStr}, ${timeStr}`,
          dateStr,
          pulse: vitals.pulseRate,
          spo2: vitals.spo2 ?? 98,
          temp: vitals.temperatureF ?? 98.6,
          bpSys: vitals.bloodPressureSys ?? undefined,
          bpDia: vitals.bloodPressureDia ?? undefined,
          type: 'routine',
          source: 'bluetooth_ble',
          inputSource: 'BLE_SENSOR',
          recordedAt: now.toISOString(),
        };

        firestoreService.addHealthReading(periodicEntry).catch(e => console.warn('Periodic Firestore sync note:', e));
        dbService.addReading(periodicEntry).catch(() => {});
        setTimeline(t => [periodicEntry, ...t]);
      }
    }, 15000);

    return () => clearInterval(interval15s);
  }, [currentUser, vitals]);

  const connectBleSensor = async (): Promise<boolean> => {
    triggerHaptic(20);
    return await sensorService.connect();
  };

  const disconnectBleSensor = async (): Promise<void> => {
    triggerHaptic(20);
    await sensorService.disconnect();
    setVitals(initialDisconnectedVitals);
    showToast('Bluetooth sensor disconnected. No data stream.', 'bluetooth_disabled');
  };

  // Authentication Handlers
  const loginWithGoogle = async (): Promise<{ success: boolean; error?: string }> => {
    try {
      googleProvider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, googleProvider);
      const fbUser = cred.user;
      const userAccount: UserAccount = {
        id: fbUser.uid,
        email: fbUser.email || '',
        name: fbUser.displayName || (fbUser.email ? fbUser.email.split('@')[0] : 'Clinical User'),
        photoUrl: fbUser.photoURL || undefined,
        passwordHash: '',
        salt: '',
        role: 'patient',
        createdAt: new Date().toISOString(),
      };
      setCurrentUser(userAccount);
      setIsGuest(false);
      localStorage.setItem('sh_active_session', JSON.stringify(userAccount));

      // Persist profile to Firestore
      try {
        await firestoreService.saveUserProfile(userAccount);
      } catch (e) {
        console.warn('Failed saving user profile to Firestore:', e);
      }

      await loadUserData(userAccount.id);
      showToast(`Signed in with Google (${userAccount.name}). Cloud sync active!`, 'verified', 'success');
      setCurrentScreen('dashboard');
      return { success: true };
    } catch (err: any) {
      console.warn('Google sign-in error:', err);
      const userMessage = formatAuthError(err);
      showToast(userMessage, 'error', 'error');
      return { success: false, error: userMessage };
    }
  };

  const login = async (identifierInput: string, pass: string): Promise<{ success: boolean; error?: string }> => {
    try {
      let resolvedEmail = identifierInput.trim();

      // If user provided a Medical ID (e.g. #SH-12345 or MED-10824 without @), map to registered email
      if (!resolvedEmail.includes('@')) {
        let mappedUser = await dbService.getUserByMedicalId(resolvedEmail);
        if (!mappedUser && !resolvedEmail.startsWith('#')) {
          mappedUser = await dbService.getUserByMedicalId(`#${resolvedEmail}`);
        } else if (!mappedUser && resolvedEmail.startsWith('#')) {
          mappedUser = await dbService.getUserByMedicalId(resolvedEmail.substring(1));
        }

        if (mappedUser && mappedUser.email) {
          resolvedEmail = mappedUser.email;
        } else {
          // If not found in local DB, also check if an account matches directly by email
          const userByEmail = await dbService.getUserByEmail(resolvedEmail);
          if (userByEmail) {
            resolvedEmail = userByEmail.email;
          } else {
            return {
              success: false,
              error: `Medical ID "${identifierInput}" is not recognized on this device. Please sign in using your registered email address.`
            };
          }
        }
      }

      const fbUser = await firebaseSignIn(resolvedEmail, pass);
      const userAccount: UserAccount = {
        id: fbUser.uid,
        email: fbUser.email || resolvedEmail,
        name: fbUser.displayName || resolvedEmail.split('@')[0],
        photoUrl: fbUser.photoURL || undefined,
        passwordHash: '',
        salt: '',
        role: 'patient',
        createdAt: new Date().toISOString(),
      };
      setCurrentUser(userAccount);
      setIsGuest(false);
      localStorage.setItem('sh_active_session', JSON.stringify(userAccount));

      // Persist profile to Firestore
      try {
        await firestoreService.saveUserProfile(userAccount);
      } catch (e) {
        console.warn('Failed saving user profile to Firestore:', e);
      }

      await loadUserData(userAccount.id);
      showToast(`Welcome back, ${userAccount.name}!`, 'verified', 'success');
      setCurrentScreen('dashboard');
      return { success: true };
    } catch (err: any) {
      console.warn('Firebase login error:', err);
      const userMessage = formatAuthError(err);
      showToast(userMessage, 'error', 'error');
      return { success: false, error: userMessage };
    }
  };

  const signup = async (
    email: string,
    pass: string,
    name: string,
    role: 'patient' | 'clinician' = 'patient'
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const fbUser = await firebaseSignUp(email, pass, name, role);
      const userAccount: UserAccount = {
        id: fbUser.uid,
        email: fbUser.email || email.trim(),
        name: name.trim() || fbUser.displayName || 'Clinical User',
        photoUrl: fbUser.photoURL || undefined,
        passwordHash: '',
        salt: '',
        role,
        createdAt: new Date().toISOString(),
      };
      setCurrentUser(userAccount);
      setIsGuest(false);
      localStorage.setItem('sh_active_session', JSON.stringify(userAccount));

      const assignedMedicalId = `#SH-${fbUser.uid.slice(0, 6).toUpperCase()}`;

      // Persist profile to Firestore
      try {
        await firestoreService.saveUserProfile(userAccount);
        const initialProfile: PatientProfile = {
          userId: fbUser.uid,
          name: name.trim() || 'Clinical User',
          id: assignedMedicalId,
          age: 38,
          bloodType: 'Type O+',
          patchModel: 'Shield Patch v3: Streaming',
          batteryPercent: 100,
          primaryPhysician: {
            name: 'Primary Care Physician',
            phone: '(555) 019-8421',
          },
          restingHrBaseline: 70,
          allergies: 'None recorded',
          allergiesSeverity: 'N/A',
          documentedConditions: 'None',
          conditionsStatus: 'Active Monitoring',
          updatedAt: new Date().toISOString(),
        };
        await firestoreService.saveClinicalProfile(initialProfile);
      } catch (cloudErr) {
        console.warn('Could not persist initial profile to Firestore:', cloudErr);
      }

      // Also mirror to local IndexedDB
      try {
        await dbService.createUser(email, pass, name, fbUser.uid, assignedMedicalId);
      } catch (localErr) {
        console.warn('Local DB backup note:', localErr);
      }

      await loadUserData(userAccount.id);
      showToast(`Account created for ${userAccount.name}. Chart initialized.`, 'check_circle', 'success');
      setCurrentScreen('dashboard');
      return { success: true };
    } catch (err: any) {
      console.warn('Firebase registration error:', err);
      const userMessage = formatAuthError(err);
      showToast(userMessage, 'error', 'error');
      return { success: false, error: userMessage };
    }
  };

  const sendPasswordReset = async (email: string): Promise<{ success: boolean; error?: string }> => {
    try {
      await firebaseResetPassword(email);
      showToast(`Password reset link sent to ${email.trim()}. Please check your email inbox.`, 'mark_email_read', 'success');
      return { success: true };
    } catch (err: any) {
      console.warn('Firebase password reset error:', err);
      const userMessage = formatAuthError(err);
      showToast(userMessage, 'error', 'error');
      return { success: false, error: userMessage };
    }
  };

  const guestLogin = () => {
    setIsGuest(true);
    setCurrentUser({
      id: 'usr-demo-sarah-jenkins',
      email: 'guest.demo@healthpulse.org',
      name: 'Sarah Jenkins (Guest)',
      passwordHash: '',
      salt: '',
      role: 'patient',
      createdAt: new Date().toISOString(),
    });
    loadUserData('usr-demo-sarah-jenkins');
    showToast('Guest session initiated with simulated sandbox vitals.', 'explore', 'info');
    setCurrentScreen('dashboard');
  };

  const logout = () => {
    triggerHaptic(25);
    localStorage.removeItem('sh_active_session');
    setCurrentUser(null);
    setIsGuest(false);
    fbSignOut(auth).catch(() => {});
    if (bleSensor.state === 'connected') {
      sensorService.disconnect();
    }
    setEmergencyContacts(initialEmergencyContacts);
    showToast('You have been signed out. Clinical telemetry locked.', 'lock');
    setCurrentScreen('welcome');
  };

  // Profile and Threshold update handlers
  const updateProfile = async (updated: Partial<PatientProfile>) => {
    const newProfile: PatientProfile = { ...profile, ...updated };
    setProfile(newProfile);
    await dbService.saveProfile(newProfile);

    if (currentUser && auth.currentUser && auth.currentUser.uid === currentUser.id) {
      try {
        await firestoreService.saveClinicalProfile(newProfile);
        const photo = newProfile.photo || newProfile.photoUrl || currentUser.photoUrl || '';
        await firestoreService.saveUserProfile({
          ...currentUser,
          name: newProfile.name,
          photo: photo,
          photoUrl: photo,
        }, emergencyContacts);
        showToast('Clinical baseline record updated & saved in Cloud Firestore', 'check_circle', 'success');
      } catch (e) {
        console.error('Firestore profile save error:', e);
        showToast(formatFriendlyFirestoreError(e), 'error', 'error');
      }
    } else {
      showToast('Clinical baseline record updated in local sandbox', 'check_circle', 'info');
    }
  };

  const updateEmergencyContacts = async (newContacts: EmergencyContact[]) => {
    setEmergencyContacts(newContacts);
    if (currentUser && auth.currentUser && auth.currentUser.uid === currentUser.id) {
      try {
        await firestoreService.saveEmergencyContacts(currentUser.id, newContacts);
        await firestoreService.saveUserProfile({
          ...currentUser,
          emergencyContacts: newContacts,
        }, newContacts);
        showToast('Emergency contacts updated & saved to Cloud Firestore', 'check_circle', 'success');
      } catch (err) {
        console.error('Failed saving emergency contacts to Firestore:', err);
        showToast(formatFriendlyFirestoreError(err), 'error', 'error');
        throw err;
      }
    } else {
      showToast('Emergency contacts updated in local session', 'check_circle', 'info');
    }
  };

  const updateThresholds = async (updated: Partial<TriageThresholds>) => {
    const newThresholds: TriageThresholds = { ...thresholds, ...updated };
    setThresholds(newThresholds);
    await dbService.saveThresholds(newThresholds);

    if (currentUser && auth.currentUser && auth.currentUser.uid === currentUser.id) {
      try {
        await firestoreService.saveThresholds(newThresholds);
        showToast('Triage safety thresholds saved to Cloud Firestore', 'tune', 'success');
      } catch (e) {
        console.error('Firestore thresholds save error:', e);
        showToast(formatFriendlyFirestoreError(e), 'error', 'error');
      }
    } else {
      showToast('Continuous triage safety thresholds updated in sandbox', 'tune', 'info');
    }
  };

  // Real-data mode: Never generate fake vitals
  const simulatePulse = () => {
    triggerHaptic(20);
    showToast('Simulation disabled in real-data mode. Connect a physical BLE sensor or record manual vitals.', 'info', 'info');
  };

  const recordSymptom = async (symptoms: string[], severity: 'Mild' | 'Moderate' | 'Severe', notes: string) => {
    if (!currentUser) return;
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateStr = now.toLocaleDateString([], { month: 'short', day: 'numeric' });

    const newSymptom: SymptomLogEntry = {
      id: `sym-${Date.now()}`,
      userId: currentUser.id,
      timestamp: `${dateStr}, ${timeStr}`,
      symptoms,
      severity,
      notes,
    };

    await dbService.addSymptom(newSymptom);

    // Also add to timeline as a symptom checkin
    const logEntry: BiometricLogEntry = {
      id: `rd-sym-${Date.now()}`,
      userId: currentUser.id,
      timestamp: `${dateStr}, ${timeStr}`,
      dateStr,
      pulse: vitals.pulseRate ?? 72,
      spo2: vitals.spo2 ?? 98,
      temp: vitals.temperatureF ?? 98.6,
      type: 'checkin',
      isDemo: vitals.isDemo ?? false,
      source: vitals.source === 'bluetooth_ble' ? 'bluetooth_ble' : (vitals.source === 'manual_entry' ? 'manual_entry' : 'simulated'),
      inputSource: vitals.source === 'bluetooth_ble' ? 'BLE_SENSOR' : (vitals.source === 'manual_entry' ? 'MANUAL' : 'SIMULATION'),
    };
    await dbService.addReading(logEntry);
    setTimeline(t => [logEntry, ...t]);

    if (auth.currentUser && auth.currentUser.uid === currentUser.id) {
      try {
        await firestoreService.addHealthReading(logEntry);
        showToast(`Logged symptom event (${severity}). Synced to Cloud Firestore.`, 'check_circle', 'success');
      } catch (e) {
        console.error('Firestore reading save note:', e);
        showToast(formatFriendlyFirestoreError(e), 'error', 'error');
      }
    } else {
      showToast(`Logged symptom event (${severity}). Saved to local sandbox.`, 'check_circle', 'info');
    }
  };

  const addManualHealthRecord = async (entry: {
    pulse: number;
    temp: number;
    spo2: number;
    bpSys?: number;
    bpDia?: number;
    type?: 'routine' | 'nocturnal' | 'activity' | 'checkin' | 'alert';
    notes?: string;
  }): Promise<void> => {
    const activeUserId = currentUser?.id || auth.currentUser?.uid || 'usr-guest';
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateStr = now.toLocaleDateString([], { month: 'short', day: 'numeric' });
    const formattedTimestamp = `${dateStr}, ${timeStr}`;
    const readingId = `rd-manual-${Date.now()}`;

    const manualRecord: BiometricLogEntry = {
      id: readingId,
      userId: activeUserId,
      timestamp: formattedTimestamp,
      dateStr,
      pulse: entry.pulse,
      spo2: entry.spo2,
      temp: entry.temp,
      bpSys: entry.bpSys,
      bpDia: entry.bpDia,
      type: entry.type || 'routine',
      isDemo: false,
      source: 'manual_entry',
      inputSource: 'MANUAL',
      notes: entry.notes,
      recordedAt: now.toISOString(),
    };

    // Update current dashboard vitals reflecting user-entered manual telemetry
    setVitals(prev => {
      const nextClinicalStatus = computeClinicalStatus({
        pulseRate: entry.pulse,
        spo2: entry.spo2,
        temperatureF: entry.temp,
      });

      return {
        ...prev,
        pulseRate: entry.pulse,
        spo2: entry.spo2,
        temperatureF: entry.temp,
        temperatureC: Math.round(((entry.temp - 32) * 5 / 9) * 10) / 10,
        bloodPressureSys: entry.bpSys ?? prev.bloodPressureSys,
        bloodPressureDia: entry.bpDia ?? prev.bloodPressureDia,
        hasData: true,
        source: 'manual_entry',
        timestamp: timeStr,
        lastSyncAt: now.toISOString(),
        clinicalStatus: nextClinicalStatus,
      };
    });

    // Check thresholds for safety alerts
    if (currentUser) {
      const violation = checkThresholdViolations(
        {
          pulseRate: entry.pulse,
          spo2: entry.spo2,
          temperatureF: entry.temp,
          temperatureC: Math.round(((entry.temp - 32) * 5 / 9) * 10) / 10,
          bloodPressureSys: entry.bpSys || 120,
          bloodPressureDia: entry.bpDia || 80,
          respiration: 16,
          hrv: 45,
          perfusionIndex: 4.0,
          hasData: true,
          clinicalStatus: computeClinicalStatus({ pulseRate: entry.pulse, spo2: entry.spo2, temperatureF: entry.temp }),
          isDemo: false,
          source: 'manual_entry',
          timestamp: timeStr,
        },
        thresholds,
        currentUser.id
      );
      if (violation) {
        if (soundEnabled) playAlertChime(true);
        dbService.addAlertLog(violation).then(() => {
          setSimulatedLogs(l => [violation, ...l]);
        });
        if (auth.currentUser && auth.currentUser.uid === currentUser.id) {
          firestoreService.addAlertLog(violation).catch(e => console.warn('Firestore alert save note:', e));
        }
        showToast(violation.title, 'crisis_alert', 'error');
      }
    }

    // Persist to local IndexedDB
    await dbService.addReading(manualRecord).catch(e => console.warn('IndexedDB write note:', e));

    // Update in-memory timeline state immediately
    setTimeline(prev => [manualRecord, ...prev]);

    // Save to Cloud Firestore under authenticated user's UID
    if (auth.currentUser && auth.currentUser.uid === activeUserId) {
      try {
        await firestoreService.addHealthReading(manualRecord);
        showToast('Manual health record saved to Cloud Firestore under your UID', 'cloud_done', 'success');
      } catch (err: any) {
        console.error('Failed saving manual health reading to Firestore:', err);
        const friendlyMsg = formatFriendlyFirestoreError(err);
        showToast(friendlyMsg, 'error', 'error');
        throw new Error(friendlyMsg);
      }
    } else {
      showToast('Manual health record saved to local session (Log in with Firebase to persist to Cloud DB)', 'edit_note', 'info');
    }
  };

  const triggerSosAlert = () => {
    if (soundEnabled) playAlertChime(true);
    triggerHaptic([150, 80, 200, 80, 250]);
    const userId = currentUser?.id || 'usr-demo-sarah-jenkins';
    const newLog: SimulatedLog = {
      id: `log-${Date.now()}`,
      userId,
      title: 'Simulated SOS Broadcast Triggered',
      timestamp: 'Just now',
      description: 'Synthetic panic signal dispatched to EMS Demo Sandbox and caregiver proxy.',
      status: 'Active Alert',
      statusColor: 'error',
      target: '911 Dispatch & Next of Kin',
      isTriggeredAlert: true,
    };
    dbService.addAlertLog(newLog).catch(() => {});
    if (auth.currentUser && currentUser && auth.currentUser.uid === currentUser.id) {
      firestoreService.addAlertLog(newLog).catch(e => console.warn('Firestore alert save note:', e));
    }
    setSimulatedLogs(prev => [newLog, ...prev]);
    showToast('Emergency SOS signal dispatched (Demonstration Mode)', 'crisis_alert', 'error');
  };

  const resetToDefault = async () => {
    triggerHaptic(30);
    localStorage.removeItem('sh_active_session');
    await dbService.seedDefaultUserIfEmpty();
    await loadUserData('usr-demo-sarah-jenkins');
    setSensorDisconnected(false);
    setIsPaused(false);
    setStreamSpeed('Normal (1.0x)');
    showToast('Patient record restored to baseline', 'restart_alt', 'success');
  };

  return (
    <AppContext.Provider
      value={{
        currentScreen,
        setCurrentScreen,
        currentUser,
        isAuthenticated,
        isGuest,
        login,
        signup,
        sendPasswordReset,
        loginWithGoogle,
        guestLogin,
        logout,
        isFirebaseConnected,
        vitals,
        setVitals,
        profile,
        updateProfile,
        thresholds,
        updateThresholds,
        emergencyContacts,
        setEmergencyContacts,
        updateEmergencyContacts,
        simulatedLogs,
        timeline,
        bleSensor,
        connectBleSensor,
        disconnectBleSensor,
        isPaused,
        setIsPaused,
        streamSpeed,
        setStreamSpeed,
        sensorDisconnected,
        setSensorDisconnected,
        pushAlertsEnabled,
        setPushAlertsEnabled,
        biometricLockEnabled,
        setBiometricLockEnabled,
        soundEnabled,
        setSoundEnabled,
        darkMode,
        toggleDarkMode,
        simulatePulse,
        triggerSosAlert,
        recordSymptom,
        addManualHealthRecord,
        resetToDefault,
        showToast,
        activeToast,
        callingContact,
        setCallingContact,
        showSymptomsModal,
        setShowSymptomsModal,
        showManualRecordModal,
        setShowManualRecordModal,
        showThresholdsModal,
        setShowThresholdsModal,
        showPdfModal,
        setShowPdfModal,
        showEditProfileModal,
        setShowEditProfileModal,
        showEmergencyContactsModal,
        setShowEmergencyContactsModal,
        showNotificationsModal,
        setShowNotificationsModal,
        showDisclosureModal,
        setShowDisclosureModal,
        showDiagnosticModal,
        setShowDiagnosticModal,
        unreadNotifications,
        setUnreadNotifications,
        viewMode,
        setViewMode,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
