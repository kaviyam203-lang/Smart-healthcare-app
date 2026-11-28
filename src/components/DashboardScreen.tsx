import React from 'react';
import { useApp } from '../context/AppContext';
import { triggerHaptic } from '../utils/audio';
import { auth } from '../services/firebase';
import { WeeklyVitalsTrendChart } from './WeeklyVitalsTrendChart';

export const DashboardScreen: React.FC = () => {
  const {
    vitals,
    profile,
    currentUser,
    bleSensor,
    connectBleSensor,
    disconnectBleSensor,
    setShowSymptomsModal,
    setShowManualRecordModal,
    triggerSosAlert,
    setCurrentScreen,
    setShowDisclosureModal,
  } = useApp();

  const activeUser = currentUser || (auth.currentUser ? {
    id: auth.currentUser.uid,
    name: auth.currentUser.displayName || (auth.currentUser.email ? auth.currentUser.email.split('@')[0] : 'Clinical User'),
    email: auth.currentUser.email || '',
    photoUrl: auth.currentUser.photoURL || undefined,
  } : null);

  const displayName = auth.currentUser?.displayName || activeUser?.name || profile.name || 'Clinical User';
  const userPhoto = auth.currentUser?.photoURL || activeUser?.photoUrl || profile.photoUrl || null;

  const userInitials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0].toUpperCase())
    .join('') || 'U';

  const getConditionStatus = () => {
    if (!vitals.hasData || vitals.pulseRate == null) {
      return { label: 'No Data / Disconnected', title: 'Overall Status: No Data', color: 'text-outline', badgeColor: 'bg-surface-container text-outline' };
    }
    if (vitals.clinicalStatus === 'Critical') {
      return { label: 'Critical Alert', title: 'Overall Status: Critical', color: 'text-error', badgeColor: 'bg-error-container text-error' };
    }
    if (vitals.clinicalStatus === 'Warning') {
      return { label: 'Triage Warning', title: 'Overall Status: Warning', color: 'text-amber-500', badgeColor: 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300' };
    }
    return { label: 'Normal Rhythm', title: 'Overall Status: Normal', color: 'text-secondary', badgeColor: 'bg-secondary-fixed text-on-secondary-fixed' };
  };

  const statusInfo = getConditionStatus();

  return (
    <div className="flex flex-col w-full gap-4 pb-6">
      {/* Greeting & Real User Telemetry Profile */}
      <section className="flex flex-col gap-1.5 pt-1">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {/* Signed-in User Profile Photo / Avatar */}
            <button
              onClick={() => {
                triggerHaptic(15);
                setCurrentScreen('profile');
              }}
              className="relative shrink-0 group cursor-pointer focus:outline-none"
              title="View Clinical Profile"
            >
              <div className="w-12 h-12 rounded-full overflow-hidden ring-2 ring-primary/40 shadow-sm bg-surface-container flex items-center justify-center transition-transform group-hover:scale-105 active:scale-95">
                {userPhoto ? (
                  <img
                    src={userPhoto}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-primary/10 text-primary flex items-center justify-center font-headline font-bold text-base">
                    {userInitials}
                  </div>
                )}
              </div>
              <span
                className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full ring-2 ring-surface shadow-xs ${vitals.hasData ? 'bg-secondary' : 'bg-outline'}`}
                title={vitals.hasData ? 'Active Telemetry' : 'Sensor Disconnected'}
              />
            </button>

            <div className="flex flex-col min-w-0">
              <span className="font-label-sm text-[10px] text-secondary uppercase font-bold tracking-wider">
                Clinical Telemetry
              </span>
              <h2 className="font-headline text-xl sm:text-2xl font-bold text-on-surface truncate" title={displayName}>
                Hello, {displayName}
              </h2>
            </div>
          </div>

          <button
            onClick={() => {
              if (vitals.source === 'bluetooth_ble' || bleSensor.state === 'connected') {
                setShowDisclosureModal(true);
              } else {
                connectBleSensor();
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full shadow-sm shrink-0 cursor-pointer transition-all ${
              vitals.source === 'bluetooth_ble'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : bleSensor.state === 'paired_waiting_data'
                ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border border-sky-300'
                : vitals.source === 'manual_entry'
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                : 'bg-surface-container text-outline'
            }`}
            title="Sensor connection status"
          >
            <span className={`w-2 h-2 rounded-full ${
              vitals.source === 'bluetooth_ble'
                ? 'bg-emerald-500'
                : bleSensor.state === 'paired_waiting_data'
                ? 'bg-sky-500 animate-pulse'
                : vitals.source === 'manual_entry'
                ? 'bg-amber-500'
                : 'bg-outline'
            }`} />
            <span className="font-label-sm text-[11px] font-bold tracking-wide uppercase">
              {vitals.source === 'bluetooth_ble'
                ? 'LIVE SENSOR'
                : bleSensor.state === 'paired_waiting_data'
                ? 'PAIRED · WAITING DATA'
                : vitals.source === 'manual_entry'
                ? 'MANUAL ENTRY'
                : 'SENSOR NOT CONNECTED'}
            </span>
          </button>
        </div>
        <p className="font-body text-xs text-on-surface-variant">Continuous ambulatory telemetry stream</p>
      </section>

      {/* Overall Health Clinical Status Card */}
      <section className="rounded-2xl bg-surface-container-lowest p-4 sm:p-5 shadow-sm relative overflow-hidden border border-surface-container">
        <div className="absolute -right-10 -bottom-10 w-36 h-36 bg-secondary-fixed/30 dark:bg-primary/20 rounded-full blur-2xl pointer-events-none" />
        <div className="flex items-center justify-between gap-4 relative z-10">
          <div className="flex flex-col min-w-0 flex-1">
            <div className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full w-fit mb-1.5 border border-surface-container ${statusInfo.badgeColor}`}>
              <span className="material-symbols-outlined text-[14px] filled">
                {vitals.clinicalStatus === 'Critical' ? 'emergency' : vitals.clinicalStatus === 'Warning' ? 'warning' : 'verified'}
              </span>
              <span className="font-label-sm text-[11px] font-bold">{statusInfo.label}</span>
            </div>
            <h3 className="font-headline text-lg sm:text-xl font-bold text-on-surface">{statusInfo.title}</h3>
            <p className="font-body text-xs text-on-surface-variant mt-0.5">
              {vitals.source === 'bluetooth_ble'
                ? 'Verified Physical BLE Hardware Sensor'
                : vitals.source === 'manual_entry'
                ? 'Verified Manual Clinical Record'
                : vitals.source === 'simulated'
                ? 'Simulated Demonstration Telemetry'
                : 'Sensor Not Connected · No active telemetry stream'}
            </p>
            <div className="flex items-center gap-1.5 mt-3 text-secondary">
              <span className="material-symbols-outlined text-[16px]">sync</span>
              <span className="font-label-sm text-xs text-on-surface-variant">
                Last Sync: <strong className="text-on-surface font-semibold">{vitals.timestamp || 'No data'}</strong> {vitals.hasData ? `(${vitals.source === 'bluetooth_ble' ? 'LIVE SENSOR' : vitals.source === 'manual_entry' ? 'MANUAL ENTRY' : 'DEMO'})` : '(Sensor Not Connected)'}
              </span>
            </div>
          </div>

          {/* Real Clinical Status Badge */}
          <div className="relative w-24 h-24 shrink-0 flex items-center justify-center rounded-2xl bg-surface-container-low border border-surface-container">
            <div className="flex flex-col items-center justify-center text-center p-2">
              <span className={`font-headline text-lg font-bold leading-tight ${statusInfo.color}`}>
                {vitals.clinicalStatus}
              </span>
              <span className="font-label-sm text-[10px] text-on-surface-variant leading-none mt-1 font-semibold">
                {vitals.hasData ? 'Clinical Status' : 'No Data'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Primary Key Vitals (Stacked Cards) */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between px-0.5">
          <h3 className="font-headline text-base sm:text-lg font-bold text-on-surface">Primary Telemetry</h3>
          <button
            onClick={() => setCurrentScreen('monitoring')}
            className="font-label-sm text-xs text-secondary font-semibold hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>Real-Time Waveforms</span>
            <span className="material-symbols-outlined text-sm">chevron_right</span>
          </button>
        </div>

        {/* Vital 1: Heart Rate */}
        <div className="rounded-2xl bg-surface-container-lowest p-4 sm:p-5 shadow-sm flex flex-col gap-2 relative overflow-hidden transition-all border border-surface-container">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-error-container text-error flex items-center justify-center shadow-sm">
                <span className="material-symbols-outlined text-[24px] animate-pulse filled">favorite</span>
              </div>
              <div>
                <h4 className="font-headline text-sm sm:text-base font-bold text-on-surface">Heart Rate</h4>
                <span className="font-body text-xs text-on-surface-variant">Baseline: 60–100 BPM</span>
              </div>
            </div>
            <span className={`font-label-sm text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
              vitals.source === 'bluetooth_ble'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : vitals.source === 'manual_entry'
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                : vitals.source === 'simulated'
                ? 'bg-secondary-fixed text-on-secondary-fixed'
                : 'bg-surface-container text-outline'
            }`}>
              {vitals.source === 'bluetooth_ble'
                ? 'LIVE SENSOR'
                : vitals.source === 'manual_entry'
                ? 'MANUAL ENTRY'
                : vitals.source === 'simulated'
                ? 'DEMO'
                : 'SENSOR NOT CONNECTED'}
            </span>
          </div>

          <div className="flex items-baseline justify-between pt-1">
            <div className="flex items-baseline gap-1.5">
              <span className="font-metric text-3xl sm:text-4xl text-on-surface font-bold tracking-tight">
                {vitals.hasData && vitals.pulseRate != null ? vitals.pulseRate : '--'}
              </span>
              <span className="font-label-lg text-xs sm:text-sm text-on-surface-variant font-bold">BPM</span>
            </div>
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-md text-xs font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-primary" />
              <span>{vitals.hasData ? (vitals.clinicalStatus === 'Critical' ? 'Critical' : vitals.clinicalStatus === 'Warning' ? 'Warning' : 'Normal') : 'No Data'}</span>
            </div>
          </div>

          {/* Live Heartbeat Wave Curve */}
          <div className="w-full h-10 mt-1 flex items-center overflow-hidden">
            {vitals.hasData ? (
              <svg className="w-full h-full text-primary" fill="none" preserveAspectRatio="none" viewBox="0 0 300 40">
                <path
                  d="M0 20 L40 20 L50 20 L55 8 L62 34 L68 4 L74 26 L79 20 L120 20 L130 20 L135 7 L142 35 L148 5 L154 25 L159 20 L210 20 L220 20 L225 9 L232 33 L238 6 L244 26 L249 20 L300 20"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.5"
                />
              </svg>
            ) : (
              <div className="w-full h-0.5 bg-outline/30 flex items-center justify-center">
                <span className="text-[10px] text-outline px-2 bg-surface-container-lowest font-mono">SENSOR DISCONNECTED / NO TELEMETRY DATA</span>
              </div>
            )}
          </div>
        </div>

        {/* Vital 2: Body Temperature */}
        <div className="rounded-2xl bg-surface-container-lowest p-4 sm:p-5 shadow-sm flex flex-col gap-2 relative transition-all border border-surface-container">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-secondary-fixed text-secondary flex items-center justify-center shadow-sm">
                <span className="material-symbols-outlined text-[24px]">device_thermostat</span>
              </div>
              <div>
                <h4 className="font-headline text-sm sm:text-base font-bold text-on-surface">Body Temperature</h4>
                <span className="font-body text-xs text-on-surface-variant">Core Thermometer</span>
              </div>
            </div>
            <span className={`font-label-sm text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
              vitals.source === 'bluetooth_ble'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : vitals.source === 'manual_entry'
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                : vitals.source === 'simulated'
                ? 'bg-secondary-fixed text-on-secondary-fixed'
                : 'bg-surface-container text-outline'
            }`}>
              {vitals.source === 'bluetooth_ble'
                ? 'LIVE SENSOR'
                : vitals.source === 'manual_entry'
                ? 'MANUAL ENTRY'
                : vitals.source === 'simulated'
                ? 'DEMO'
                : 'SENSOR NOT CONNECTED'}
            </span>
          </div>

          <div className="flex items-baseline justify-between pt-1">
            <div className="flex items-baseline gap-2">
              <span className="font-metric text-3xl sm:text-4xl text-on-surface font-bold tracking-tight">
                {vitals.hasData && vitals.temperatureF != null ? vitals.temperatureF : '--'}
              </span>
              <span className="font-label-lg text-xs sm:text-sm text-on-surface-variant font-bold">°F</span>
              {vitals.hasData && vitals.temperatureC != null && (
                <span className="font-body text-xs text-on-surface-variant pl-1 font-mono">({vitals.temperatureC} °C)</span>
              )}
            </div>
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant font-label-md text-xs">
              <span className="material-symbols-outlined text-[14px] text-secondary filled">check_circle</span>
              <span className="font-semibold">{vitals.hasData ? 'Recorded' : 'No Data'}</span>
            </div>
          </div>
        </div>

        {/* Vital 3: Oxygen Saturation (SpO2) */}
        <div className="rounded-2xl bg-surface-container-lowest p-4 sm:p-5 shadow-sm flex flex-col gap-2 relative transition-all border border-surface-container">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary-fixed text-primary flex items-center justify-center shadow-sm">
                <span className="material-symbols-outlined text-[24px]">air</span>
              </div>
              <div>
                <h4 className="font-headline text-sm sm:text-base font-bold text-on-surface">Oxygen Saturation</h4>
                <span className="font-body text-xs text-on-surface-variant">Pulse Oximeter</span>
              </div>
            </div>
            <span className={`font-label-sm text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
              vitals.source === 'bluetooth_ble'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : vitals.source === 'manual_entry'
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                : vitals.source === 'simulated'
                ? 'bg-secondary-fixed text-on-secondary-fixed'
                : 'bg-surface-container text-outline'
            }`}>
              {vitals.source === 'bluetooth_ble'
                ? 'LIVE SENSOR'
                : vitals.source === 'manual_entry'
                ? 'MANUAL ENTRY'
                : vitals.source === 'simulated'
                ? 'DEMO'
                : 'SENSOR NOT CONNECTED'}
            </span>
          </div>

          <div className="flex items-baseline justify-between pt-1">
            <div className="flex items-baseline gap-1.5">
              <span className="font-metric text-3xl sm:text-4xl text-on-surface font-bold tracking-tight">
                {vitals.hasData && vitals.spo2 != null ? vitals.spo2 : '--'}
              </span>
              <span className="font-metric text-2xl text-primary font-bold">%</span>
            </div>
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-md text-xs font-semibold">
              <span className="material-symbols-outlined text-[14px] filled">water_drop</span>
              <span>{vitals.hasData ? (vitals.spo2 && vitals.spo2 >= 95 ? 'Normal' : 'Hypoxia Warning') : 'No Data'}</span>
            </div>
          </div>

          <div className="w-full bg-surface-container-low rounded-full h-2 mt-2 overflow-hidden">
            <div className="bg-primary h-full rounded-full transition-all duration-500" style={{ width: `${vitals.spo2}%` }} />
          </div>
        </div>
      </section>

      {/* Weekly Trend Line (Resting Heart Rate & SpO2) + Target Heart Rate Zones with Legend */}
      <WeeklyVitalsTrendChart />

      {/* Secondary Vitals Row (Bento Grid) */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4">
        {/* Blood Pressure */}
        <div className="rounded-2xl bg-surface-container-lowest p-4 shadow-sm flex flex-col justify-between border border-surface-container">
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-primary">
              <span className="material-symbols-outlined text-[18px]">speed</span>
            </div>
            <span className={`font-label-sm text-[10px] font-bold uppercase ${
              vitals.source === 'bluetooth_ble'
                ? 'text-emerald-700 dark:text-emerald-400'
                : vitals.source === 'manual_entry'
                ? 'text-amber-700 dark:text-amber-400'
                : vitals.source === 'simulated'
                ? 'text-secondary'
                : 'text-outline'
            }`}>
              {vitals.source === 'bluetooth_ble'
                ? 'LIVE SENSOR'
                : vitals.source === 'manual_entry'
                ? 'MANUAL ENTRY'
                : vitals.source === 'simulated'
                ? 'DEMO'
                : 'SENSOR NOT CONNECTED'}
            </span>
          </div>
          <div className="mt-3">
            <span className="font-body text-xs text-on-surface-variant block">Blood Pressure</span>
            <span className="font-headline text-xl text-on-surface font-bold block mt-0.5 font-mono">
              {vitals.hasData && vitals.bloodPressureSys != null ? `${vitals.bloodPressureSys}/${vitals.bloodPressureDia}` : '--/--'}
            </span>
            <span className="font-label-sm text-[11px] text-on-surface-variant">mmHg · {vitals.hasData ? 'Recorded' : 'No Data'}</span>
          </div>
        </div>

        {/* Respiration Rate */}
        <div className="rounded-2xl bg-surface-container-lowest p-4 shadow-sm flex flex-col justify-between border border-surface-container">
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-secondary">
              <span className="material-symbols-outlined text-[18px]">file_copy</span>
            </div>
            <span className={`font-label-sm text-[10px] font-bold uppercase ${
              vitals.source === 'bluetooth_ble'
                ? 'text-emerald-700 dark:text-emerald-400'
                : vitals.source === 'manual_entry'
                ? 'text-amber-700 dark:text-amber-400'
                : vitals.source === 'simulated'
                ? 'text-secondary'
                : 'text-outline'
            }`}>
              {vitals.source === 'bluetooth_ble'
                ? 'LIVE SENSOR'
                : vitals.source === 'manual_entry'
                ? 'MANUAL ENTRY'
                : vitals.source === 'simulated'
                ? 'DEMO'
                : 'SENSOR NOT CONNECTED'}
            </span>
          </div>
          <div className="mt-3">
            <span className="font-body text-xs text-on-surface-variant block">Respiration</span>
            <span className="font-headline text-xl text-on-surface font-bold block mt-0.5 font-mono">
              {vitals.hasData && vitals.respiration != null ? vitals.respiration : '--'}
            </span>
            <span className="font-label-sm text-[11px] text-on-surface-variant">breaths/min · {vitals.hasData ? 'Recorded' : 'No Data'}</span>
          </div>
        </div>
      </section>

      {/* Real Bluetooth Sensor Telemetry Status Card */}
      <section className="rounded-2xl bg-surface-container-lowest p-4 flex items-start gap-3 shadow-sm border border-surface-container">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
          vitals.source === 'bluetooth_ble'
            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 ring-2 ring-emerald-500/20'
            : bleSensor.state === 'paired_waiting_data'
            ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/80 dark:text-sky-300 ring-2 ring-sky-500/20'
            : 'bg-primary-container text-on-primary-container'
        }`}>
          <span className="material-symbols-outlined text-[22px]">
            {vitals.source === 'bluetooth_ble'
              ? 'bluetooth_connected'
              : bleSensor.state === 'paired_waiting_data'
              ? 'bluetooth_searching'
              : 'bluetooth'}
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label-md text-xs text-on-surface font-bold truncate">
              {vitals.source === 'bluetooth_ble'
                ? `Connected: ${vitals.deviceName || bleSensor.deviceName || 'BLE Sensor'}`
                : bleSensor.state === 'paired_waiting_data'
                ? `Paired: ${bleSensor.deviceName || 'BLE Device'}`
                : 'Physical Bluetooth LE Telemetry'}
            </span>
            <span className={`px-2 py-0.5 rounded-full font-label-sm text-[10px] font-bold uppercase tracking-wider shrink-0 ${
              vitals.source === 'bluetooth_ble'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                : bleSensor.state === 'paired_waiting_data'
                ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                : 'bg-surface-container text-outline'
            }`}>
              {vitals.source === 'bluetooth_ble'
                ? 'LIVE SENSOR'
                : bleSensor.state === 'paired_waiting_data'
                ? 'WAITING STREAM'
                : 'SENSOR NOT CONNECTED'}
            </span>
          </div>
          <p className="font-body text-xs text-on-surface-variant mt-0.5 leading-relaxed">
            {vitals.source === 'bluetooth_ble'
              ? 'Real-time telemetry stream active. Data averaged and saved to Cloud Firestore every 15 seconds.'
              : bleSensor.state === 'paired_waiting_data'
              ? 'Device paired via Web Bluetooth GATT. Waiting for first live vital notification packet...'
              : 'Connect any Bluetooth LE heart rate monitor (0x180D), clinical thermometer (0x1809), or ESP32 to stream live vitals.'}
          </p>
        </div>
      </section>

      {/* Quick Action Buttons */}
      <section className="flex flex-col gap-2.5 pt-1">
        <div className="grid grid-cols-3 gap-2">
          {/* Manual Vitals Button */}
          <button
            onClick={() => {
              triggerHaptic(20);
              setShowManualRecordModal(true);
            }}
            className="h-12 px-2 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-label-lg text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer"
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">edit_note</span>
            <span className="truncate">Manual Vitals</span>
          </button>

          {/* Connect Bluetooth Sensor Button */}
          <button
            onClick={() => {
              triggerHaptic(20);
              if (bleSensor.state === 'connected' || bleSensor.state === 'paired_waiting_data') {
                disconnectBleSensor();
              } else {
                connectBleSensor();
              }
            }}
            disabled={bleSensor.state === 'connecting'}
            className={`h-12 px-2 rounded-2xl font-label-lg text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer disabled:opacity-60 ${
              bleSensor.state === 'connected'
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : bleSensor.state === 'paired_waiting_data'
                ? 'bg-sky-600 hover:bg-sky-700 text-white'
                : bleSensor.state === 'connecting'
                ? 'bg-surface-container-high text-on-surface-variant'
                : 'bg-primary hover:bg-primary/90 text-on-primary'
            }`}
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">
              {bleSensor.state === 'connected'
                ? 'bluetooth_connected'
                : bleSensor.state === 'connecting'
                ? 'hourglass_top'
                : 'bluetooth'}
            </span>
            <span className="truncate">
              {bleSensor.state === 'connected'
                ? 'Disconnect'
                : bleSensor.state === 'connecting'
                ? 'Pairing...'
                : bleSensor.state === 'paired_waiting_data'
                ? 'Waiting Data'
                : 'Connect Sensor'}
            </span>
          </button>
          
          {/* Log Symptoms Button */}
          <button
            onClick={() => {
              triggerHaptic(20);
              setShowSymptomsModal(true);
            }}
            className="h-12 px-2 rounded-2xl bg-surface-container-lowest text-primary font-label-lg text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all border border-surface-container cursor-pointer"
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">healing</span>
            <span className="truncate">Log Symptoms</span>
          </button>
        </div>

        {/* Emergency SOS Action */}
        <button
          onClick={() => {
            triggerSosAlert();
            setCurrentScreen('emergency');
          }}
          className="w-full h-12 px-4 rounded-full bg-error text-on-error font-label-lg text-sm font-bold flex items-center justify-center gap-2 shadow-md active:scale-95 transition-all cursor-pointer"
          type="button"
        >
          <span className="material-symbols-outlined text-[22px] filled">e911_emergency</span>
          <span className="tracking-wide">Emergency SOS</span>
        </button>
      </section>
    </div>
  );
};
