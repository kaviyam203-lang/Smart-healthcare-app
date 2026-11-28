import React from 'react';
import { useApp } from '../../context/AppContext';
import { triggerHaptic } from '../../utils/audio';

export const IntegrationDisclosureModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
  isOpen,
  onClose,
}) => {
  const { bleSensor } = useApp();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm transition-all duration-200">
      <div 
        className="w-full max-w-lg bg-surface-container-lowest text-on-surface rounded-2xl p-6 shadow-2xl flex flex-col max-h-[90vh] overflow-y-auto no-scrollbar border border-surface-container"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-surface-container">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-secondary-fixed text-secondary flex items-center justify-center">
              <span className="material-symbols-outlined text-[22px] filled">science</span>
            </div>
            <div>
              <h3 className="font-headline text-base font-bold text-on-surface">System Architecture &amp; Disclosures</h3>
              <p className="font-body text-xs text-on-surface-variant">Real capabilities vs. Simulation boundaries</p>
            </div>
          </div>
          <button 
            onClick={() => {
              triggerHaptic(15);
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="py-4 space-y-3.5 text-xs text-on-surface-variant leading-relaxed">
          {/* Item 1: Real BLE Sensor */}
          <div className="p-3.5 rounded-xl bg-surface-container-low border border-surface-container">
            <div className="flex items-center justify-between mb-1">
              <span className="font-headline text-xs font-bold text-on-surface flex items-center gap-1.5">
                <span className="material-symbols-outlined text-primary text-[16px]">bluetooth</span>
                1. Web Bluetooth BLE Sensor Integration
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                bleSensor.isSupported ? 'bg-primary-fixed text-primary' : 'bg-surface-container text-outline'
              }`}>
                {bleSensor.isSupported ? 'READY FOR HARDWARE' : 'BROWSER UNSUPPORTED'}
              </span>
            </div>
            <p>
              <strong>Status:</strong> Genuine Web Bluetooth API (`navigator.bluetooth`) is implemented for Bluetooth SIG standard <strong>Heart Rate (0x180D)</strong> and <strong>Pulse Oximeter (0x1822)</strong> services.
            </p>
            <p className="mt-1 text-outline">
              <strong>Requirement:</strong> Requires a physical Bluetooth 4.0+ BLE pulse oximeter or heart rate monitor (e.g. Polar H10, Garmin, ESP32) paired via Google Chrome, Microsoft Edge, or Android Chrome on HTTPS. When unbonded, the app displays &quot;Sensor Not Connected&quot; and shows &quot;--&quot; for unavailable metrics without inventing fake numbers.
            </p>
          </div>

          {/* Item 2: ECG Waveform */}
          <div className="p-3.5 rounded-xl bg-surface-container-low border border-surface-container">
            <div className="flex items-center justify-between mb-1">
              <span className="font-headline text-xs font-bold text-on-surface flex items-center gap-1.5">
                <span className="material-symbols-outlined text-secondary text-[16px]">cardiology</span>
                2. Continuous Lead II ECG Visualizer
              </span>
              <span className="px-2 py-0.5 rounded-full bg-secondary-fixed text-secondary text-[10px] font-bold">
                SYNTHETIC WAVEFORM
              </span>
            </div>
            <p>
              <strong>Status:</strong> Mathematically rendered vector trace calibrated against IEC 60601-2-27 ambulatory rhythm baselines.
            </p>
            <p className="mt-1 text-outline">
              <strong>Requirement:</strong> Real 12-lead or single-lead ambulatory diagnostic ECG requires an FDA Class II clinical hardware patch with proprietary encrypted BLE/NFC software development kits (SDKs).
            </p>
          </div>

          {/* Item 3: 911 Dispatch */}
          <div className="p-3.5 rounded-xl bg-surface-container-low border border-surface-container">
            <div className="flex items-center justify-between mb-1">
              <span className="font-headline text-xs font-bold text-on-surface flex items-center gap-1.5">
                <span className="material-symbols-outlined text-error text-[16px]">e911_emergency</span>
                3. One-Tap Emergency SOS &amp; 911 Dispatch
              </span>
              <span className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container text-[10px] font-bold">
                SANDBOX SIMULATION
              </span>
            </div>
            <p>
              <strong>Status:</strong> Interactive demonstration workflow with 3-second hold safeguard and synthetic audit logging.
            </p>
            <p className="mt-1 text-outline">
              <strong>Requirement:</strong> Browser web applications cannot directly broadcast packet telemetry to 911 Public Safety Answering Points (PSAP) without an integrated cellular trunk (e.g. RapidSOS Clearinghouse or native emergency tel-handler). In a real emergency, always dial 911 on your phone.
            </p>
          </div>

          {/* Item 4: Hospital EHR & FHIR */}
          <div className="p-3.5 rounded-xl bg-surface-container-low border border-surface-container">
            <div className="flex items-center justify-between mb-1">
              <span className="font-headline text-xs font-bold text-on-surface flex items-center gap-1.5">
                <span className="material-symbols-outlined text-primary text-[16px]">local_hospital</span>
                4. FHIR / HL7 Telehealth Interoperability
              </span>
              <span className="px-2 py-0.5 rounded-full bg-primary-fixed text-primary text-[10px] font-bold">
                CLIENT-SIDE EXPORT
              </span>
            </div>
            <p>
              <strong>Status:</strong> Exports real, schema-compliant HL7 FHIR v4.0.1 Observation and Patient JSON bundles saved directly to your local device.
            </p>
            <p className="mt-1 text-outline">
              <strong>Requirement:</strong> Live continuous bi-directional synchronization with hospital electronic health record systems (Epic, Cerner) requires an authenticated SMART on FHIR OAuth backend gateway.
            </p>
          </div>

          {/* Item 5: Firebase Cloud Storage & Auth */}
          <div className="p-3.5 rounded-xl bg-surface-container-low border border-surface-container">
            <div className="flex items-center justify-between mb-1">
              <span className="font-headline text-xs font-bold text-on-surface flex items-center gap-1.5">
                <span className="material-symbols-outlined text-emerald-600 text-[16px]">database</span>
                5. Cloud Backend &amp; Firebase Authentication
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-bold">
                PROVISIONED &amp; ACTIVE
              </span>
            </div>
            <p>
              <strong>Status:</strong> Connected to Cloud Firestore database (Project: <code>iconic-column-p2w8r</code>). User accounts, patient baseline profiles, and historical telemetry sync securely with ABAC security rules.
            </p>
            <p className="mt-1 text-outline">
              <strong>Security Model:</strong> Each user can only read and write their own records via <code>request.auth.uid == userId</code> zero-trust enforcement in <code>firestore.rules</code>.
            </p>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(15);
              onClose();
            }}
            className="w-full py-3 rounded-xl bg-primary text-on-primary font-headline text-xs font-bold shadow-md cursor-pointer hover:bg-primary/90 transition-all"
          >
            Acknowledge Technical Disclosures
          </button>
        </div>
      </div>
    </div>
  );
};
