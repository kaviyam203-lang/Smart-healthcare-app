export type ScreenId = 'welcome' | 'auth' | 'dashboard' | 'monitoring' | 'history' | 'emergency' | 'profile';

export type ReadingSource = 'bluetooth_ble' | 'manual_entry' | 'simulated' | 'disconnected';

export type ClinicalVitalsStatus = 'No data' | 'Normal' | 'Warning' | 'Critical';

export interface VitalsData {
  pulseRate: number | null;
  spo2: number | null;
  temperatureF: number | null;
  temperatureC: number | null;
  bloodPressureSys: number | null;
  bloodPressureDia: number | null;
  respiration: number | null;
  hrv: number | null;
  perfusionIndex: number | null;
  clinicalStatus: ClinicalVitalsStatus;
  hasData: boolean;
  source: ReadingSource;
  isDemo?: boolean;
  overallStatusScore?: number;
  deviceName?: string;
  timestamp: string | null;
  lastSyncAt?: string | null;
}

export type UserRole = 'patient' | 'clinician';

export interface UserAccount {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  photo?: string;
  photoUrl?: string;
  assignedClinicianId?: string;
  assignedPatientIds?: string[];
  emergencyContacts?: EmergencyContact[];
  passwordHash?: string;
  salt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PatientProfile {
  userId: string;
  name: string;
  id: string;
  email?: string;
  photo?: string;
  photoUrl?: string;
  avatarUrl?: string;
  emergencyContacts?: EmergencyContact[];
  age: number;
  bloodType: string;
  patchModel: string;
  batteryPercent: number;
  primaryPhysician: {
    name: string;
    phone: string;
  };
  restingHrBaseline: number;
  allergies: string;
  allergiesSeverity: string;
  documentedConditions: string;
  conditionsStatus: string;
  fitnessLevel?: 'beginner' | 'intermediate' | 'athlete';
  updatedAt?: string;
}

export interface EmergencyContact {
  id: string;
  name: string;
  role: string;
  phone: string;
  type: 'primary' | 'next-of-kin' | 'immediate';
  avatarUrl: string;
  photoAlt?: string;
}

export interface TriageThresholds {
  userId: string;
  tachycardia: number;
  bradycardia: number;
  hypoxia: number;
  highFever: number;
}

export interface SimulatedLog {
  id: string;
  userId: string;
  title: string;
  timestamp: string;
  description: string;
  status: string;
  statusColor: 'primary' | 'secondary' | 'error';
  duration?: string;
  target?: string;
  isTriggeredAlert?: boolean;
}

export interface BiometricLogEntry {
  id: string;
  userId: string;
  timestamp: string;
  dateStr: string;
  pulse: number;
  spo2: number;
  temp: number;
  bpSys?: number;
  bpDia?: number;
  type: 'routine' | 'nocturnal' | 'activity' | 'checkin' | 'alert';
  source: 'bluetooth_ble' | 'manual_entry' | 'simulated';
  isDemo?: boolean;
  recordedAt?: string;
  inputSource?: 'MANUAL' | 'BLE_SENSOR' | 'SIMULATION';
  notes?: string;
}

export interface SymptomLogEntry {
  id: string;
  userId: string;
  timestamp: string;
  symptoms: string[];
  severity: 'Mild' | 'Moderate' | 'Severe';
  notes: string;
}

export type SensorConnectionState = 'disconnected' | 'connecting' | 'paired_waiting_data' | 'connected' | 'error' | 'unsupported';

export interface BleSensorInfo {
  state: SensorConnectionState;
  deviceName: string | null;
  batteryLevel: number | null;
  errorMessage: string | null;
  isSupported: boolean;
  lastReadingAt: string | null;
}
