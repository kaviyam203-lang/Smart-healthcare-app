import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { triggerHaptic } from '../utils/audio';
import { auth } from '../services/firebase';

export const ProfileScreen: React.FC = () => {
  const {
    profile,
    currentUser,
    emergencyContacts,
    setShowEmergencyContactsModal,
    logout,
    isFirebaseConnected,
    setShowDisclosureModal,
    setShowDiagnosticModal,
    setShowEditProfileModal,
    streamSpeed,
    setStreamSpeed,
    sensorDisconnected,
    setSensorDisconnected,
    pushAlertsEnabled,
    setPushAlertsEnabled,
    biometricLockEnabled,
    setBiometricLockEnabled,
    setCallingContact,
    resetToDefault,
    darkMode,
    toggleDarkMode,
    showToast,
  } = useApp();

  const [customSpeedValue, setCustomSpeedValue] = useState('1.0');
  const [showCustomSlider, setShowCustomSlider] = useState(false);
  const [showHipaaModal, setShowHipaaModal] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);

  const activeUser = currentUser || (auth.currentUser ? {
    id: auth.currentUser.uid,
    name: auth.currentUser.displayName || (auth.currentUser.email ? auth.currentUser.email.split('@')[0] : 'Clinical User'),
    photoUrl: auth.currentUser.photoURL || undefined,
  } : null);

  const isDemo = !activeUser || activeUser.id === 'usr-demo-sarah-jenkins';
  const profileDisplayName = isDemo ? profile.name : (activeUser.name || profile.name);
  const userPhoto = isDemo
    ? (profile.photoUrl || 'https://lh3.googleusercontent.com/aida-public/AB6AXuAsM-1kuXU_kb0r7bNTFRkcnctJM1ZdidERos_-OSwtgoCU_ZgGo5mow-3K4uTxxGzgUK2djseQVOrBFpCE3pJcz1xwlx-JDLrgqi-agdiM_ZoVpNj_WHBEEbQZG_ojOX4jWc40N8Fg8_OSBElglxsrFuhOT1Ncthd0ow5s2Ro1RlXKDBPbguNqA5akxXxGQ6Tomp4RhDaztHwwCe8Hip-E6l1b0acqAPZGTDVVIj20xoW_IMU6hOUF')
    : (activeUser.photoUrl || profile.photoUrl || auth.currentUser?.photoURL || null);

  const profileUserInitials = (profileDisplayName || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0].toUpperCase())
    .join('') || 'U';

  const handleSpeedMode = (mode: 'normal' | 'fast' | 'custom') => {
    triggerHaptic(15);
    if (mode === 'normal') {
      setShowCustomSlider(false);
      setStreamSpeed('Normal (1.0x)');
      showToast('Stream speed set to Normal (1.0x)');
    } else if (mode === 'fast') {
      setShowCustomSlider(false);
      setStreamSpeed('Fast (2.0x)');
      showToast('Stream speed set to Fast (2.0x)');
    } else {
      setShowCustomSlider(true);
      setStreamSpeed(`Custom (${customSpeedValue}x)`);
    }
  };

  const handleSliderChange = (val: string) => {
    setCustomSpeedValue(val);
    setStreamSpeed(`Custom (${val}x)`);
  };

  const handleDownloadRecord = () => {
    triggerHaptic(30);
    // Generate synthetic JSON data and download blob
    const exportData = {
      resourceType: 'Bundle',
      type: 'collection',
      id: 'sh-patient-export-sandbox-89420',
      timestamp: new Date().toISOString(),
      patient: {
        id: profile.id,
        name: profile.name,
        age: profile.age,
        bloodType: profile.bloodType,
        physician: profile.primaryPhysician,
        allergies: profile.allergies,
        conditions: profile.documentedConditions,
      },
      telemetryBaselines: {
        restingPulse: profile.restingHrBaseline,
        patchModel: profile.patchModel,
        batteryState: `${profile.batteryPercent}%`,
      },
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FHIR_Health_Record_${profile.name.replace(/\s+/g, '_')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast('FHIR JSON & clinical telemetry log exported to downloads', 'download_for_offline', 'success');
  };

  const handleCallDoctor = () => {
    triggerHaptic(20);
    setCallingContact({
      id: 'doctor-vance',
      name: profile.primaryPhysician.name,
      role: 'Attending Primary Physician',
      phone: profile.primaryPhysician.phone,
      type: 'primary',
      avatarUrl: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCtigfGSyyypBh5rMyESzWOrWit87hUYEoW_Mxsn2ffCvfoMp28_8pTuMPc2thpMqVgyAlDDJ6yvU7FwGwPvGCBNruspjRnneuxGSodfHSPVdvAYxUnCVvR2nmlB4nspgDfs_4GTh6YA8CzLkwRg4DmKPtA49mfiIC8hQNfeZMY_Vsyk3GHHoAnUhr5EeQLxOLl1baDE8qLVliMUMzRAuZFJjtD2BnDXlKE0I8ebBvDxPR_ofn8Pjrx',
    });
  };

  return (
    <div className="flex flex-col w-full pb-8 space-y-4">
      {/* Required Regulatory & Safety Disclaimer Banner */}
      <div className="w-full bg-surface-container-low border border-surface-container rounded-2xl p-3.5 flex items-center gap-3 text-on-surface-variant shadow-xs">
        <div className="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center text-primary shrink-0">
          <span className="material-symbols-outlined text-[18px]">info</span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-label-md text-xs font-bold text-on-surface">
            Not a medical device, for informational use only.
          </p>
          <p className="font-body text-[11px] text-on-surface-variant mt-0.5 leading-tight">
            This health application and profile records are for wellness tracking and informational use only, not for medical diagnosis, clinical decisions, or life support.
          </p>
        </div>
      </div>

      {/* Profile Header Card */}
      <div className="w-full bg-surface-container-lowest rounded-2xl p-5 shadow-sm flex flex-col gap-4 relative overflow-hidden border border-surface-container">
        <div className="absolute -top-12 -right-12 w-36 h-36 bg-secondary-fixed/30 dark:bg-primary/20 rounded-full blur-2xl pointer-events-none" />
        <div className="flex items-center gap-4 relative">
          <div className="relative shrink-0">
            <div className="w-20 h-20 rounded-full overflow-hidden shadow-md bg-surface-container border-2 border-surface-container-high flex items-center justify-center">
              {userPhoto ? (
                <img
                  alt={profileDisplayName}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                  src={userPhoto}
                />
              ) : (
                <div className="w-full h-full bg-primary/10 text-primary flex items-center justify-center font-headline font-bold text-2xl">
                  {profileUserInitials}
                </div>
              )}
            </div>
            <div
              className="absolute -bottom-1 -right-1 bg-surface-container-lowest p-1 rounded-full shadow-sm flex items-center justify-center border border-surface-container"
              title="Telemetry Active"
            >
              <span className="material-symbols-outlined text-secondary text-[18px] filled">verified</span>
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="font-headline text-lg sm:text-xl font-bold text-on-surface truncate">{profileDisplayName}</h2>
              <span className="font-label-sm text-[10px] px-2 py-0.5 rounded-full bg-surface-container-high text-primary font-bold">
                ACTIVE
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap mt-0.5">
              <p className="font-label-md text-xs text-on-surface-variant font-mono tracking-tight">
                {profile.id}
              </p>
              {(currentUser?.email || auth.currentUser?.email) && (
                <span className="text-xs text-on-surface-variant font-body truncate flex items-center gap-1 bg-surface-container-low px-2 py-0.5 rounded-md border border-surface-container">
                  <span className="material-symbols-outlined text-[13px] text-outline">mail</span>
                  {currentUser?.email || auth.currentUser?.email}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 mt-2">
              <span className="inline-flex items-center gap-1 font-body text-xs text-on-surface-variant bg-surface-container-low px-2 py-0.5 rounded-md border border-surface-container">
                <span className="material-symbols-outlined text-[14px] text-outline">cake</span>
                {profile.age} yrs
              </span>
              <span className="inline-flex items-center gap-1 font-body text-xs text-secondary bg-secondary-fixed/50 px-2 py-0.5 rounded-md font-semibold">
                <span className="material-symbols-outlined text-[14px] filled">bloodtype</span>
                {profile.bloodType}
              </span>
            </div>
          </div>
        </div>

        {/* Quick Device State Capsule */}
        <div className="bg-surface-container-low rounded-xl p-3 flex items-center justify-between text-on-surface-variant border border-surface-container">
          <div className="flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-full ${sensorDisconnected ? 'bg-error' : 'bg-secondary animate-pulse'}`} />
            <span className="font-label-md text-xs text-on-surface font-semibold">
              {sensorDisconnected ? 'Shield Patch: DISCONNECTED' : profile.patchModel}
            </span>
          </div>
          <span className="font-label-sm text-xs text-outline font-mono">BATTERY {profile.batteryPercent}%</span>
        </div>
      </div>

      {/* Medical Summary Card (Clinical Blueprint) */}
      <div className="w-full bg-surface-container-lowest rounded-2xl p-5 shadow-sm flex flex-col gap-4 border border-surface-container">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-primary">
              <span className="material-symbols-outlined text-[20px]">clinical_notes</span>
            </div>
            <h3 className="font-headline text-base font-bold text-on-surface">Clinical Baseline Profile</h3>
          </div>
          <button
            onClick={() => {
              triggerHaptic(20);
              setShowEditProfileModal(true);
            }}
            className="font-label-md text-xs text-primary font-bold hover:underline cursor-pointer"
            type="button"
          >
            Edit
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {/* Physician */}
          <div className="col-span-2 bg-surface-container-low rounded-xl p-3.5 flex items-center justify-between border border-surface-container">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-surface-container-highest flex items-center justify-center text-primary shrink-0">
                <span className="material-symbols-outlined text-[20px]">medical_services</span>
              </div>
              <div className="min-w-0">
                <p className="font-label-sm text-[10px] text-on-surface-variant font-medium">Primary Physician</p>
                <p className="font-headline text-sm font-bold text-on-surface truncate">
                  {profile.primaryPhysician.name}
                </p>
              </div>
            </div>
            <button
              aria-label="Contact Physician"
              onClick={handleCallDoctor}
              className="p-2.5 rounded-full bg-surface-container text-primary active:scale-95 transition-transform hover:bg-surface-container-high cursor-pointer shadow-sm"
              type="button"
            >
              <span className="material-symbols-outlined text-[18px] filled">phone</span>
            </button>
          </div>

          {/* Baseline Resting HR */}
          <div className="bg-surface-container-low rounded-xl p-3.5 flex flex-col justify-between border border-surface-container">
            <div className="flex items-center justify-between text-on-surface-variant mb-1">
              <span className="font-label-sm text-[10px] font-medium">Resting HR</span>
              <span className="material-symbols-outlined text-[16px] text-secondary filled">favorite</span>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="font-metric text-2xl font-bold text-on-surface">{profile.restingHrBaseline}</span>
              <span className="font-label-md text-xs text-on-surface-variant font-bold">BPM</span>
            </div>
            <span className="font-label-sm text-[11px] text-secondary font-semibold mt-1 flex items-center gap-0.5">
              <span className="material-symbols-outlined text-[12px] filled">check_circle</span> In Range
            </span>
          </div>

          {/* Allergies */}
          <div className="bg-surface-container-low rounded-xl p-3.5 flex flex-col justify-between border border-surface-container">
            <div className="flex items-center justify-between text-on-surface-variant mb-1">
              <span className="font-label-sm text-[10px] font-medium">Known Allergies</span>
              <span className="material-symbols-outlined text-[16px] text-error filled">warning</span>
            </div>
            <div>
              <span className="font-headline text-sm font-bold text-error block truncate">{profile.allergies}</span>
              <span className="font-body text-[11px] text-on-surface-variant block mt-0.5">{profile.allergiesSeverity}</span>
            </div>
            <span className="font-label-sm text-[10px] text-error/90 font-bold mt-1">Flagged in Chart</span>
          </div>

          {/* Medical Conditions */}
          <div className="col-span-2 bg-surface-container-low rounded-xl p-3.5 flex items-center justify-between border border-surface-container">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-surface-container-highest flex items-center justify-center text-primary shrink-0">
                <span className="material-symbols-outlined text-[20px]">vital_signs</span>
              </div>
              <div>
                <p className="font-label-sm text-[10px] text-on-surface-variant font-medium">Documented Conditions</p>
                <p className="font-headline text-sm font-bold text-on-surface">{profile.documentedConditions}</p>
              </div>
            </div>
            <span className="font-label-sm text-xs px-2.5 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed font-bold">
              {profile.conditionsStatus}
            </span>
          </div>
        </div>
      </div>

      {/* Emergency Contacts Card */}
      <div className="w-full bg-surface-container-lowest rounded-2xl p-5 shadow-sm flex flex-col gap-3.5 border border-surface-container">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-error-container text-on-error-container flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">emergency</span>
            </div>
            <div>
              <h3 className="font-headline text-base font-bold text-on-surface">Emergency Contacts</h3>
              <p className="font-body text-xs text-on-surface-variant">Cloud Firestore synced proxy network</p>
            </div>
          </div>
          <button
            onClick={() => {
              triggerHaptic(20);
              setShowEmergencyContactsModal(true);
            }}
            className="font-label-md text-xs text-primary font-bold hover:underline cursor-pointer flex items-center gap-0.5"
            type="button"
          >
            <span>Manage</span>
            <span className="material-symbols-outlined text-[16px]">edit</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {emergencyContacts.slice(0, 2).map((contact) => (
            <div
              key={contact.id}
              className="p-3 rounded-xl bg-surface-container-low border border-surface-container flex items-center justify-between gap-2.5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full overflow-hidden bg-surface-container-highest shrink-0 border border-surface-container">
                  <img src={contact.avatarUrl} alt={contact.name} className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0">
                  <p className="font-headline text-xs font-bold text-on-surface truncate">{contact.name}</p>
                  <p className="font-mono text-[11px] text-secondary font-medium">{contact.phone}</p>
                </div>
              </div>
              <span className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase shrink-0 bg-surface-container-high text-on-surface-variant">
                {contact.type}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* App & Sensor Simulation Settings */}
      <div className="w-full bg-surface-container-lowest rounded-2xl p-5 shadow-sm flex flex-col gap-4 border border-surface-container">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-secondary">
              <span className="material-symbols-outlined text-[20px]">tune</span>
            </div>
            <div>
              <h3 className="font-headline text-base font-bold text-on-surface">Telemetry Controls</h3>
              <p className="font-body text-xs text-on-surface-variant">Manage diagnostic simulator variables</p>
            </div>
          </div>
          <span className="font-label-sm text-[10px] px-2 py-0.5 rounded bg-surface-container text-on-surface-variant uppercase font-mono font-bold">
            v2.4
          </span>
        </div>

        {/* Data Stream Speed Segmented Control */}
        <div className="flex flex-col gap-2 pt-1">
          <div className="flex items-center justify-between">
            <label className="font-label-lg text-xs font-semibold text-on-surface" htmlFor="speed-range">
              Demo Data Stream Speed
            </label>
            <span className="font-label-md text-xs font-bold text-secondary font-mono">{streamSpeed}</span>
          </div>
          <div className="grid grid-cols-3 gap-2 bg-surface-container-low p-1 rounded-xl">
            <button
              className={`py-2 rounded-lg font-label-md text-xs transition-all cursor-pointer ${
                streamSpeed.includes('Normal')
                  ? 'bg-surface-container-lowest text-primary shadow-sm font-bold'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
              onClick={() => handleSpeedMode('normal')}
              type="button"
            >
              Normal
            </button>
            <button
              className={`py-2 rounded-lg font-label-md text-xs transition-all cursor-pointer ${
                streamSpeed.includes('Fast')
                  ? 'bg-surface-container-lowest text-primary shadow-sm font-bold'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
              onClick={() => handleSpeedMode('fast')}
              type="button"
            >
              Fast (2x)
            </button>
            <button
              className={`py-2 rounded-lg font-label-md text-xs transition-all cursor-pointer ${
                showCustomSlider
                  ? 'bg-surface-container-lowest text-primary shadow-sm font-bold'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
              onClick={() => handleSpeedMode('custom')}
              type="button"
            >
              Custom
            </button>
          </div>

          {showCustomSlider && (
            <div className="pt-2 px-1">
              <input
                id="speed-range"
                className="w-full accent-primary cursor-pointer"
                max="5.0"
                min="0.5"
                step="0.5"
                type="range"
                value={customSpeedValue}
                onChange={e => handleSliderChange(e.target.value)}
              />
              <div className="flex justify-between font-label-sm text-[10px] text-outline mt-1 font-mono">
                <span>0.5x Slow</span>
                <span>5.0x Stress</span>
              </div>
            </div>
          )}
        </div>

        {/* Toggles List */}
        <div className="flex flex-col space-y-3 pt-2">
          {/* Simulate Sensor Disconnect */}
          <div className="flex items-center justify-between py-1">
            <div className="flex items-start gap-3 max-w-[78%]">
              <span className="material-symbols-outlined text-[20px] text-on-surface-variant mt-0.5">sensors_off</span>
              <div>
                <p className="font-headline text-xs sm:text-sm font-semibold text-on-surface">Simulate Sensor Disconnect</p>
                <p className="font-body text-xs text-on-surface-variant">Force ambulatory connection dropout alert</p>
              </div>
            </div>
            <button
              aria-checked={sensorDisconnected}
              onClick={() => {
                triggerHaptic(20);
                const next = !sensorDisconnected;
                setSensorDisconnected(next);
                showToast(
                  next ? 'WARNING: Patch sensor disconnected! Telemetry flatlined.' : 'Patch sensor reconnected. Telemetry restored.',
                  next ? 'warning' : 'check_circle',
                  next ? 'warning' : 'success'
                );
              }}
              className={`w-12 h-7 rounded-full transition-colors relative p-0.5 focus:outline-none cursor-pointer ${
                sensorDisconnected ? 'bg-error' : 'bg-surface-container-highest'
              }`}
              role="switch"
              type="button"
            >
              <span
                className={`block w-6 h-6 rounded-full bg-surface-container-lowest shadow-sm transform transition-transform ${
                  sensorDisconnected ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Dark Mode Theme Toggle */}
          <div className="flex items-center justify-between py-1">
            <div className="flex items-start gap-3 max-w-[78%]">
              <span className="material-symbols-outlined text-[20px] text-primary mt-0.5">
                {darkMode ? 'dark_mode' : 'light_mode'}
              </span>
              <div>
                <p className="font-headline text-xs sm:text-sm font-semibold text-on-surface">Dark Mode Theme</p>
                <p className="font-body text-xs text-on-surface-variant">Switch high-contrast clinical dark / light palette</p>
              </div>
            </div>
            <button
              aria-checked={darkMode}
              onClick={toggleDarkMode}
              className={`w-12 h-7 rounded-full transition-colors relative p-0.5 focus:outline-none cursor-pointer ${
                darkMode ? 'bg-primary' : 'bg-surface-container-highest'
              }`}
              role="switch"
              type="button"
            >
              <span
                className={`block w-6 h-6 rounded-full bg-surface-container-lowest shadow-sm transform transition-transform ${
                  darkMode ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Push Alert Notifications */}
          <div className="flex items-center justify-between py-1">
            <div className="flex items-start gap-3 max-w-[78%]">
              <span className="material-symbols-outlined text-[20px] text-secondary mt-0.5">notifications_active</span>
              <div>
                <p className="font-headline text-xs sm:text-sm font-semibold text-on-surface">Push Alert Notifications</p>
                <p className="font-body text-xs text-on-surface-variant">Critical arrhythmia &amp; triage audible warnings</p>
              </div>
            </div>
            <button
              aria-checked={pushAlertsEnabled}
              onClick={() => {
                triggerHaptic(15);
                setPushAlertsEnabled(!pushAlertsEnabled);
                showToast(!pushAlertsEnabled ? 'Push notifications enabled' : 'Push notifications muted');
              }}
              className={`w-12 h-7 rounded-full transition-colors relative p-0.5 focus:outline-none cursor-pointer ${
                pushAlertsEnabled ? 'bg-primary' : 'bg-surface-container-highest'
              }`}
              role="switch"
              type="button"
            >
              <span
                className={`block w-6 h-6 rounded-full bg-surface-container-lowest shadow-sm transform transition-transform ${
                  pushAlertsEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Biometric App Lock */}
          <div className="flex items-center justify-between py-1">
            <div className="flex items-start gap-3 max-w-[78%]">
              <span className="material-symbols-outlined text-[20px] text-secondary mt-0.5 filled">fingerprint</span>
              <div>
                <p className="font-headline text-xs sm:text-sm font-semibold text-on-surface">Biometric App Lock</p>
                <p className="font-body text-xs text-on-surface-variant">Require Android Biometric Unlock to access chart</p>
              </div>
            </div>
            <button
              aria-checked={biometricLockEnabled}
              onClick={() => {
                triggerHaptic(15);
                setBiometricLockEnabled(!biometricLockEnabled);
                showToast(!biometricLockEnabled ? 'Biometric screen lock enabled' : 'Biometric screen lock disabled');
              }}
              className={`w-12 h-7 rounded-full transition-colors relative p-0.5 focus:outline-none cursor-pointer ${
                biometricLockEnabled ? 'bg-primary' : 'bg-surface-container-highest'
              }`}
              role="switch"
              type="button"
            >
              <span
                className={`block w-6 h-6 rounded-full bg-surface-container-lowest shadow-sm transform transition-transform ${
                  biometricLockEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Data Management & Compliance Actions */}
      <div className="w-full bg-surface-container-lowest rounded-2xl p-5 shadow-sm flex flex-col gap-2.5 border border-surface-container">
        <div className="flex items-center gap-2 mb-1">
          <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-primary">
            <span className="material-symbols-outlined text-[20px]">cloud_sync</span>
          </div>
          <h3 className="font-headline text-base font-bold text-on-surface">Data Governance &amp; Cloud Backend</h3>
        </div>

        {/* Cloud Backend Storage Card */}
        <div className="w-full p-3.5 rounded-xl bg-surface-container-low border border-surface-container flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${isFirebaseConnected ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-surface-container text-outline'}`}>
              <span className="material-symbols-outlined text-[20px]">database</span>
            </div>
            <div>
              <p className="font-label-lg text-xs sm:text-sm text-on-surface font-semibold">Firebase Cloud Firestore</p>
              <p className="font-body text-xs text-on-surface-variant font-mono">Database: iconic-column-p2w8r</p>
            </div>
          </div>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isFirebaseConnected ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-surface-container text-outline'}`}>
            {isFirebaseConnected ? 'CONNECTED' : 'STANDBY'}
          </span>
        </div>

        {/* Live Firestore Diagnostics Tool */}
        <button
          className="w-full text-left p-3.5 rounded-xl bg-primary-fixed/30 hover:bg-primary-fixed/50 border border-primary/20 transition-all flex items-center justify-between group active:scale-[0.99] cursor-pointer"
          onClick={() => {
            triggerHaptic(15);
            setShowDiagnosticModal(true);
          }}
          type="button"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary text-on-primary flex items-center justify-center shadow-xs">
              <span className="material-symbols-outlined text-[20px]">network_check</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="font-label-lg text-xs sm:text-sm text-on-surface font-bold">Firestore Latency &amp; Diagnostic Tool</p>
                <span className="px-1.5 py-0.2 rounded bg-primary text-on-primary text-[9px] font-mono font-bold">PROBE</span>
              </div>
              <p className="font-body text-xs text-on-surface-variant">Write &amp; read test doc to 'diagnostics' with latency benchmark</p>
            </div>
          </div>
          <span className="material-symbols-outlined text-primary group-hover:translate-x-0.5 transition-transform">
            chevron_right
          </span>
        </button>

        {/* Download Health Record */}
        <button
          className="w-full text-left p-3.5 rounded-xl bg-surface-container-low hover:bg-surface-container transition-colors flex items-center justify-between group active:scale-[0.99] border border-surface-container cursor-pointer"
          onClick={handleDownloadRecord}
          type="button"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-secondary-fixed flex items-center justify-center text-on-secondary-fixed">
              <span className="material-symbols-outlined text-[20px]">download_for_offline</span>
            </div>
            <div>
              <p className="font-label-lg text-xs sm:text-sm text-on-surface font-semibold">Download My Health Record</p>
              <p className="font-body text-xs text-on-surface-variant">Export portable FHIR JSON or clinical CSV logs</p>
            </div>
          </div>
          <span className="material-symbols-outlined text-outline group-hover:text-primary transition-colors">
            chevron_right
          </span>
        </button>

        {/* Privacy & HIPAA Statement */}
        <button
          className="w-full text-left p-3.5 rounded-xl bg-surface-container-low hover:bg-surface-container transition-colors flex items-center justify-between group active:scale-[0.99] border border-surface-container cursor-pointer"
          onClick={() => {
            triggerHaptic(15);
            setShowHipaaModal(true);
          }}
          type="button"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-surface-container-highest flex items-center justify-center text-primary">
              <span className="material-symbols-outlined text-[20px] filled">verified_user</span>
            </div>
            <div>
              <p className="font-label-lg text-xs sm:text-sm text-on-surface font-semibold">Privacy &amp; HIPAA Compliance Statement</p>
              <p className="font-body text-xs text-on-surface-variant">Audited encryption, zero cloud tracking protocols</p>
            </div>
          </div>
          <span className="material-symbols-outlined text-outline group-hover:text-primary transition-colors">
            chevron_right
          </span>
        </button>

        {/* System Integration Disclosures */}
        <button
          className="w-full text-left p-3.5 rounded-xl bg-surface-container-low hover:bg-surface-container transition-colors flex items-center justify-between group active:scale-[0.99] border border-surface-container cursor-pointer"
          onClick={() => {
            triggerHaptic(15);
            setShowDisclosureModal(true);
          }}
          type="button"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-secondary-fixed flex items-center justify-center text-on-secondary-fixed">
              <span className="material-symbols-outlined text-[20px] filled">science</span>
            </div>
            <div>
              <p className="font-label-lg text-xs sm:text-sm text-on-surface font-semibold">Hardware &amp; System Disclosures</p>
              <p className="font-body text-xs text-on-surface-variant">Review live sensor limits vs demo simulation</p>
            </div>
          </div>
          <span className="material-symbols-outlined text-outline group-hover:text-primary transition-colors">
            chevron_right
          </span>
        </button>

        {/* About System */}
        <button
          className="w-full text-left p-3.5 rounded-xl bg-surface-container-low hover:bg-surface-container transition-colors flex items-center justify-between group active:scale-[0.99] border border-surface-container cursor-pointer"
          onClick={() => {
            triggerHaptic(15);
            setShowAboutModal(true);
          }}
          type="button"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-surface-container-highest flex items-center justify-center text-primary">
              <span className="material-symbols-outlined text-[20px]">info</span>
            </div>
            <div>
              <p className="font-label-lg text-xs sm:text-sm text-on-surface font-semibold">About Smart Health Shield</p>
              <p className="font-body text-xs text-on-surface-variant">v2.4.0 (Ambulatory Demo Build 4482)</p>
            </div>
          </div>
          <span className="font-label-sm text-[10px] text-outline font-mono font-bold">LATEST</span>
        </button>
      </div>

      {/* Account Actions: Logout & Reset */}
      <div className="w-full pt-2 pb-4 flex flex-col items-center gap-2.5">
        <button
          className="w-full max-w-sm py-3 px-4 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-error font-headline text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer border border-error/20 active:scale-[0.98]"
          onClick={() => {
            if (confirm("Are you sure you want to log out of your clinical profile?")) {
              logout();
            }
          }}
          type="button"
        >
          <span className="material-symbols-outlined text-[18px]">logout</span>
          <span>Log Out of Profile</span>
        </button>

        <button
          className="font-label-md text-xs text-outline hover:text-error flex items-center gap-1.5 py-1.5 px-3 rounded-full hover:bg-error-container/20 transition-colors cursor-pointer"
          onClick={() => {
            if (confirm(`Reset synthetic telemetry logs and baselines for ${profile.name}?`)) {
              resetToDefault();
            }
          }}
          type="button"
        >
          <span className="material-symbols-outlined text-[16px]">restart_alt</span>
          <span>Reset Baseline Profile to Default</span>
        </button>
      </div>

      {/* HIPAA Compliance Info Dialog */}
      {showHipaaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-surface-container-lowest text-on-surface rounded-2xl p-6 shadow-2xl border border-surface-container">
            <div className="flex items-center justify-between pb-3 border-b border-surface-container">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[22px] filled">verified_user</span>
                <h3 className="font-headline text-base font-bold">HIPAA &amp; Privacy Statement</h3>
              </div>
              <button
                onClick={() => setShowHipaaModal(false)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="py-4 space-y-2.5 text-xs text-on-surface-variant leading-relaxed">
              <p>
                <strong>Patient Data Isolation:</strong> All health records, vital readings, and profile details are encrypted and securely stored in Google Cloud Firestore under your unique authenticated account ID.
              </p>
              <p>
                <strong>Security Architecture:</strong> Conforms with HL7 FHIR v4.0.1 privacy directives. Real medical environments require end-to-end AES-256 GCM encryption and dual-factor credential verification.
              </p>
            </div>
            <button
              onClick={() => setShowHipaaModal(false)}
              className="w-full py-2.5 rounded-xl bg-primary text-on-primary font-label-md text-xs font-bold"
            >
              Understood
            </button>
          </div>
        </div>
      )}

      {/* About App Modal */}
      {showAboutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-surface-container-lowest text-on-surface rounded-2xl p-6 shadow-2xl border border-surface-container">
            <div className="flex items-center justify-between pb-3 border-b border-surface-container">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[22px]">info</span>
                <h3 className="font-headline text-base font-bold">About Smart Health Shield</h3>
              </div>
              <button
                onClick={() => setShowAboutModal(false)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="py-4 space-y-2 text-xs text-on-surface-variant leading-relaxed">
              <p><strong>App Version:</strong> 2.4.0 (Ambulatory Demo Build 4482)</p>
              <p><strong>Standards:</strong> IEC 60601-2-27 Synthetic Biometric Emulation</p>
              <p><strong>Lead Configuration:</strong> 250 Hz Continuous Lead II ECG / PPG Simulation</p>
              <p><strong>Telemetry Channel:</strong> 120 Hz Emulation Node</p>
            </div>
            <button
              onClick={() => setShowAboutModal(false)}
              className="w-full py-2.5 rounded-xl bg-primary text-on-primary font-label-md text-xs font-bold"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
