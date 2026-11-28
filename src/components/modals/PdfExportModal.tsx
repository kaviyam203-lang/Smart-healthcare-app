import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { triggerHaptic } from '../../utils/audio';

export const PdfExportModal: React.FC = () => {
  const { showPdfModal, setShowPdfModal, profile, vitals, showToast } = useApp();
  const [downloading, setDownloading] = useState(false);

  if (!showPdfModal) return null;

  const handleDownload = () => {
    setDownloading(true);
    triggerHaptic(30);
    setTimeout(() => {
      setDownloading(false);
      setShowPdfModal(false);
      showToast(`Clinical Summary Report downloaded: ${profile.name.replace(/\s+/g, '_')}_Ambulatory_Report.pdf`, 'download_done', 'success');
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm transition-all duration-200">
      <div 
        className="w-full max-w-xl bg-surface-container-lowest text-on-surface rounded-2xl p-6 shadow-2xl flex flex-col max-h-[90vh] overflow-y-auto no-scrollbar border border-surface-container"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-surface-container">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-error-container text-error flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">picture_as_pdf</span>
            </div>
            <div>
              <h3 className="font-title-md text-title-md text-on-surface font-bold">Clinical Summary Report (FHIR/HL7)</h3>
              <p className="font-body-sm text-body-sm text-on-surface-variant">Prepared for physician teleconsultation</p>
            </div>
          </div>
          <button 
            onClick={() => setShowPdfModal(false)}
            className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Paper Document Preview Frame */}
        <div className="my-4 p-5 rounded-xl bg-white text-slate-900 border border-slate-200 shadow-inner font-sans space-y-4 text-xs">
          {/* Header */}
          <div className="flex justify-between items-start border-b border-slate-200 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm tracking-tight text-blue-900">SMART HEALTH TELEMETRY NETWORK</span>
                <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">SYNTHETIC SANDBOX</span>
              </div>
              <p className="text-slate-500 text-[11px] mt-0.5">Ambulatory Cardiovascular Biometric Monitoring Report</p>
            </div>
            <div className="text-right text-[10px] text-slate-500">
              <p>Generated: <strong>Oct 24, 2026</strong></p>
              <p>HL7 / FHIR Version 4.0.1</p>
            </div>
          </div>

          {/* Patient Info Table */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-100">
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Patient Name</span>
              <span className="font-bold text-slate-800 text-xs">{profile.name}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Chart ID</span>
              <span className="font-mono text-slate-800 text-xs">{profile.id}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Age / Blood</span>
              <span className="text-slate-800 text-xs">{profile.age} yrs · {profile.bloodType}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Attending Physician</span>
              <span className="text-slate-800 text-xs">{profile.primaryPhysician.name}</span>
            </div>
          </div>

          {/* Biometrics Summary */}
          <div>
            <h4 className="font-bold text-slate-800 mb-1 text-[11px] uppercase tracking-wider">7-Day Aggregated Physiological Baselines</h4>
            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="p-2 border rounded bg-white">
                <span className="text-slate-400 block text-[10px]">Mean Heart Rate</span>
                <span className="font-bold text-sm text-blue-700">72 BPM</span>
              </div>
              <div className="p-2 border rounded bg-white">
                <span className="text-slate-400 block text-[10px]">Resting Pulse</span>
                <span className="font-bold text-sm text-slate-800">61 BPM</span>
              </div>
              <div className="p-2 border rounded bg-white">
                <span className="text-slate-400 block text-[10px]">Mean SpO2</span>
                <span className="font-bold text-sm text-emerald-700">98.4%</span>
              </div>
              <div className="p-2 border rounded bg-white">
                <span className="text-slate-400 block text-[10px]">HRV (RMSSD)</span>
                <span className="font-bold text-sm text-blue-900">65 ms</span>
              </div>
            </div>
          </div>

          {/* Diagnostic Note */}
          <div className="border-t border-slate-200 pt-2 text-[10px] text-slate-500 leading-relaxed">
            <p className="font-semibold text-slate-700">Diagnostic Findings Interpretation:</p>
            <p>Rhythm remains regular sinus across 98.9% of telemetry sweep interval. Zero sustained ventricular runs detected during ambulatory phase. Blood pressure index remains within JNC-8 recommended parameters ({vitals.bloodPressureSys}/{vitals.bloodPressureDia} mmHg).</p>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setShowPdfModal(false)}
            className="flex-1 py-3 rounded-xl bg-surface-container text-on-surface-variant font-label-md text-label-md active:scale-95 transition-transform"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="flex-1 py-3 rounded-xl bg-primary text-on-primary font-label-md text-label-md font-bold shadow-md active:scale-95 transition-transform flex items-center justify-center gap-1.5"
          >
            {downloading ? (
              <>
                <span className="material-symbols-outlined text-[18px] animate-spin">sync</span>
                <span>Generating PDF...</span>
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-[18px]">download</span>
                <span>Download Report (PDF)</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
