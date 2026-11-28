import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { triggerHaptic } from '../../utils/audio';

export const ThresholdsModal: React.FC = () => {
  const { showThresholdsModal, setShowThresholdsModal, thresholds, updateThresholds } = useApp();
  const [localLimits, setLocalLimits] = useState({ ...thresholds });

  if (!showThresholdsModal) return null;

  type NumericThresholdKey = 'tachycardia' | 'bradycardia' | 'hypoxia' | 'highFever';

  const handleStep = (field: NumericThresholdKey, delta: number) => {
    triggerHaptic(15);
    setLocalLimits(prev => ({
      ...prev,
      [field]: +(Number(prev[field]) + delta).toFixed(1),
    }));
  };

  const handleSave = async () => {
    triggerHaptic(40);
    await updateThresholds(localLimits);
    setShowThresholdsModal(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm transition-all duration-200">
      <div 
        className="w-full max-w-lg bg-surface-container-lowest text-on-surface rounded-t-3xl sm:rounded-2xl p-6 shadow-2xl flex flex-col max-h-[90vh] overflow-y-auto no-scrollbar"
        onClick={e => e.stopPropagation()}
      >
        <div className="w-12 h-1.5 bg-surface-container-highest rounded-full mx-auto mb-4 sm:hidden" />
        
        <div className="flex items-center justify-between pb-3 border-b border-surface-container">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">tune</span>
            </div>
            <div>
              <h3 className="font-title-lg text-title-lg text-on-surface font-bold">Auto-Triage Thresholds</h3>
              <p className="font-body-sm text-body-sm text-on-surface-variant">Calibrate ambulatory trigger baselines</p>
            </div>
          </div>
          <button 
            onClick={() => setShowThresholdsModal(false)}
            className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="py-4 space-y-4">
          {/* Tachycardia */}
          <div className="p-3.5 rounded-xl bg-surface-container-low flex items-center justify-between">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-primary text-[18px]">cardiology</span>
                <span className="font-label-lg text-label-lg text-on-surface font-semibold">Tachycardia Alert</span>
              </div>
              <span className="font-body-sm text-body-sm text-on-surface-variant">High heart rate tripwire</span>
            </div>
            <div className="flex items-center gap-3">
              <button 
                onClick={() => handleStep('tachycardia', -5)}
                className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center font-bold text-on-surface hover:bg-surface-container-high"
              >
                -
              </button>
              <span className="font-title-md text-title-md font-bold text-primary min-w-[65px] text-center font-mono">
                {localLimits.tachycardia} <span className="text-xs font-normal">BPM</span>
              </span>
              <button 
                onClick={() => handleStep('tachycardia', 5)}
                className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center font-bold text-on-surface hover:bg-surface-container-high"
              >
                +
              </button>
            </div>
          </div>

          {/* Bradycardia */}
          <div className="p-3.5 rounded-xl bg-surface-container-low flex items-center justify-between">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-secondary text-[18px]">favorite</span>
                <span className="font-label-lg text-label-lg text-on-surface font-semibold">Bradycardia Alert</span>
              </div>
              <span className="font-body-sm text-body-sm text-on-surface-variant">Low heart rate tripwire</span>
            </div>
            <div className="flex items-center gap-3">
              <button 
                onClick={() => handleStep('bradycardia', -5)}
                className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center font-bold text-on-surface hover:bg-surface-container-high"
              >
                -
              </button>
              <span className="font-title-md text-title-md font-bold text-secondary min-w-[65px] text-center font-mono">
                {localLimits.bradycardia} <span className="text-xs font-normal">BPM</span>
              </span>
              <button 
                onClick={() => handleStep('bradycardia', 5)}
                className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center font-bold text-on-surface hover:bg-surface-container-high"
              >
                +
              </button>
            </div>
          </div>

          {/* Hypoxia */}
          <div className="p-3.5 rounded-xl bg-surface-container-low flex items-center justify-between">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-primary text-[18px]">air</span>
                <span className="font-label-lg text-label-lg text-on-surface font-semibold">Hypoxia Alert</span>
              </div>
              <span className="font-body-sm text-body-sm text-on-surface-variant">Minimum SpO2 threshold</span>
            </div>
            <div className="flex items-center gap-3">
              <button 
                onClick={() => handleStep('hypoxia', -1)}
                className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center font-bold text-on-surface hover:bg-surface-container-high"
              >
                -
              </button>
              <span className="font-title-md text-title-md font-bold text-primary min-w-[65px] text-center font-mono">
                {localLimits.hypoxia}%
              </span>
              <button 
                onClick={() => handleStep('hypoxia', 1)}
                className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center font-bold text-on-surface hover:bg-surface-container-high"
              >
                +
              </button>
            </div>
          </div>

          {/* High Fever */}
          <div className="p-3.5 rounded-xl bg-surface-container-low flex items-center justify-between">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-error text-[18px]">device_thermostat</span>
                <span className="font-label-lg text-label-lg text-on-surface font-semibold">High Fever Alert</span>
              </div>
              <span className="font-body-sm text-body-sm text-on-surface-variant">Pyrexia warning threshold</span>
            </div>
            <div className="flex items-center gap-3">
              <button 
                onClick={() => handleStep('highFever', -0.5)}
                className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center font-bold text-on-surface hover:bg-surface-container-high"
              >
                -
              </button>
              <span className="font-title-md text-title-md font-bold text-error min-w-[65px] text-center font-mono">
                {localLimits.highFever}°F
              </span>
              <button 
                onClick={() => handleStep('highFever', 0.5)}
                className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center font-bold text-on-surface hover:bg-surface-container-high"
              >
                +
              </button>
            </div>
          </div>
        </div>

        <div className="pt-2 flex gap-3">
          <button
            type="button"
            onClick={() => setLocalLimits({ userId: thresholds.userId, tachycardia: 120, bradycardia: 50, hypoxia: 90, highFever: 101.5 })}
            className="py-3 px-4 rounded-xl bg-surface-container text-on-surface-variant font-label-md text-label-md active:scale-95 transition-transform"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 py-3 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg font-bold shadow-md active:scale-95 transition-transform flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[18px]">save</span>
            <span>Apply Changes</span>
          </button>
        </div>
      </div>
    </div>
  );
};
