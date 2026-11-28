import { VitalsData, TriageThresholds, SimulatedLog, ClinicalVitalsStatus } from '../types';

export interface EvaluatedAlert {
  type: 'tachycardia' | 'bradycardia' | 'hypoxia' | 'fever';
  severity: 'warning' | 'critical';
  title: string;
  description: string;
}

export function computeClinicalStatus(v: Partial<VitalsData>): ClinicalVitalsStatus {
  if (!v || v.pulseRate == null || v.pulseRate <= 0) {
    return 'No data';
  }

  const hr = v.pulseRate;
  const spo2 = v.spo2 ?? 100;
  const tempF = v.temperatureF ?? 98.6;

  // Critical thresholds: HR > 130 or < 45, SpO2 < 90, Temp > 102.2°F (39°C)
  if (hr > 130 || hr < 45 || spo2 < 90 || tempF > 102.2) {
    return 'Critical';
  }

  // Warning thresholds: HR > 120 or < 50, SpO2 < 92, Temp > 100.4°F (38°C)
  if (hr > 120 || hr < 50 || spo2 < 92 || tempF > 100.4) {
    return 'Warning';
  }

  return 'Normal';
}

export function checkThresholdViolations(
  vitals: VitalsData,
  thresholds: TriageThresholds,
  userId: string
): SimulatedLog | null {
  if (!vitals.hasData || vitals.pulseRate == null) {
    return null;
  }

  // Real threshold 1: Heart Rate > 120 (Tachycardia)
  if (vitals.pulseRate > (thresholds.tachycardia || 120)) {
    return {
      id: `alert-${Date.now()}`,
      userId,
      title: `Critical Alert: Tachycardia (${vitals.pulseRate} BPM)`,
      timestamp: 'Just now',
      description: `Heart rate breached safe ceiling (> ${thresholds.tachycardia || 120} BPM).`,
      status: 'Active Alert',
      statusColor: 'error',
      isTriggeredAlert: true,
      target: 'Primary Physician & Caregiver',
    };
  }

  // Real threshold 2: Heart Rate < 50 (Bradycardia)
  if (vitals.pulseRate < (thresholds.bradycardia || 50)) {
    return {
      id: `alert-${Date.now()}`,
      userId,
      title: `Critical Alert: Bradycardia (${vitals.pulseRate} BPM)`,
      timestamp: 'Just now',
      description: `Heart rate dropped below safety floor (< ${thresholds.bradycardia || 50} BPM).`,
      status: 'Active Alert',
      statusColor: 'error',
      isTriggeredAlert: true,
      target: 'Telemetry Guardian',
    };
  }

  // Real threshold 3: SpO2 < 92% (Hypoxia)
  if (vitals.spo2 != null && vitals.spo2 < (thresholds.hypoxia || 92)) {
    return {
      id: `alert-${Date.now()}`,
      userId,
      title: `Critical Warning: Hypoxia (SpO2 ${vitals.spo2}%)`,
      timestamp: 'Just now',
      description: `Peripheral blood oxygen saturation dropped below safe threshold (< ${thresholds.hypoxia || 92}% SpO2).`,
      status: 'Triage Warning',
      statusColor: 'error',
      isTriggeredAlert: true,
      target: 'Oxygenation Guardian',
    };
  }

  // Real threshold 4: Core Temperature > 38°C (100.4°F) (Fever)
  const tempF = vitals.temperatureF ?? (vitals.temperatureC != null ? (vitals.temperatureC * 9) / 5 + 32 : null);
  if (tempF != null && tempF > (thresholds.highFever || 100.4)) {
    return {
      id: `alert-${Date.now()}`,
      userId,
      title: `Pyrexia / Fever Alert (${tempF}°F / ${vitals.temperatureC ?? Math.round(((tempF - 32) * 5) / 9)}°C)`,
      timestamp: 'Just now',
      description: `Core body temperature exceeded 38°C / 100.4°F ceiling.`,
      status: 'Active Alert',
      statusColor: 'secondary',
      isTriggeredAlert: true,
      target: 'Physician Notification',
    };
  }

  return null;
}
