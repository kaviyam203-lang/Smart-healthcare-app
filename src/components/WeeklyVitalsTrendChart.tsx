import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { triggerHaptic } from '../utils/audio';

export interface VitalsTrendDataPoint {
  day: string;
  fullDate: string;
  heartRate: number;
  spo2: number;
  status: 'optimal' | 'nominal' | 'elevated';
  isDemo?: boolean;
}

export interface TargetHeartRateZones {
  maxHr: number;
  restingHr: number;
  warmUp: { min: number; max: number; label: string; color: string; fill: string };
  fatBurn: { min: number; max: number; label: string; color: string; fill: string };
  cardio: { min: number; max: number; label: string; color: string; fill: string };
  peak: { min: number; max: number; label: string; color: string; fill: string };
}

/**
 * Calculates Target Heart Rate Zones using user age, fitness level, and baseline resting HR.
 * Uses Tanaka (or Fox) formulas with Karvonen Heart Rate Reserve (HRR) adjustment.
 */
export function calculateTargetZones(
  age: number = 42,
  fitnessLevel: 'beginner' | 'intermediate' | 'athlete' = 'intermediate',
  restingHr: number = 68
): TargetHeartRateZones {
  // Max HR: Tanaka formula (208 - 0.7 * age) for trained/intermediate, Fox (220 - age) for beginners
  let maxHr: number;
  if (fitnessLevel === 'athlete') {
    maxHr = Math.round(206 - 0.7 * age);
  } else if (fitnessLevel === 'intermediate') {
    maxHr = Math.round(208 - 0.7 * age);
  } else {
    maxHr = Math.max(120, 220 - age);
  }

  // Heart Rate Reserve (HRR) = Max HR - Resting HR
  const hrr = Math.max(30, maxHr - restingHr);

  // Karvonen formula: Target HR = (HRR * %intensity) + restingHr
  const getHrAt = (intensity: number) => Math.round(restingHr + hrr * intensity);

  return {
    maxHr,
    restingHr,
    warmUp: {
      min: Math.round(restingHr * 0.95),
      max: getHrAt(0.50),
      label: 'Warm Up / Recovery',
      color: '#06b6d4', // cyan-500
      fill: 'rgba(6, 182, 212, 0.08)',
    },
    fatBurn: {
      min: getHrAt(0.50),
      max: getHrAt(0.70),
      label: 'Fat Burn (50–70%)',
      color: '#10b981', // emerald-500
      fill: 'rgba(16, 185, 129, 0.12)',
    },
    cardio: {
      min: getHrAt(0.70),
      max: getHrAt(0.85),
      label: 'Cardio / Aerobic (70–85%)',
      color: '#f59e0b', // amber-500
      fill: 'rgba(245, 158, 11, 0.12)',
    },
    peak: {
      min: getHrAt(0.85),
      max: maxHr,
      label: 'Peak Performance (85–100%)',
      color: '#ef4444', // red-500
      fill: 'rgba(239, 68, 68, 0.10)',
    },
  };
}

export const WeeklyVitalsTrendChart: React.FC = () => {
  const { timeline, vitals, profile } = useApp();
  const [showZones, setShowZones] = useState<boolean>(true);
  const [activeMetric, setActiveMetric] = useState<'both' | 'hr' | 'spo2'>('both');
  const [selectedZone, setSelectedZone] = useState<string | null>(null);

  const fitnessLevel = profile.fitnessLevel || 'intermediate';
  const age = profile.age || 42;
  const restingBaseline = profile.restingHrBaseline || 68;

  // Calculate dynamic target zones based on user demographics & physical conditioning
  const zones = useMemo(
    () => calculateTargetZones(age, fitnessLevel, restingBaseline),
    [age, fitnessLevel, restingBaseline]
  );

  // Generate 7-day trend data combining historical readings and current live sensor feed
  const weeklyData: VitalsTrendDataPoint[] = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const now = new Date();
    const result: VitalsTrendDataPoint[] = [];

    // Reference base points for a realistic 7-day clinical trend
    const baseHrList = [68, 71, 69, 74, 70, 72, Math.round(vitals.pulseRate || 72)];
    const baseSpo2List = [98.2, 98.8, 97.9, 98.5, 99.0, 98.3, Number((vitals.spo2 || 98.4).toFixed(1))];

    // If we have saved timeline entries from Firestore, map them into the weekly trend
    const saved = [...(timeline || [])].slice(-7);

    for (let i = 0; i < 7; i++) {
      const date = new Date(now);
      date.setDate(now.getDate() - (6 - i));
      const dayName = days[date.getDay() === 0 ? 6 : date.getDay() - 1] || days[i];
      const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

      // Match with real recorded entry if present
      const match = saved[saved.length - 7 + i];
      const hr = match ? match.pulse : baseHrList[i];
      const spo2 = match ? Number(match.spo2.toFixed(1)) : baseSpo2List[i];

      // Determine clinical status
      let status: 'optimal' | 'nominal' | 'elevated' = 'optimal';
      if (hr > 100 || spo2 < 95) status = 'elevated';
      else if (hr > 85 || spo2 < 97) status = 'nominal';

      result.push({
        day: dayName,
        fullDate: dateStr,
        heartRate: hr,
        spo2: spo2,
        status,
        isDemo: !match || match.isDemo !== false,
      });
    }

    return result;
  }, [timeline, vitals.pulseRate, vitals.spo2]);

  // Summary statistics
  const avgHr = Math.round(weeklyData.reduce((acc, d) => acc + d.heartRate, 0) / weeklyData.length);
  const avgSpo2 = (weeklyData.reduce((acc, d) => acc + d.spo2, 0) / weeklyData.length).toFixed(1);
  const minHr = Math.min(...weeklyData.map(d => d.heartRate));
  const maxHr = Math.max(...weeklyData.map(d => d.heartRate));

  // Determine current HR Zone
  const currentZone = useMemo(() => {
    const hr = vitals.pulseRate;
    if (hr == null) return { name: 'No Data', color: 'text-outline bg-surface-container border-surface-container-high' };
    if (hr >= zones.peak.min) return { name: 'Peak', color: 'text-red-500 bg-red-500/10 border-red-500/30' };
    if (hr >= zones.cardio.min) return { name: 'Cardio', color: 'text-amber-500 bg-amber-500/10 border-amber-500/30' };
    if (hr >= zones.fatBurn.min) return { name: 'Fat Burn', color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/30' };
    return { name: 'Rest / Warm Up', color: 'text-cyan-500 bg-cyan-500/10 border-cyan-500/30' };
  }, [vitals.pulseRate, zones]);

  // Custom interactive tooltip
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload as VitalsTrendDataPoint;
      return (
        <div className="bg-surface-container-highest/95 backdrop-blur-md p-3 rounded-xl shadow-xl border border-surface-container text-xs min-w-[190px]">
          <div className="flex items-center justify-between pb-1.5 border-b border-surface-container mb-2">
            <span className="font-bold text-on-surface text-sm">
              {data.day} · {data.fullDate}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                data.status === 'optimal'
                  ? 'bg-secondary/10 text-secondary'
                  : data.status === 'nominal'
                  ? 'bg-primary/10 text-primary'
                  : 'bg-error/10 text-error'
              }`}
            >
              {data.status}
            </span>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-on-surface-variant">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                Resting HR:
              </span>
              <span className="font-mono font-bold text-on-surface text-sm">{data.heartRate} BPM</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-on-surface-variant">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 inline-block" />
                Blood Oxygen:
              </span>
              <span className="font-mono font-bold text-on-surface text-sm">{data.spo2}% SpO2</span>
            </div>
            <div className="pt-1 text-[10px] text-on-surface-variant/80 border-t border-surface-container/60 flex items-center justify-between">
              <span>Current Target Zone:</span>
              <span className="font-semibold text-primary">
                {data.heartRate >= zones.cardio.min ? 'Cardio' : data.heartRate >= zones.fatBurn.min ? 'Fat Burn' : 'Recovery'}
              </span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <section className="rounded-2xl bg-surface-container-lowest p-4 sm:p-5 shadow-sm border border-surface-container flex flex-col gap-4">
      {/* Header with Title and Mode Toggles */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-1 border-b border-surface-container">
        <div className="flex items-start gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]">ssid_chart</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-headline text-base sm:text-lg font-bold text-on-surface">
                Weekly Biometric Trend
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary uppercase">
                Recharts
              </span>
            </div>
            <p className="font-body text-xs text-on-surface-variant">
              Resting Heart Rate &amp; SpO2 trend with Karvonen heart rate zones
            </p>
          </div>
        </div>

        {/* View and Filter Controls */}
        <div className="flex items-center gap-1.5 self-start sm:self-auto flex-wrap">
          <div className="inline-flex rounded-lg bg-surface-container p-0.5 text-xs font-semibold">
            <button
              onClick={() => {
                triggerHaptic(10);
                setActiveMetric('both');
              }}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                activeMetric === 'both'
                  ? 'bg-surface text-on-surface shadow-xs font-bold'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              All
            </button>
            <button
              onClick={() => {
                triggerHaptic(10);
                setActiveMetric('hr');
              }}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                activeMetric === 'hr'
                  ? 'bg-surface text-rose-500 shadow-xs font-bold'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              HR
            </button>
            <button
              onClick={() => {
                triggerHaptic(10);
                setActiveMetric('spo2');
              }}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                activeMetric === 'spo2'
                  ? 'bg-surface text-cyan-500 shadow-xs font-bold'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              SpO2
            </button>
          </div>

          {/* Toggle Target HR Zones */}
          <button
            onClick={() => {
              triggerHaptic(15);
              setShowZones(!showZones);
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
              showZones
                ? 'bg-primary/10 text-primary border-primary/30'
                : 'bg-surface-container text-on-surface-variant border-transparent'
            }`}
            title="Toggle Target Heart Rate Zones"
          >
            <span className="material-symbols-outlined text-[16px]">
              {showZones ? 'layers' : 'layers_clear'}
            </span>
            <span>Target Zones</span>
          </button>
        </div>
      </div>

      {/* Metric Quick Stats Chips */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-2.5 rounded-xl bg-surface-container-low border border-surface-container/60">
          <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block">
            Avg Resting HR
          </span>
          <div className="flex items-baseline gap-1 mt-0.5">
            <span className="font-metric text-xl font-bold text-rose-500">{avgHr}</span>
            <span className="text-[11px] font-bold text-on-surface-variant">BPM</span>
          </div>
          <span className="text-[10px] text-on-surface-variant">Min {minHr} · Max {maxHr}</span>
        </div>

        <div className="p-2.5 rounded-xl bg-surface-container-low border border-surface-container/60">
          <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block">
            Avg Blood Oxygen
          </span>
          <div className="flex items-baseline gap-1 mt-0.5">
            <span className="font-metric text-xl font-bold text-cyan-500">{avgSpo2}</span>
            <span className="text-[11px] font-bold text-on-surface-variant">%</span>
          </div>
          <span className="text-[10px] text-emerald-600 font-semibold">Optimal Range</span>
        </div>

        <div className="p-2.5 rounded-xl bg-surface-container-low border border-surface-container/60">
          <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block">
            Current Zone
          </span>
          <div className="flex items-baseline gap-1 mt-0.5">
            <span className={`text-sm font-bold px-2 py-0.5 rounded-md border ${currentZone.color}`}>
              {currentZone.name}
            </span>
          </div>
          <span className="text-[10px] text-on-surface-variant">At {vitals.pulseRate} BPM</span>
        </div>

        <div className="p-2.5 rounded-xl bg-surface-container-low border border-surface-container/60">
          <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block">
            Patient Model
          </span>
          <div className="flex items-baseline gap-1 mt-0.5">
            <span className="font-bold text-sm text-on-surface capitalize">{fitnessLevel}</span>
            <span className="text-[11px] text-on-surface-variant">({age}y)</span>
          </div>
          <span className="text-[10px] text-on-surface-variant">Max HR: {zones.maxHr} BPM</span>
        </div>
      </div>

      {/* Primary Recharts Visualization */}
      <div className="w-full h-72 sm:h-80 relative select-none">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={weeklyData}
            margin={{ top: 15, right: 15, left: -10, bottom: 5 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="currentColor"
              className="text-surface-container-highest/40"
              vertical={false}
            />

            {/* X-Axis: 7 Days */}
            <XAxis
              dataKey="day"
              tickLine={false}
              axisLine={{ stroke: 'currentColor', className: 'text-surface-container-highest' }}
              tick={{ fill: 'currentColor', fontSize: 11, fontWeight: 600 }}
              className="text-on-surface-variant"
            />

            {/* Left Y-Axis: Heart Rate (BPM) */}
            {(activeMetric === 'both' || activeMetric === 'hr') && (
              <YAxis
                yAxisId="left"
                domain={[Math.min(50, zones.restingHr - 15), Math.max(140, zones.cardio.max + 10)]}
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'currentColor', fontSize: 10 }}
                className="text-rose-500/80 font-mono"
                unit=" bpm"
              />
            )}

            {/* Right Y-Axis: Blood Oxygen (SpO2 %) */}
            {(activeMetric === 'both' || activeMetric === 'spo2') && (
              <YAxis
                yAxisId="right"
                orientation="right"
                domain={[92, 100]}
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'currentColor', fontSize: 10 }}
                className="text-cyan-500/80 font-mono"
                unit="%"
              />
            )}

            <Tooltip content={<CustomTooltip />} />

            {/* Target Heart Rate Zones (Reference Areas) */}
            {showZones && (activeMetric === 'both' || activeMetric === 'hr') && (
              <>
                {/* Fat Burn Zone (50% - 70%) */}
                <ReferenceArea
                  yAxisId="left"
                  y1={zones.fatBurn.min}
                  y2={zones.fatBurn.max}
                  fill={zones.fatBurn.fill}
                  strokeOpacity={0.3}
                  strokeDasharray="2 2"
                />

                {/* Cardio / Aerobic Zone (70% - 85%) */}
                <ReferenceArea
                  yAxisId="left"
                  y1={zones.cardio.min}
                  y2={zones.cardio.max}
                  fill={zones.cardio.fill}
                  strokeOpacity={0.3}
                  strokeDasharray="2 2"
                />

                {/* Peak Zone (85% - 100%) */}
                <ReferenceArea
                  yAxisId="left"
                  y1={zones.peak.min}
                  y2={zones.peak.max}
                  fill={zones.peak.fill}
                  strokeOpacity={0.3}
                  strokeDasharray="2 2"
                />

                {/* Baseline resting HR reference line */}
                <ReferenceLine
                  yAxisId="left"
                  y={zones.restingHr}
                  stroke="#06b6d4"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  label={{
                    value: `Resting Baseline (${zones.restingHr})`,
                    position: 'insideBottomLeft',
                    fill: '#06b6d4',
                    fontSize: 10,
                    fontWeight: 600,
                  }}
                />
              </>
            )}

            {/* Resting Heart Rate Trend Line */}
            {(activeMetric === 'both' || activeMetric === 'hr') && (
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="heartRate"
                name="Resting Heart Rate"
                stroke="#f43f5e"
                strokeWidth={3}
                dot={{
                  r: 4,
                  fill: '#f43f5e',
                  strokeWidth: 2,
                  stroke: '#ffffff',
                }}
                activeDot={{
                  r: 7,
                  fill: '#f43f5e',
                  stroke: '#ffffff',
                  strokeWidth: 3,
                }}
                isAnimationActive={true}
              />
            )}

            {/* Blood Oxygen SpO2 Trend Line */}
            {(activeMetric === 'both' || activeMetric === 'spo2') && (
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="spo2"
                name="Blood Oxygen (SpO2)"
                stroke="#06b6d4"
                strokeWidth={2.5}
                strokeDasharray="4 2"
                dot={{
                  r: 3.5,
                  fill: '#06b6d4',
                  strokeWidth: 2,
                  stroke: '#ffffff',
                }}
                activeDot={{
                  r: 6,
                  fill: '#06b6d4',
                  stroke: '#ffffff',
                  strokeWidth: 2,
                }}
                isAnimationActive={true}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Comprehensive Target Heart Rate Zones Legend */}
      <div className="pt-2 border-t border-surface-container flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="font-label-sm text-xs font-bold text-on-surface flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[16px] text-primary">legend_toggle</span>
            <span>Target Heart Rate Zones &amp; Legend (Age: {age}, {fitnessLevel.toUpperCase()})</span>
          </span>
          <span className="text-[10px] text-on-surface-variant font-mono">
            HRmax = {zones.maxHr} BPM
          </span>
        </div>

        {/* Legend Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {/* Fat Burn */}
          <div
            onClick={() => {
              triggerHaptic(10);
              setSelectedZone(selectedZone === 'fatBurn' ? null : 'fatBurn');
            }}
            className={`p-2 rounded-xl border text-xs cursor-pointer transition-all ${
              selectedZone === 'fatBurn'
                ? 'bg-emerald-500/15 border-emerald-500 shadow-xs'
                : 'bg-emerald-500/5 border-emerald-500/20 hover:border-emerald-500/40'
            }`}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span className="font-bold text-emerald-600 dark:text-emerald-400">Fat Burn</span>
            </div>
            <div className="font-mono text-[11px] text-on-surface font-semibold">
              {zones.fatBurn.min}–{zones.fatBurn.max} <span className="text-[9px] text-on-surface-variant font-normal">BPM</span>
            </div>
            <span className="text-[9px] text-on-surface-variant block mt-0.5">50%–70% aerobic intensity</span>
          </div>

          {/* Cardio */}
          <div
            onClick={() => {
              triggerHaptic(10);
              setSelectedZone(selectedZone === 'cardio' ? null : 'cardio');
            }}
            className={`p-2 rounded-xl border text-xs cursor-pointer transition-all ${
              selectedZone === 'cardio'
                ? 'bg-amber-500/15 border-amber-500 shadow-xs'
                : 'bg-amber-500/5 border-amber-500/20 hover:border-amber-500/40'
            }`}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span className="font-bold text-amber-600 dark:text-amber-400">Cardio / Aerobic</span>
            </div>
            <div className="font-mono text-[11px] text-on-surface font-semibold">
              {zones.cardio.min}–{zones.cardio.max} <span className="text-[9px] text-on-surface-variant font-normal">BPM</span>
            </div>
            <span className="text-[9px] text-on-surface-variant block mt-0.5">70%–85% endurance &amp; stamina</span>
          </div>

          {/* Peak */}
          <div
            onClick={() => {
              triggerHaptic(10);
              setSelectedZone(selectedZone === 'peak' ? null : 'peak');
            }}
            className={`p-2 rounded-xl border text-xs cursor-pointer transition-all ${
              selectedZone === 'peak'
                ? 'bg-rose-500/15 border-rose-500 shadow-xs'
                : 'bg-rose-500/5 border-rose-500/20 hover:border-rose-500/40'
            }`}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              <span className="font-bold text-rose-600 dark:text-rose-400">Peak Performance</span>
            </div>
            <div className="font-mono text-[11px] text-on-surface font-semibold">
              {zones.peak.min}–{zones.peak.max} <span className="text-[9px] text-on-surface-variant font-normal">BPM</span>
            </div>
            <span className="text-[9px] text-on-surface-variant block mt-0.5">85%–100% anaerobic threshold</span>
          </div>

          {/* Blood Oxygen Reference */}
          <div className="p-2 rounded-xl border border-cyan-500/20 bg-cyan-500/5 text-xs">
            <div className="flex items-center gap-1.5 mb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-500" />
              <span className="font-bold text-cyan-600 dark:text-cyan-400">SpO2 Oxygenation</span>
            </div>
            <div className="font-mono text-[11px] text-on-surface font-semibold">
              95%–100% <span className="text-[9px] text-on-surface-variant font-normal">Normal</span>
            </div>
            <span className="text-[9px] text-on-surface-variant block mt-0.5">Continuous pulse oximetry</span>
          </div>
        </div>

        {/* Dynamic Contextual Advice */}
        <div className="text-[11px] text-on-surface-variant bg-surface-container-low px-3 py-2 rounded-xl flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[15px] text-primary">info</span>
            <span>
              Target zones are customized for <strong>Age {age}</strong> and{' '}
              <strong>{fitnessLevel}</strong> conditioning level. You can adjust this in Edit Profile.
            </span>
          </span>
          <span className="text-[10px] font-bold text-secondary uppercase tracking-wider shrink-0 pl-2">
            Clinical Telemetry
          </span>
        </div>
      </div>
    </section>
  );
};
