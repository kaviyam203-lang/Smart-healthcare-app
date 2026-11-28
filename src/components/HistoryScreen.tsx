import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { triggerHaptic } from '../utils/audio';
import { BiometricLogEntry } from '../types';

export const HistoryScreen: React.FC = () => {
  const { setShowPdfModal, setShowManualRecordModal, timeline, showToast, isFirebaseConnected } = useApp();
  const [selectedPeriod, setSelectedPeriod] = useState<'24h' | '7d' | '30d' | '3m'>('7d');
  const [selectedVital, setSelectedVital] = useState<'hr' | 'temp' | 'spo2' | 'bp'>('hr');
  const [activeReading, setActiveReading] = useState<BiometricLogEntry | null>(null);

  // Use the saved readings from Firestore / user state
  const savedReadings: BiometricLogEntry[] = timeline && timeline.length > 0 ? timeline : [];

  // Filter or take latest readings for the chart (up to 12 recent points, chronologically left-to-right)
  const chartReadings: BiometricLogEntry[] = [...savedReadings].slice(0, 12).reverse();

  // Dynamically compute stats from user's persistent timeline readings
  const getStats = () => {
    if (savedReadings.length === 0) {
      return { avg: '72', min: '61', max: '118', unit: 'BPM', title: 'Heart Rate' };
    }
    if (selectedVital === 'temp') {
      const vals = savedReadings.map(t => t.temp).filter(Boolean);
      const avg = (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1);
      const min = Math.min(...vals).toFixed(1);
      const max = Math.max(...vals).toFixed(1);
      return { avg, min, max, unit: '°F', title: 'Body Temperature' };
    }
    if (selectedVital === 'spo2') {
      const vals = savedReadings.map(t => t.spo2).filter(Boolean);
      const avg = (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1);
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      return { avg: `${avg}%`, min: `${min}%`, max: `${max}%`, unit: '', title: 'Oxygen Saturation' };
    }
    if (selectedVital === 'bp') {
      const bpss = savedReadings.map(t => t.bpSys || 118);
      const bpds = savedReadings.map(t => t.bpDia || 76);
      const avgSys = Math.round(bpss.reduce((a, b) => a + b, 0) / bpss.length);
      const avgDia = Math.round(bpds.reduce((a, b) => a + b, 0) / bpds.length);
      return {
        avg: `${avgSys}/${avgDia}`,
        min: `${Math.min(...bpss)}/${Math.min(...bpds)}`,
        max: `${Math.max(...bpss)}/${Math.max(...bpds)}`,
        unit: 'mmHg',
        title: 'Blood Pressure',
      };
    }
    const vals = savedReadings.map(t => t.pulse).filter(Boolean);
    const avg = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    return { avg: `${avg}`, min: `${min}`, max: `${max}`, unit: 'BPM', title: 'Heart Rate' };
  };

  const currentStats = getStats();

  const handlePeriodChange = (p: '24h' | '7d' | '30d' | '3m') => {
    triggerHaptic(15);
    setSelectedPeriod(p);
  };

  const handleVitalChange = (v: 'hr' | 'temp' | 'spo2' | 'bp') => {
    triggerHaptic(15);
    setSelectedVital(v);
  };

  // Simple Line Chart coordinate calculations
  const chartWidth = 500;
  const chartHeight = 170;
  const paddingLeft = 45;
  const paddingRight = 20;
  const paddingTop = 25;
  const paddingBottom = 30;

  const plotWidth = chartWidth - paddingLeft - paddingRight;
  const plotHeight = chartHeight - paddingTop - paddingBottom;

  // Chart Y-axis range (minimum 40 to maximum 135 to accommodate >120 and <50 alert lines)
  const minY = 40;
  const maxY = 135;
  const rangeY = maxY - minY;

  const getYCoord = (val: number) => {
    const clamped = Math.max(minY, Math.min(maxY, val));
    return paddingTop + plotHeight - ((clamped - minY) / rangeY) * plotHeight;
  };

  // Calculate points for the saved readings line
  const points = chartReadings.map((reading, index) => {
    const x =
      chartReadings.length === 1
        ? paddingLeft + plotWidth / 2
        : paddingLeft + (index / (chartReadings.length - 1)) * plotWidth;
    const y = getYCoord(reading.pulse);
    return { x, y, reading };
  });

  const linePathD =
    points.length > 0
      ? points.reduce((acc, pt, idx) => `${acc} ${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`, '')
      : '';

  const areaPathD =
    points.length > 0
      ? `${linePathD} L ${points[points.length - 1].x} ${paddingTop + plotHeight} L ${points[0].x} ${paddingTop + plotHeight} Z`
      : '';

  const highAlertY = getYCoord(120);
  const lowAlertY = getYCoord(50);
  const normalY = getYCoord(80);

  return (
    <div className="flex flex-col w-full pb-6 space-y-4">
      {/* Timeframe Filter Pills */}
      <section className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
        {[
          { id: '24h', label: '24 Hours' },
          { id: '7d', label: '7 Days' },
          { id: '30d', label: '30 Days' },
          { id: '3m', label: '3 Months' },
        ].map(p => (
          <button
            key={p.id}
            type="button"
            onClick={() => handlePeriodChange(p.id as typeof selectedPeriod)}
            className={`px-4 py-2 rounded-full font-label-md text-xs font-semibold transition-all shrink-0 cursor-pointer ${
              selectedPeriod === p.id
                ? 'bg-primary text-on-primary shadow-sm'
                : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
            }`}
          >
            {p.label}
          </button>
        ))}
      </section>

      {/* Vital Metric Selector Tabs */}
      <section className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
        {[
          { id: 'hr', label: 'Heart Rate', icon: 'favorite' },
          { id: 'temp', label: 'Temperature', icon: 'device_thermostat' },
          { id: 'spo2', label: 'SpO2', icon: 'air' },
          { id: 'bp', label: 'Blood Pressure', icon: 'speed' },
        ].map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleVitalChange(tab.id as typeof selectedVital)}
            className={`px-3.5 py-1.5 rounded-xl font-label-md text-xs flex items-center gap-1.5 transition-all shrink-0 cursor-pointer ${
              selectedVital === tab.id
                ? 'bg-primary-container text-on-primary-container font-bold shadow-sm'
                : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        ))}
      </section>

      {/* Simple Line Chart of Saved Readings */}
      <section className="bg-surface-container-lowest rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col space-y-3 border border-surface-container">
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <span className="font-label-sm text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">
              Saved Readings Line Chart
            </span>
            <h2 className="font-headline text-base sm:text-lg font-bold text-on-surface flex items-center gap-1.5 mt-0.5">
              <span>Heart Rate History</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 font-label-sm text-[10px] font-bold">
                {isFirebaseConnected ? 'Firestore Synced' : 'Saved'} ({savedReadings.length})
              </span>
            </h2>
          </div>
          <div className="w-9 h-9 rounded-full bg-primary-container flex items-center justify-center text-on-primary-container">
            <span className="material-symbols-outlined text-[20px]">show_chart</span>
          </div>
        </div>

        {/* Selected Reading Callout Banner (when clicked or hovered) */}
        {activeReading && (
          <div className="p-2.5 rounded-xl bg-surface-container-low border border-primary/30 flex items-center justify-between text-xs animate-fadeIn">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="w-2.5 h-2.5 rounded-full bg-primary inline-block" />
              <span className="font-semibold text-on-surface">
                {activeReading.timestamp}: <strong className="font-mono text-primary">{activeReading.pulse} BPM</strong>
              </span>
              <span className="text-on-surface-variant text-[11px]">
                (SpO2: {activeReading.spo2}%, Temp: {activeReading.temp}°F)
              </span>
              {activeReading.source === 'manual_entry' ? (
                <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 font-label-sm text-[10px] font-bold border border-amber-300 dark:border-amber-700">
                  MANUAL ENTRY
                </span>
              ) : activeReading.source === 'bluetooth_ble' ? (
                <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 font-label-sm text-[10px] font-bold border border-emerald-300 dark:border-emerald-700">
                  LIVE SENSOR
                </span>
              ) : (
                <span className="px-1.5 py-0.2 rounded bg-secondary-fixed text-on-secondary-fixed font-label-sm text-[10px] font-bold">
                  DEMO
                </span>
              )}
            </div>
            <button
              onClick={() => setActiveReading(null)}
              className="text-on-surface-variant hover:text-on-surface text-[11px] cursor-pointer ml-2"
            >
              ✕
            </button>
          </div>
        )}

        {/* Interactive SVG Line Chart */}
        <div className="relative w-full h-52 sm:h-56 pt-1">
          {chartReadings.length === 0 ? (
            <div className="w-full h-full flex flex-col items-center justify-center text-center p-4 bg-surface-container-low rounded-xl border border-dashed border-surface-container-highest">
              <span className="material-symbols-outlined text-3xl text-outline mb-1">show_chart</span>
              <p className="font-headline text-xs font-semibold text-on-surface">No saved readings to graph yet</p>
              <button
                type="button"
                onClick={() => {
                  setShowManualRecordModal(true);
                }}
                className="mt-2 px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-bold shadow-xs cursor-pointer inline-flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">edit_note</span>
                <span>Enter Manual Record</span>
              </button>
            </div>
          ) : (
            <svg
              className="w-full h-full overflow-visible"
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="chartAreaGrad" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#006194" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#006194" stopOpacity="0.02" />
                </linearGradient>
                <linearGradient id="chartLineGrad" x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0%" stopColor="#0284c7" />
                  <stop offset="100%" stopColor="#006194" />
                </linearGradient>
              </defs>

              {/* Threshold Guide Lines */}
              {/* Tachycardia Alert Line (> 120 BPM) */}
              <line
                x1={paddingLeft}
                x2={chartWidth - paddingRight}
                y1={highAlertY}
                y2={highAlertY}
                stroke="#ef4444"
                strokeDasharray="4 4"
                strokeWidth="1.2"
                opacity="0.85"
              />
              <text
                x={paddingLeft - 8}
                y={highAlertY + 3}
                fill="#ef4444"
                fontSize="10"
                fontWeight="bold"
                textAnchor="end"
              >
                120
              </text>

              {/* Normal Baseline Line (80 BPM) */}
              <line
                x1={paddingLeft}
                x2={chartWidth - paddingRight}
                y1={normalY}
                y2={normalY}
                stroke="#94a3b8"
                strokeDasharray="3 3"
                strokeWidth="1"
                opacity="0.5"
              />
              <text
                x={paddingLeft - 8}
                y={normalY + 3}
                fill="#64748b"
                fontSize="10"
                textAnchor="end"
              >
                80
              </text>

              {/* Bradycardia Alert Line (< 50 BPM) */}
              <line
                x1={paddingLeft}
                x2={chartWidth - paddingRight}
                y1={lowAlertY}
                y2={lowAlertY}
                stroke="#f59e0b"
                strokeDasharray="4 4"
                strokeWidth="1.2"
                opacity="0.85"
              />
              <text
                x={paddingLeft - 8}
                y={lowAlertY + 3}
                fill="#f59e0b"
                fontSize="10"
                fontWeight="bold"
                textAnchor="end"
              >
                50
              </text>

              {/* Bottom Baseline Axis */}
              <line
                x1={paddingLeft}
                x2={chartWidth - paddingRight}
                y1={paddingTop + plotHeight}
                y2={paddingTop + plotHeight}
                stroke="#cbd5e1"
                strokeWidth="1"
              />

              {/* Area Fill Underneath the Line */}
              {areaPathD && <path d={areaPathD} fill="url(#chartAreaGrad)" />}

              {/* The Line Itself */}
              {linePathD && (
                <path
                  d={linePathD}
                  fill="none"
                  stroke="url(#chartLineGrad)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Data Point Dots with Tooltips */}
              {points.map((pt, idx) => {
                const isSelected = activeReading?.id === pt.reading.id;
                const isHigh = pt.reading.pulse > 120;
                const isLow = pt.reading.pulse < 50;

                return (
                  <g
                    key={pt.reading.id || idx}
                    className="cursor-pointer"
                    onClick={() => {
                      triggerHaptic(15);
                      setActiveReading(pt.reading);
                      showToast(`${pt.reading.timestamp}: ${pt.reading.pulse} BPM`, 'favorite');
                    }}
                  >
                    {/* Outer pulse aura for selected node */}
                    {isSelected && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r="9"
                        fill="#006194"
                        opacity="0.25"
                      />
                    )}
                    {/* Circle Node */}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 6 : 4.5}
                      fill={isHigh ? '#ef4444' : isLow ? '#f59e0b' : '#006194'}
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    {/* Value label on top of node */}
                    <text
                      x={pt.x}
                      y={pt.y - 8}
                      fill={isHigh ? '#ef4444' : isLow ? '#f59e0b' : '#1e293b'}
                      fontSize="9"
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      {pt.reading.pulse}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>

        {/* X-axis time labels */}
        {chartReadings.length > 0 && (
          <div className="flex justify-between items-center px-2 text-[10px] text-on-surface-variant font-mono">
            <span>{chartReadings[0]?.timestamp || 'Start'}</span>
            <span className="font-sans font-semibold text-primary">Saved Telemetry Line</span>
            <span>{chartReadings[chartReadings.length - 1]?.timestamp || 'Latest'}</span>
          </div>
        )}

        {/* Metric Legend & Alert Thresholds info */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-surface-container">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="inline-flex items-center gap-1 font-body text-xs text-on-surface-variant">
              <span className="w-2.5 h-2.5 rounded-full bg-primary inline-block" />
              Saved Readings Line
            </span>
            <span className="inline-flex items-center gap-1 font-body text-xs text-red-600 dark:text-red-400">
              <span className="w-2.5 h-0.5 bg-red-500 inline-block" />
              &gt; 120 Alert Limit
            </span>
            <span className="inline-flex items-center gap-1 font-body text-xs text-amber-600 dark:text-amber-400">
              <span className="w-2.5 h-0.5 bg-amber-500 inline-block" />
              &lt; 50 Alert Limit
            </span>
          </div>
          <span className="font-label-sm text-xs text-primary font-semibold">
            {savedReadings.length} Logged in Firestore
          </span>
        </div>
      </section>

      {/* Statistical Summary Bento Cards */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4">
        {/* Average */}
        <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm flex flex-col justify-between border border-surface-container">
          <div className="flex items-center justify-between">
            <span className="font-label-md text-xs font-semibold text-on-surface-variant">{currentStats.title} Avg</span>
            <span className="material-symbols-outlined text-[18px] text-primary">equalizer</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="font-metric text-3xl font-bold text-on-surface">{currentStats.avg}</span>
            <span className="font-label-md text-xs text-on-surface-variant font-bold">{currentStats.unit}</span>
          </div>
          <div className="mt-1 flex items-center gap-1 text-primary">
            <span className="material-symbols-outlined text-[14px]">trending_flat</span>
            <span className="font-label-sm text-xs font-semibold">Dynamic User Average</span>
          </div>
        </div>

        {/* Lowest / Min */}
        <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm flex flex-col justify-between border border-surface-container">
          <div className="flex items-center justify-between">
            <span className="font-label-md text-xs font-semibold text-on-surface-variant">Min Reading</span>
            <span className="material-symbols-outlined text-[18px] text-secondary">bedtime</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="font-metric text-3xl font-bold text-on-surface">{currentStats.min}</span>
            <span className="font-label-md text-xs text-on-surface-variant font-bold">{currentStats.unit}</span>
          </div>
          <div className="mt-1 flex items-center gap-1 text-on-surface-variant">
            <span className="material-symbols-outlined text-[14px]">nights_stay</span>
            <span className="font-label-sm text-[11px]">Lowest Recorded</span>
          </div>
        </div>

        {/* Peak / Max */}
        <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm flex flex-col justify-between border border-surface-container">
          <div className="flex items-center justify-between">
            <span className="font-label-md text-xs font-semibold text-on-surface-variant">Peak Reading</span>
            <span className="material-symbols-outlined text-[18px] text-tertiary">fitness_center</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="font-metric text-3xl font-bold text-on-surface">{currentStats.max}</span>
            <span className="font-label-md text-xs text-on-surface-variant font-bold">{currentStats.unit}</span>
          </div>
          <div className="mt-1 flex items-center gap-1 text-on-surface-variant">
            <span className="material-symbols-outlined text-[14px]">schedule</span>
            <span className="font-label-sm text-[11px]">Maximum Observed</span>
          </div>
        </div>

        {/* Stability */}
        <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-sm flex flex-col justify-between border border-surface-container">
          <div className="flex items-center justify-between">
            <span className="font-label-md text-xs font-semibold text-on-surface-variant">Telemetry Source</span>
            <span className="material-symbols-outlined text-[18px] text-primary filled">verified_user</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="font-headline text-2xl font-bold text-primary">
              {isFirebaseConnected ? 'Cloud DB' : 'Local'}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-1 text-primary">
            <span className="material-symbols-outlined text-[14px] filled">check_circle</span>
            <span className="font-label-sm text-xs font-semibold">User Document Subcollection</span>
          </div>
        </div>
      </section>

      {/* Clinical Actions: PDF Export & Record Reading */}
      <section className="pt-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          onClick={() => {
            triggerHaptic(20);
            setShowPdfModal(true);
          }}
          className="w-full h-12 bg-primary text-on-primary rounded-2xl font-label-lg text-sm font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-transform cursor-pointer"
          type="button"
        >
          <span className="material-symbols-outlined text-[20px]">picture_as_pdf</span>
          <span>Export Clinical Summary (PDF)</span>
        </button>

        <button
          onClick={() => {
            triggerHaptic(20);
            setShowManualRecordModal(true);
          }}
          className="w-full h-12 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl font-label-lg text-sm font-bold flex items-center justify-center gap-2 shadow-xs active:scale-[0.99] transition-transform cursor-pointer"
          type="button"
        >
          <span className="material-symbols-outlined text-[20px]">edit_note</span>
          <span>Enter Manual Vitals</span>
        </button>
      </section>

      {/* Historical Log Timeline */}
      <section className="flex flex-col space-y-2.5 pt-2">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5">
            <h3 className="font-headline text-base font-bold text-on-surface">Biometric Log Timeline</h3>
            <span
              className={`px-2 py-0.5 rounded-full font-label-sm text-[10px] font-bold uppercase tracking-wide flex items-center gap-1 ${
                isFirebaseConnected
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-secondary-fixed text-on-secondary-fixed'
              }`}
            >
              <span className="material-symbols-outlined text-[12px] filled">
                {isFirebaseConnected ? 'cloud_done' : 'database'}
              </span>
              <span>{isFirebaseConnected ? 'Cloud Firestore Synced' : 'Local Archive'}</span>
            </span>
          </div>
          <button
            onClick={() => showToast(`Showing ${timeline.length} readings recorded under your user ID`, 'tune')}
            className="font-label-md text-xs text-primary flex items-center gap-0.5 hover:underline font-semibold cursor-pointer"
            type="button"
          >
            <span>{timeline.length} Entries</span>
            <span className="material-symbols-outlined text-[16px]">history</span>
          </button>
        </div>

        {/* Timeline Entries */}
        <div className="space-y-2">
          {timeline.length === 0 && (
            <div className="bg-surface-container-lowest rounded-2xl p-6 text-center border border-surface-container">
              <span className="material-symbols-outlined text-4xl text-outline mb-2">vital_signs</span>
              <p className="font-headline text-sm font-semibold text-on-surface">No historical telemetry recorded yet</p>
              <p className="font-body text-xs text-on-surface-variant mt-1">
                Tap &ldquo;Enter Manual Vitals&rdquo; above to log an observation under your user ID.
              </p>
            </div>
          )}
          {timeline.map(entry => (
            <div
              key={entry.id}
              onClick={() => {
                setActiveReading(entry);
                const label = entry.source === 'manual_entry' ? 'MANUAL' : (entry.source === 'bluetooth_ble' ? 'LIVE SENSOR' : 'SAMPLE DATA');
                showToast(`Record ${entry.id.slice(0, 14)}: ${entry.pulse} BPM • SpO2 ${entry.spo2}% • Temp ${entry.temp}°F [${label}]`, 'verified');
              }}
              className="bg-surface-container-lowest rounded-2xl p-3.5 shadow-sm flex items-center justify-between transition-transform active:bg-surface-container-low border border-surface-container cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                  entry.source === 'manual_entry'
                    ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                    : 'bg-surface-container text-primary'
                }`}>
                  <span className="material-symbols-outlined text-[20px]">
                    {entry.source === 'manual_entry'
                      ? 'edit_note'
                      : entry.type === 'nocturnal'
                      ? 'night_shelter'
                      : entry.type === 'activity'
                      ? 'directions_run'
                      : 'monitor_heart'}
                  </span>
                </div>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-headline text-sm sm:text-base font-bold text-on-surface truncate">
                      {entry.pulse} BPM
                    </span>
                    {entry.source === 'manual_entry' ? (
                      <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 font-label-sm text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 border border-amber-300 dark:border-amber-700">
                        <span className="material-symbols-outlined text-[12px] filled">edit_note</span>
                        MANUAL ENTRY
                      </span>
                    ) : entry.source === 'bluetooth_ble' ? (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 font-label-sm text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 border border-emerald-300 dark:border-emerald-700">
                        <span className="material-symbols-outlined text-[12px] filled">bluetooth_connected</span>
                        LIVE SENSOR
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-secondary-fixed text-on-secondary-fixed font-label-sm text-[10px] font-bold uppercase tracking-wider">
                        DEMO
                      </span>
                    )}
                  </div>
                  <span className="font-body text-xs text-on-surface-variant truncate">
                    {entry.timestamp} • SpO2: {entry.spo2}% • Temp: {entry.temp}°F
                    {entry.notes ? ` • Note: ${entry.notes}` : ''}
                  </span>
                </div>
              </div>
              <span className="material-symbols-outlined text-on-surface-variant shrink-0">chevron_right</span>
            </div>
          ))}
        </div>
      </section>

      {/* Clear Simulation & Legal Footer Disclaimer */}
      <footer className="pt-2 pb-4 flex flex-col items-center text-center space-y-1.5">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container text-on-surface-variant border border-surface-container-high">
          <span className="material-symbols-outlined text-[16px] text-primary">clinical_notes</span>
          <span className="font-label-sm text-[10px] tracking-wide uppercase font-bold">Clinical Health Records</span>
        </div>
        <p className="font-body text-xs text-on-surface-variant max-w-xs leading-relaxed">
          Not a medical device, for informational use only. All telemetry records and statistical summaries displayed are intended for wellness tracking.
        </p>
      </footer>
    </div>
  );
};
