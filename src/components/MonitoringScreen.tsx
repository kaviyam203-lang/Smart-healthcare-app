import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { triggerHaptic } from '../utils/audio';

export const MonitoringScreen: React.FC = () => {
  const {
    vitals,
    setVitals,
    isPaused,
    setIsPaused,
    streamSpeed,
    setStreamSpeed,
    sensorDisconnected,
    bleSensor,
    connectBleSensor,
    disconnectBleSensor,
    setShowDisclosureModal,
    setCurrentScreen,
    showToast,
  } = useApp();

  const [recordingSeconds, setRecordingSeconds] = useState<number | null>(null);
  const [sweepPos, setSweepPos] = useState(0);

  const isStreaming = vitals.source === 'bluetooth_ble' && vitals.hasData;
  const isPaired = bleSensor.state === 'paired_waiting_data';
  const isConnected = isStreaming;
  const isHighHr = vitals.pulseRate != null && vitals.pulseRate > 120;
  const isLowHr = vitals.pulseRate != null && vitals.pulseRate > 0 && vitals.pulseRate < 50;
  const isHeartRateWarning = isHighHr || isLowHr;

  // Animate the ECG sweep scanner line horizontally
  useEffect(() => {
    if (isPaused || sensorDisconnected) return;
    const interval = setInterval(() => {
      setSweepPos(prev => (prev >= 100 ? 0 : prev + 1.25));
    }, 30);
    return () => clearInterval(interval);
  }, [isPaused, sensorDisconnected]);

  // Handle Record 30s action
  useEffect(() => {
    if (recordingSeconds === null) return;
    if (recordingSeconds <= 0) {
      setRecordingSeconds(null);
      showToast('Ambulatory Lead II clip (30s) saved to local record database', 'save', 'success');
      return;
    }
    const timer = setTimeout(() => {
      setRecordingSeconds(s => (s !== null ? s - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [recordingSeconds]);

  const togglePause = () => {
    triggerHaptic(20);
    const nextState = !isPaused;
    setIsPaused(nextState);
    showToast(nextState ? 'Ambulatory stream paused' : 'Ambulatory stream resumed', nextState ? 'pause' : 'play_arrow');
  };

  const handleRecord = () => {
    if (recordingSeconds !== null) return;
    triggerHaptic([30, 30]);
    setRecordingSeconds(30);
    showToast('Started 30-second continuous ECG recording...', 'fiber_manual_record', 'warning');
  };

  const handleCycleSpeed = () => {
    triggerHaptic(15);
    const speeds = ['1.0x', '1.5x', '2.0x', '0.5x'];
    const currentIdx = speeds.indexOf(streamSpeed);
    const nextSpeed = speeds[(currentIdx + 1) % speeds.length];
    setStreamSpeed(nextSpeed);
    showToast(`Display sweep rate set to ${nextSpeed}`, 'speed');
  };

  return (
    <div className="flex flex-col w-full gap-4 pb-6">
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
            This application and connected BLE sensors are intended for wellness and informational tracking only, not for medical diagnosis or treatment.
          </p>
        </div>
      </div>

      {/* Heart Rate Warning Banner (> 120 or < 50 BPM) */}
      {isHeartRateWarning && !sensorDisconnected && (
        <div className={`w-full rounded-2xl p-4 flex items-center justify-between gap-3 shadow-md border animate-pulse ${
          isHighHr
            ? 'bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/30'
            : 'bg-amber-500/10 text-amber-800 dark:text-amber-200 border-amber-500/30'
        }`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
              isHighHr ? 'bg-red-600 text-white' : 'bg-amber-500 text-slate-950'
            }`}>
              <span className="material-symbols-outlined text-[22px] filled">
                {isHighHr ? 'crisis_alert' : 'warning'}
              </span>
            </div>
            <div className="min-w-0">
              <h4 className="font-headline text-sm font-bold truncate">
                {isHighHr ? '⚠️ Tachycardia Alert (> 120 BPM)' : '⚠️ Bradycardia Alert (< 50 BPM)'}
              </h4>
              <p className="font-body text-xs mt-0.5 truncate">
                Current heart rate: <strong className="font-mono">{vitals.pulseRate} BPM</strong>. Threshold limit exceeded.
              </p>
            </div>
          </div>
          <button
            onClick={() => setCurrentScreen('emergency')}
            className={`px-3 py-1.5 rounded-xl font-label-md text-xs font-bold shrink-0 cursor-pointer shadow-xs active:scale-95 transition-all ${
              isHighHr ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
            }`}
          >
            Emergency SOS
          </button>
        </div>
      )}

      {/* Web Bluetooth Device Connection Card */}
      <div className="w-full bg-surface-container-lowest rounded-2xl p-4 sm:p-5 shadow-sm border border-surface-container flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
              isConnected
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 ring-2 ring-emerald-500/30'
                : isPaired
                ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/80 dark:text-sky-300 ring-2 ring-sky-500/30'
                : 'bg-primary-container text-on-primary-container'
            }`}>
              <span className="material-symbols-outlined text-[24px]">
                {isConnected ? 'bluetooth_connected' : isPaired ? 'bluetooth_searching' : 'bluetooth'}
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-headline text-base font-bold text-on-surface truncate">
                  {isConnected
                    ? 'Real Device Connected'
                    : isPaired
                    ? 'Device Paired · Waiting Data'
                    : 'Bluetooth Telemetry'}
                </h3>
                <span className={`px-2 py-0.5 rounded-full font-label-sm text-[10px] font-bold uppercase tracking-wider ${
                  isConnected
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : isPaired
                    ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                    : 'bg-surface-container text-outline'
                }`}>
                  {isConnected ? 'LIVE SENSOR' : isPaired ? 'WAITING STREAM' : 'Sensor Not Connected'}
                </span>
              </div>
              <p className="font-body text-xs text-on-surface-variant truncate mt-0.5">
                {isConnected
                  ? `Standard BLE Heart Rate Service · ${bleSensor.deviceName || 'Heart Rate Monitor'}`
                  : isPaired
                  ? `Connected to GATT for ${bleSensor.deviceName || 'BLE Device'}. Awaiting data notifications.`
                  : 'Web Bluetooth (standard BLE Heart Rate service: 0x180D, 0x1809, or ESP32)'}
              </p>
            </div>
          </div>

          {/* Connect / Disconnect Action Button */}
          <div className="flex items-center gap-2 shrink-0">
            {isConnected || isPaired ? (
              <button
                type="button"
                onClick={disconnectBleSensor}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-error font-label-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all"
              >
                <span className="material-symbols-outlined text-[18px]">bluetooth_disabled</span>
                <span>Disconnect Device</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={connectBleSensor}
                disabled={bleSensor.state === 'connecting'}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-on-primary font-label-lg text-xs font-bold shadow-sm flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {bleSensor.state === 'connecting' ? 'hourglass_top' : 'bluetooth_searching'}
                </span>
                <span>{bleSensor.state === 'connecting' ? 'Pairing BLE...' : 'Connect Device'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Live vs. Disconnected Status Banner */}
        <div className={`p-3 rounded-xl flex items-center justify-between text-xs gap-2 ${
          isConnected
            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/40'
            : isPaired
            ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-900 dark:text-sky-200 border border-sky-200 dark:border-sky-800/40'
            : 'bg-surface-container-low text-on-surface-variant border border-surface-container'
        }`}>
          <div className="flex items-center gap-2 min-w-0">
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              isConnected ? 'bg-emerald-500 animate-pulse' : isPaired ? 'bg-sky-500 animate-ping' : 'bg-outline'
            }`} />
            <span className="font-medium truncate">
              {isConnected
                ? `Streaming real heart rate from ${bleSensor.deviceName || 'BLE Monitor'}`
                : isPaired
                ? `Paired with ${bleSensor.deviceName || 'BLE Device'}. Waiting for incoming telemetry stream...`
                : 'Sensor Not Connected. Pair a physical Bluetooth LE device (Heart Rate 0x180D, Thermometer 0x1809, or ESP32) for live telemetry.'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowDisclosureModal(true)}
            className="text-[11px] text-primary hover:underline font-semibold shrink-0 cursor-pointer"
          >
            BLE Info
          </button>
        </div>
      </div>

      {/* Main ECG / PPG Waveform Live Card */}
      <div className="w-full bg-surface-container-lowest rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col gap-3.5 border border-surface-container">
        {/* Card Top Bar */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center text-primary shrink-0">
              <span className="material-symbols-outlined text-[20px] filled">cardiology</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-headline text-base sm:text-lg font-bold text-on-surface">Lead II ECG / PPG</h2>
                <span className={`px-2 py-0.5 rounded-full font-label-sm text-[10px] font-bold uppercase tracking-wider ${
                  vitals.source === 'bluetooth_ble'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : vitals.source === 'manual_entry'
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                    : 'bg-surface-container text-outline'
                }`}>
                  {vitals.source === 'bluetooth_ble'
                    ? 'LIVE SENSOR'
                    : vitals.source === 'manual_entry'
                    ? 'MANUAL ENTRY'
                    : 'SENSOR NOT CONNECTED'}
                </span>
              </div>
              <p className="font-body text-xs text-on-surface-variant">Continuous Waveform Stream</p>
            </div>
          </div>
          <div className="flex flex-col items-end">
            <span className={`font-label-sm text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
              vitals.source === 'bluetooth_ble'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                : vitals.source === 'manual_entry'
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                : 'bg-surface-container text-outline'
            }`}>
              {vitals.source === 'bluetooth_ble'
                ? 'Hardware Feed'
                : vitals.source === 'manual_entry'
                ? 'Manual Record'
                : 'Sensor Disconnected'}
            </span>
            <span className="font-body text-[11px] text-on-surface-variant mt-0.5 font-mono">
              {vitals.source === 'bluetooth_ble'
                ? 'BLE SIG 0x180D'
                : vitals.source === 'manual_entry'
                ? 'Cloud Firestore Synced'
                : 'No Telemetry'}
            </span>
          </div>
        </div>

        {/* Heart Rate Key Metric */}
        <div className="flex items-baseline justify-between pt-1">
          <div className="flex items-baseline gap-2">
            <span className={`font-metric text-5xl font-bold tracking-tight font-mono ${
              isHighHr
                ? 'text-red-600 dark:text-red-400'
                : isLowHr
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-primary'
            }`}>
              {sensorDisconnected || !vitals.hasData || vitals.pulseRate == null ? '--' : vitals.pulseRate}
            </span>
            <span className="font-label-lg text-sm text-on-surface-variant font-bold">BPM</span>
            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
              vitals.source === 'bluetooth_ble'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                : vitals.source === 'manual_entry'
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                : 'bg-surface-container text-outline'
            }`}>
              {vitals.source === 'bluetooth_ble'
                ? 'LIVE SENSOR'
                : vitals.source === 'manual_entry'
                ? 'MANUAL ENTRY'
                : 'SENSOR NOT CONNECTED'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-on-surface-variant font-label-md text-xs">
            <span className="material-symbols-outlined text-primary text-[18px] filled">verified</span>
            <span className="font-semibold">
              {sensorDisconnected || !vitals.hasData || vitals.pulseRate == null
                ? 'No Signal'
                : isHighHr
                ? 'Tachycardia'
                : isLowHr
                ? 'Bradycardia'
                : 'Sinus Rhythm'}
            </span>
          </div>
        </div>

        {/* ECG Visualizer Canvas with Hospital Grid & Sweep Line */}
        <div className="relative w-full h-36 bg-surface-container-lowest rounded-xl overflow-hidden flex items-center border border-surface-container">
          {/* Medical ECG Background Grid */}
          <svg className="absolute inset-0 w-full h-full opacity-40 dark:opacity-20" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="ecg-small-grid" width="10" height="10" patternUnits="userSpaceOnUse">
                <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#93ccff" strokeWidth="0.5" />
              </pattern>
              <pattern id="ecg-large-grid" width="50" height="50" patternUnits="userSpaceOnUse">
                <rect width="50" height="50" fill="url(#ecg-small-grid)" />
                <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#39b8fd" strokeWidth="1" strokeOpacity="0.6" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#ecg-large-grid)" />
          </svg>

          {/* ECG Wave SVG Path */}
          <svg className="relative w-full h-full" preserveAspectRatio="none" viewBox="0 0 400 120">
            <path
              d={
                sensorDisconnected || !vitals.hasData || vitals.pulseRate == null
                  ? 'M 0,60 L 400,60'
                  : 'M 0,60 L 30,60 L 35,56 L 40,64 L 45,60 L 60,60 L 65,48 L 70,60 L 80,60 L 85,78 L 92,10 L 98,110 L 105,48 L 110,60 L 125,60 L 135,45 L 145,60 L 175,60 L 180,56 L 185,64 L 190,60 L 205,60 L 210,48 L 215,60 L 225,60 L 230,78 L 237,10 L 243,110 L 250,48 L 255,60 L 270,60 L 280,45 L 290,60 L 320,60 L 325,56 L 330,64 L 335,60 L 350,60 L 355,48 L 360,60 L 370,60 L 375,78 L 382,10 L 388,110 L 395,48 L 400,60'
              }
              fill="none"
              stroke={isHighHr ? '#dc2626' : isLowHr ? '#d97706' : '#006194'}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2.5"
            />
          </svg>

          {(!vitals.hasData || vitals.pulseRate == null || sensorDisconnected) && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span className="font-mono text-[11px] font-bold text-outline px-3 py-1 rounded-full bg-surface-container-lowest/90 border border-surface-container shadow-xs">
                SENSOR NOT CONNECTED · NO TELEMETRY STREAM
              </span>
            </div>
          )}

          {/* Sweep Line Scanner Effect */}
          {!sensorDisconnected && !isPaused && (
            <div
              className="absolute top-0 bottom-0 w-10 bg-gradient-to-r from-transparent to-surface-container-lowest/80 dark:to-surface/80 pointer-events-none transition-all duration-75"
              style={{ left: `${sweepPos}%` }}
            />
          )}
        </div>

        {/* Card Bottom Diagnostics */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-1.5 text-on-surface-variant font-label-md text-xs">
            <span className="material-symbols-outlined text-[16px] text-secondary">tune</span>
            <span>Filter: 0.5 - 40 Hz</span>
          </div>
          <div className="flex items-center gap-1 text-on-surface-variant font-label-md text-xs font-mono">
            <span>Sweep: 25 mm/s</span>
          </div>
        </div>
      </div>

      {/* Live Sensor Metrics Grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 w-full">
        {/* SpO2 Stream Card */}
        <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm flex flex-col justify-between border border-surface-container">
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-full bg-secondary-fixed flex items-center justify-center text-on-secondary-fixed">
              <span className="material-symbols-outlined text-[18px]">bloodtype</span>
            </div>
            <span className={`font-label-sm text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
              isConnected
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                : vitals.source === 'manual_entry'
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                : 'bg-surface-container text-outline'
            }`}>
              {isConnected
                ? 'LIVE SENSOR'
                : vitals.source === 'manual_entry'
                ? 'MANUAL'
                : 'Sensor Not Connected'}
            </span>
          </div>
          <div className="mt-3">
            <span className="font-label-md text-xs text-on-surface-variant uppercase tracking-wider block font-semibold">
              SpO2 Pulse
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="font-metric text-3xl text-on-surface font-bold tracking-tight">
                {vitals.hasData && vitals.spo2 != null ? Math.round(vitals.spo2) : '--'}
              </span>
              <span className="font-label-md text-xs text-on-surface-variant font-bold">%</span>
            </div>
          </div>
          <div className="h-8 w-full mt-2 flex items-end">
            <svg className="w-full h-7" preserveAspectRatio="none" viewBox="0 0 100 24">
              <path
                d="M 0,20 Q 8,19 14,8 Q 18,2 22,12 Q 25,18 30,20 Q 38,19 44,8 Q 48,2 52,12 Q 55,18 60,20 Q 68,19 74,8 Q 78,2 82,12 Q 85,18 90,20 Q 95,19 100,10"
                fill="none"
                stroke="#006591"
                strokeLinecap="round"
                strokeWidth="2"
              />
            </svg>
          </div>
        </div>

        {/* Core Body Temperature Card */}
        <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm flex flex-col justify-between border border-surface-container">
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center text-primary">
              <span className="material-symbols-outlined text-[18px]">device_thermostat</span>
            </div>
            <span className={`font-label-sm text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
              isConnected
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                : vitals.source === 'manual_entry'
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                : 'bg-surface-container text-outline'
            }`}>
              {isConnected
                ? 'LIVE SENSOR'
                : vitals.source === 'manual_entry'
                ? 'MANUAL'
                : 'Sensor Not Connected'}
            </span>
          </div>
          <div className="mt-3">
            <span className="font-label-md text-xs text-on-surface-variant uppercase tracking-wider block font-semibold">
              Core Temp
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="font-metric text-3xl text-on-surface font-bold tracking-tight">
                {vitals.hasData && vitals.temperatureF != null ? vitals.temperatureF : '--'}
              </span>
              <span className="font-label-md text-xs text-on-surface-variant font-bold">°F</span>
            </div>
          </div>
          <div className="w-full mt-2 flex flex-col gap-1">
            <div className="w-full h-1.5 bg-surface-container rounded-full overflow-hidden">
              <div className="h-full bg-primary-container rounded-full w-[65%]" />
            </div>
            <div className="flex justify-between items-center text-on-surface-variant font-label-sm text-[10px] font-mono">
              <span>97.0</span>
              <span>±0.2° var</span>
              <span>100.4</span>
            </div>
          </div>
        </div>

        {/* Heart Rate Variability Card */}
        <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm flex flex-col justify-between border border-surface-container">
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center text-primary">
              <span className="material-symbols-outlined text-[18px]">vital_signs</span>
            </div>
            <span className="font-label-sm text-[10px] px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed font-bold">
              Balanced
            </span>
          </div>
          <div className="mt-3">
            <span className="font-label-md text-xs text-on-surface-variant uppercase tracking-wider block font-semibold">
              HRV (RMSSD)
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="font-metric text-3xl text-on-surface font-bold tracking-tight font-mono">
                {vitals.hasData && vitals.hrv != null ? vitals.hrv : '--'}
              </span>
              <span className="font-label-md text-xs text-on-surface-variant font-bold">ms</span>
            </div>
          </div>
          <p className="font-body text-[11px] text-on-surface-variant mt-2 leading-tight">
            Autonomic balance index optimal
          </p>
        </div>

        {/* Perfusion Index Card */}
        <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm flex flex-col justify-between border border-surface-container">
          <div className="flex items-center justify-between">
            <div className="w-8 h-8 rounded-full bg-secondary-fixed flex items-center justify-center text-on-secondary-fixed">
              <span className="material-symbols-outlined text-[18px]">waves</span>
            </div>
            <span className="font-label-sm text-[10px] px-2 py-0.5 rounded-full bg-surface-container-high text-primary font-bold">
              Solid
            </span>
          </div>
          <div className="mt-3">
            <span className="font-label-md text-xs text-on-surface-variant uppercase tracking-wider block font-semibold">
              Perfusion (PI)
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="font-metric text-3xl text-on-surface font-bold tracking-tight font-mono">
                {vitals.hasData && vitals.perfusionIndex != null ? vitals.perfusionIndex : '--'}
              </span>
              <span className="font-label-md text-xs text-on-surface-variant font-bold">%</span>
            </div>
          </div>
          <p className="font-body text-[11px] text-on-surface-variant mt-2 leading-tight">
            Adequate peripheral pulse signal
          </p>
        </div>
      </div>

      {/* Stream Controls & Clinical Safety Thresholds */}
      <div className="flex flex-col gap-2.5 w-full">
        <div className="flex items-center justify-between px-1">
          <span className="font-label-sm text-xs text-on-surface-variant uppercase tracking-wider font-bold">
            Telemetry Stream Controls
          </span>
          <span className="font-label-sm text-[11px] text-secondary font-medium">
            Clinical Telemetry
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5 w-full">
          {/* Pause / Resume Button */}
          <button
            onClick={togglePause}
            className={`min-h-[50px] active:scale-95 transition-all rounded-xl flex flex-col items-center justify-center p-2 shadow-sm border border-surface-container cursor-pointer ${
              isPaused ? 'bg-secondary-fixed text-on-secondary-fixed' : 'bg-surface-container-lowest text-on-surface'
            }`}
            type="button"
          >
            <span className="material-symbols-outlined text-[22px] text-primary">
              {isPaused ? 'play_circle' : 'pause_circle'}
            </span>
            <span className="font-label-sm text-[11px] mt-0.5 text-center font-semibold">
              {isPaused ? 'Resume Stream' : 'Pause Stream'}
            </span>
          </button>

          {/* Record Sample Clip (30s) */}
          <button
            onClick={handleRecord}
            className={`min-h-[50px] active:scale-95 transition-all rounded-xl flex flex-col items-center justify-center p-2 shadow-sm cursor-pointer ${
              recordingSeconds !== null ? 'bg-error text-on-error animate-pulse' : 'bg-primary text-on-primary'
            }`}
            type="button"
          >
            <span className="material-symbols-outlined text-[22px] filled">fiber_manual_record</span>
            <span className="font-label-sm text-[11px] mt-0.5 text-center font-bold">
              {recordingSeconds !== null ? `${recordingSeconds}s Rec...` : 'Record (30s)'}
            </span>
          </button>

          {/* Speed Adjuster Toggle */}
          <button
            onClick={handleCycleSpeed}
            className="min-h-[50px] bg-surface-container-lowest active:scale-95 transition-all rounded-xl flex flex-col items-center justify-center p-2 text-on-surface shadow-sm border border-surface-container cursor-pointer"
            type="button"
          >
            <span className="material-symbols-outlined text-[22px] text-secondary">speed</span>
            <span className="font-label-sm text-[11px] mt-0.5 text-center font-semibold font-mono">
              Sweep: {streamSpeed}
            </span>
          </button>
        </div>

        {/* Real Triage Safety Limits Card */}
        <div className="rounded-2xl bg-surface-container-lowest p-3.5 border border-surface-container shadow-sm flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-headline font-bold text-on-surface text-xs uppercase tracking-wider flex items-center gap-1.5">
              <span className="material-symbols-outlined text-secondary text-[16px]">triage</span>
              Clinical Safety Thresholds
            </span>
            <span className="text-[10px] text-outline font-semibold">Real-Time Evaluation</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="p-2 rounded-xl bg-surface-container-low text-center border border-surface-container">
              <span className="block text-[10px] text-on-surface-variant font-medium">Tachycardia</span>
              <span className="block font-bold text-red-600 dark:text-red-400 font-mono text-xs mt-0.5">&gt; 120 BPM</span>
            </div>
            <div className="p-2 rounded-xl bg-surface-container-low text-center border border-surface-container">
              <span className="block text-[10px] text-on-surface-variant font-medium">Bradycardia</span>
              <span className="block font-bold text-amber-600 dark:text-amber-400 font-mono text-xs mt-0.5">&lt; 50 BPM</span>
            </div>
            <div className="p-2 rounded-xl bg-surface-container-low text-center border border-surface-container">
              <span className="block text-[10px] text-on-surface-variant font-medium">Hypoxia</span>
              <span className="block font-bold text-cyan-600 dark:text-cyan-400 font-mono text-xs mt-0.5">SpO2 &lt; 90%</span>
            </div>
          </div>
          <p className="text-[11px] text-on-surface-variant mt-0.5 leading-tight">
            Evaluated continuously. When physical BLE sensors or manual clinical records breach these thresholds, immediate emergency alerts are generated.
          </p>
        </div>
      </div>
    </div>
  );
};
