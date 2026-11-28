import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { triggerHaptic } from '../../utils/audio';

export const SymptomModal: React.FC = () => {
  const { showSymptomsModal, setShowSymptomsModal, recordSymptom } = useApp();
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>(['Heart Palpitations']);
  const [severity, setSeverity] = useState<'Mild' | 'Moderate' | 'Severe'>('Moderate');
  const [notes, setNotes] = useState('');

  if (!showSymptomsModal) return null;

  const symptomOptions = [
    { id: 'palpitations', label: 'Heart Palpitations', icon: 'favorite' },
    { id: 'shortness', label: 'Shortness of Breath', icon: 'air' },
    { id: 'dizziness', label: 'Dizziness / Lightheaded', icon: 'cyclone' },
    { id: 'chest_tightness', label: 'Chest Tightness', icon: 'healing' },
    { id: 'fatigue', label: 'Acute Fatigue', icon: 'bedtime' },
    { id: 'sweats', label: 'Cold Clammy Sweats', icon: 'water_drop' },
  ];

  const toggleSymptom = (label: string) => {
    triggerHaptic(15);
    if (selectedSymptoms.includes(label)) {
      setSelectedSymptoms(selectedSymptoms.filter(s => s !== label));
    } else {
      setSelectedSymptoms([...selectedSymptoms, label]);
    }
  };

  const handleSave = async () => {
    triggerHaptic(40);
    await recordSymptom(selectedSymptoms, severity, notes);
    setShowSymptomsModal(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm transition-all duration-200">
      <div 
        className="w-full max-w-lg bg-surface-container-lowest text-on-surface rounded-t-3xl sm:rounded-2xl p-6 shadow-2xl flex flex-col max-h-[90vh] overflow-y-auto no-scrollbar transform transition-all duration-300"
        onClick={e => e.stopPropagation()}
      >
        <div className="w-12 h-1.5 bg-surface-container-highest rounded-full mx-auto mb-4 sm:hidden" />
        
        <div className="flex items-center justify-between pb-3 border-b border-surface-container">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary-fixed text-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">edit_note</span>
            </div>
            <div>
              <h3 className="font-title-lg text-title-lg text-on-surface font-bold">Log Clinical Symptoms</h3>
              <p className="font-body-sm text-body-sm text-on-surface-variant">Annotate current ambulatory episode</p>
            </div>
          </div>
          <button 
            onClick={() => setShowSymptomsModal(false)}
            className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="py-4 space-y-4">
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-2">Select Symptoms Observed</label>
            <div className="grid grid-cols-2 gap-2">
              {symptomOptions.map(item => {
                const isSelected = selectedSymptoms.includes(item.label);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleSymptom(item.label)}
                    className={`p-3 rounded-xl flex items-center gap-2.5 text-left border transition-all active:scale-[0.98] ${
                      isSelected 
                        ? 'bg-primary-fixed/40 border-primary text-primary font-semibold shadow-sm' 
                        : 'bg-surface-container-low border-transparent text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">{item.icon}</span>
                    <span className="font-label-sm text-label-sm leading-tight">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-2">Severity Level</label>
            <div className="grid grid-cols-3 gap-2">
              {(['Mild', 'Moderate', 'Severe'] as const).map(lvl => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setSeverity(lvl);
                    triggerHaptic(15);
                  }}
                  className={`py-2.5 px-3 rounded-xl font-label-md text-label-md transition-all ${
                    severity === lvl
                      ? lvl === 'Severe' 
                        ? 'bg-error text-on-error font-bold shadow-md'
                        : lvl === 'Moderate'
                        ? 'bg-primary text-on-primary font-bold shadow-sm'
                        : 'bg-secondary-fixed text-on-secondary-fixed font-bold'
                      : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-2">Clinician Notes or Context (Optional)</label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="e.g. Occurred 5 mins post stairs climb, accompanied by mild jaw soreness..."
              rows={3}
              className="w-full rounded-xl bg-surface-container-low border border-transparent focus:border-primary focus:bg-surface-container-lowest p-3 font-body-sm text-body-sm text-on-surface placeholder:text-outline outline-none transition-all"
            />
          </div>
        </div>

        <div className="pt-2 flex gap-3">
          <button
            type="button"
            onClick={() => setShowSymptomsModal(false)}
            className="flex-1 py-3 rounded-xl bg-surface-container text-on-surface-variant font-label-lg text-label-lg active:scale-95 transition-transform"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 py-3 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg font-bold shadow-md active:scale-95 transition-transform flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[18px]">check</span>
            <span>Record Entry</span>
          </button>
        </div>
      </div>
    </div>
  );
};
