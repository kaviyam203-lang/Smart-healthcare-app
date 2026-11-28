import { UserAccount, PatientProfile, TriageThresholds, BiometricLogEntry, SimulatedLog, SymptomLogEntry, VitalsData } from '../types';

const DB_NAME = 'SmartHealthDB';
const DB_VERSION = 1;

// Web Crypto SHA-256 Password Hasher
async function hashPassword(password: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const data = enc.encode(salt + password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

function generateSalt(): string {
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  return Array.from(array).map(b => b.toString(16).padStart(2, '0')).join('');
}

class DatabaseService {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private getDb(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof window === 'undefined' || !window.indexedDB) {
        reject(new Error('IndexedDB is not available in this environment.'));
        return;
      }

      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        if (!db.objectStoreNames.contains('users')) {
          const userStore = db.createObjectStore('users', { keyPath: 'id' });
          userStore.createIndex('email', 'email', { unique: true });
        }

        if (!db.objectStoreNames.contains('profiles')) {
          db.createObjectStore('profiles', { keyPath: 'userId' });
        }

        if (!db.objectStoreNames.contains('healthReadings')) {
          const readingsStore = db.createObjectStore('healthReadings', { keyPath: 'id' });
          readingsStore.createIndex('userId', 'userId', { unique: false });
          readingsStore.createIndex('timestamp', 'timestamp', { unique: false });
        }

        if (!db.objectStoreNames.contains('thresholds')) {
          db.createObjectStore('thresholds', { keyPath: 'userId' });
        }

        if (!db.objectStoreNames.contains('alertLogs')) {
          const alertsStore = db.createObjectStore('alertLogs', { keyPath: 'id' });
          alertsStore.createIndex('userId', 'userId', { unique: false });
          alertsStore.createIndex('timestamp', 'timestamp', { unique: false });
        }

        if (!db.objectStoreNames.contains('symptomLogs')) {
          const symptomsStore = db.createObjectStore('symptomLogs', { keyPath: 'id' });
          symptomsStore.createIndex('userId', 'userId', { unique: false });
          symptomsStore.createIndex('timestamp', 'timestamp', { unique: false });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        resolve(db);
      };

      request.onerror = () => {
        reject(request.error);
      };
    });

    return this.dbPromise;
  }

  // Seed default demonstration patient account
  public async seedDefaultUserIfEmpty(): Promise<void> {
    const db = await this.getDb();
    const count = await new Promise<number>((resolve) => {
      const tx = db.transaction('users', 'readonly');
      const store = tx.objectStore('users');
      const countReq = store.count();
      countReq.onsuccess = () => resolve(countReq.result);
      countReq.onerror = () => resolve(0);
    });

    if (count > 0) return;

    // Create demo caregiver account
    const demoEmail = 'caregiver.demo@healthpulse.org';
    const demoPass = 'clinical-key-2026';
    const demoSalt = generateSalt();
    const demoHash = await hashPassword(demoPass, demoSalt);
    const demoUserId = 'usr-demo-sarah-jenkins';

    const demoUser: UserAccount = {
      id: demoUserId,
      email: demoEmail,
      name: 'Sarah Jenkins',
      passwordHash: demoHash,
      salt: demoSalt,
      role: 'patient',
      createdAt: new Date().toISOString(),
    };

    const demoProfile: PatientProfile = {
      userId: demoUserId,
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
      updatedAt: new Date().toISOString(),
    };

    const demoThresholds: TriageThresholds = {
      userId: demoUserId,
      tachycardia: 120,
      bradycardia: 50,
      hypoxia: 90,
      highFever: 101.5,
    };

    const demoReadings: BiometricLogEntry[] = [
      {
        id: 'rd-demo-1',
        userId: demoUserId,
        timestamp: 'Oct 24, 08:30 AM',
        dateStr: 'Oct 24',
        pulse: 72,
        spo2: 98,
        temp: 98.6,
        bpSys: 118,
        bpDia: 76,
        type: 'routine',
        isDemo: true,
        source: 'simulated',
      },
      {
        id: 'rd-demo-2',
        userId: demoUserId,
        timestamp: 'Oct 24, 02:15 AM',
        dateStr: 'Oct 24',
        pulse: 63,
        spo2: 99,
        temp: 98.2,
        bpSys: 112,
        bpDia: 72,
        type: 'nocturnal',
        isDemo: true,
        source: 'simulated',
      },
      {
        id: 'rd-demo-3',
        userId: demoUserId,
        timestamp: 'Oct 23, 06:10 PM',
        dateStr: 'Oct 23',
        pulse: 114,
        spo2: 97,
        temp: 99.1,
        bpSys: 132,
        bpDia: 84,
        type: 'activity',
        isDemo: true,
        source: 'simulated',
      },
      {
        id: 'rd-demo-4',
        userId: demoUserId,
        timestamp: 'Oct 23, 12:45 PM',
        dateStr: 'Oct 23',
        pulse: 74,
        spo2: 98,
        temp: 98.4,
        bpSys: 118,
        bpDia: 78,
        type: 'checkin',
        isDemo: true,
        source: 'simulated',
      },
      {
        id: 'rd-demo-5',
        userId: demoUserId,
        timestamp: 'Oct 22, 09:30 AM',
        dateStr: 'Oct 22',
        pulse: 70,
        spo2: 98.5,
        temp: 98.5,
        bpSys: 116,
        bpDia: 75,
        type: 'routine',
        isDemo: true,
        source: 'simulated',
      },
      {
        id: 'rd-demo-6',
        userId: demoUserId,
        timestamp: 'Oct 21, 04:15 PM',
        dateStr: 'Oct 21',
        pulse: 75,
        spo2: 98.1,
        temp: 98.7,
        bpSys: 120,
        bpDia: 78,
        type: 'routine',
        isDemo: true,
        source: 'simulated',
      },
      {
        id: 'rd-demo-7',
        userId: demoUserId,
        timestamp: 'Oct 20, 11:20 AM',
        dateStr: 'Oct 20',
        pulse: 68,
        spo2: 99.0,
        temp: 98.4,
        bpSys: 114,
        bpDia: 74,
        type: 'routine',
        isDemo: true,
        source: 'simulated',
      },
    ];

    const demoAlerts: SimulatedLog[] = [
      {
        id: 'log-demo-1',
        userId: demoUserId,
        title: 'Simulated Alert: Mild Elevated Heart Rate',
        timestamp: 'Yesterday, 14:22',
        description: '105 BPM registered during programmed simulated exertion test scenario.',
        status: 'Auto-Resolved',
        statusColor: 'primary',
        duration: '4m 12s',
      },
      {
        id: 'log-demo-2',
        userId: demoUserId,
        title: 'System Check: Virtual Alert Dispatch',
        timestamp: 'Oct 22, 09:10',
        description: 'Routine end-to-end communication sandbox test passed. Latency: 180ms.',
        status: 'Passed (Demo Sandbox)',
        statusColor: 'secondary',
        target: 'St. Jude Telehealth',
      },
    ];

    const tx = db.transaction(['users', 'profiles', 'thresholds', 'healthReadings', 'alertLogs'], 'readwrite');
    tx.objectStore('users').add(demoUser);
    tx.objectStore('profiles').add(demoProfile);
    tx.objectStore('thresholds').add(demoThresholds);
    demoReadings.forEach(r => tx.objectStore('healthReadings').add(r));
    demoAlerts.forEach(a => tx.objectStore('alertLogs').add(a));

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  // 1. User Authentication & Registration
  public async createUser(email: string, password: string, name: string, customId?: string, customMedicalId?: string): Promise<UserAccount> {
    const db = await this.getDb();
    const existing = await this.getUserByEmail(email);
    if (existing) {
      return existing;
    }

    const salt = generateSalt();
    const passwordHash = await hashPassword(password, salt);
    const userId = customId || `usr-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    const newUser: UserAccount = {
      id: userId,
      email: email.trim().toLowerCase(),
      name: name.trim(),
      passwordHash,
      salt,
      role: 'patient',
      createdAt: new Date().toISOString(),
    };

    const initialProfile: PatientProfile = {
      userId,
      name: name.trim(),
      id: customMedicalId || `#SH-${Math.floor(10000 + Math.random() * 90000)}`,
      age: 38,
      bloodType: 'Type O+',
      patchModel: 'Shield Patch v3: Offline',
      batteryPercent: 100,
      primaryPhysician: {
        name: 'Unassigned Physician',
        phone: '(555) 000-0000',
      },
      restingHrBaseline: 70,
      allergies: 'None Documented',
      allergiesSeverity: 'N/A',
      documentedConditions: 'None Documented',
      conditionsStatus: 'Nominal',
      updatedAt: new Date().toISOString(),
    };

    const initialThresholds: TriageThresholds = {
      userId,
      tachycardia: 120,
      bradycardia: 50,
      hypoxia: 90,
      highFever: 101.5,
    };

    const tx = db.transaction(['users', 'profiles', 'thresholds'], 'readwrite');
    tx.objectStore('users').add(newUser);
    tx.objectStore('profiles').add(initialProfile);
    tx.objectStore('thresholds').add(initialThresholds);

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    return newUser;
  }

  public async getUserByEmail(email: string): Promise<UserAccount | null> {
    const db = await this.getDb();
    const cleanEmail = email.trim().toLowerCase();

    return new Promise<UserAccount | null>((resolve) => {
      const tx = db.transaction('users', 'readonly');
      const store = tx.objectStore('users');
      const index = store.index('email');
      const req = index.get(cleanEmail);

      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  }

  public async getProfileByMedicalId(medId: string): Promise<PatientProfile | null> {
    const db = await this.getDb();
    const clean = medId.trim().toUpperCase();
    const cleanWithHash = clean.startsWith('#') ? clean : `#${clean}`;
    const cleanWithoutHash = clean.startsWith('#') ? clean.substring(1) : clean;

    return new Promise<PatientProfile | null>((resolve) => {
      const tx = db.transaction('profiles', 'readonly');
      const store = tx.objectStore('profiles');
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          const prof = cursor.value as PatientProfile;
          if (prof.id) {
            const pid = prof.id.trim().toUpperCase();
            if (pid === clean || pid === cleanWithHash || pid === cleanWithoutHash) {
              resolve(prof);
              return;
            }
          }
          cursor.continue();
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });
  }

  public async getUserByMedicalId(medId: string): Promise<UserAccount | null> {
    const prof = await this.getProfileByMedicalId(medId);
    if (!prof) return null;
    const db = await this.getDb();
    return new Promise<UserAccount | null>((resolve) => {
      const tx = db.transaction('users', 'readonly');
      const store = tx.objectStore('users');
      const req = store.get(prof.userId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  }

  public async authenticate(email: string, password: string): Promise<UserAccount> {
    const user = await this.getUserByEmail(email);
    if (!user) {
      throw new Error('No clinical profile found matching this Medical ID or email.');
    }

    const testHash = await hashPassword(password, user.salt || '');
    if (testHash !== user.passwordHash) {
      throw new Error('Invalid security PIN or password credentials.');
    }

    return user;
  }

  // 2. Profiles
  public async getProfile(userId: string): Promise<PatientProfile | null> {
    const db = await this.getDb();
    return new Promise<PatientProfile | null>((resolve) => {
      const tx = db.transaction('profiles', 'readonly');
      const store = tx.objectStore('profiles');
      const req = store.get(userId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  }

  public async saveProfile(profile: PatientProfile): Promise<void> {
    const db = await this.getDb();
    const updated = { ...profile, updatedAt: new Date().toISOString() };
    const tx = db.transaction('profiles', 'readwrite');
    tx.objectStore('profiles').put(updated);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  // 3. Thresholds
  public async getThresholds(userId: string): Promise<TriageThresholds | null> {
    const db = await this.getDb();
    return new Promise<TriageThresholds | null>((resolve) => {
      const tx = db.transaction('thresholds', 'readonly');
      const store = tx.objectStore('thresholds');
      const req = store.get(userId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  }

  public async saveThresholds(thresholds: TriageThresholds): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction('thresholds', 'readwrite');
    tx.objectStore('thresholds').put(thresholds);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  // 4. Health Readings
  public async addReading(reading: BiometricLogEntry): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction('healthReadings', 'readwrite');
    tx.objectStore('healthReadings').add(reading);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  public async getReadings(userId: string): Promise<BiometricLogEntry[]> {
    const db = await this.getDb();
    return new Promise<BiometricLogEntry[]>((resolve) => {
      const tx = db.transaction('healthReadings', 'readonly');
      const store = tx.objectStore('healthReadings');
      const index = store.index('userId');
      const req = index.getAll(userId);

      req.onsuccess = () => {
        const results = req.result as BiometricLogEntry[];
        // Sort descending by id/timestamp
        results.sort((a, b) => b.id.localeCompare(a.id));
        resolve(results);
      };
      req.onerror = () => resolve([]);
    });
  }

  // 5. Alerts
  public async addAlertLog(alert: SimulatedLog): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction('alertLogs', 'readwrite');
    tx.objectStore('alertLogs').add(alert);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  public async getAlertLogs(userId: string): Promise<SimulatedLog[]> {
    const db = await this.getDb();
    return new Promise<SimulatedLog[]>((resolve) => {
      const tx = db.transaction('alertLogs', 'readonly');
      const store = tx.objectStore('alertLogs');
      const index = store.index('userId');
      const req = index.getAll(userId);

      req.onsuccess = () => {
        const results = req.result as SimulatedLog[];
        results.sort((a, b) => b.id.localeCompare(a.id));
        resolve(results);
      };
      req.onerror = () => resolve([]);
    });
  }

  // 6. Symptoms
  public async addSymptom(symptom: SymptomLogEntry): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction('symptomLogs', 'readwrite');
    tx.objectStore('symptomLogs').add(symptom);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  public async getSymptoms(userId: string): Promise<SymptomLogEntry[]> {
    const db = await this.getDb();
    return new Promise<SymptomLogEntry[]>((resolve) => {
      const tx = db.transaction('symptomLogs', 'readonly');
      const store = tx.objectStore('symptomLogs');
      const index = store.index('userId');
      const req = index.getAll(userId);
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  }
}

export const dbService = new DatabaseService();
