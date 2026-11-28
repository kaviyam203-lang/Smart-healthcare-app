import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { triggerHaptic } from '../../utils/audio';

export const EditProfileModal: React.FC = () => {
  const { showEditProfileModal, setShowEditProfileModal, profile, updateProfile, showToast } = useApp();
  const [formData, setFormData] = useState({
    name: profile.name,
    age: profile.age,
    doctorName: profile.primaryPhysician.name,
    doctorPhone: profile.primaryPhysician.phone,
    restingHr: profile.restingHrBaseline,
    allergies: profile.allergies,
    allergiesSeverity: profile.allergiesSeverity,
    conditions: profile.documentedConditions,
    conditionsStatus: profile.conditionsStatus,
    fitnessLevel: profile.fitnessLevel || 'intermediate',
  });

  if (!showEditProfileModal) return null;

  const handleSave = async () => {
    triggerHaptic(30);
    await updateProfile({
      name: formData.name.trim() || profile.name,
      age: formData.age || profile.age,
      primaryPhysician: {
        name: formData.doctorName,
        phone: formData.doctorPhone,
      },
      restingHrBaseline: formData.restingHr,
      allergies: formData.allergies,
      allergiesSeverity: formData.allergiesSeverity,
      documentedConditions: formData.conditions,
      conditionsStatus: formData.conditionsStatus,
      fitnessLevel: formData.fitnessLevel as 'beginner' | 'intermediate' | 'athlete',
    });
    setShowEditProfileModal(false);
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
            <div className="w-9 h-9 rounded-xl bg-surface-container-highest text-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">edit</span>
            </div>
            <div>
              <h3 className="font-title-lg text-title-lg text-on-surface font-bold">Edit Clinical Baseline</h3>
              <p className="font-body-sm text-body-sm text-on-surface-variant">Update chart baseline variables</p>
            </div>
          </div>
          <button 
            onClick={() => setShowEditProfileModal(false)}
            className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="py-4 space-y-3.5">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Patient Name</label>
              <input
                type="text"
                value={formData.name}
                onChange={e => setFormData({ ...formData, name: e.target.value })}
                className="w-full rounded-xl bg-surface-container-low border border-transparent focus:border-primary p-3 font-body-md text-body-md text-on-surface outline-none"
              />
            </div>
            <div>
              <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Age</label>
              <input
                type="number"
                value={formData.age}
                onChange={e => setFormData({ ...formData, age: +e.target.value })}
                className="w-full rounded-xl bg-surface-container-low border border-transparent focus:border-primary p-3 font-body-md text-body-md text-on-surface outline-none font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Primary Physician Name</label>
            <input
              type="text"
              value={formData.doctorName}
              onChange={e => setFormData({ ...formData, doctorName: e.target.value })}
              className="w-full rounded-xl bg-surface-container-low border border-transparent focus:border-primary p-3 font-body-md text-body-md text-on-surface outline-none"
            />
          </div>

          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Physician Contact Phone</label>
            <input
              type="text"
              value={formData.doctorPhone}
              onChange={e => setFormData({ ...formData, doctorPhone: e.target.value })}
              className="w-full rounded-xl bg-surface-container-low border border-transparent focus:border-primary p-3 font-body-md text-body-md text-on-surface outline-none font-mono"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Baseline Resting HR (BPM)</label>
              <input
                type="number"
                value={formData.restingHr}
                onChange={e => setFormData({ ...formData, restingHr: +e.target.value })}
                className="w-full rounded-xl bg-surface-container-low border border-transparent focus:border-primary p-3 font-body-md text-body-md text-on-surface outline-none font-mono"
              />
            </div>
            <div>
              <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Condition Status</label>
              <input
                type="text"
                value={formData.conditionsStatus}
                onChange={e => setFormData({ ...formData, conditionsStatus: e.target.value })}
                className="w-full rounded-xl bg-surface-container-low border border-transparent focus:border-primary p-3 font-body-md text-body-md text-on-surface outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Fitness Level (Target Heart Rate Zones)</label>
            <select
              value={formData.fitnessLevel}
              onChange={e => setFormData({ ...formData, fitnessLevel: e.target.value as any })}
              className="w-full rounded-xl bg-surface-container-low border border-transparent focus:border-primary p-3 font-body-md text-body-md text-on-surface outline-none"
            >
              <option value="beginner">Beginner / Sedentary (Standard 220 - Age HRmax)</option>
              <option value="intermediate">Intermediate / Active (Tanaka formula + Karvonen reserve)</option>
              <option value="athlete">Trained Athlete / Endurance (High aerobic capacity)</option>
            </select>
          </div>

          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Known Allergies</label>
            <input
              type="text"
              value={formData.allergies}
              onChange={e => setFormData({ ...formData, allergies: e.target.value })}
              className="w-full rounded-xl bg-surface-container-low border border-transparent focus:border-primary p-3 font-body-md text-body-md text-on-surface outline-none"
            />
          </div>

          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Documented Conditions</label>
            <input
              type="text"
              value={formData.conditions}
              onChange={e => setFormData({ ...formData, conditions: e.target.value })}
              className="w-full rounded-xl bg-surface-container-low border border-transparent focus:border-primary p-3 font-body-md text-body-md text-on-surface outline-none"
            />
          </div>
        </div>

        <div className="pt-2 flex gap-3">
          <button
            type="button"
            onClick={() => setShowEditProfileModal(false)}
            className="flex-1 py-3 rounded-xl bg-surface-container text-on-surface-variant font-label-md text-label-md active:scale-95 transition-transform"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 py-3 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg font-bold shadow-md active:scale-95 transition-transform flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[18px]">check</span>
            <span>Update Chart</span>
          </button>
        </div>
      </div>
    </div>
  );
};
