import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { triggerHaptic } from '../../utils/audio';
import { auth } from '../../services/firebase';

interface ValidationError {
  pulse?: string;
  temp?: string;
  spo2?: string;
  bp?: string;
}

export const ManualRecordModal: React.FC = () => {
  const {
    showManualRecordModal,
    setShowManualRecordModal,
    addManualHealthRecord,
    currentUser,
    isFirebaseConnected,
  } = useApp();

  const [pulse, setPulse] = useState<string>('72');
  const [tempUnit, setTempUnit] = useState<'F' | 'C'>('F');
  const [temp, setTemp] = useState<string>('98.6');
  const [spo2, setSpo2] = useState<string>('98');
  const [bpSys, setBpSys] = useState<string>('120');
  const [bpDia, setBpDia] = useState<string>('80');
  const [recordType, setRecordType] = useState<'routine' | 'nocturnal' | 'activity' | 'checkin'>('routine');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errors, setErrors] = useState<ValidationError>({});
  const [serverError, setServerError] = useState<string | null>(null);

  if (!showManualRecordModal) return null;

  const validateInputs = (): boolean => {
    const newErrors: ValidationError = {};

    // Validate Pulse (30 - 250 BPM)
    const pulseNum = Number(pulse);
    if (!pulse.trim() || isNaN(pulseNum)) {
      newErrors.pulse = 'Heart rate is required.';
    } else if (pulseNum < 30 || pulseNum > 250) {
      newErrors.pulse = 'Heart rate must be between 30 and 250 BPM.';
    }

    // Validate Temperature
    const tempNum = Number(temp);
    if (!temp.trim() || isNaN(tempNum)) {
      newErrors.temp = 'Body temperature is required.';
    } else {
      if (tempUnit === 'F') {
        if (tempNum < 90.0 || tempNum > 108.0) {
          newErrors.temp = 'Temperature must be between 90.0°F and 108.0°F.';
        }
      } else {
        if (tempNum < 32.2 || tempNum > 42.2) {
          newErrors.temp = 'Temperature must be between 32.2°C and 42.2°C.';
        }
      }
    }

    // Validate SpO2 (50 - 100%)
    const spo2Num = Number(spo2);
    if (!spo2.trim() || isNaN(spo2Num)) {
      newErrors.spo2 = 'SpO2 is required.';
    } else if (spo2Num < 50 || spo2Num > 100) {
      newErrors.spo2 = 'Oxygen saturation (SpO2) must be between 50% and 100%.';
    }

    // Validate Blood Pressure if entered
    if (bpSys.trim() || bpDia.trim()) {
      const sysNum = Number(bpSys);
      const diaNum = Number(bpDia);
      if (isNaN(sysNum) || sysNum < 60 || sysNum > 250) {
        newErrors.bp = 'Systolic pressure must be between 60 and 250 mmHg.';
      } else if (isNaN(diaNum) || diaNum < 40 || diaNum > 150) {
        newErrors.bp = 'Diastolic pressure must be between 40 and 150 mmHg.';
      } else if (sysNum <= diaNum) {
        newErrors.bp = 'Systolic pressure must be greater than diastolic pressure.';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleUnitToggle = (unit: 'F' | 'C') => {
    if (unit === tempUnit) return;
    triggerHaptic(15);
    const currentNum = Number(temp);
    if (!isNaN(currentNum)) {
      if (unit === 'C') {
        // F to C: (F - 32) * 5 / 9
        const cVal = ((currentNum - 32) * 5) / 9;
        setTemp(cVal.toFixed(1));
      } else {
        // C to F: (C * 9 / 5) + 32
        const fVal = (currentNum * 9) / 5 + 32;
        setTemp(fVal.toFixed(1));
      }
    }
    setTempUnit(unit);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    if (!validateInputs()) {
      triggerHaptic(30);
      return;
    }

    setIsSubmitting(true);
    triggerHaptic(25);

    try {
      // Normalize temperature to Fahrenheit for consistent schema
      const tempNum = Number(temp);
      const normalizedTempF = tempUnit === 'F' ? tempNum : Math.round(((tempNum * 9) / 5 + 32) * 10) / 10;

      await addManualHealthRecord({
        pulse: Math.round(Number(pulse)),
        temp: normalizedTempF,
        spo2: Math.round(Number(spo2)),
        bpSys: bpSys.trim() ? Math.round(Number(bpSys)) : undefined,
        bpDia: bpDia.trim() ? Math.round(Number(bpDia)) : undefined,
        type: recordType,
        notes: notes.trim() || undefined,
      });

      setShowManualRecordModal(false);
    } catch (err: any) {
      console.error('Failed to save manual health record:', err);
      setServerError(err.message || 'Failed to save record to Cloud Firestore.');
      triggerHaptic(40);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isCloudActive = !!auth.currentUser && isFirebaseConnected;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm transition-all duration-200"
      onClick={() => setShowManualRecordModal(false)}
    >
      <div
        className="w-full max-w-lg bg-surface-container-lowest text-on-surface rounded-t-3xl sm:rounded-2xl p-6 shadow-2xl flex flex-col max-h-[92vh] overflow-y-auto no-scrollbar transform transition-all duration-300"
        onClick={e => e.stopPropagation()}
      >
        <div className="w-12 h-1.5 bg-surface-container-highest rounded-full mx-auto mb-4 sm:hidden" />

        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3 border-b border-surface-container">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <span className="material-symbols-outlined text-[24px]">edit_note</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-title-lg text-title-lg text-on-surface font-bold">Manual Health Record</h3>
                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 font-label-sm text-[10px] font-bold uppercase tracking-wider border border-amber-300 dark:border-amber-700">
                  MANUAL
                </span>
              </div>
              <p className="font-body-sm text-xs text-on-surface-variant">
                Direct entry • Authenticated UID Cloud Storage
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowManualRecordModal(false)}
            className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
            type="button"
            aria-label="Close dialog"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Clinical Attribution Banner */}
        <div className="mt-3 p-3 rounded-xl bg-surface-container-low border border-surface-container text-xs text-on-surface-variant flex items-start gap-2.5">
          <span className="material-symbols-outlined text-amber-500 text-[18px] shrink-0 mt-0.5">verified_user</span>
          <div className="leading-relaxed">
            <span className="font-semibold text-on-surface">Data Attribution &amp; Integrity:</span>{' '}
            This reading will be saved with source <code className="px-1 py-0.5 rounded bg-surface-container font-mono text-[11px] font-bold text-primary">MANUAL</code> under your authenticated account{' '}
            {currentUser?.email ? <span className="font-semibold text-on-surface">({currentUser.email})</span> : null}.{' '}
            It is explicitly tagged as manual self-report and clearly separated from continuous sensor data.
          </div>
        </div>

        {/* Database destination indicator */}
        <div className="mt-2 px-3 py-1.5 rounded-lg bg-surface-container flex items-center justify-between text-xs font-label-sm">
          <span className="text-on-surface-variant flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${isCloudActive ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            Target: {isCloudActive ? 'Cloud Firestore (Persistent)' : 'Local Session Sandbox'}
          </span>
          <span className="font-mono text-[11px] text-primary truncate max-w-[200px]">
            {auth.currentUser ? `users/${auth.currentUser.uid}/readings` : 'users/local/readings'}
          </span>
        </div>

        {serverError && (
          <div className="mt-3 p-3 rounded-xl bg-error-container text-on-error-container border border-error/20 flex items-center gap-2 text-xs">
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="py-3 space-y-4">
          {/* Heart Rate */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-label-md text-sm font-semibold text-on-surface flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[18px] text-rose-500">favorite</span>
                Heart Rate (BPM) <span className="text-error">*</span>
              </label>
              <span className="text-[11px] text-on-surface-variant">Range: 30–250 BPM</span>
            </div>
            <div className="relative">
              <input
                type="number"
                min="30"
                max="250"
                step="1"
                value={pulse}
                onChange={e => {
                  setPulse(e.target.value);
                  if (errors.pulse) setErrors(prev => ({ ...prev, pulse: undefined }));
                }}
                className={`w-full h-11 px-3.5 rounded-xl bg-surface-container-low border ${
                  errors.pulse ? 'border-error text-error' : 'border-surface-container focus:border-primary'
                } font-mono text-base font-bold text-on-surface outline-none transition-colors`}
                placeholder="72"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-label-md text-xs font-bold text-on-surface-variant">
                BPM
              </span>
            </div>
            {errors.pulse && (
              <p className="mt-1 text-xs text-error flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]">error</span>
                {errors.pulse}
              </p>
            )}
          </div>

          {/* Body Temperature */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-label-md text-sm font-semibold text-on-surface flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[18px] text-amber-500">thermostat</span>
                Body Temperature <span className="text-error">*</span>
              </label>
              <div className="flex items-center bg-surface-container rounded-lg p-0.5">
                <button
                  type="button"
                  onClick={() => handleUnitToggle('F')}
                  className={`px-2 py-0.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                    tempUnit === 'F' ? 'bg-primary text-on-primary shadow-xs' : 'text-on-surface-variant'
                  }`}
                >
                  °F
                </button>
                <button
                  type="button"
                  onClick={() => handleUnitToggle('C')}
                  className={`px-2 py-0.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                    tempUnit === 'C' ? 'bg-primary text-on-primary shadow-xs' : 'text-on-surface-variant'
                  }`}
                >
                  °C
                </button>
              </div>
            </div>
            <div className="relative">
              <input
                type="number"
                step="0.1"
                min={tempUnit === 'F' ? '90.0' : '32.2'}
                max={tempUnit === 'F' ? '108.0' : '42.2'}
                value={temp}
                onChange={e => {
                  setTemp(e.target.value);
                  if (errors.temp) setErrors(prev => ({ ...prev, temp: undefined }));
                }}
                className={`w-full h-11 px-3.5 rounded-xl bg-surface-container-low border ${
                  errors.temp ? 'border-error text-error' : 'border-surface-container focus:border-primary'
                } font-mono text-base font-bold text-on-surface outline-none transition-colors`}
                placeholder={tempUnit === 'F' ? '98.6' : '37.0'}
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-label-md text-xs font-bold text-on-surface-variant">
                °{tempUnit}
              </span>
            </div>
            {errors.temp && (
              <p className="mt-1 text-xs text-error flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]">error</span>
                {errors.temp}
              </p>
            )}
          </div>

          {/* SpO2 */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-label-md text-sm font-semibold text-on-surface flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[18px] text-cyan-500">water_drop</span>
                Oxygen Saturation (SpO2) <span className="text-error">*</span>
              </label>
              <span className="text-[11px] text-on-surface-variant">Range: 50–100%</span>
            </div>
            <div className="relative">
              <input
                type="number"
                min="50"
                max="100"
                step="1"
                value={spo2}
                onChange={e => {
                  setSpo2(e.target.value);
                  if (errors.spo2) setErrors(prev => ({ ...prev, spo2: undefined }));
                }}
                className={`w-full h-11 px-3.5 rounded-xl bg-surface-container-low border ${
                  errors.spo2 ? 'border-error text-error' : 'border-surface-container focus:border-primary'
                } font-mono text-base font-bold text-on-surface outline-none transition-colors`}
                placeholder="98"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-label-md text-xs font-bold text-on-surface-variant">
                %
              </span>
            </div>
            {errors.spo2 && (
              <p className="mt-1 text-xs text-error flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]">error</span>
                {errors.spo2}
              </p>
            )}
          </div>

          {/* Blood Pressure (Optional) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-label-md text-sm font-semibold text-on-surface flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[18px] text-indigo-500">speed</span>
                Blood Pressure (Optional)
              </label>
              <span className="text-[11px] text-on-surface-variant">Normal: &lt;120 / &lt;80</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="relative">
                <input
                  type="number"
                  min="60"
                  max="250"
                  step="1"
                  value={bpSys}
                  onChange={e => {
                    setBpSys(e.target.value);
                    if (errors.bp) setErrors(prev => ({ ...prev, bp: undefined }));
                  }}
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low border border-surface-container focus:border-primary font-mono text-sm font-bold text-on-surface outline-none"
                  placeholder="120"
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-on-surface-variant">
                  SYS
                </span>
              </div>
              <div className="relative">
                <input
                  type="number"
                  min="40"
                  max="150"
                  step="1"
                  value={bpDia}
                  onChange={e => {
                    setBpDia(e.target.value);
                    if (errors.bp) setErrors(prev => ({ ...prev, bp: undefined }));
                  }}
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low border border-surface-container focus:border-primary font-mono text-sm font-bold text-on-surface outline-none"
                  placeholder="80"
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-on-surface-variant">
                  DIA
                </span>
              </div>
            </div>
            {errors.bp && (
              <p className="mt-1 text-xs text-error flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]">error</span>
                {errors.bp}
              </p>
            )}
          </div>

          {/* Observation Type / Context */}
          <div>
            <label className="block font-label-md text-xs font-semibold text-on-surface-variant mb-1.5">
              Clinical Context / Timing
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'routine', label: 'Routine Check', icon: 'schedule' },
                { id: 'nocturnal', label: 'Resting / Night', icon: 'bedtime' },
                { id: 'activity', label: 'Post-Activity', icon: 'directions_run' },
                { id: 'checkin', label: 'Periodic Check', icon: 'task_alt' },
              ].map(opt => {
                const isSelected = recordType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic(15);
                      setRecordType(opt.id as any);
                    }}
                    className={`h-11 px-2.5 rounded-xl border text-xs font-label-md font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-primary text-on-primary border-primary shadow-xs'
                        : 'bg-surface-container-low text-on-surface-variant border-surface-container hover:bg-surface-container'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]">{opt.icon}</span>
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Clinical Notes (Optional) */}
          <div>
            <label className="block font-label-md text-xs font-semibold text-on-surface-variant mb-1">
              Observation Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="e.g. Taken while sitting quietly after 5 min rest"
              className="w-full p-2.5 rounded-xl bg-surface-container-low border border-surface-container focus:border-primary text-xs text-on-surface outline-none resize-none"
            />
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowManualRecordModal(false)}
              className="flex-1 h-12 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface-variant font-label-lg text-sm font-bold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 h-12 rounded-xl bg-primary text-on-primary font-label-lg text-sm font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-on-primary border-t-transparent rounded-full animate-spin" />
                  <span>Saving to Firestore...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[20px] filled">cloud_upload</span>
                  <span>Save Manual Record</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
